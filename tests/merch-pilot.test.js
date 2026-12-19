import test from "node:test";
import assert from "node:assert/strict";
import { grantPilot, pilotAllowed } from "../server/merch-pilot.js";

test("operator checkout requires a valid host-bound pilot cookie", () => {
  const env = {
    MERCH_PILOT_ONLY: "true",
    MERCH_RATE_SECRET: "fixture-only",
    STORE_ORIGIN: "https://shop.example.com",
  };
  let header;
  const res = { setHeader(name, value) {
    assert.equal(name, "Set-Cookie");
    header = value;
  } };
  assert.equal(pilotAllowed({ headers: {} }, env), false);
  assert.equal(grantPilot(res, env), true);
  assert.match(header, /HttpOnly; Secure; SameSite=Strict/);
  const cookie = header.split(";")[0];
  assert.equal(pilotAllowed({ headers: { cookie } }, env), true);
  assert.equal(pilotAllowed({ headers: { cookie } }, { ...env, STORE_ORIGIN: "https://elsewhere.example.com" }), false);
  assert.equal(pilotAllowed({ headers: {} }, { ...env, MERCH_PILOT_ONLY: "false" }), true);
});
