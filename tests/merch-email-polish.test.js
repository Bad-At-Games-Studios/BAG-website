import test from "node:test";
import assert from "node:assert/strict";
import { polishedEmail } from "../server/merch-email.js";

const order = {
  number: 42,
  status: "paid",
  items: [{ name: "BAG Studio Tee", colour: "White", size: "S", quantity: 1, unit_price: 99900 }],
  shipping: 14900,
  discount: 14900,
  shipping_discount: 14900,
  total: 99900,
  customer: { name: "Sample <Customer>", address1: "18 Example Road", city: "Nagpur", state: "Maharashtra", pin: "440022", country: "India" },
};

test("confirmation shows effective shipping and keeps internal details private", () => {
  const customer = polishedEmail(order, "customer", "capture");
  assert.match(customer.subject, /Your order is confirmed · BAG-42/);
  assert.match(customer.text, /Shipping: Free\nAmount paid: ₹999/);
  assert.doesNotMatch(customer.text, /Promo savings|Example Road|Merch Admin/);

  const owner = polishedEmail(order, "owner", "capture");
  assert.match(owner.text, /18 Example Road\nNagpur, Maharashtra, 440022/);
  assert.match(owner.html, /Sample &lt;Customer&gt;/);
  assert.match(owner.html, /https:\/\/www.badatgames.net\/admin\/merch/);
});

test("a fixed discount equal to shipping stays an item discount", () => {
  const copy = polishedEmail({ ...order, shipping_discount: 0 }, "customer", "capture");
  assert.match(copy.text, /Shipping: ₹149\nPromo savings: −₹149\nAmount paid: ₹999/);
});

test("shipment links use HTTPS and stock-review notices instruct the owner to hold", () => {
  const parcel = { number: 42, courier: "Example Courier", tracking: "EX42", tracking_url: "https://example.com/EX42?a=1&b=2" };
  assert.match(polishedEmail(parcel, "customer", "shipped").html, /href="https:\/\/example.com\/EX42\?a=1&amp;b=2"/);
  assert.doesNotMatch(polishedEmail({ ...parcel, tracking_url: "javascript:alert(1)" }, "customer", "shipped").html, /javascript:/);
  assert.match(polishedEmail({ ...order, status: "paid_review" }, "owner", "capture").text, /Hold this order/);
});
