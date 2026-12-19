export const sellerAddress =
  "007, Valmiki Apartment, Subhash Nagar, Jaitala Road, Parsodi, Nagpur, Maharashtra, India";
export const supportEmail = "badatgamesstudio@gmail.com";

export const policies = {
  privacy: [
    "Merch privacy policy",
    [
      ["Order information", "We use your name, email, phone number and delivery address to process your order, arrange delivery and help with returns or support."],
      ["Service providers", "Razorpay processes payments. We store order details and payment references in Supabase, and use Resend to send order emails. We share the information needed for delivery with the courier."],
      ["Questions about your information", "Email the studio for questions or requests about your information. Include your order reference if you have one."],
    ],
  ],
  terms: [
    "Merch terms and conditions",
    [
      ["Seller", `Bad At Games is operated by an individual proprietor at ${sellerAddress}.`],
      ["Orders and payment", "Prices are in Indian rupees. Orders are prepaid through Razorpay. Cash on delivery is unavailable. Bad At Games is not registered for GST and does not charge it separately."],
      ["Availability", "Review your items, discounts and shipping before paying. Order confirmation requires verified payment and stock allocation. Stock is reserved for 15 minutes during checkout. Payments completed after that window may need a stock review."],
      ["Delivery, cancellations and returns", "The shipping and returns policies explain dispatch, cancellations, exchanges and refunds. Your rights under applicable consumer law continue to apply."],
    ],
  ],
  shipping: [
    "Shipping and delivery",
    [
      ["Coverage and shipping fee", "We ship within India where the courier can deliver and tax rules permit. Shipping is ₹149 per order before any applicable promotion. Orders are prepaid. Check your delivery PIN code and address before paying."],
      ["Dispatch and tracking", "We dispatch orders within 3–5 business days. This is the time to ship, and delivery time depends on the courier and destination. We email the carrier, tracking number and tracking link (when available) after dispatch."],
      ["Lost shipments", "Contact us with your order reference if a shipment appears lost. We investigate with the courier and arrange a replacement or refund where appropriate."],
    ],
  ],
  refunds: [
    "Cancellations, returns and refunds",
    [
      ["Cancel before dispatch", "You can request cancellation before dispatch by emailing us with your order reference."],
      ["Damaged or incorrect products", "Report damaged or incorrect items within 7 days of delivery. Include your order reference and photos if available. Contact us before sending anything back. Bad At Games covers return shipping for seller errors."],
      ["Exchanges and change of mind", "Size exchanges depend on stock availability. Change-of-mind returns are not accepted, subject to applicable consumer law."],
      ["Refunds", "We initiate approved refunds within 5–7 business days and email confirmation. The time for a refund to appear depends on your payment provider."],
    ],
  ],
  contact: [
    "Customer support",
    [
      ["Order enquiries", "Include your BAG order number and a short description of the issue. Keep card details, payment credentials and one-time passwords private."],
      ["Payment interrupted", "If you were debited, check the payment status in your bag before retrying. Keep your payment reference for support."],
      ["Business address", sellerAddress],
    ],
  ],
};
