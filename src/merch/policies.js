// Replace brackets and obtain policy/tax review before enabling live checkout.
export const policies = {
  privacy: [
    "Privacy Policy",
    "Seller: [LEGAL SELLER NAME / ADDRESS]. Contact: [SUPPORT EMAIL]. We collect contact details, shipping addresses and order/payment references for order processing and fulfilment. Razorpay handles payment information; we do not receive raw card details. Supabase stores orders; Resend delivers transactional email; delivery details are shared with the courier. Retention: [PERIOD / DELETION PROCESS]. Privacy requests and rights: [PROCESS / RESPONSE TIME]. Confirm provider data locations and website analytics disclosures.",
  ],
  terms: [
    "Terms and Conditions",
    "Seller: [LEGAL SELLER NAME], trading as Bad At Games. Address: [ADDRESS]. Contact: [EMAIL / PHONE]. Prices and shipping charges appear before payment. Orders require verified captured payment and stock allocation. Late payments without stock require review and refund handling. Specify [ELIGIBILITY], [CANCELLATION RULES], [APPLICABLE LAW / DISPUTES]. Tax treatment: [CONFIRM WITH QUALIFIED ADVISER]. This draft asserts no GST registration or GST inclusion.",
  ],
  shipping: [
    "Shipping Policy",
    "Delivery region: India, subject to [SERVICEABLE PIN CODES]. Processing: [BUSINESS DAYS]. Delivery estimate: [BUSINESS DAYS]. Shipping charge: [RATE / POLICY]. We pack and ship manually, using Delhivery where serviceable. Tracking is recorded after dispatch. Delays / lost parcels: [PROCESS]. Address correction: [PROCESS].",
  ],
  refunds: [
    "Return / Refund Policy",
    "Return address: [ADDRESS]. Return window: [DAYS / ELIGIBILITY]. Size exchanges: [POLICY]. Damaged / wrong items: [PROCESS]. Cancellation cutoff: [DETAILS]. Return shipping cost: [RESPONSIBILITY]. Refund processing: [TIME]. Refunds are manually processed through Razorpay and recorded against the order; cancelling an order alone does not refund it.",
  ],
  contact: [
    "Contact / Support",
    "Legal seller: [NAME]. Support: [EMAIL / PHONE]. Postal and return address: [ADDRESS]. Support hours / response time: [DETAILS]. Include your order number; never send card details or payment credentials.",
  ],
};
