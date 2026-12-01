// Display fallback only. Database variants are authoritative; amounts are paise.
import { dropPhotos } from "./drop001.js";
export const previewProducts = [
  {
    id: "tee",
    slug: "oversized-t-shirt",
    name: "Bad At Games Oversized T-Shirt",
    description: "White / 240 GSM heavyweight / Oversized fit",
    image: dropPhotos.front.src,
    title: "BAD AT GAMES — STUDIO TEE",
    tagline: "Heavyweight. Oversized. Unapologetically Bad At Games.",
    details:
      "The original Bad At Games studio tee. A clean chest logo up front, a bold statement on the back, and a heavyweight oversized fit built for everyday wear.",
    gallery: [
      dropPhotos.front,
      dropPhotos.back,
      dropPhotos.hero,
      dropPhotos.lifestyle,
      dropPhotos.chest,
      dropPhotos.fabric,
    ],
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
    description:
      "The signature Bad At Games cap. White, minimal, and unmistakably ours.",
    title: "BAD AT GAMES — STUDIO CAP",
    image: dropPhotos.cap.src,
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
