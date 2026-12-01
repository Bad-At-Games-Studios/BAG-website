import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { registerHooks } from "node:module";
import { createHmac } from "node:crypto";
// Isolate HTTP tests from the installed SDK and all external services.
registerHooks({
  resolve(specifier, context, next) {
    return specifier === "@supabase/supabase-js"
      ? { url: "mock:supabase", shortCircuit: true }
      : next(specifier, context);
  },
  load(url, context, next) {
    return url === "mock:supabase"
      ? {
          format: "module",
          source: "export const createClient = () => globalThis.__merchTestDb;",
          shortCircuit: true,
        }
      : next(url, context);
  },
});
const { default: handler } = await import("../api/merch.js");
async function request(
  action,
  { method = "POST", body = {}, headers = {}, raw } = {},
) {
  const req = Readable.from([Buffer.from(raw ?? JSON.stringify(body))]);
  req.url = `/api/merch?action=${action}`;
  req.method = method;
  req.headers = headers;
  const res = {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.code = code;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
  };
  await handler(req, res);
  return res;
}
test("HTTP: unconfigured catalog remains available and checkout fails closed", async () => {
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const response = await request("catalog", { method: "GET" });
  assert.equal(response.code, 200);
  assert.equal(response.body.enabled, false);
  assert.equal(response.body.products.length, 2);
  assert.equal(response.body.products[0].variants[0].price, null);
});
test("HTTP: browser requests from another origin and unsigned webhooks are rejected", async () => {
  process.env.STORE_ORIGIN = "https://badatgames.net";
  process.env.RAZORPAY_WEBHOOK_SECRET = "secret";
  assert.equal(
    (await request("create", { headers: { origin: "https://evil.example" } }))
      .code,
    403,
  );
  assert.equal((await request("webhook")).code, 401);
});
test("HTTP: authentic webhook validates exact bytes and ignores failure events without confirming", async () => {
  process.env.SUPABASE_URL = "https://test.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
  const raw = '{ "event": "payment.failed" }';
  const signature = createHmac("sha256", "secret").update(raw).digest("hex");
  globalThis.__merchTestDb = {
    rpc() {
      throw new Error("must not confirm failure");
    },
  };
  assert.equal(
    (
      await request("webhook", {
        raw,
        headers: { "x-razorpay-signature": signature },
      })
    ).code,
    200,
  );
  assert.equal(
    (
      await request("webhook", {
        raw: raw + " ",
        headers: { "x-razorpay-signature": signature },
      })
    ).code,
    401,
  );
});
test("HTTP: jobs cannot run without scheduler authentication; API errors contain no internals", async () => {
  delete process.env.CRON_SECRET;
  assert.equal((await request("jobs", { method: "GET" })).code, 401);
  const response = await request("status", {
    body: { id: "wrong" },
    headers: { origin: process.env.STORE_ORIGIN },
  });
  assert.equal(response.code, 503);
  assert.doesNotMatch(
    JSON.stringify(response.body),
    /service_role|customer|database_error/,
  );
});
test("HTTP: verified capture confirms; mismatched amount and forged callbacks never confirm", async () => {
  process.env.STORE_ORIGIN = "https://badatgames.net";
  process.env.RAZORPAY_KEY_ID = "rzp_test_example";
  process.env.RAZORPAY_KEY_SECRET = "server-secret";
  delete process.env.RESEND_API_KEY;
  const id = "11111111-1111-4111-8111-111111111111",
    token = id.repeat(2);
  const order = {
    id,
    number: 7,
    total: 500,
    razorpay_order_id: "order_example",
    status: "reserved",
    fulfilment: "Pending",
    tracking: null,
  };
  let confirmations = 0;
  globalThis.__merchTestDb = {
    from() {
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        async maybeSingle() {
          return { data: order, error: null };
        },
      };
    },
    async rpc(name, args) {
      if (name === "merch_confirm") {
        confirmations++;
        assert.equal(args.p_amount, 500);
        return { data: { ...order, status: "paid" }, error: null };
      }
      return { data: null, error: null };
    },
  };
  const originalFetch = globalThis.fetch;
  const callback = {
    id,
    token,
    razorpay_order_id: "order_example",
    razorpay_payment_id: "pay_example",
    razorpay_signature: createHmac("sha256", "server-secret")
      .update("order_example|pay_example")
      .digest("hex"),
  };
  try {
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({
        id: "pay_example",
        order_id: "order_example",
        status: "captured",
        amount: 500,
        currency: "INR",
      }),
    });
    const response = await request("verify", {
      body: callback,
      headers: { origin: process.env.STORE_ORIGIN },
    });
    assert.equal(response.code, 200);
    assert.equal(response.body.status, "paid");
    assert.equal(confirmations, 1);
    assert.doesNotMatch(
      JSON.stringify(response.body),
      /server-secret|token|customer/,
    );
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({
        id: "pay_example",
        order_id: "order_example",
        status: "captured",
        amount: 1,
        currency: "INR",
      }),
    });
    assert.equal(
      (
        await request("verify", {
          body: callback,
          headers: { origin: process.env.STORE_ORIGIN },
        })
      ).code,
      503,
    );
    assert.equal(confirmations, 1);
    assert.equal(
      (
        await request("verify", {
          body: { ...callback, razorpay_signature: "a".repeat(64) },
          headers: { origin: process.env.STORE_ORIGIN },
        })
      ).code,
      400,
    );
    assert.equal(confirmations, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
test("HTTP: preview catalog bypasses a configured database and cannot create an order", async () => {
  process.env.MERCH_PREVIEW_ONLY = "true";
  process.env.SUPABASE_URL = "https://configured.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "configured-test-key";
  globalThis.__merchTestDb = {
    rpc() {
      throw new Error("Preview must not touch inventory");
    },
  };
  const catalog = await request("catalog", { method: "GET" });
  assert.equal(catalog.code, 200);
  assert.equal(catalog.body.enabled, false);
  assert.deepEqual(
    catalog.body.products
      .find((product) => product.id === "tee")
      .variants.map((variant) => variant.size),
    ["S", "M", "XL", "2XL"],
  );
  assert.ok(
    catalog.body.products[0].variants.every(
      (variant) => variant.price === null && variant.available === null,
    ),
  );
  assert.equal(
    catalog.body.products.find((product) => product.id === "cap").status,
    "sold_out",
  );
  const created = await request("create", {
    headers: { origin: process.env.STORE_ORIGIN },
    body: {},
  });
  assert.equal(created.code, 503);
  assert.equal(created.body.error, "Checkout is not enabled.");
});
