import { createClient } from "@supabase/supabase-js";
import { validateShipping } from "../src/merch/customer.js";
import { checkoutEnabled, checkoutReadiness } from "./merch-core.js";
import { grantPilot } from "./merch-pilot.js";

const codePattern = /^[A-Z0-9-]{3,24}$/;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const products = ["tee", "cap"];
const integer = (value, min, max) =>
  Number.isSafeInteger(value) && value >= min && value <= max;
const text = (value, length) =>
  typeof value === "string" && value.trim() !== "" && value.length <= length;

function validTrackingUrl(value) {
  if (value == null || value === "") return true;
  if (!text(value, 512) || !/^https:\/\/[a-z0-9.-]+(?::[0-9]{1,5})?(?:[/?#][^\s\\]*)?$/i.test(value)) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function validChange({ kind, target, revision, data }) {
  if (
    !data ||
    !text(target, 40) ||
    !(revision === null || integer(revision, 0, 2147483647))
  )
    return false;
  switch (kind) {
    case "product":
      return (
        products.includes(target) &&
        text(data.name, 100) &&
        text(data.description, 600) &&
        ["coming_soon", "active", "sold_out", "hidden"].includes(data.status)
      );
    case "variant":
      return (
        products.includes(data.product) &&
        (data.product === "tee"
          ? ["S", "M", "L", "XL", "2XL"].includes(data.size)
          : data.size === "One size") &&
        target === (data.product === "cap" ? "cap-ONE" : "tee-" + data.size) &&
        integer(data.stock, 0, 100000) &&
        integer(data.price, 100, 10000000) &&
        (data.sale === null || integer(data.sale, 100, data.price - 1)) &&
        (data.expectedStock === null || integer(data.expectedStock, 0, 100000))
      );
    case "delivery_pins":
      return target === "store" && revision !== null && Array.isArray(data.pins) &&
        data.pins.every((pin) => typeof pin === "string" && /^[1-9][0-9]{5}$/.test(pin));
    case "settings":
      return (
        typeof data.enabled === "boolean" && integer(data.shipping, 0, 1000000)
      );
    case "promo":
      return (
        codePattern.test(target) &&
        typeof data.active === "boolean" &&
        integer(data.minimum, 0, 100000000) &&
        (data.maximum === null || integer(data.maximum, 1, 1000000)) &&
        (data.expiry === null ||
          (text(data.expiry, 32) &&
            Number.isFinite(Date.parse(data.expiry)))) &&
        (data.kind === "percent"
          ? integer(data.value, 1, 100)
          : data.kind === "fixed"
            ? integer(data.value, 100, 100000000)
            : data.kind === "shipping" && data.value === 0)
      );
    case "shipping":
      return uuidPattern.test(target) && revision !== null;
    case "fulfilment":
      return (
        uuidPattern.test(target) &&
        ["Pending", "Packed", "Shipped", "Delivered"].includes(data.status) &&
        typeof data.courier === "string" &&
        data.courier.length <= 80 &&
        typeof data.tracking === "string" &&
        data.tracking.length <= 120 &&
        validTrackingUrl(data.trackingUrl) &&
        (!["Shipped", "Delivered"].includes(data.status) ||
          (text(data.courier, 80) && text(data.tracking, 120)))
      );
    default:
      return false;
  }
}

function canManage(user, operators) {
  return !!user?.email_confirmed_at && operators.includes(user.id);
}

async function signIn(input, env, operators, res) {
  if (
    !env.MERCH_ADMIN_PUBLISHABLE_KEY ||
    !text(input?.email, 200) ||
    !text(input?.password, 256)
  )
    return res
      .status(400)
      .json({ error: "Sign-in unavailable or incomplete." });
  const client = createClient(
    env.SUPABASE_URL,
    env.MERCH_ADMIN_PUBLISHABLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const { data, error } = await client.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });
  if (error || !data.session || !canManage(data.user, operators))
    return res.status(401).json({ error: "Sign-in failed." });
  return res.status(200).json({ token: data.session.access_token });
}

export async function handleMerchAdmin(
  req,
  res,
  { client, env, readBody, onShipped },
) {
  const operators = (env.MERCH_ADMIN_USER_IDS || env.MERCH_ADMIN_USER_ID || "")
    .split(",")
    .map((id) => id.trim().toLowerCase())
    .filter((id) => uuidPattern.test(id));
  if (!operators.length || !env.SUPABASE_URL)
    return res
      .status(503)
      .json({ error: "Admin access has not been configured." });
  if (req.method === "POST" && req.headers.origin !== env.STORE_ORIGIN)
    return res.status(403).json({ error: "Origin not allowed." });
  if (!["GET", "POST"].includes(req.method))
    return res.status(405).json({ error: "Method not allowed." });
  let input;
  if (req.method === "POST") {
    try {
      input = JSON.parse((await readBody(req)).toString("utf8"));
    } catch {
      return res.status(400).json({ error: "Invalid request." });
    }
    if (input?.kind === "login") return signIn(input, env, operators, res);
  }

  const auth = req.headers.authorization;
  if (
    typeof auth !== "string" ||
    !auth.startsWith("Bearer ") ||
    auth.length > 9000
  )
    return res.status(401).json({ error: "Sign in to manage merch." });
  const db = client();
  const {
    data: { user },
    error,
  } = await db.auth.getUser(auth.slice(7));
  if (error || !user)
    return res.status(401).json({ error: "Session expired. Sign in again." });
  if (!canManage(user, operators))
    return res.status(403).json({ error: "Merch admin access required." });

  if (req.method === "POST") {
    if (input?.kind === "pilot") {
      if (env.RAZORPAY_MODE === "live") {
        const { data, error } = await db.from("merch_settings").select("enabled,serviceable_pins").single();
        if (error || !data?.enabled || !data.serviceable_pins?.length)
          return res.status(409).json({ error: "Set delivery PINs and turn on the store switch first." });
      }
      return checkoutEnabled(env) && grantPilot(res, env)
        ? res.status(200).json({ ok: true })
        : res.status(409).json({ error: "Operator checkout is unavailable here." });
    }
    if (!input || !validChange(input))
      return res.status(400).json({ error: "Check the values and try again." });
    if (input.kind === "delivery_pins") {
      if (env.RAZORPAY_MODE !== "live")
        return res.status(400).json({ error: "Delivery PIN management is available in production." });
      const result = await db.rpc("merch_set_delivery_pins", {
        p_actor: user.id,
        p_revision: input.revision,
        p_pins: input.data.pins,
      });
      if (result.error?.message === "admin_conflict")
        return res.status(409).json({ error: "Store settings changed. Refresh and try again." });
      if (result.error) throw Error("admin_update_failed");
      return res.status(200).json({ ok: true });
    }
    if (input.kind === "shipping") {
      let shipping;
      try {
        shipping = validateShipping(input.data);
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }
      const result = await db.rpc("merch_correct_shipping", {
        p_actor: user.id,
        p_order: input.target,
        p_revision: input.revision,
        p_shipping: shipping,
      });
      if (result.error?.message === "delivery_unavailable")
        return res.status(400).json({ error: "Delivery is unavailable for this PIN code." });
      if (result.error?.message === "shipping_conflict")
        return res.status(409).json({ error: "This order changed or can no longer be edited. Refresh and check its status." });
      if (result.error) throw Error("admin_update_failed");
      return res.status(200).json({ ok: true });
    }
    const result = await db.rpc("merch_admin_write", {
      p_actor: user.id,
      p_kind: input.kind,
      p_target: input.target,
      p_revision: input.revision,
      p_data: input.data,
    });
    if (result.error) {
      const message = {
        admin_conflict: "This record changed. Refresh and try again.",
        stock_reserved: "Stock cannot be lower than current reservations.",
        promo_already_reserved:
          "The limit cannot be lower than orders already using this code.",
        fulfilment_conflict:
          "Fulfilment changed or payment is awaiting review.",
      }[result.error.message];
      if (message) return res.status(409).json({ error: message });
      throw Error("admin_update_failed");
    }
    if (input.kind === "fulfilment" && input.data.status === "Shipped")
      onShipped(db, input.target);
    return res.status(200).json({ ok: true });
  }

  const url = new URL(req.url, "https://local.invalid");
  const order = url.searchParams.get("order");
  if (order) {
    if (!uuidPattern.test(order))
      return res.status(400).json({ error: "Invalid order reference." });
    const result = await db
      .from("merch_orders")
      .select("customer,items,subtotal,shipping,discount,promo_code")
      .eq("id", order)
      .maybeSingle();
    if (result.error) throw Error("admin_read_failed");
    return result.data
      ? res.status(200).json(result.data)
      : res.status(404).json({ error: "Order not found." });
  }

  const before = url.searchParams.get("before");
  const orderColumns = "id,number,created_at,status,fulfilment,total,courier,tracking,revision,razorpay_payment_id";
  const listOrders = (columns) => {
    const query = db.from("merch_orders").select(columns)
      .order("number", { ascending: false }).limit(30);
    return before && /^[0-9]{1,12}$/.test(before) ? query.lt("number", before) : query;
  };
  let trackingLinks = true;
  const orders = listOrders(orderColumns + ",tracking_url").then((result) => {
    if (result.error?.code !== "42703") return result;
    trackingLinks = false;
    return listOrders(orderColumns);
  });
  const results = await Promise.all([
    db
      .from("merch_products")
      .select("id,name,description,status,revision")
      .order("id"),
    db
      .from("merch_variants")
      .select("id,product_id,size,colour,stock,price,sale_price,revision")
      .order("id"),
    db.from("merch_settings").select(env.RAZORPAY_MODE === "live" ? "enabled,shipping,revision,serviceable_pins" : "enabled,shipping,revision").single(),
    db
      .from("merch_promos")
      .select("code,kind,value,minimum,expires_at,maximum,active,revision")
      .order("code"),
    orders,
    db
      .from("merch_admin_audit")
      .select("created_at,action,target,changes")
      .order("id", { ascending: false })
      .limit(30),
  ]);
  if (results.some((entry) => entry.error)) throw Error("admin_read_failed");
  const [products, variants, settings, promos, history, audit] = results.map(
    (entry) => entry.data,
  );
  const environment =
    env.VERCEL_ENV === "production" || env.RAZORPAY_MODE === "live"
      ? "production"
      : env.RAZORPAY_MODE === "test"
        ? "staging"
        : "unconfigured";
  return res.status(200).json({
    environment,
    pilotOnly: env.MERCH_PILOT_ONLY === "true",
    checkout: { ...checkoutReadiness(env), ready: checkoutEnabled(env) && (env.RAZORPAY_MODE !== "live" || !!settings.serviceable_pins?.length) },
    products,
    variants,
    settings,
    promos,
    orders: history,
    trackingLinks,
    audit,
  });
}

export function normalizePromo(value) {
  if (value == null || value === "") return null;
  if (
    typeof value !== "string" ||
    !codePattern.test(value.trim().toUpperCase())
  )
    throw Error("invalid_promo");
  return value.trim().toUpperCase();
}
