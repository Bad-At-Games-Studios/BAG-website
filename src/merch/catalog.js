// Display fallback only. Database variants are authoritative; amounts are paise.
export const previewProducts = [
  {
    id: "tee",
    slug: "oversized-t-shirt",
    name: "Bad At Games Oversized T-Shirt",
    description: "White · 240 GSM heavyweight · Oversized fit",
    image: "/merch-tee.svg",
    status: "coming_soon",
    variants: ["S", "M", "XL", "2XL"].map((size) => ({
      id: `tee-${size}`,
      size,
      colour: "White",
      price: null,
      available: null,
    })),
  },
  {
    id: "cap",
    slug: "cap",
    name: "Bad At Games Cap",
    description: "The studio essential.",
    image: "/merch-cap.svg",
    status: "sold_out",
    variants: [],
  },
];
export const money = (value) =>
  value == null
    ? "To be announced"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
      }).format(value / 100);
