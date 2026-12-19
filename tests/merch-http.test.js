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
  assert.equal(response.code, 404);
  globalThis.__merchTestDb = {
    from() {
      throw new Error("database_error service_role");
    },
  };
  const unavailable = await request("status", {
    body: { id: "11111111-1111-4111-8111-111111111111", token: "a".repeat(72) },
    headers: { origin: process.env.STORE_ORIGIN },
  });
  assert.equal(unavailable.code, 503);
  assert.doesNotMatch(
    JSON.stringify(unavailable.body),
    /service_role|database_error/,
  );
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
    ["S", "M", "L", "XL", "2XL"],
  );
  assert.ok(
    catalog.body.products[0].variants.every(
      (variant) => variant.price === null && variant.available === null,
    ),
  );
  assert.equal(
    catalog.body.products.find((product) => product.id === "cap").status,
    "coming_soon",
  );
  const created = await request("create", {
    headers: { origin: process.env.STORE_ORIGIN },
    body: {},
  });
  assert.equal(created.code, 503);
  assert.equal(created.body.error, "Checkout is not enabled.");
});

test("signed captures are durably queued before acknowledgement", async () => {
  process.env.RAZORPAY_WEBHOOK_SECRET = "test-only";
  process.env.SUPABASE_URL = "https://configured.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture";
  const raw = JSON.stringify({
    event: "payment.captured",
    payload: {
      payment: { entity: { id: "pay_test", order_id: "order_test" } },
    },
  });
  const headers = {
    "x-razorpay-signature": createHmac("sha256", "test-only")
      .update(raw)
      .digest("hex"),
  };
  const payments = new Set();
  globalThis.__merchTestDb = {
    from(table) {
      assert.equal(table, "merch_captures");
      return {
        upsert(row, options) {
          assert.equal(options.ignoreDuplicates, true);
          payments.add(row.payment_id);
          return { error: null };
        },
      };
    },
  };
  for (let attempt = 0; attempt < 2; attempt++)
    assert.equal((await request("webhook", { raw, headers })).code, 200);
  assert.equal(payments.size, 1);
  globalThis.__merchTestDb = {
    from: () => ({ upsert: () => ({ error: new Error("offline") }) }),
  };
  assert.equal((await request("webhook", { raw, headers })).code, 503);
});

