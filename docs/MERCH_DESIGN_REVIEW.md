# DROP 001 — design review

The redesign is local and uncommitted. Nothing was pushed or deployed.
Checkout remains disabled. No payment, webhook, schema or production data logic
was changed for this redesign. Existing /merch, /shop, product and policy routes
are preserved. The shared website header and footer are reused unchanged.

## Main changes

- Near-black editorial layout, official brand red (#ED111C), existing Anton / Inter.
- DROP 001 split hero with the actual event photograph and reduced-motion-aware
  Explore link to the featured product.
- Six-image gallery with clickable thumbnails, native dialog enlargement,
  previous / next controls, arrow keys, Escape, focus handling and scroll locking.
- Size buttons read existing variants and expose selection with aria-pressed.
  Price and stock remain sourced from the existing preview catalog; no inventory
  numbers or prices were invented. The Coming Soon button is always disabled.
- Four real photographic detail panels, sold-out cap and packaged-merch closing.
- Scoped styles and desktop / tablet / mobile breakpoints. No production packages added.

## Photo review / provenance

All 13 supplied files were reviewed in a contact sheet. Only real photographs
were published. Supplied concept specifications (including cotton composition,
print dimensions, sample prices and limited-stock badges) were not copied.

| Supplied file in Downloads | Classification | Selection |
| --- | --- | --- |
| image.jpg | Concept / mockup reference | Not published; contains unverified design and neck-label variations |
| 22.jpg | Concept / mockup reference | Not published; guide only, not evidence of measurements/composition |
| 23.jpg | Actual product / packaged merchandise | Alternate not used; 56.jpg has stronger grouped framing |
| 33.jpg | Lifestyle photograph, window / sofa | Alternate not used; busier background |
| 44.jpg | Lifestyle photograph, back / roomy fit | Used in the oversized-fit detail panel |
| 45.jpg | Actual white cap close-up | Used in the sold-out cap section |
| 55.jpg | Actual front / chest print and fabric detail | Used for first gallery image and two real detail crops |
| 56.jpg | Actual packaged merchandise | Used in the closing section |
| 66.jpg | Actual flat-lay back graphic | Rotated 90 degrees and cropped; gallery and back detail |
| 77.jpg | Lifestyle photograph, event wall | Hero and lifestyle gallery image |
| 88.jpg | Lifestyle photograph, event wall / pointing pose | Additional lifestyle gallery image |
| 99.jpg | Lifestyle photograph, event wall | Alternate not used; avoids repeating near-identical shots |
| Bad At Games_ Drop 001 Merch Landing Page.png | Page concept reference | Hierarchy reference only; no invented product images or specifications copied |

## Published image files

All files are in `public/merch/drop-001/`. Each family has `-480.webp`,
`-960.webp` and `-1440.webp` versions (27 files total, about 2.88 MB combined).
The numeric suffix is a maximum target: small detail crops are not upscaled.
The page uses responsive 480/960 sources; larger files load only on enlargement.
No original JPEGs or concept images are served. Derivatives preserve artwork,
colour, proportions and garment silhouette; no AI-generated merchandise is used.

| Output family | Original | Page usage |
| --- | --- | --- |
| tee-front-* | 55.jpg | Actual front / chest photograph, gallery first image |
| tee-back-* | 66.jpg | Back gallery and back-graphic panel |
| lifestyle-hero-* | 77.jpg | Hero / third gallery photograph |
| lifestyle-back-* | 88.jpg | Additional lifestyle gallery photograph |
| lifestyle-studio-* | 44.jpg | Fit detail panel |
| chest-detail-* | 55.jpg | Chest-print close-up / gallery |
| fabric-detail-* | 55.jpg | Fabric close-up / gallery |
| studio-cap-* | 45.jpg | Real white cap |
| packaged-merch-* | 56.jpg | Brand closing photograph |

The presentation asset mapping is in src/merch/drop001.js. Product identities,
variants, prices and stock remain in src/merch/catalog.js. StorePreview.jsx reads
that shared catalog; the redesign does not duplicate checkout business logic.

## Missing information

- Approved selling price and verified inventory per size.
- Verified garment measurements (size guide says Measurements coming soon).
- Confirmed fabric composition; none is claimed.
- A clean, complete real front product photograph. The supplied real front image
  shows the chest logo, so the gallery labels it Front / chest rather than
  presenting a concept rendering as the real item.
- Cap restock date: none announced.
- Seller, shipping and policy setup remains pending for eventual checkout launch.

## Checks and limits

- npm test: 13 passed, one database suite skipped (no database credentials).
- Every declared photograph and zoom/srcset path exists; WebP headers checked;
  each derivative is below 600 KB. Real crops inspected visually.
- JavaScript / JSX syntax and local imports checked separately with Babel.
- git diff --check passed.
- npm run build and npm run lint were attempted but could not execute because
  Vite / ESLint are not installed locally. npm ci failed with Windows EPERM when
  creating an existing node_modules package directory. No dependency versions
  or lockfile were changed to disguise that blocker.
- Browser attempts could not access the local preview; a local headless browser
  also failed to launch. No browser interaction, mobile overflow, actual route
  refresh, main-site regression or end-to-end pass is claimed.
- Responsive CSS and keyboard behavior are implemented, but require live browser
  verification after dependencies are restored. Do not publish before that check.

## Local preview

From the repository in your normal terminal:

```powershell
npm ci
npm run dev
```

Open the exact local URL Vite prints, followed by `/merch` (usually
http://localhost:5173/merch). Also check `/shop`, `/merch/oversized-t-shirt`,
`/merch/cap`, policies and the existing website routes. Refresh /merch directly.
Leave VITE_MERCH_PREVIEW_ONLY unset or true; no backend credentials are needed.
Do not enable checkout for a visual review.

Before production:

```powershell
npm run build
npm run lint
npm test
npm run preview
```

On desktop and mobile, check gallery changes, enlargement / Escape / arrows,
size selection, size guide, image loading, focus visibility, reduced motion,
no horizontal overflow, sold-out cap, disabled checkout and website navigation.
The normal Vite preview is the authoritative integration review; an isolated
component harness is not a substitute for the build or router checks.
