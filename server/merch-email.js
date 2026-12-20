function escapeHtml(value) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}

export function emailHtml(copy, trackingUrl) {
  const [title, ...lines] = escapeHtml(copy).split("\n");
  if (trackingUrl && /^https:\/\//i.test(trackingUrl)) {
    const url = escapeHtml(trackingUrl);
    const trackingLine = lines.indexOf("Track your parcel: " + url);
    if (trackingLine >= 0) lines[trackingLine] = `<a href="${url}">Track your parcel</a>`;
  }
  return `<div style="margin:0 auto;max-width:560px;background:#f5f2ed;color:#171717;font:16px/1.55 Arial,sans-serif">
  <div style="padding:24px;background:#131313;color:#fff;font-weight:bold;border-bottom:4px solid #b91d19">BAD AT GAMES · STUDIO MERCH</div>
  <div style="padding:24px"><h1 style="font-size:24px;line-height:1.2;margin:0 0 16px">${title}</h1>
  <div>${lines.join("<br>")}</div></div></div>`;
}
const support = "badatgamesstudio@gmail.com";
const origin = "https://www.badatgames.net";
const inr = (paise) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0,
}).format(paise / 100);

function httpsTracking(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    // The carrier and tracking number remain usable without a URL.
  }
}

export function polishedEmail(order, audience, event) {
  const ref = `BAG-${order.number}`;
  const internal = audience === "owner";
  const review = order.status === "paid_review";
  let title, detail, action, summary, contact;
  if (event === "shipped") {
    title = "Your order has shipped";
    detail = "Your parcel is with the courier. Use the tracking details below to follow its delivery.";
    summary = [["Carrier", order.courier], ["Tracking number", order.tracking]];
    const trackingUrl = httpsTracking(order.tracking_url);
    if (trackingUrl) action = ["Track your parcel", trackingUrl];
  } else if (event === "refunded") {
    title = "Your refund has been processed";
    detail = "Your payment provider determines when the refund appears.";
    summary = [["Refund reference", order.refund_reference]];
  } else {
    title = review
      ? (internal ? "Stock review required" : "We received your payment")
      : (internal ? "Paid order ready for fulfilment" : "Your order is confirmed");
    detail = internal
      ? (review ? "Hold this order and review stock before dispatch." : "Pack the order, then record the courier and tracking details in Merch Admin.")
      : (review ? "We’re checking stock and will contact you about your order. Please do not pay again." : "We’ll email your tracking details after dispatch.");
    if (internal) {
      action = ["Open Merch Admin", origin + "/admin/merch"];
      const { name, address1, address2, city, state, pin, country, phone, email } = order.customer;
      contact = [name, address1, address2, [city, state, pin].filter(Boolean).join(", "), country, phone, email].filter(Boolean);
    }
    const shippingDiscount = order.shipping_discount ?? 0;
    const itemDiscount = (order.discount || 0) - shippingDiscount;
    summary = order.items.map((item) => [
      item.name,
      [item.colour, item.size, `Qty ${item.quantity}`, inr(item.quantity * item.unit_price)].filter(Boolean).join(" · "),
    ]);
    summary.push(["Shipping", shippingDiscount > 0 && order.shipping === shippingDiscount ? "Free" : inr(order.shipping - shippingDiscount)]);
    if (itemDiscount > 0) summary.push(["Promo savings", "−" + inr(itemDiscount)]);
    summary.push(["Amount paid", inr(order.total)]);
  }
  const subject = `${internal ? "Merch Admin" : "Bad At Games"} · ${title} · ${ref}`;
  const text = [
    title, ref, "", detail, "",
    ...summary.map(([label, value]) => `${label}: ${value}`),
    ...(contact ? ["", "Delivery details", ...contact] : []),
    ...(action ? ["", `${action[0]}: ${action[1]}`] : []),
    "", `Need help? Reply to this email or contact ${support} and include ${ref}.`,
  ].join("\n");
  const rows = summary.map(([label, value]) => `
    <tr><td style="padding:12px 0;border-bottom:1px solid #d2ccc1"><strong>${escapeHtml(String(label))}</strong><br><span style="color:#514a42">${escapeHtml(String(value))}</span></td></tr>`).join("");
  const addressBlock = contact ? `
    <h2 style="margin:24px 0 6px;font-size:17px">Delivery details</h2>
    <p style="margin:0;overflow-wrap:anywhere">${contact.map(line => escapeHtml(line)).join("<br>")}</p>` : "";
  const actionBlock = action ? `
    <p style="margin:24px 0"><a href="${escapeHtml(action[1])}" style="background:#a41e18;color:#fff;display:inline-block;padding:12px 17px;font-weight:bold;text-decoration:underline">${action[0]}</a></p>` : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title></head>
  <body style="margin:0;background:#eae6dd;color:#181715;font:16px/1.5 Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eae6dd"><tr><td align="center" style="padding:18px 10px">
  <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#f8f5ef;text-align:left">
  <tr><td style="padding:20px 24px;background:#151515;color:#fff;border-bottom:4px solid #ae231c;font-weight:bold;letter-spacing:1px">BAD AT GAMES</td></tr>
  <tr><td style="padding:24px">
    <p style="margin:0 0 10px;color:#514a42;font-size:13px;font-weight:bold">${internal ? "INTERNAL · MERCH ADMIN" : "STUDIO MERCH"} / ${escapeHtml(ref)}</p>
    <h1 style="margin:0 0 12px;font-size:30px;line-height:1.15">${escapeHtml(title)}</h1>
    <p style="margin:0 0 18px">${escapeHtml(detail)}</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #d2ccc1">${rows}</table>
    ${addressBlock}${actionBlock}
  </td></tr>
  <tr><td style="padding:16px 24px;background:#eee9e0;color:#514a42;font-size:14px">Need help? Reply to this email or <a href="mailto:${support}" style="color:#711711">contact the studio</a>. Include ${escapeHtml(ref)}.</td></tr>
  </table>
  <!--[if mso]></td></tr></table><![endif]-->
  </td></tr></table></body></html>`;
  return { subject, text, html };
}
