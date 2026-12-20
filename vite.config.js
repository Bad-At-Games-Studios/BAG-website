import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { merchMetadata } from "./src/merch/metadata.js";

// The HTML entry supplies link previews to crawlers that do not run the SPA.
function merchShareEntry() {
  return {
    name: "merch-share-entry",
    apply: "build",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const entry = bundle["index.html"];
        if (entry?.type !== "asset" || typeof entry.source !== "string") return;
        const { title, description, url, image, alt } = merchMetadata;
        const meta = {
          "description": description,
          "og:title": title,
          "og:description": description,
          "og:url": url,
          "og:image": image,
          "og:image:alt": alt,
          "twitter:title": title,
          "twitter:description": description,
          "twitter:image": image,
          "twitter:image:alt": alt,
        };
        const source = entry.source
          .replace(/(<link rel="canonical" href=")([^"]*)(")/, (_tag, start, original, close) =>
            start + url + close + ' data-site-value="' + original + '"')
          .replace(/(<meta\s+(?:name|property)="([^"]+)"\s+content=")([^"]*)(")/g,
            (tag, start, key, original, close) => Object.hasOwn(meta, key)
              ? start + meta[key] + close + ' data-site-value="' + original + '"'
              : tag);
        this.emitFile({ type: "asset", fileName: "merch-share.html", source });
      },
    },
  };
}

export default defineConfig(async ({ command, mode }) => {
  const plugins = [react(), merchShareEntry()];
  if (command === "serve" && mode === "merch-test") {
    // The loopback test runner may only create Razorpay test orders.
    if (process.env.RAZORPAY_MODE && process.env.RAZORPAY_MODE !== "test") {
      throw new Error("The local merch runner requires Razorpay test mode.");
    }
    if (
      process.env.RAZORPAY_KEY_ID &&
      !process.env.RAZORPAY_KEY_ID.startsWith("rzp_test_")
    ) {
      throw new Error("The local merch runner requires a Razorpay test key.");
    }
    process.env.VERCEL_ENV = "development";
    const { default: handler } = await import("./api/merch.js");
    plugins.push({
      name: "merch-test-api",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.split("?")[0] !== "/api/merch") return next();
          res.status = (status) => {
            res.statusCode = status;
            return res;
          };
          res.json = (data) => {
            res.setHeader("Content-Type", "application/json");
            return res.end(JSON.stringify(data));
          };
          void handler(req, res);
        });
      },
    });
  }
  return { plugins };
});
