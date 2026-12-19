import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dropPhotos } from "../src/merch/drop001.js";
import { previewProducts } from "../src/merch/catalog.js";

test("every declared storefront photograph resolves to a bounded WebP asset", async () => {
  const files = new Set();
  for (const photo of Object.values(dropPhotos)) {
    assert.ok(
      photo.alt.length > 20,
      `Missing descriptive alt text for ${photo.id}`,
    );
    files.add(photo.src);
    files.add(photo.zoom);
    for (const source of photo.srcSet.split(","))
      files.add(source.trim().split(/\s+/)[0]);
  }
  for (const file of files) {
    assert.ok(file.startsWith("/merch/drop-001/") && file.endsWith(".webp"));
    const bytes = await readFile(new URL(`../public${file}`, import.meta.url));
    assert.equal(bytes.toString("ascii", 0, 4), "RIFF", file);
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP", file);
    assert.ok(
      bytes.length < 600_000,
      `${file} is too large for the storefront`,
    );
  }
});

test("the preview catalog retains unconfigured prices and stock", () => {
  for (const product of previewProducts) {
    for (const variant of product.variants) {
      assert.equal(variant.price, null);
      assert.equal(variant.available, null);
    }
  }
  assert.equal(
    previewProducts.find((product) => product.id === "cap").status,
    "coming_soon",
  );
});
