import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  validSignature,
  checkoutEnabled,
  checkoutReadiness,
  validateOrder,
  paymentMatches,
  emailText,
} from "../server/merch-core.js";
const payload = "order_1|pay_1";
test("HMAC accepts authentic signatures; rejects tampering, malformed and missing secrets", () => {
  const signature = createHmac("sha256", "secret")
    .update(payload)
    .digest("hex");
  assert.equal(validSignature(payload, signature, "secret"), true);
  for (const value of ["", "invalid", "a".repeat(64)])
    assert.equal(validSignature(payload, value, "secret"), false);
  assert.equal(validSignature(payload + "x", signature, "secret"), false);
  assert.equal(validSignature(payload, signature, ""), false);
});
const env = {
  MERCH_CHECKOUT_ENABLED: "true",
  MERCH_PREVIEW_ONLY: "false",
  RAZORPAY_MODE: "test",
  RAZORPAY_KEY_ID: "rzp_test_example",
  RAZORPAY_KEY_SECRET: "secret",
  RAZORPAY_WEBHOOK_SECRET: "secret",
  SUPABASE_URL: "url",
  SUPABASE_SERVICE_ROLE_KEY: "secret",
  STORE_ORIGIN: "https://example.com",
  MERCH_RATE_SECRET: "secret",
  CRON_SECRET: "secret",
  RESEND_API_KEY: "secret",
  MERCH_FROM_EMAIL: "from",
  MERCH_OWNER_EMAIL: "owner",
};
test("checkout fails closed; live mode requires approval, matching keys and approved PINs", () => {
  assert.equal(checkoutEnabled({}), false);
  assert.equal(checkoutEnabled(env), true);
  assert.equal(
    checkoutEnabled({ ...env, MERCH_PREVIEW_ONLY: undefined }),
    false,
  );
  assert.equal(checkoutEnabled({ ...env, MERCH_PREVIEW_ONLY: "true" }), false);
  const live = {
    ...env,
    RAZORPAY_MODE: "live",
    RAZORPAY_KEY_ID: "rzp_live_example",
  };
  assert.equal(checkoutEnabled(live), false);
  assert.equal(checkoutReadiness(live).configured, true);
  assert.equal(checkoutReadiness(live).approvalsRecorded, false);
  const approved = {
    ...live,
    MERCH_PROVIDER_APPROVED: "true",
    MERCH_LEGAL_APPROVED: "true",
    MERCH_HOSTING_APPROVED: "true",
  };
  assert.equal(checkoutEnabled(approved), false);
  assert.equal(checkoutEnabled({ ...approved, MERCH_SERVICEABLE_PINS: "all" }), false);
  assert.equal(checkoutEnabled({ ...approved, MERCH_SERVICEABLE_PINS: "440001, 440002" }), true);
  assert.equal(checkoutEnabled({ ...env, RAZORPAY_MODE: "live" }), false);
});
const body = {
  id: "11111111-1111-4111-8111-111111111111",
  token: "11111111-1111-4111-8111-111111111111".repeat(2),
  customer: {
    name: "Buyer",
    email: "buyer@example.com",
    phone: "9876543210",
    address1: "1 Main Street",
    address2: "",
    city: "Nagpur",
    state: "Maharashtra",
    pin: "440001",
  },
  items: [{ variant: "tee-S", quantity: 1, price: 1 }],
};
test("validates shipping and quantities; strips client prices and extra customer data", () => {
  assert.deepEqual(validateOrder(body).items, [
    { variant: "tee-S", quantity: 1 },
  ]);
  for (const quantity of [-1, 0, 1.1, 11, "1"])
    assert.throws(() =>
      validateOrder({ ...body, items: [{ variant: "tee-S", quantity }] }),
    );
  for (const pin of ["000000", "44000", "abcdef"])
    assert.throws(() =>
      validateOrder({ ...body, customer: { ...body.customer, pin } }),
    );
  assert.throws(() =>
    validateOrder({ ...body, items: [...body.items, ...body.items] }),
  );
});
test("only exact captured payment can confirm an order", () => {
  const order = { razorpay_order_id: "order_1", total: 100 };
  const payment = {
    status: "captured",
    order_id: "order_1",
    amount: 100,
    currency: "INR",
  };
  assert.equal(paymentMatches(order, payment), true);
  for (const changed of [
    { status: "authorized" },
    { order_id: "order_2" },
    { amount: 1 },
    { currency: "USD" },
  ])
    assert.equal(paymentMatches(order, { ...payment, ...changed }), false);
});
test("late unallocated payment email never falsely confirms fulfilment", () => {
  const order = {
    status: "paid_review",
    number: 1,
    items: [],
    shipping: 0,
    total: 100,
    customer: { email: "a@example.com" },
  };
  assert.match(emailText(order, "customer"), /review/);
  assert.doesNotMatch(emailText(order, "customer"), /Order confirmed/);
  assert.match(emailText(order, "owner"), /DO NOT SHIP/);
});

test("Vercel deployment scope prevents mixing test and live checkout", () => {
  assert.equal(checkoutEnabled({ ...env, VERCEL_ENV: "production" }), false);
  assert.equal(checkoutEnabled({ ...env, VERCEL_ENV: "preview" }), true);
  assert.equal(
    checkoutEnabled({
      ...env,
      VERCEL_ENV: "preview",
      RAZORPAY_MODE: "live",
      RAZORPAY_KEY_ID: "rzp_live_example",
      MERCH_PROVIDER_APPROVED: "true",
      MERCH_LEGAL_APPROVED: "true",
      MERCH_HOSTING_APPROVED: "true",
    }),
    false,
  );
});
test("shipment and refund notices include their respective references", () => {
  assert.match(
    emailText(
      { number: 1, courier: "Test", tracking: "SHIP-1" },
      "customer",
      "shipped",
    ),
    /SHIP-1/,
  );
  assert.match(
    emailText({ number: 1, refund_reference: "REF-1" }, "customer", "refunded"),
    /REF-1/,
  );
});
