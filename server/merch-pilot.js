import { createHmac, timingSafeEqual } from "node:crypto";

const cookieName = "__Host-bag_merch_pilot";
const duration = 20 * 60;
const sign = (expiry, env) =>
  createHmac("sha256", env.MERCH_RATE_SECRET)
    .update(`merch-pilot:${env.STORE_ORIGIN}:${expiry}`)
    .digest("hex");

export function grantPilot(res, env) {
  if (env.MERCH_PILOT_ONLY !== "true" || !env.MERCH_RATE_SECRET ||
      !env.STORE_ORIGIN?.startsWith("https://")) return false;
  const expiry = Math.floor(Date.now() / 1000) + duration;
  res.setHeader("Set-Cookie",
    `${cookieName}=${expiry}.${sign(expiry, env)}; Path=/; Max-Age=${duration}; HttpOnly; Secure; SameSite=Strict`);
  return true;
}

export function pilotAllowed(req, env) {
  if (env.MERCH_PILOT_ONLY !== "true") return true;
  if (!env.MERCH_RATE_SECRET || !env.STORE_ORIGIN) return false;
  const value = (req.headers.cookie ?? "").split(";").map(part => part.trim())
    .find(part => part.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
  const parts = value?.match(/^(\d{10,12})\.([a-f0-9]{64})$/);
  if (!parts || Number(parts[1]) <= Date.now() / 1000) return false;
  return timingSafeEqual(Buffer.from(parts[2], "hex"), Buffer.from(sign(parts[1], env), "hex"));
}
