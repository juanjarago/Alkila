// npm ci && node --test tests/airbnb-mail.test.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const { beforeEach, test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const oldLoad = Module._load;
let oidcToken;
Module._load = function (request, parent, isMain) {
  if (request === "@vercel/oidc") {
    return { getVercelOidcToken: async ({ audience }) => {
      assert.equal(audience, "api://AzureADTokenExchange");
      assert.ok(oidcToken);
      return oidcToken;
    } };
  }
  return oldLoad.call(this, request.startsWith("@/") ? path.join(root, request.slice(2)) : request, parent, isMain);
};
Module._extensions[".ts"] = function (module, filename) {
  const result = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    fileName: filename, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  module._compile(result.outputText, filename);
};

const { processAirbnbMail } = require("../lib/airbnb-mail/parse.ts");
const { POST } = require("../app/api/integrations/airbnb-mail/route.ts");

const key = "sequence-credentials-for-mocked-ingress-only";
const confirmationCode = "HMTEST0001";
const input = {
  from: "Airbnb <automated@airbnb.com>",
  to: "reservas@alkila.co",
  subject: "Reservación confirmada: huésped ficticio llega el 27 nov.",
  messageId: "<synthetic-confirmation@example.invalid>",
  receivedAt: "2026-11-27T03:00:00Z",
  text: [
    "Descanso total en el mejor clima de Colombia",
    "[https://www.airbnb.com.co/rooms/32492341]",
    "Check-in             Check-out",
    "vie, 27 nov          dom, 29 nov",
    "3:00 p.m.            12:00 p.m.",
    "VIAJEROS",
    "5 adultos, 2 niños",
    "CÓDIGO DE CONFIRMACIÓN",
    confirmationCode,
    "EL HUÉSPED PAGÓ",
    "$500,000.00 x 2 noches     $1,000,000.00",
    "Tarifa de limpieza  $200,000.00",
    "Tarifa por servicio para el huésped  $150,000.00",
    "TOTAL (COP)  $1,350,000.00",
    "COBRO AL ANFITRIÓN",
    "GANAS   $1,130,000.00",
  ].join("\n"),
};

let rows;
beforeEach(() => {
  oidcToken = null;
  process.env.AIRBNB_INBOUND_SECRET = key;
  process.env.SUPABASE_URL = "https://db.example.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "mock-db-key";
  rows = new Map();
  global.fetch = async (address, options) => {
    const url = new URL(address);
    assert.equal(url.origin, "https://db.example.invalid", "cannot call TRA or another network");
    assert.equal(url.pathname, "/rest/v1/airbnb_mail_events");
    assert.equal(options.method, "POST");
    const row = JSON.parse(options.body);
    if (rows.has(row.message_key)) return Response.json([]);
    rows.set(row.message_key, row);
    return Response.json([{ message_key: row.message_key }]);
  };
});

