import { airbnbMailbox, classifyAirbnbNotice, processAirbnbMail } from "./parse";
import { saveAirbnbNotice } from "./store";
import { getVercelOidcToken } from "@vercel/oidc";

const graphOrigin = "https://graph.microsoft.com";
const inboxPath = `/v1.0/users/${encodeURIComponent(airbnbMailbox)}/mailFolders/inbox/messages`;
const messagePath = `/v1.0/users/${encodeURIComponent(airbnbMailbox)}/messages/`;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const messageIdFormat = /^[a-z0-9_+=/-]{1,512}$/i;
const pageLimit = 10;
const twoDays = 48 * 60 * 60 * 1000;

const entraAudience = "api://AzureADTokenExchange";
const jwtBearer = "urn:ietf:params:oauth:client-assertion-type:jwt-bearer";
type MailboxConfig = { tenant: string; client: string; startAt: string } & (
  { auth: "vercel" } | { auth: "secret"; secret: string }
);
type GraphMessage = {
  id?: string;
  internetMessageId?: string;
  receivedDateTime?: string;
  subject?: string;
  from?: { emailAddress?: { address?: string } };
  body?: { contentType?: string; content?: string };
};
type Page = { value?: GraphMessage[]; "@odata.nextLink"?: string };

export function mailboxConfig(env = process.env): MailboxConfig | null {
  const tenant = env.ALKILA_GRAPH_TENANT_ID ?? "";
  const client = env.ALKILA_GRAPH_CLIENT_ID ?? "";
  const secret = env.ALKILA_GRAPH_CLIENT_SECRET ?? "";
  const start = env.ALKILA_AIRBNB_MAIL_START_AT ?? "";
  if (!uuid.test(tenant) || !uuid.test(client) || !/^\d{4}-\d{2}-\d{2}T/.test(start) ||
      !Number.isFinite(Date.parse(start))) return null;
  const settings = { tenant, client, startAt: new Date(start).toISOString() };
  if (env.VERCEL_ENV === "production") return { ...settings, auth: "vercel" };
  return secret && !env.VERCEL_ENV ? { ...settings, auth: "secret", secret } : null;
}

async function readJson<T>(url: string | URL, options: RequestInit) {
  const response = await fetch(url, {
    ...options, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error(`Microsoft Graph: HTTP ${response.status}`);
  return await response.json() as T;
}

async function accessToken(config: MailboxConfig) {
  const body = new URLSearchParams({
    client_id: config.client,
    scope: "https://graph.microsoft.com/.default",
    grant_type: "client_credentials",
  });
  if (config.auth === "vercel") {
    body.set("client_assertion_type", jwtBearer);
    body.set("client_assertion", await getVercelOidcToken({ audience: entraAudience }));
  } else {
    body.set("client_secret", config.secret);
  }

  const data = await readJson<{ access_token?: string; token_type?: string }>(
    `https://login.microsoftonline.com/${config.tenant}/oauth2/v2.0/token`, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  if (!data.access_token || data.token_type?.toLowerCase() !== "bearer") {
    throw new Error("Microsoft no devolvió una credencial de aplicación válida.");
  }
  return data.access_token;
}

function ensureInboxPage(address: string) {
  const page = new URL(address);
  if (page.origin !== graphOrigin || page.username || page.password ||
      decodeURIComponent(page.pathname) !== decodeURIComponent(inboxPath)) {
    throw new Error("Microsoft cambió el destino de la paginación del buzón.");
  }
  return page;
}

export async function syncAirbnbMailbox(config: MailboxConfig, clock = new Date()) {
  const token = await accessToken(config);
  const headers = { Authorization: `Bearer ${token}`, Prefer: 'outlook.body-content-type="text"' };
  const since = new Date(Math.max(Date.parse(config.startAt), clock.valueOf() - twoDays)).toISOString();
  const firstPage = new URL(inboxPath, graphOrigin);
  firstPage.searchParams.set("$filter", `receivedDateTime ge ${since}`);
  firstPage.searchParams.set("$orderby", "receivedDateTime desc");
  firstPage.searchParams.set("$select", "id,subject,from,receivedDateTime");
  firstPage.searchParams.set("$top", "20");
  let pageUrl: URL | null = firstPage;
  let pages = 0;
  const counts = { accepted: 0, review: 0, duplicate: 0, ignored: 0, traRequests: 0 as const };

  while (pageUrl && pages < pageLimit) {
    const page: Page = await readJson<Page>(pageUrl, { headers });
    if (!Array.isArray(page.value)) throw new Error("Microsoft devolvió una página de mensajes inválida.");
    pages += 1;
    for (const item of page.value) {
      const address = item.from?.emailAddress?.address;
      if (!classifyAirbnbNotice(address, item.subject) || !item.id || !messageIdFormat.test(item.id) || !item.receivedDateTime ||
          !Number.isFinite(Date.parse(item.receivedDateTime)) || new Date(item.receivedDateTime).toISOString() < since) {
        counts.ignored += 1;
        continue;
      }

      const detailUrl = new URL(messagePath + encodeURIComponent(item.id), graphOrigin);
      detailUrl.searchParams.set("$select", "internetMessageId,body");
      const detail = await readJson<GraphMessage>(detailUrl, { headers });
      if (detail.body?.contentType?.toLowerCase() !== "text" || typeof detail.body.content !== "string" ||
          !detail.internetMessageId) throw new Error("Microsoft no devolvió el correo de Airbnb en texto plano.");
      const event = processAirbnbMail({
        from: address, to: airbnbMailbox, subject: item.subject, messageId: detail.internetMessageId,
        receivedAt: item.receivedDateTime, text: detail.body.content,
      });
      if (!event) {
        counts.ignored += 1;
        continue;
      }
      const status = await saveAirbnbNotice(event);
      if (status === "parsed") counts.accepted += 1;
      else counts[status] += 1;
    }
    pageUrl = page["@odata.nextLink"] ? ensureInboxPage(page["@odata.nextLink"]) : null;
  }

  return { ...counts, scanComplete: !pageUrl, since };
}
