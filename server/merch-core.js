import { createHash, createHmac, timingSafeEqual } from "node:crypto";
export const hash = (value) => createHash("sha256").update(value).digest("hex");
export function validSignature(payload, signature, secret) {
  if (!secret || !/^[a-f0-9]{64}$/i.test(signature || "")) return false;
  return timingSafeEqual(
    Buffer.from(signature, "hex"),
    Buffer.from(
      createHmac("sha256", secret).update(payload).digest("hex"),
      "hex",
    ),
  );
}
export function checkoutEnabled(env) {
  const mode = env.RAZORPAY_MODE;
  const prefix =
    mode === "test" ? "rzp_test_" : mode === "live" ? "rzp_live_" : null;
  return Boolean(
    env.MERCH_PREVIEW_ONLY === "false" &&
    env.MERCH_CHECKOUT_ENABLED === "true" &&
    (!env.VERCEL_ENV ||
      (env.VERCEL_ENV === "production" ? mode === "live" : mode === "test")) &&
    prefix &&
    env.RAZORPAY_KEY_ID?.startsWith(prefix) &&
    env.RAZORPAY_KEY_SECRET &&
    env.RAZORPAY_WEBHOOK_SECRET &&
    env.SUPABASE_URL &&
    env.SUPABASE_SERVICE_ROLE_KEY &&
    env.STORE_ORIGIN &&
    env.MERCH_RATE_SECRET &&
    env.CRON_SECRET &&
    env.RESEND_API_KEY &&
    env.MERCH_FROM_EMAIL &&
    env.MERCH_OWNER_EMAIL &&
    (mode === "test" ||
      (/^[1-9]\d{5}(?:\s*,\s*[1-9]\d{5})*$/.test(
        env.MERCH_SERVICEABLE_PINS?.trim() ?? "",
      ) &&
      [
        "MERCH_PROVIDER_APPROVED",
        "MERCH_LEGAL_APPROVED",
        "MERCH_HOSTING_APPROVED",
      ].every((key) => env[key] === "true"))),
  );
}
export function validateOrder(body) {
  if (
    !/^[a-f0-9-]{36}$/i.test(body.id || "") ||
    !/^[a-f0-9-]{72}$/i.test(body.token || "")
  )
    throw new Error("Invalid order reference");
  const customer = {};
  for (const key of [
    "name",
    "email",
    "phone",
    "address1",
    "address2",
    "city",
    "state",
    "pin",
  ]) {
    const value = body.customer?.[key] ?? (key === "address2" ? "" : undefined);
    if (
      typeof value !== "string" ||
      value.length > 200 ||
      (key !== "address2" && !value.trim()) ||
      [...value].some((char) => char.charCodeAt(0) < 32)
    )
      throw new Error("Complete all shipping details");
    customer[key] = value.trim();
  }
  customer.country = "India";
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email) ||
    !/^(\+91)?[6-9][0-9]{9}$/.test(customer.phone) ||
    !/^[1-9][0-9]{5}$/.test(customer.pin)
  )
    throw new Error("Check email, Indian phone number and PIN code");
  return { customer, items: validateItems(body.items) };
}
export function validateItems(input) {
  if (!Array.isArray(input) || !input.length || input.length > 10)
    throw new Error("Invalid bag");
  const items = input
    .map((line) => {
      const { variant, quantity } = line ?? {};
      if (
        typeof variant !== "string" ||
        variant.length > 100 ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 10
      )
        throw new Error("Invalid bag quantity");
      return { variant, quantity };
    })
    .sort((a, b) => a.variant.localeCompare(b.variant));
  if (new Set(items.map((i) => i.variant)).size !== items.length)
    throw new Error("Duplicate bag item");
  return items;
}
export function paymentMatches(order, payment) {
  return (
    Number.isSafeInteger(order.total) &&
    order.total >= 100 &&
    payment.status === "captured" &&
    payment.order_id === order.razorpay_order_id &&
    payment.amount === order.total &&
    payment.currency === "INR"
  );
}
export function emailText(order, audience, event, version = 0) {
  if (version >= 2 && event === "shipped")
    return `Your order has shipped\nOrder BAG-${order.number}\nCarrier: ${order.courier}\nTracking number: ${order.tracking}${order.tracking_url ? "\nTrack your parcel: " + order.tracking_url : ""}\nReply to this email if you need help.`;
  if (event === "shipped")
    return `Order BAG-${order.number} has shipped with ${order.courier}. Tracking number: ${order.tracking}`;
  if (event === "refunded")
    return `Your refund for BAG-${order.number} has been processed. Reference: ${order.refund_reference}`;
  const review = order.status === "paid_review";
  const title = review
    ? "Payment received — order requires review"
    : "Order confirmed — payment verified";
  const summary = `${title}\nOrder BAG-${order.number}\n${order.items.map((i) => `${i.name} / ${i.size} / ${i.colour} x ${i.quantity} @ INR ${(i.unit_price / 100).toFixed(2)}`).join("\n")}\nShipping INR ${(order.shipping / 100).toFixed(2)}${order.discount ? "\nPromo savings INR " + (order.discount / 100).toFixed(2) : ""}\nTotal INR ${(order.total / 100).toFixed(2)}`;
  if (version >= 2) {
    const contact = order.customer;
    const address = [contact.address1, contact.address2, contact.city, contact.state, contact.pin, contact.country].filter(Boolean).join(", ");
    const closing = review ? "We’re checking stock and will contact you about your order." : "We’ll email your tracking details after dispatch.";
    return audience === "owner"
      ? `${summary}\n\nDelivery details\n${contact.name}\n${address}\n${contact.phone}\n${contact.email}\n\n${review ? "Hold this order. Review stock before shipping." : "Open Merch Admin to pack the order and enter tracking."}`
      : `${summary}\n\n${closing} Reply to this email for help.`;
  }
  return audience === "owner"
    ? `${summary}\n${JSON.stringify(order.customer, null, 2)}\n${review ? "DO NOT SHIP: review stock and refund if unfulfillable." : "Fulfilment: Pending. Pack and ship manually; record tracking in Supabase."}`
    : `${summary}\n${review ? "Your payment was received but stock allocation needs review. We will contact you to resolve or refund this order." : "We will prepare your order for dispatch."}\nPlease keep this order number for support.`;
}
