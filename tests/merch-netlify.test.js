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

test("Netlify production merch requires the published canonical deploy and production credentials", async (t) => {
  const values = {
    MERCH_NETLIFY_TARGET: "production",
    SUPABASE_URL: "https://txmyluhhiwphbkijshko.supabase.co",
    STORE_ORIGIN: "https://www.badatgames.net",
    RAZORPAY_MODE: "live",
    RAZORPAY_KEY_ID: "rzp_live_fixture",
    MERCH_PREVIEW_ONLY: "true",
    MERCH_CHECKOUT_ENABLED: "false",
  };
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, values);

  const published = { context: "production", published: true };
  const catalog = (hostname, deploy) =>
    merch(new Request("https://" + hostname + "/api/merch?action=catalog"), { deploy });
  assert.equal((await catalog("badatgames.netlify.app", published)).status, 403);
  assert.equal((await catalog("badatgames.net", published)).status, 403);
  assert.equal((await catalog("www.badatgames.net", { ...published, published: false })).status, 403);
  assert.equal((await catalog("www.badatgames.net", { ...published, context: "deploy-preview" })).status, 403);
  assert.equal((await catalog("www.badatgames.net")).status, 403);
  const closed = await catalog("www.badatgames.net", published);
  assert.equal(closed.status, 200);
  assert.equal((await closed.json()).enabled, false);

  process.env.SUPABASE_URL = "https://spzvqoauovxkjmtpqklh.supabase.co";
  assert.equal((await catalog("www.badatgames.net", published)).status, 503);
  process.env.SUPABASE_URL = values.SUPABASE_URL;
  process.env.RAZORPAY_KEY_ID = "rzp_test_fixture";
  assert.equal((await catalog("www.badatgames.net", published)).status, 503);
});
