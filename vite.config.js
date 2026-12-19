import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(async ({ command, mode }) => {
  const plugins = [react()];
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
