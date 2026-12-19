// Presentation assets only. Product IDs, prices and stock remain in catalog.js.
const photoHeights = {
  "chest-detail": 960,
  "fabric-detail": 960,
  "lifestyle-back": 1707,
  "lifestyle-hero": 1440,
  "lifestyle-studio": 1707,
  "packaged-merch": 1280,
  "studio-cap": 1029,
  "tee-back": 1516,
  "tee-front": 1707,
};

const photo = (name, alt, label, position = "50% 50%") => ({
  id: name,
  width: 960,
  height: photoHeights[name],
  src: `/merch/drop-001/${name}-960.webp`,
  srcSet: `/merch/drop-001/${name}-480.webp 480w, /merch/drop-001/${name}-960.webp 960w`,
  zoom: `/merch/drop-001/${name}-1440.webp`,
  alt,
  label,
  position,
});

function campaignPhoto(name, width, height, alt, label) {
  const src = (size) => "/merch/drop-001/" + name + "-" + size + ".webp";
  return {
    id: name,
    width,
    height,
    src: src(960),
    zoom: src(width),
    srcSet: [480, 960, width]
      .map((size) => src(size) + " " + size + "w")
      .join(", "),
    alt,
    label,
  };
}

export const dropPhotos = {
  sunlit: campaignPhoto(
    "crew-sunlit",
    1672,
    941,
    "Four BAG crew members in a sunlit studio",
    "Sunlit studio",
  ),
  rooftop: campaignPhoto(
    "crew-rooftop",
    1672,
    941,
    "Four BAG crew members on a rooftop at golden hour",
    "Golden hour rooftop",
  ),
  crew: campaignPhoto(
    "crew",
    1672,
    941,
    "Four BAG crew members in white studio tees on concrete steps",
    "Drop 001 crew",
  ),
  portrait: campaignPhoto(
    "portrait",
    1122,
    1402,
    "The BAG crew in white studio tees seated against a concrete wall",
    "Crew portrait",
  ),
  cleanFront: campaignPhoto(
    "drop-front",
    1254,
    1254,
    "White oversized tee with a small red and black logo on the left chest",
    "Front",
  ),
  cleanBack: campaignPhoto(
    "drop-back",
    1254,
    1254,
    "White oversized tee with the full vertical BAG mascot and wordmark on the back",
    "Back",
  ),
  cleanCap: campaignPhoto(
    "drop-cap",
    1254,
    1254,
    "White studio cap with the red and black Bad At Games logo",
    "Studio cap",
  ),
  front: photo(
    "tee-front",
    "The real white studio tee laid flat, showing the small red and black chest logo",
    "Front / chest",
  ),
  back: photo(
    "tee-back",
    "The full red and black Bad At Games graphic printed on the back of the white tee",
    "Back graphic",
  ),
  hero: photo(
    "lifestyle-hero",
    "The white Bad At Games oversized tee worn from behind against a colourful event wall",
    "Out in the world",
    "50% 40%",
  ),
  lifestyle: photo(
    "lifestyle-back",
    "A person pointing to the BAG back graphic on the white oversized tee",
    "Studio in motion",
  ),
  studio: photo(
    "lifestyle-studio",
    "The studio tee worn from behind in a sunlit room, showing its roomy fit",
    "Everyday fit",
  ),
  chest: photo(
    "chest-detail",
    "Close-up of the actual red and black BAG chest print on white fabric",
    "Chest print",
  ),
  fabric: photo(
    "fabric-detail",
    "Close-up of the actual white tee fabric and shoulder area",
    "Fabric detail",
  ),
  cap: photo(
    "studio-cap",
    "The real white Bad At Games cap with its red and black front logo",
    "Studio cap",
  ),
  packaged: photo(
    "packaged-merch",
    "Packaged Bad At Games tee, printed studio cards and white cap together on a sofa",
    "From the studio",
  ),
};

export const teeHighlights = [
  ["240 GSM", "Heavyweight fabric"],
  ["OVERSIZED", "Relaxed, roomy fit"],
  ["FRONT PRINT", "Signature chest logo"],
  ["BACK PRINT", "Full-size BAG graphic"],
];

export const detailBlocks = [
  {
    title: "240 GSM / HEAVYWEIGHT",
    photo: dropPhotos.fabric,
    className: "fabric",
  },
  { title: "OVERSIZED FIT", photo: dropPhotos.studio, className: "fit" },
  {
    title: "SIGNATURE CHEST PRINT",
    photo: dropPhotos.chest,
    className: "chest",
  },
  { title: "FULL BACK GRAPHIC", photo: dropPhotos.back, className: "back" },
];
