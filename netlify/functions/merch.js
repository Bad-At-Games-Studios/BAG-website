import handleMerch from "../../server/merch-http.js";

export const config = { path: ["/api", "/api/*"] };

const stagingUrl = "https://spzvqoauovxkjmtpqklh.supabase.co";

function canUseStaging(env) {
  return (
    (!env.SUPABASE_URL || env.SUPABASE_URL.replace(/\/$/, "") === stagingUrl) &&
    (!env.RAZORPAY_MODE || env.RAZORPAY_MODE === "test") &&
    (!env.RAZORPAY_KEY_ID || env.RAZORPAY_KEY_ID.startsWith("rzp_test_"))
  );
}

export default async function merch(request, context) {
  const url = new URL(request.url);
  const headers = new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });

  if (url.pathname !== "/api/merch")
    return Response.json({ error: "Not found." }, { status: 404, headers });

  if (!canUseStaging(process.env))
    return Response.json({ error: "Merch staging is misconfigured." }, { status: 503, headers });

  const req = {
    url: request.url,
    method: request.method,
    headers: Object.fromEntries(request.headers),
    async *[Symbol.asyncIterator]() {
      if (request.body) yield* request.body;
    },
  };

  const res = {
    statusCode: 200,
    setHeader(name, value) {
      headers.set(name, value);
    },
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(value) {
      return Response.json(value, { status: this.statusCode, headers });
    },
  };

  return handleMerch(req, res, {
    clientIp: context.ip || "unknown",
    defer: (task) => context.waitUntil(task),
  });
}
