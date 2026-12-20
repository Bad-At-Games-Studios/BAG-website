import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import merch from "../netlify/functions/merch.js";

const origin = "https://badatgames.netlify.app";
const webhookSecret = "local-test-webhook-secret";

function request(path, options) {
  return merch(new Request(origin + path, options), {
    ip: "192.0.2.1",
    waitUntil() {
      assert.fail("Closed-store checks should not schedule work");
    },
  });
}

test("Netlify routes the closed catalog, preserves API errors, and verifies raw webhook bytes", async (t) => {
  const values = {
    SUPABASE_URL: "https://spzvqoauovxkjmtpqklh.supabase.co",
    MERCH_CHECKOUT_ENABLED: "false",
    MERCH_PREVIEW_ONLY: "true",
    RAZORPAY_MODE: "test",
    RAZORPAY_KEY_ID: "rzp_test_fixture",
    RAZORPAY_WEBHOOK_SECRET: webhookSecret,
    STORE_ORIGIN: origin,
  };
  const original = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, values);

  const catalog = await request("/api/merch?action=catalog");
  assert.equal(catalog.status, 200);
  assert.equal(catalog.headers.get("cache-control"), "no-store");
  assert.equal((await catalog.json()).enabled, false);
  assert.equal((await request("/api/unknown")).status, 404);
  assert.equal((await request("/api/merch?action=jobs")).status, 401);

  const create = await request("/api/merch?action=create", {
    method: "POST",
    headers: { origin },
    body: "{}",
  });
  assert.equal(create.status, 503);

  const raw = '{ "event": "payment.failed", "fixture": "₹" }';
  const signature = createHmac("sha256", webhookSecret).update(raw).digest("hex");
  const webhook = (body) => request("/api/merch?action=webhook", {
    method: "POST",
    headers: { "x-razorpay-signature": signature },
    body,
  });
  assert.equal((await webhook(raw)).status, 200);
  assert.equal((await webhook(raw + "\n")).status, 401);

  process.env.SUPABASE_URL = "https://txmyluhhiwphbkijshko.supabase.co";
  assert.equal((await request("/api/merch?action=jobs")).status, 503);
  process.env.SUPABASE_URL = values.SUPABASE_URL;
  process.env.RAZORPAY_MODE = "live";
  assert.equal((await request("/api/merch?action=catalog")).status, 503);
});
