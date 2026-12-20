// Display fallback only. Database variants are authoritative; amounts are paise.
import { dropPhotos } from "./drop001.js";
export const teeSizes = ["S", "M", "L", "XL", "2XL"];
const teeSizeRank = new Map(teeSizes.map((size, index) => [size, index]));

export function sortTeeVariants(variants) {
  return [...variants].sort((a, b) =>
    (teeSizeRank.get(a.size) ?? teeSizes.length) -
    (teeSizeRank.get(b.size) ?? teeSizes.length),
  );
}

export const previewShipping = 14900;
export const previewProducts = [
  {
    id: "tee",
    display_price: 99900,
    slug: "oversized-t-shirt",
    name: "Bad At Games Oversized T-Shirt",
    description: "White / 240 GSM heavyweight / Oversized fit",
    image: dropPhotos.cleanFront.src,
    title: "BAD AT GAMES — STUDIO TEE",
    tagline: "Heavyweight. Oversized. Unapologetically Bad At Games.",
    details:
      "The original Bad At Games studio tee. A clean chest logo up front, a bold statement on the back, and a heavyweight oversized fit built for everyday wear.",
    gallery: [
      dropPhotos.cleanFront,
      dropPhotos.cleanBack,
      dropPhotos.hero,
      dropPhotos.lifestyle,
      dropPhotos.chest,
      dropPhotos.fabric,
    ],
    status: "coming_soon",
    variants: teeSizes.map((size) => ({
      id: `tee-${size}`,
      size,
      colour: "White",
      price: null,
      available: null,
    })),
  },
  {
    id: "cap",
    display_price: 49900,
    slug: "cap",
    name: "Bad At Games Cap",
    description:
      "The signature Bad At Games cap. White, minimal, and unmistakably ours.",
    title: "BAD AT GAMES — STUDIO CAP",
    image: dropPhotos.cleanCap.src,
    status: "coming_soon",
    variants: [],
  },
];
export const money = (value) =>
  value == null
    ? "To be announced"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: Number.isInteger(value / 100) ? 0 : 2,
      }).format(value / 100);
