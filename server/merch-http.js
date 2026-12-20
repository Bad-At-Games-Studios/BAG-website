import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { pilotAllowed } from "./merch-pilot.js";
import { emailHtml, polishedEmail } from "./merch-email.js";
import { handleMerchAdmin, normalizePromo } from "./merch-admin.js";
import { previewProducts } from "../src/merch/catalog.js";
import {
  hash,
  validSignature,
  checkoutEnabled,
  validateOrder,
  validateItems,
  paymentMatches,
  emailText,
} from "./merch-core.js";
const env = process.env;
async function liveDeliverySettings(client) {
  const { data, error } = await client.from("merch_settings").select("enabled,serviceable_pins").single();
  if (error || !Array.isArray(data?.serviceable_pins)) throw new Error("database_error");
  return data;
}
function logWebhook(result, details = {}) {
  console.info(
    JSON.stringify({ component: "merch_webhook", result, ...details }),
  );
}

function captureRef(paymentId) {
  return hash(paymentId).slice(0, 16);
}
function db() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY)
    throw new Error("not_configured");
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
async function rpc(client, name, args = {}) {
  const { data, error } = await client.rpc(name, args);
  if (
    error &&
    [
      "rate_limited",
      "out_of_stock",
      "unavailable",
      "store_disabled",
      "invalid_promo",
      "delivery_unavailable",
    ].includes(error.message)
  )
    throw new Error(error.message);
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
    signal: AbortSignal.timeout(5000),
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
async function reconcileCapture(client, entity) {
  let { data: order, error } = await client
    .from("merch_orders")
    .select("*")
    .eq("razorpay_order_id", entity.order_id)
    .maybeSingle();
  if (error) throw error;
  if (!order) {
    // Recover a provider order created just before a network/database interruption.
    const remote = await razor(`orders/${encodeURIComponent(entity.order_id)}`);
    if (!/^[a-f0-9-]{36}$/i.test(remote.receipt || "")) return;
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
}
async function drainCaptures(client) {
  const { data, error } = await client
    .from("merch_captures")
    .select("*")
    .order("last_attempt", { nullsFirst: true })
    .limit(10);
  if (error) throw error;
  const results = await Promise.allSettled(
    data.map(async (event) => {
      const ref = captureRef(event.payment_id);
      try {
        const attempt = await client
          .from("merch_captures")
          .update({ last_attempt: new Date().toISOString() })
          .eq("payment_id", event.payment_id);
        if (attempt.error) throw attempt.error;
        await reconcileCapture(client, {
          id: event.payment_id,
          order_id: event.provider_order,
        });
        const removed = await client
          .from("merch_captures")
          .delete()
          .eq("payment_id", event.payment_id);
        if (removed.error) throw removed.error;
        logWebhook("processed", { ref });
      } catch (error) {
        logWebhook("processing_failed", { ref });
        throw error;
      }
    }),
  );
  return results.filter((r) => r.status === "rejected").length;
}
async function claimOrderEmails(client, orderId, event) {
  const now = Date.now();
  const { data, error } = await client
    .from("merch_outbox")
    .select("id,attempts")
    .eq("order_id", orderId)
    .eq("event", event)
    .is("sent_at", null)
    .lt("attempts", 12)
    .gt("created_at", new Date(now - 23 * 3600000).toISOString())
    .or("lease_until.is.null,lease_until.lt." + new Date(now).toISOString());
  if (error) throw new Error("email_claim_failed");
  // The worker also increments attempts whenever it leases a row.
  const claims = await Promise.all(
    data.map(async (job) => {
      const claimed = await client
        .from("merch_outbox")
        .update({
          attempts: job.attempts + 1,
          lease_until: new Date(Date.now() + 5 * 60000).toISOString(),
        })
        .eq("id", job.id)
        .eq("attempts", job.attempts)
        .is("sent_at", null)
        .select()
        .maybeSingle();
      return claimed.error ? null : claimed.data;
    }),
  );
  return claims.filter(Boolean);
}
function legacyEmail(order, job) {
  const copy = emailText(order, job.audience, job.event, job.template_version);
  return {
    subject:
      job.event && job.event !== "capture"
        ? `BAG-${order.number} · ${job.event}`
        : `Bad At Games — BAG-${order.number}${order.status === "paid_review" ? " — review required" : ""}`,
    text: copy,
    ...(job.template_version >= 1 && {
      html: emailHtml(copy, job.event === "shipped" ? job.payload.tracking_url : undefined),
    }),
  };
}

async function notify(client, orderId, event = "capture") {
  if (!env.RESEND_API_KEY || !env.MERCH_FROM_EMAIL || !env.MERCH_OWNER_EMAIL)
    return;
  const jobs = orderId
    ? await claimOrderEmails(client, orderId, event)
    : await rpc(client, "merch_claim_email");
  await Promise.all(
    jobs.map(async (job) => {
      try {
        // Immutable capture snapshot keeps retry payloads stable even after fulfilment edits.
        const order = job.payload;
        const content = job.template_version === 3
          ? polishedEmail(order, job.audience, job.event)
          : legacyEmail(order, job);
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
            "Idempotency-Key": `merch-${job.id}`,
          },
          body: JSON.stringify({
            from: env.MERCH_FROM_EMAIL,
            reply_to: "badatgamesstudio@gmail.com",
            to: [
              job.audience === "owner"
                ? env.MERCH_OWNER_EMAIL
                : order.customer.email,
            ],
            ...content,
          }),
          signal: AbortSignal.timeout(6000),
        });
        if (!response.ok) throw new Error("email_provider_error");
        await update(
          client,
          "merch_outbox",
          { sent_at: new Date().toISOString(), lease_until: null },
          job.id,
        );
        console.info(
          JSON.stringify({
            component: "merch_email",
            result: "accepted",
            audience: job.audience,
            source: orderId ? "checkout" : "worker",
            ref: job.order_id ? hash(job.order_id).slice(0, 16) : null,
          }),
        );
      } catch {
        /* Durable outbox; lease expires and scheduled job retries. No PII logs. */
      }
    }),
  );
}
function sendInBackground(client, id, event, defer) {
  const delivery = notify(client, id, event).catch(() => {
    console.info(
      JSON.stringify({ component: "merch_email", result: "claim_failed" }),
    );
  });
  defer?.(delivery);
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
export default async function handler(req, res, { defer, clientIp } = {}) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const action = new URL(req.url, "https://local.invalid").searchParams.get(
    "action",
  );
  const canCheckout = () => checkoutEnabled(env) && pilotAllowed(req, env);
  try {
    if (action === "admin")
      return await handleMerchAdmin(req, res, {
        client: db,
        env,
        readBody: rawBody,
        onShipped: (client, id) => sendInBackground(client, id, "shipped", defer),
      });
    if (action === "catalog" && req.method === "GET") {
      if (env.MERCH_PREVIEW_ONLY !== "false")
        return res
          .status(200)
          .json({ products: previewProducts, enabled: false, shipping: null });
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY)
        return res
          .status(200)
          .json({ products: previewProducts, enabled: false, shipping: null });
      const client = db();
      const catalog = await rpc(client, "merch_catalog");
      catalog.products = catalog.products.filter(
        (product) => product.status !== "hidden",
      );

      catalog.enabled = catalog.enabled && canCheckout();
      if (catalog.enabled && env.RAZORPAY_MODE === "live") {
        const delivery = await liveDeliverySettings(client);
        catalog.enabled = delivery.enabled && delivery.serviceable_pins.length > 0;
      }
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
      let failed = await drainCaptures(client);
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
      !["create", "quote", "verify", "status", "resume", "webhook"].includes(
        action,
      )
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
    ) {
      logWebhook("rejected", { signature: "invalid" });
      return res.status(401).json({ error: "Invalid webhook signature" });
    }
    let body;
    try {
      body = JSON.parse(raw.toString("utf8"));
      if (!body || typeof body !== "object") throw Error();
    } catch {
      if (action === "webhook")
        logWebhook("invalid_body", { signature: "valid" });
      return res.status(400).json({ error: "Invalid request" });
    }
    if (action === "webhook") {
      const rawId = req.headers["x-razorpay-event-id"];
      const eventId =
        typeof rawId === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(rawId)
          ? rawId
          : null;
      const supported = ["payment.captured", "order.paid"].includes(body.event);
      const eventType =
        supported || body.event === "payment.failed" ? body.event : "other";
      const details = {
        eventId,
        eventType,
        signature: "valid",
        ...(env.VERCEL_ENV === "development" && {
          ingress:
            req.headers["x-merch-staging-ingress"] === "tunnel"
              ? "tunnel"
              : "local",
        }),
      };
      if (!supported) {
        logWebhook("ignored", details);
        return res.status(200).json({ ok: true });
      }
      const entity = body.payload?.payment?.entity;
      if (typeof entity?.id !== "string" || !entity.order_id) {
        logWebhook("invalid_event", details);
        throw new Error("invalid_event");
      }

      const ref = captureRef(entity.id);
      try {
        const { error } = await db()
          .from("merch_captures")
          .upsert(
            { payment_id: entity.id, provider_order: entity.order_id },
            { onConflict: "payment_id", ignoreDuplicates: true },
          );
        if (error) throw error;
      } catch (error) {
        logWebhook("queue_failed", { ...details, ref });
        throw error;
      }
      logWebhook("accepted", { ...details, ref });
      return res.status(200).json({ ok: true });
    }
    const client = db();
    if (action === "quote") {
      if (!canCheckout())
        return res.status(503).json({ error: "Checkout is not enabled." });
      let code, items;
      try {
        code = normalizePromo(body.promoCode);
        items = validateItems(body.items);
      } catch {
        return res
          .status(400)
          .json({ error: "Check your promo code and bag quantities." });
      }
      if (env.RAZORPAY_MODE === "live") {
        const delivery = await liveDeliverySettings(client);
        if (!delivery.enabled || !delivery.serviceable_pins.length)
          return res.status(503).json({ error: "Checkout is not enabled." });
      }
      const quote = await rpc(client, "merch_quote", {
        p_items: items,
        p_code: code,
      });
      return res.status(200).json({
        subtotal: quote.subtotal,
        shipping: quote.shipping,
        discount: quote.discount,
        total: quote.total,
        code,
      });
    }
    if (action === "create") {
      if (!canCheckout())
        return res.status(503).json({ error: "Checkout is not enabled." });
      let clean, code;
      try {
        clean = validateOrder(body);
        code = normalizePromo(body.promoCode);
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
      if (clean.items.some((item) => !/^(tee|cap)-/.test(item.variant)))
        return res.status(400).json({ error: "Product unavailable" });
      const ip =
        clientIp ||
        req.headers["x-vercel-forwarded-for"] ||
        req.headers["x-forwarded-for"] ||
        req.socket?.remoteAddress ||
        "unknown";
      const live = env.RAZORPAY_MODE === "live";
      const order = await rpc(
        client,
        live ? "merch_reserve_live" : code ? "merch_reserve_discount" : "merch_reserve",
        {
          ...((live || code) && { p_code: code }),
          p_id: body.id,
          p_token: hash(body.token),
          p_hash: hash(JSON.stringify(code ? { ...clean, code } : clean)),
          p_customer: clean.customer,
          p_items: clean.items,
          p_rate: createHmac("sha256", env.MERCH_RATE_SECRET)
            .update(String(ip))
            .digest("hex"),
        },
      );
      if (!Number.isSafeInteger(order.total) || order.total < 100) {
        await rpc(client, "merch_release", { p_id: order.id });
        return res
          .status(409)
          .json({ error: "The order total must be at least ₹1." });
      }
      // Client total is only a change detector; the database still sets all prices.
      if (
        !Number.isSafeInteger(body.quotedTotal) ||
        body.quotedTotal !== order.total
      ) {
        await rpc(client, "merch_release", { p_id: order.id });
        return res.status(409).json({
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
        return res.status(409).json({
          error:
            "Checkout is pending or expired. Check payment status; do not pay again if debited.",
        });
      return res.status(200).json({
        key: env.RAZORPAY_KEY_ID,
        razorpayOrderId: razorId,
        total: order.total,
        number: `BAG-${order.number}`,
      });
    }
    let order = await getOrder(client, body.id, body.token);
    if (
      order.status === "reserved" &&
      Date.parse(order.expires_at) <= Date.now()
    ) {
      await rpc(client, "merch_expire");
      order = await getOrder(client, body.id, body.token);
    }
    if (action === "resume") {
      const live = env.RAZORPAY_MODE === "live";
      const settings = live ? await liveDeliverySettings(client) : await rpc(client, "merch_catalog");
      if (
        !settings.enabled ||
        !canCheckout() ||
        (live && !settings.serviceable_pins.includes(order.customer?.pin)) ||
        order.status !== "reserved" ||
        !Number.isSafeInteger(order.total) ||
        order.total < 100 ||
        !order.razorpay_order_id ||
        order.razorpay_order_id.startsWith("creating:")
      )
        return res.status(409).json({
          error:
            "Cannot resume this checkout. Check payment status or wait for the reservation to expire.",
        });
      return res.status(200).json({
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
      sendInBackground(client, order.id, "capture", defer);
    }
    return res.status(200).json({
      number: `BAG-${order.number}`,
      status: order.status,
      fulfilment: order.fulfilment,
      tracking: order.tracking,
      trackingUrl: order.tracking_url ?? null,
      courier: order.courier,
      total: order.total,
    });
  } catch (error) {
    if (error.message === "delivery_unavailable")
      return res.status(400).json({ error: "Delivery is unavailable for this PIN code." });
    if (error.message === "invalid_promo")
      return res.status(400).json({
        error: "This promo is unavailable or the bag does not qualify.",
      });
    if (error.message === "rate_limited")
      return res
        .status(429)
        .json({ error: "Too many checkout attempts. Try again later." });
    if (
      ["out_of_stock", "unavailable", "store_disabled"].includes(error.message)
    )
      return res.status(409).json({
        error: "Availability changed. Refresh the bag before retrying.",
      });
    if (error.message === "body_too_large")
      return res.status(413).json({ error: "Request too large" });
    if (error.message === "invalid_reference")
      return res.status(404).json({
        error:
          "Order reference not found. If debited, contact support before paying again.",
      });
    // Never return provider errors, customer details or credentials to the client/logs.
    return res.status(503).json({
      error:
        "Unable to complete this step. Check payment status before retrying. Contact support if debited.",
    });
  }
}
