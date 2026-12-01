import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { previewProducts } from "../src/merch/catalog.js";
import {
  hash,
  validSignature,
  checkoutEnabled,
  validateOrder,
  paymentMatches,
  emailText,
} from "../server/merch-core.js";
export const config = { api: { bodyParser: false } };
export const maxDuration = 60;
const env = process.env;
function db() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY)
    throw new Error("not_configured");
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
async function rpc(client, name, args = {}) {
  const { data, error } = await client.rpc(name, args);
  if (error) throw new Error("database_error");
  return data;
}
async function update(client, table, values, id) {
  const { error } = await client.from(table).update(values).eq("id", id);
  if (error) throw new Error("database_error");
}
async function razor(path, body) {
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("payment_provider_error");
  return response.json();
}
async function getOrder(client, id, token) {
  if (
    typeof id !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(id) ||
    typeof token !== "string" ||
    token.length !== 72
  )
    throw new Error("invalid_reference");
  const { data, error } = await client
    .from("merch_orders")
    .select("*")
    .eq("id", id)
    .eq("token_hash", hash(token))
    .maybeSingle();
  if (error) throw new Error("database_error");
  if (!data) throw new Error("invalid_reference");
  return data;
}
async function confirm(client, order, payment) {
  if (!paymentMatches(order, payment)) throw new Error("payment_not_captured");
  return rpc(client, "merch_confirm", {
    p_razorpay: payment.order_id,
    p_payment: payment.id,
    p_amount: payment.amount,
    p_currency: payment.currency,
  });
}
async function notify(client) {
  if (!env.RESEND_API_KEY || !env.MERCH_FROM_EMAIL || !env.MERCH_OWNER_EMAIL)
    return;
  const jobs = await rpc(client, "merch_claim_email");
  for (const job of jobs) {
    try {
      // Immutable capture snapshot keeps retry payloads stable even after fulfilment edits.
      const order = job.payload;
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `merch-${job.id}`,
        },
        body: JSON.stringify({
          from: env.MERCH_FROM_EMAIL,
          to: [
            job.audience === "owner"
              ? env.MERCH_OWNER_EMAIL
              : order.customer.email,
          ],
          subject: `Bad At Games — BAG-${order.number}${order.status === "paid_review" ? " — review required" : ""}`,
          text: emailText(order, job.audience),
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error("email_provider_error");
      await update(
        client,
        "merch_outbox",
        { sent_at: new Date().toISOString(), lease_until: null },
        job.id,
      );
    } catch {
      /* Durable outbox; lease expires and scheduled job retries. No PII logs. */
    }
  }
}
async function rawBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32768) throw new Error("body_too_large");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
function authorizedJob(header) {
  if (!env.CRON_SECRET || typeof header !== "string") return false;
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  const actual = Buffer.from(header);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const action = new URL(req.url, "https://local.invalid").searchParams.get(
    "action",
  );
  try {
    if (action === "catalog" && req.method === "GET") {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY)
        return res
          .status(200)
          .json({ products: previewProducts, enabled: false, shipping: null });
      const catalog = await rpc(db(), "merch_catalog");
      catalog.enabled = catalog.enabled && checkoutEnabled(env);
      catalog.testMode = env.RAZORPAY_MODE === "test";
      return res.status(200).json(catalog);
    }
    if (action === "jobs" && req.method === "GET") {
      if (!authorizedJob(req.headers.authorization))
        return res.status(401).json({ error: "Unauthorized" });
      const client = db();
      await rpc(client, "merch_expire");
      // Reconcile interrupted browser callbacks and recent expired checkouts.
      const { data: orders, error } = await client
        .from("merch_orders")
        .select("*")
        .in("status", ["reserved", "expired"])
        .not("razorpay_order_id", "is", null)
        .gte("created_at", new Date(Date.now() - 6 * 86400000).toISOString())
        .order("last_checked_at", { ascending: true, nullsFirst: true })
        .limit(3);
      if (error) throw error;
      let failed = 0;
      for (const order of orders) {
        await update(
          client,
          "merch_orders",
          { last_checked_at: new Date().toISOString() },
          order.id,
        );
        if (order.razorpay_order_id.startsWith("creating:")) continue;
        try {
          const payments = await razor(
            `orders/${encodeURIComponent(order.razorpay_order_id)}/payments`,
          );
          const captured = payments.items?.find((p) => p.status === "captured");
          if (captured) await confirm(client, order, captured);
        } catch {
          failed++;
        }
      }
      await notify(client);
      return res
        .status(failed ? 503 : 200)
        .json({ ok: failed === 0, reconciliationFailures: failed });
    }
    if (
      req.method !== "POST" ||
      !["create", "verify", "status", "resume", "webhook"].includes(action)
    )
      return res.status(405).json({ error: "Method not allowed" });
    // Browser endpoints are same-origin only. Webhooks use their own HMAC authentication.
    if (action !== "webhook" && req.headers.origin !== env.STORE_ORIGIN)
      return res.status(403).json({ error: "Origin not allowed" });
    const raw = await rawBody(req);
    if (
      action === "webhook" &&
      !validSignature(
        raw,
        req.headers["x-razorpay-signature"],
        env.RAZORPAY_WEBHOOK_SECRET,
      )
    )
      return res.status(401).json({ error: "Invalid webhook signature" });
    const body = JSON.parse(raw.toString("utf8"));
    const client = db();
    if (action === "webhook") {
      if (!["payment.captured", "order.paid"].includes(body.event))
        return res.status(200).json({ ok: true });
      const entity = body.payload?.payment?.entity;
      if (!entity?.id || !entity?.order_id) throw new Error("invalid_event");
      let { data: order, error } = await client
        .from("merch_orders")
        .select("*")
        .eq("razorpay_order_id", entity.order_id)
        .maybeSingle();
      if (error) throw error;
      if (!order) {
        // Recover a provider order created just before a network/database interruption.
        const remote = await razor(
          `orders/${encodeURIComponent(entity.order_id)}`,
        );
        if (!/^[a-f0-9-]{36}$/i.test(remote.receipt || ""))
          return res.status(200).json({ ok: true });
        const result = await client
          .from("merch_orders")
          .select("*")
          .eq("id", remote.receipt)
          .maybeSingle();
        order = result.data;
        if (
          result.error ||
          !order ||
          order.total !== remote.amount ||
          remote.currency !== "INR" ||
          !order.razorpay_order_id?.startsWith("creating:")
        )
          throw new Error("unknown_order");
        await update(
          client,
          "merch_orders",
          { razorpay_order_id: entity.order_id },
          order.id,
        );
        order.razorpay_order_id = entity.order_id;
      }
      // Fetch authoritative current state, rather than trusting event ordering.
      await confirm(
        client,
        order,
        await razor(`payments/${encodeURIComponent(entity.id)}`),
      );
      await notify(client);
      return res.status(200).json({ ok: true });
    }
    if (action === "create") {
      if (!checkoutEnabled(env))
        return res.status(503).json({ error: "Checkout is not enabled." });
      let clean;
      try {
        clean = validateOrder(body);
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
      const ip =
        req.headers["x-vercel-forwarded-for"] ||
        req.headers["x-forwarded-for"] ||
        req.socket?.remoteAddress ||
        "unknown";
      const order = await rpc(client, "merch_reserve", {
        p_id: body.id,
        p_token: hash(body.token),
        p_hash: hash(JSON.stringify(clean)),
        p_customer: clean.customer,
        p_items: clean.items,
        p_rate: createHmac("sha256", env.MERCH_RATE_SECRET)
          .update(String(ip))
          .digest("hex"),
      });
      // Client total is only a change detector; the database still sets all prices.
      if (
        !Number.isSafeInteger(body.quotedTotal) ||
        body.quotedTotal !== order.total
      ) {
        await rpc(client, "merch_release", { p_id: order.id });
        return res
          .status(409)
          .json({
            error:
              "Prices changed. Reload the store and review the new total before paying.",
          });
      }
      let razorId = order.razorpay_order_id;
      if (
        !razorId &&
        (await rpc(client, "merch_claim_payment", { p_id: order.id }))
      ) {
        const created = await razor("orders", {
          amount: order.total,
          currency: "INR",
          receipt: order.id,
          notes: { bag_order_id: order.id },
        });
        await update(
          client,
          "merch_orders",
          { razorpay_order_id: created.id },
          order.id,
        );
        razorId = created.id;
      }
      if (
        !razorId ||
        razorId.startsWith("creating:") ||
        order.status !== "reserved" ||
        Date.parse(order.expires_at) <= Date.now()
      )
        return res
          .status(409)
          .json({
            error:
              "Checkout is pending or expired. Check payment status; do not pay again if debited.",
          });
      return res
        .status(200)
        .json({
          key: env.RAZORPAY_KEY_ID,
          razorpayOrderId: razorId,
          total: order.total,
          number: `BAG-${order.number}`,
        });
    }
    await rpc(client, "merch_expire");
    let order = await getOrder(client, body.id, body.token);
    if (action === "resume") {
      if (
        !checkoutEnabled(env) ||
        order.status !== "reserved" ||
        !order.razorpay_order_id ||
        order.razorpay_order_id.startsWith("creating:")
      )
        return res
          .status(409)
          .json({
            error:
              "Cannot resume this checkout. Check payment status or wait for the reservation to expire.",
          });
      return res
        .status(200)
        .json({
          key: env.RAZORPAY_KEY_ID,
          razorpayOrderId: order.razorpay_order_id,
          total: order.total,
          number: `BAG-${order.number}`,
        });
    }
    if (action === "verify") {
      if (
        body.razorpay_order_id !== order.razorpay_order_id ||
        !/^pay_[a-zA-Z0-9]+$/.test(body.razorpay_payment_id || "") ||
        !validSignature(
          `${order.razorpay_order_id}|${body.razorpay_payment_id}`,
          body.razorpay_signature,
          env.RAZORPAY_KEY_SECRET,
        )
      )
        return res.status(400).json({ error: "Payment verification failed." });
      order = await confirm(
        client,
        order,
        await razor(`payments/${body.razorpay_payment_id}`),
      );
      await notify(client);
    }
    return res
      .status(200)
      .json({
        number: `BAG-${order.number}`,
        status: order.status,
        fulfilment: order.fulfilment,
        tracking: order.tracking,
      });
  } catch (error) {
    if (error.message === "invalid_reference")
      return res
        .status(404)
        .json({
          error:
            "Order reference not found. If debited, contact support before paying again.",
        });
    // Never return provider errors, customer details or credentials to the client/logs.
    return res
      .status(503)
      .json({
        error:
          "Unable to complete this step. Check payment status before retrying. Contact support if debited.",
      });
  }
}
