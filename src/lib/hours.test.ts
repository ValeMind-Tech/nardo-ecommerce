import { test } from "node:test";
import assert from "node:assert/strict";
import { storeStatus } from "./hours.ts";

// Datas em UTC; São Paulo é UTC-3 sem horário de verão.
const at = (iso: string) => storeStatus(new Date(iso));

test("weekday hours: open 8h to 17h in Aparecida", () => {
  assert.equal(at("2026-12-07T10:59:00Z").open, false, "segunda 7h59");
  assert.equal(at("2026-12-07T11:00:00Z").label, "Aberta agora · fecha às 17h", "segunda 8h");
  assert.equal(at("2026-12-07T19:59:00Z").open, true, "segunda 16h59");
  assert.equal(at("2026-12-07T20:00:00Z").label, "Fechada · abre amanhã às 8h", "segunda 17h");
});

test("sunday closes at 14h", () => {
  assert.equal(at("2026-12-06T16:30:00Z").label, "Aberta agora · fecha às 14h", "domingo 13h30");
  assert.equal(at("2026-12-06T17:00:00Z").label, "Fechada · abre amanhã às 8h", "domingo 14h");
});

test("before opening says today", () => {
  assert.equal(at("2026-12-08T09:00:00Z").label, "Fechada · abre hoje às 8h", "terça 6h");
});

test("result does not depend on the device time zone", () => {
  assert.equal(at("2026-12-07T02:00:00Z").label, "Fechada · abre amanhã às 8h", "domingo 23h em SP, já segunda 2h em UTC");
});