function call(payload, secret = key) {
  return POST(new Request("https://alkila.example.invalid/api/integrations/airbnb-mail", {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${secret}` },
    body: JSON.stringify(payload),
  }));
}

test("confirmation selects the nightly subtotal and separates dates and listing", () => {
  const result = processAirbnbMail(input);
  assert.equal(result.status, "parsed");
  assert.equal(result.propertySlug, "finca-anapoima-22-personas");
  assert.equal(result.confirmationCode, confirmationCode);
  assert.equal(result.nightlySubtotalCop, 1000000);
  assert.equal(result.arrival, "2026-11-27");
  assert.equal(result.departure, "2026-11-29");
  assert.equal(result.guests, 7);
});

test("second listing, explicit cross-year dates and Colombian number format", () => {
  const result = processAirbnbMail({ ...input, text: input.text
    .replace("Descanso total en el mejor clima de Colombia", "Los Cucús 2")
    .replace("/32492341", "/1141337700316872045")
    .replace("vie, 27 nov          dom, 29 nov", "jue, 31 dic 2026          sáb, 2 ene 2027")
    .replace("$1,000,000.00", "$1.000.000,50") });
  assert.equal(result.propertySlug, "casa-campestre-anapoima-16-personas");
  assert.equal(result.departure, "2027-01-02");
  assert.equal(result.nightlySubtotalCop, 1000000.5);
});

test("changes remain pending when the message only links to the itinerary", () => {
  const result = processAirbnbMail({ ...input, subject: "Reservación actualizada",
    text: `Los Cucús 2\nConsulta el itinerario en https://www.airbnb.com.co/hosting/reservations/details/${confirmationCode}` });
  assert.equal(result.kind, "updated");
  assert.equal(result.confirmationCode, confirmationCode);
  assert.equal(result.status, "review");
  assert.equal(result.arrival, null);
  assert.equal(result.nightlySubtotalCop, null);
});

test("cancellation takes the reservation code from the subject and has no price", () => {
  const result = processAirbnbMail({ ...input, subject: `Cancelada: reservación ${confirmationCode} del 15–17 de ene`,
    text: "Los Cucús\n˙ Reservación cancelada" });
  assert.equal(result.kind, "cancelled");
  assert.equal(result.status, "parsed");
  assert.equal(result.confirmationCode, confirmationCode);
  assert.equal(result.nightlySubtotalCop, null);
});

test("unknown listings, numbers and arrival formats remain for review", () => {
  const body = { ...input, text: input.text.replace("/32492341", "/12345")
    .replace("vie, 27 nov", "mié, 27 nov").replace("TOTAL (COP)", "TOTAL (USD)") };
  const result = processAirbnbMail(body);
  assert.equal(result.status, "review");
  assert.equal(result.propertySlug, null);
  assert.equal(result.arrival, null);
  assert.equal(result.nightlySubtotalCop, null);
});

test("requires authenticated ingress and drops reminders and other recipients", async () => {
  assert.equal((await call(input, "invalid")).status, 401);
  assert.equal((await (await call({ ...input, subject: "Recordatorio de reservación" })).json()).status, "ignored");
  assert.equal((await (await call({ ...input, from: "express@airbnb.com" })).json()).status, "ignored");
  assert.equal((await (await call({ ...input, to: "otro@example.invalid" })).json()).status, "ignored");
  assert.equal(rows.size, 0);
});

test("persists only extracted data, rejects duplicate mail and never calls TRA", async () => {
  const first = await (await call(input)).json();
  const repeated = await (await call(input)).json();
  assert.deepEqual(first, { status: "parsed", kind: "confirmed", traRequests: 0 });
  assert.deepEqual(repeated, { status: "duplicate", kind: "confirmed", traRequests: 0 });
  assert.equal(rows.size, 1);
  assert.ok(!JSON.stringify([...rows.values()]).includes("huésped ficticio"));
});

const { mailboxConfig, syncAirbnbMailbox } = require("../lib/airbnb-mail/graph.ts");
const { GET: syncRoute } = require("../app/api/integrations/airbnb-mail/sync/route.ts");

const graphSettings = {
  ALKILA_GRAPH_TENANT_ID: "00000000-0000-0000-0000-000000000001",
  ALKILA_GRAPH_CLIENT_ID: "00000000-0000-0000-0000-000000000002",
  ALKILA_GRAPH_CLIENT_SECRET: "synthetic-secret-never-sent",
  ALKILA_AIRBNB_MAIL_START_AT: "2026-11-25T00:00:00Z",
};
const now = new Date("2026-11-27T04:00:00Z");
const graphMailbox = "/v1.0/users/reservas@alkila.co";
const sourceAddress = { emailAddress: { address: "automated@airbnb.com" } };
const bookingCard = { id: "mock-confirmation", subject: input.subject, from: sourceAddress,
  receivedDateTime: input.receivedAt };

function graphMock(pages, messages, checkCredentials = () => {}) {
  const save = global.fetch;
  const activity = [];
  global.fetch = async (address, options) => {
    const url = new URL(address);
    activity.push({ host: url.hostname, path: decodeURIComponent(url.pathname) });
    if (url.hostname === "login.microsoftonline.com") {
      assert.equal(url.pathname, "/" + graphSettings.ALKILA_GRAPH_TENANT_ID + "/oauth2/v2.0/token");
      assert.equal(options.method, "POST");
      assert.equal(options.body.get("grant_type"), "client_credentials");
      checkCredentials(options.body);
      return Response.json({ access_token: "mock-access-token", token_type: "Bearer" });
    }
    if (url.hostname === "graph.microsoft.com") {
      assert.equal(options.headers.Authorization, "Bearer mock-access-token");
      assert.equal(options.headers.Prefer, 'outlook.body-content-type="text"');
      const path = decodeURIComponent(url.pathname);
      if (path === graphMailbox + "/mailFolders/inbox/messages") {
        assert.equal(url.searchParams.get("$select"), "id,subject,from,receivedDateTime");
        return Response.json(pages[url.searchParams.get("$skiptoken") || "initial"]);
      }
      assert.ok(path.startsWith(graphMailbox + "/messages/"));
      const message = messages[path.slice((graphMailbox + "/messages/").length)];
      assert.ok(message, "never fetches full content of unselected messages");
      return Response.json(message);
    }
    return save(address, options);
  };
  return activity;
}

test("Vercel production exchanges an assertion for scoped Graph access without a secret", async () => {
  oidcToken = "synthetic-vercel-assertion";
  const activity = graphMock({ initial: { value: [] } }, {}, body => {
    assert.equal(body.get("client_assertion"), oidcToken);
    assert.equal(body.get("client_assertion_type"), "urn:ietf:params:oauth:client-assertion-type:jwt-bearer");
    assert.equal(body.has("client_secret"), false);
  });
  assert.equal(mailboxConfig({ ...graphSettings, VERCEL_ENV: "preview" }), null);
  const config = mailboxConfig({ ...graphSettings, VERCEL_ENV: "production" });
  assert.equal((await syncAirbnbMailbox(config, now)).traRequests, 0);
  assert.equal(activity.length, 2);
  assert.equal(rows.size, 0);
});

test("Graph can ingest both houses, skip unrelated mail and replay without writing twice", async () => {
  const updated = { ...bookingCard, id: "mock-update", subject: "Reservación actualizada" };
  const activity = graphMock({
    initial: { value: [
      bookingCard, { ...bookingCard, id: "ignored", from: { emailAddress: { address: "otro@example.invalid" } } },
      { ...bookingCard, id: "old", receivedDateTime: "2026-11-15T00:00:00Z" },
    ], "@odata.nextLink": "https://graph.microsoft.com/v1.0/users/reservas%40alkila.co/mailFolders/inbox/messages?$select=id,subject,from,receivedDateTime&$skiptoken=next" },
    next: { value: [updated] },
  }, {
    "mock-confirmation": { internetMessageId: input.messageId, body: { contentType: "text", content: input.text } },
    "mock-update": { internetMessageId: "<synthetic-update@example.invalid>", body: { contentType: "text",
      content: "Los Cucús 2\nhttps://www.airbnb.com.co/hosting/reservations/details/HMTEST0002" } },
  });
  const config = mailboxConfig(graphSettings);
  const first = await syncAirbnbMailbox(config, now);
  assert.deepEqual({ ...first, since: undefined },
    { accepted: 1, review: 1, duplicate: 0, ignored: 2, traRequests: 0, scanComplete: true, since: undefined });
  assert.equal((await syncAirbnbMailbox(config, now)).duplicate, 2);
  assert.equal(rows.size, 2);
  assert.deepEqual([...rows.values()].map(row => row.details.propertySlug), [
    "finca-anapoima-22-personas", "casa-campestre-anapoima-16-personas",
  ]);
  assert.ok(activity.every(event => ["login.microsoftonline.com", "graph.microsoft.com", "db.example.invalid"].includes(event.host)));
  assert.ok(!JSON.stringify([...rows.values()]).includes("huésped ficticio"));
});

test("Graph rejects links to an attacker or another mailbox before sending a token", async () => {
  for (const next of [
    "https://attacker.example.invalid/v1.0/",
    "https://graph.microsoft.com/v1.0/users/another@example.invalid/mailFolders/inbox/messages",
  ]) {
    const activity = graphMock({ initial: { value: [], "@odata.nextLink": next } }, {});
    await assert.rejects(() => syncAirbnbMailbox(mailboxConfig(graphSettings), now), /destino/);
    assert.equal(activity.length, 2);
  }
});

test("scheduled endpoint stays closed without a secret and scoped Graph configuration", async () => {
  const query = (secret) => new Request("https://alkila.example.invalid/api/integrations/airbnb-mail/sync", {
    headers: secret ? { authorization: "Bearer " + secret } : {},
  });
  delete process.env.CRON_SECRET;
  assert.equal((await syncRoute(query())).status, 503);
  process.env.CRON_SECRET = "cron-secret-for-tests-only";
  assert.equal((await syncRoute(query("wrong-secret"))).status, 401);
  assert.equal((await syncRoute(query(process.env.CRON_SECRET))).status, 503);
});
