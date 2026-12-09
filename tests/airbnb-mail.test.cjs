// npm ci && node --test tests/airbnb-mail.test.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const { beforeEach, test } = require("node:test");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const oldLoad = Module._load;
Module._load = function (request, parent, isMain) {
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