test("jobs verify queued captures before deleting them and deliver shipment email", async () => {
  process.env.CRON_SECRET = "scheduler-fixture";
  process.env.RESEND_API_KEY = "fixture";
  process.env.MERCH_FROM_EMAIL = "test@example.com";
  process.env.MERCH_OWNER_EMAIL = "owner@example.com";
  const operations = [];
  const payment = {
    id: "pay_test",
    order_id: "order_test",
    status: "captured",
    amount: 129800,
    currency: "INR",
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (url.includes("resend.com")) {
      assert.match(JSON.parse(options.body).text, /TRACK-1/);
      operations.push("email");
    }
    return { ok: true, json: async () => payment };
  };
  globalThis.__merchTestDb = {
    from(table) {
      const builder = {
        select() {
          return this;
        },
        in() {
          return this;
        },
        not() {
          return this;
        },
        gte() {
          return this;
        },
        order() {
          return this;
        },
        eq() {
          return this;
        },
        update() {
          return this;
        },
        delete() {
          operations.push("delete");
          return this;
        },
        limit() {
          return {
            data:
              table === "merch_captures"
                ? [{ payment_id: "pay_test", provider_order: "order_test" }]
                : [],
          };
        },
        maybeSingle() {
          return { data: { razorpay_order_id: "order_test", total: 129800 } };
        },
      };
      return builder;
    },
    rpc(name) {
      if (name === "merch_confirm") operations.push("confirmed");
      if (name === "merch_claim_email")
        return {
          data: [
            {
              id: 1,
              event: "shipped",
              audience: "customer",
              payload: {
                number: 10,
                customer: { email: "test@example.com" },
                courier: "Test",
                tracking: "TRACK-1",
              },
            },
          ],
        };
      return { data: null };
    },
  };
  try {
    const response = await request("jobs", {
      method: "GET",
      headers: { authorization: "Bearer scheduler-fixture" },
    });
    assert.equal(response.code, 200);
    assert.deepEqual(operations, ["confirmed", "delete", "email"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("checkout sends only an authoritative integer total of at least 100 paise", async () => {
  const origin = "http://127.0.0.1:5188";
  Object.assign(process.env, {
    VERCEL_ENV: "development",
    MERCH_PREVIEW_ONLY: "false",
    MERCH_CHECKOUT_ENABLED: "true",
    STORE_ORIGIN: origin,
    RAZORPAY_MODE: "test",
    RAZORPAY_KEY_ID: "rzp_test_fixture",
    RAZORPAY_KEY_SECRET: "fixture",
    RAZORPAY_WEBHOOK_SECRET: "fixture",
    MERCH_RATE_SECRET: "fixture",
  });
  const id = "11111111-1111-4111-8111-111111111111";
  let total = 129800;
  const released = [];
  const created = [];
  globalThis.__merchTestDb = {
    rpc(name, args) {
      if (["merch_reserve", "merch_reserve_discount"].includes(name)) {
        assert.deepEqual(args.p_items, [{ variant: "tee-S", quantity: 1 }]);
        if (name === "merch_reserve_discount")
          assert.equal(args.p_code, "DROP001");
        return {
          data: { id, total, status: "reserved", expires_at: "2099-01-01" },
        };
      }
      if (name === "merch_release") released.push(args.p_id);
      return { data: true };
    },
    from() {
      return { update: () => ({ eq: () => ({}) }) };
    },
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.razorpay.com/v1/orders");
    created.push(JSON.parse(options.body));
    return { ok: true, json: async () => ({ id: "order_fixture" }) };
  };
  const send = (quotedTotal, promoCode) =>
    request("create", {
      headers: { origin },
      body: {
        id,
        token: id.repeat(2),
        quotedTotal,
        promoCode,
        customer: {
          name: "Buyer",
          email: "buyer@example.com",
          phone: "9876543210",
          address1: "1 Main Street",
          city: "Nagpur",
          state: "Maharashtra",
          pin: "440001",
        },
        items: [{ variant: "tee-S", quantity: 1, price: 1 }],
      },
    });
  try {
    assert.equal((await send(100)).code, 409);
    for (const invalid of [99, 100.5]) {
      total = invalid;
      assert.equal((await send(invalid)).code, 409);
    }
    assert.deepEqual(released, [id, id, id]);
    assert.equal(created.length, 0);
    total = 129800;
    assert.equal((await send(total)).code, 200);
    assert.equal(created[0].amount, total);
    assert.equal(created[0].currency, "INR");
    total = 117810;
    assert.equal((await send(129800, "DROP001")).code, 409);
    assert.equal(created.length, 1);
    assert.equal((await send(total, "drop001")).code, 200);
    assert.equal(created[1].amount, total);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test(
  "verified checkout responds before sending its confirmations and claims each email once",
  { timeout: 2000 },
  async () => {
    process.env.STORE_ORIGIN = "http://127.0.0.1:5188";
    process.env.SUPABASE_URL = "https://test.invalid";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture";
    process.env.RAZORPAY_KEY_SECRET = "fixture-signing";

    process.env.RESEND_API_KEY = "fixture";
    process.env.MERCH_FROM_EMAIL = "sender@example.com";
    process.env.MERCH_OWNER_EMAIL = "owner@example.com";
    const id = "11111111-1111-4111-8111-111111111111";
    const body = {
      id,
      token: id.repeat(2),
      razorpay_order_id: "order_fixture",
      razorpay_payment_id: "pay_fixture",
      razorpay_signature: createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update("order_fixture|pay_fixture")
        .digest("hex"),
    };
    const order = {
      id,
      number: 12,
      total: 500,
      status: "paid",
      razorpay_order_id: "order_fixture",
    };
    const rows = ["owner", "customer"].map((audience, index) => ({
      id: index + 1,
      order_id: id,
      attempts: 0,
      audience,
      event: "capture",
      payload: {
        ...order,
        customer: { email: "buyer@example.com" },
        items: [],
      },
    }));
    const sent = [],
      claimed = new Set();
    let release, began;
    const provider = new Promise((resolve) => {
      release = resolve;
    });
    const started = new Promise((resolve) => {
      began = resolve;
    });
    globalThis.__merchTestDb = {
      rpc: async () => ({ data: order }),
      from(table) {
        let values, rowId;
        const builder = {
          select() {
            return this;
          },
          eq(key, value) {
            if (key === "id") rowId = value;
            return this;
          },
          is() {
            return this;
          },
          lt() {
            return this;
          },
          gt() {
            return this;
          },
          or() {
            return this;
          },
          update(update) {
            values = update;
            return this;
          },
          async maybeSingle() {
            if (table === "merch_orders") return { data: order };
            if (claimed.has(rowId)) return { data: null };
            claimed.add(rowId);
            return { data: rows.find((row) => row.id === rowId) };
          },
          then(resolve) {
            return Promise.resolve(resolve({ data: values ? null : rows }));
          },
        };
        return builder;
      },
    };
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, options) => {
      if (url.includes("razorpay.com"))
        return {
          ok: true,
          json: async () => ({
            id: "pay_fixture",
            order_id: "order_fixture",
            status: "captured",
            amount: 500,
            currency: "INR",
          }),
        };
      sent.push(options.headers["Idempotency-Key"]);
      if (sent.length === 2) began();
      await provider;
      return { ok: false };
    };
    try {
      const verify = () =>
        request("verify", {
          body,
          headers: { origin: process.env.STORE_ORIGIN },
        });
      const response = await verify();
      assert.equal(response.body.status, "paid");
      await started;
      assert.deepEqual(sent.sort(), ["merch-1", "merch-2"]);
      assert.equal((await verify()).code, 200);
      assert.equal(sent.length, 2);
      release();
    } finally {
      release();
      globalThis.fetch = originalFetch;
    }
  },
);

test("merch admin authorizes both confirmed operators and rejects other mutations", async () => {
  const actor = "11111111-1111-4111-8111-111111111111";
  const studio = "22222222-2222-4222-8222-222222222222";
  process.env.MERCH_ADMIN_USER_IDS = actor + ", " + studio;
  process.env.SUPABASE_URL = "https://test.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture";
  process.env.STORE_ORIGIN = "http://127.0.0.1:5188";
  const calls = [];
  globalThis.__merchTestDb = {
    auth: {
      async getUser(token) {
        return {
          data: {
            user: {
              id: token === "owner" ? actor : token === "other" ? "other" : studio,
              email_confirmed_at: token === "unconfirmed" ? null : "confirmed",
            },
          },
        };
      },
    },
    async rpc(name, args) {
      calls.push([name, args]);
      return { data: null };
    },
  };
  const change = {
    kind: "settings",
    target: "store",
    revision: 0,
    data: { shipping: 9900, enabled: false },
  };
  const origin = process.env.STORE_ORIGIN;
  assert.equal(
    (await request("admin", { body: change, headers: { origin } })).code,
    401,
  );
  assert.equal(
    (
      await request("admin", {
        body: change,
        headers: { origin, authorization: "Bearer other" },
      })
    ).code,
    403,
  );
  assert.equal(
    (
      await request("admin", {
        body: change,
        headers: {
          origin: "https://elsewhere.invalid",
          authorization: "Bearer owner",
        },
      })
    ).code,
    403,
  );
  assert.equal(calls.length, 0);
  assert.equal(
    (await request("admin", {
      body: change,
      headers: { origin, authorization: "Bearer unconfirmed" },
    })).code,
    403,
  );
  assert.equal(
    (
      await request("admin", {
        body: change,
        headers: { origin, authorization: "Bearer owner" },
      })
    ).code,
    200,
  );
  assert.equal(calls[0][0], "merch_admin_write");
  assert.equal(calls[0][1].p_actor, actor);
  assert.equal(
    (await request("admin", {
      body: change,
      headers: { origin, authorization: "Bearer studio" },
    })).code,
    200,
  );
  assert.equal(calls[1][1].p_actor, studio);
});
