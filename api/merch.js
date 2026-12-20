import { waitUntil } from "@vercel/functions";
import handleMerch from "../server/merch-http.js";

export const config = { api: { bodyParser: false } };
export const maxDuration = 60;

export default function handler(req, res) {
  return handleMerch(req, res, {
    defer: process.env.VERCEL === "1" ? waitUntil : undefined,
  });
}
