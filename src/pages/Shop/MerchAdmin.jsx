import { useState } from "react";
import { Link } from "react-router-dom";
import { money, teeSizes } from "../../merch/catalog";
import "./merch-admin.css";

async function adminRequest(token, payload, query = "") {
  const response = await fetch("/api/merch?action=admin" + query, {
    method: payload ? "POST" : "GET",
    headers: {
      ...(token && { Authorization: "Bearer " + token }),
      ...(payload && { "Content-Type": "application/json" }),
    },
    ...(payload && { body: JSON.stringify(payload) }),
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || "Could not reach merch admin.");
    error.status = response.status;
    throw error;
  }
  return result;
}
const paise = (value) => Math.round(Number(value) * 100);
const rupees = (value) => (value == null ? "" : (value / 100).toFixed(2));
const fields = (event) => {
  const form = event.currentTarget;
  event.preventDefault();
  return new FormData(form);
};
const date = (value) => new Date(value).toLocaleString("en-IN");
const localInput = (value) =>
  value
    ? new Date(Date.parse(value) - new Date(value).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
const dateInput = (value) => (value ? new Date(value).toISOString() : null);
const lowStock = (variant) => variant.stock > 0 && variant.stock <= 2;
const inventory = (variants) =>
  variants.reduce((total, variant) => total + (variant.stock ?? 0), 0);
const availability = {
  coming_soon: "Coming soon · checkout disabled",
  active: "Available · checkout when in stock",
  sold_out: "Sold out · checkout disabled",
  hidden: "Hidden · off storefront and checkout",
};

function CurrencyInput({ label, name, value, min = 0, required = true }) {
  return (
    <label>
      {label}
      <input
        type="number"
        inputMode="decimal"
        name={name}
        min={min}
        max="100000"
        step="0.01"
        defaultValue={rupees(value)}
        required={required}
      />
    </label>
  );
}

function VariantForm({ variant, save }) {
  return (
    <form
      className="adminFields"
      onSubmit={(event) => {
        const data = fields(event);
        const stock = Number(data.get("stock"));
        save(
          "variant",
          variant.id,
          variant.revision,
          {
            stock,
            price: paise(data.get("price")),
            sale: data.get("sale") === "" ? null : paise(data.get("sale")),
            expectedStock: variant.stock,
            product: variant.product_id,
            size: variant.size,
          },
          variant.stock != null && stock < variant.stock
            ? "Reduce this size’s available inventory?"
            : null,
        );
      }}
    >
      <strong>
        {variant.colour} / {variant.size}
        {(variant.stock === 0 || lowStock(variant)) && (
          <span className="adminStockWarning">
            {variant.stock === 0 ? "Out of stock" : "Low stock"}
          </span>
        )}
      </strong>
      <label>
        Units in stock
        <input
          type="number"
          min="0"
          max="100000"
          step="1"
          name="stock"
          defaultValue={variant.stock ?? ""}
          required
        />
      </label>
      <CurrencyInput
        label="Regular price (₹)"
        name="price"
        min="1"
        value={variant.price}
      />
      <CurrencyInput
        label="Sale price (₹)"
        name="sale"
        min="1"
        value={variant.sale_price}
        required={false}
      />
      <button>Save variant</button>
    </form>
  );
}

function ProductPanel({ product, variants, save }) {
  const sizes = product.id === "tee" ? teeSizes : ["One size"];
  const remaining = sizes.filter(
    (size) => !variants.some((variant) => variant.size === size),
  );
  const ordered = [...variants].sort(
    (a, b) =>
      (sizes.includes(a.size) ? sizes.indexOf(a.size) : sizes.length) -
        (sizes.includes(b.size) ? sizes.indexOf(b.size) : sizes.length) ||
      a.colour.localeCompare(b.colour),
  );
  return (
    <article className="adminCard">
      <h3>{product.name}</h3>
      <p className="adminStockSummary">
        {inventory(variants)} recorded units ·{" "}
        {product.status === "active" &&
        !variants.some((variant) => variant.stock > 0 && variant.price != null)
          ? "Active · no priced stock"
          : availability[product.status]}
      </p>
      <form
        className="adminFields"
        onSubmit={(event) => {
          const data = fields(event);
          save(
            "product",
            product.id,
            product.revision,
            {
              name: data.get("name").trim(),
              description: data.get("description").trim(),
              status: data.get("status"),
            },
            data.get("status") === "hidden" && product.status !== "hidden"
              ? "Hide this product from the storefront and stop new checkouts for it?"
              : product.status === "active" && data.get("status") !== "active"
                ? "Take this product off sale?"
                : null,
          );
        }}
      >
        <label>
          Name
          <input
            name="name"
            defaultValue={product.name}
            required
            maxLength={100}
          />
        </label>
        <label>
          Description
          <textarea
            name="description"
            defaultValue={product.description}
            required
            maxLength={600}
          />
        </label>
        <label>
          Availability
          <select name="status" defaultValue={product.status}>
            {Object.entries(availability).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button>Save product</button>
      </form>
      {ordered.map((variant) => (
        <VariantForm key={variant.id} variant={variant} save={save} />
      ))}
      {!!remaining.length && (
        <details>
          <summary>Add a white variant</summary>
          <form
            className="adminFields"
            onSubmit={(event) => {
              const data = fields(event);
              const size = data.get("size");
              save(
                "variant",
                product.id === "cap" ? "cap-ONE" : "tee-" + size,
                null,
                {
                  product: product.id,
                  size,
                  stock: Number(data.get("stock")),
                  price: paise(data.get("price")),
                  sale: null,
                  expectedStock: null,
                },
              );
            }}
          >
            <label>
              Size
              <select name="size">
                {remaining.map((size) => (
                  <option key={size}>{size}</option>
                ))}
              </select>
            </label>
            <label>
              Stock
              <input
                name="stock"
                type="number"
                min="0"
                max="100000"
                defaultValue="0"
                required
              />
            </label>
            <CurrencyInput label="Regular price (₹)" name="price" min="1" />
            <button>Add variant</button>
          </form>
        </details>
      )}
    </article>
  );
}

function PromoForm({ promo, save }) {
  const [kind, setKind] = useState(promo?.kind ?? "percent");
  return (
    <form
      className="adminCard adminFields"
      onSubmit={(event) => {
        const data = fields(event);
        const active = data.has("active");
        save(
          "promo",
          String(data.get("code")).trim().toUpperCase(),
          promo?.revision ?? null,
          {
            kind,
            value:
              kind === "shipping"
                ? 0
                : kind === "percent"
                  ? Number(data.get("value"))
                  : paise(data.get("value")),
            minimum: paise(data.get("minimum")),
            expiry: dateInput(data.get("expiry")),
            maximum:
              data.get("maximum") === "" ? null : Number(data.get("maximum")),
            active,
          },
          promo?.active && !active
            ? "Deactivate this code for new checkouts?"
            : null,
        );
      }}
    >
      <label>
        Code
        <input
          name="code"
          defaultValue={promo?.code}
          readOnly={!!promo}
          pattern="[A-Za-z0-9\\-]{3,24}"
          maxLength={24}
          required
        />
      </label>
      <label>
        Discount type
        <select value={kind} onChange={(event) => setKind(event.target.value)}>
          <option value="percent">Percentage</option>
          <option value="fixed">Fixed amount</option>
          <option value="shipping">Free shipping</option>
        </select>
      </label>
      {kind === "percent" && (
        <label>
          Percent off
          <input
            key="percent"
            name="value"
            type="number"
            min="1"
            max="100"
            defaultValue={promo?.kind === "percent" ? promo.value : undefined}
            required
          />
        </label>
      )}
      {kind === "fixed" && (
        <CurrencyInput
          label="Amount off (₹)"
          name="value"
          min="1"
          value={promo?.kind === "fixed" ? promo.value : null}
        />
      )}
      <CurrencyInput
        label="Minimum subtotal (₹)"
        name="minimum"
        value={promo?.minimum ?? 0}
      />
      <label>
        Expires (local time)
        <input
          name="expiry"
          type="datetime-local"
          defaultValue={localInput(promo?.expires_at)}
        />
      </label>
      <label>
        Maximum uses
        <input
          name="maximum"
          type="number"
          min="1"
          max="1000000"
          step="1"
          defaultValue={promo?.maximum ?? ""}
          placeholder="Unlimited"
        />
      </label>
      <label className="adminCheck">
        <input name="active" type="checkbox" defaultChecked={promo?.active} />{" "}
        Active
      </label>
      <button>{promo ? "Save code" : "Create code"}</button>
    </form>
  );
}

function OrderPanel({ order, token, save, onError, trackingLinks }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const steps = {
    Pending: ["Pending", "Packed", "Shipped"],
    Packed: ["Packed", "Shipped"],
    Shipped: ["Shipped", "Delivered"],
  }[order.fulfilment];
  return (
    <details
      className="adminCard"
      onToggle={async (event) => {
        if (!event.currentTarget.open || detail || loading) return;
        setLoading(true);
        try {
          setDetail(
            await adminRequest(
              token,
              null,
              "&order=" + encodeURIComponent(order.id),
            ),
          );
        } catch (error) {
          onError(error);
        } finally {
          setLoading(false);
        }
      }}
    >
      <summary>
        BAG-{order.number} · {money(order.total)} · {order.status} /{" "}
        {order.fulfilment}
      </summary>
      <p>
        {date(order.created_at)}
        {order.razorpay_payment_id ? " · " + order.razorpay_payment_id : ""}
      </p>
      {loading && <p>Loading delivery details…</p>}
      {detail && (
        <>
          <ul>
            {detail.items.map((item) => (
              <li key={item.variant}>
                {item.quantity} × {item.name} · {item.size} · {item.colour}
              </li>
            ))}
          </ul>
          <p>
            {detail.customer.name} · {detail.customer.email} ·{" "}
            {detail.customer.phone}
          </p>
          <p>
            {[
              detail.customer.address1,
              detail.customer.address2,
              detail.customer.city,
              detail.customer.state,
              detail.customer.pin,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
          {!!detail.discount && (
            <p>
              Promo {detail.promo_code} · {money(detail.discount)} off
            </p>
          )}
        </>
      )}
      {detail && order.status === "paid" && ["Pending", "Packed"].includes(order.fulfilment) && (
        <details>
          <summary>Correct shipping details</summary>
          <form className="adminFields" onSubmit={(event) => save("shipping", order.id, order.revision, Object.fromEntries(fields(event)), "Save the corrected shipping details?")}>
            {[
              ["name", "Recipient name"],
              ["phone", "Delivery phone"],
              ["address1", "Street address"],
              ["address2", "Area / landmark (optional)"],
              ["city", "City"],
              ["state", "State / union territory"],
              ["pin", "PIN code"],
            ].map(([name, label]) => (
              <label key={name}>
                {label}
                <input name={name} defaultValue={detail.customer[name] ?? ""} required={name !== "address2"} maxLength={name === "pin" ? 6 : 200} pattern={name === "pin" ? "[1-9][0-9]{5}" : undefined} inputMode={name === "pin" ? "numeric" : undefined} type={name === "phone" ? "tel" : "text"} />
              </label>
            ))}
            <button>Save shipping details</button>
          </form>
        </details>
      )}
      {order.status === "paid" && steps && (
        <form
          className="adminFields"
          onSubmit={(event) => {
            const data = fields(event);
            save(
              "fulfilment",
              order.id,
              order.revision,
              {
                status: data.get("status"),
                courier: data.get("courier").trim(),
                tracking: data.get("tracking").trim(),
                ...(trackingLinks && { trackingUrl: data.get("trackingUrl").trim() }),
              },
              data.get("status") === "Shipped" && order.fulfilment !== "Shipped"
                ? "Mark as shipped and send tracking to the customer?"
                : null,
            );
          }}
        >
          <label>
            Fulfilment
            <select name="status" defaultValue={order.fulfilment}>
              {steps.map((step) => (
                <option key={step}>{step}</option>
              ))}
            </select>
          </label>
          <label>
            Carrier
            <input
              name="courier"
              maxLength={80}
              defaultValue={order.courier ?? ""}
            />
          </label>
          <label>
            Tracking number
            <input
              name="tracking"
              maxLength={120}
              defaultValue={order.tracking ?? ""}
            />
          </label>
          {trackingLinks && (
            <label>
              Tracking link (optional)
              <input name="trackingUrl" type="url" maxLength={512} defaultValue={order.tracking_url ?? ""} />
            </label>
          )}
          <button>Save fulfilment</button>
        </form>
      )}
    </details>
  );
}

const tabs = [
  "Products",
  "Orders",
  "Promotions",
  "Store settings",
  "Audit log",
];
export default function MerchAdmin() {
  const [token, setToken] = useState("");
  const [data, setData] = useState(null);
  const [page, setPage] = useState("Products");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  function report(problem) {
    setError(problem.message);
    if (problem.status === 401) {
      setToken("");
      setData(null);
    }
  }
  async function load(session = token) {
    setData(await adminRequest(session));
    setRevision((current) => current + 1);
  }
  async function login(event) {
    const input = fields(event);
    event.currentTarget.reset();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await adminRequest("", {
        kind: "login",
        email: input.get("email"),
        password: input.get("password"),
      });
      await load(result.token);
      setToken(result.token);
    } catch (problem) {
      report(problem);
    } finally {
      setBusy(false);
    }
  }
  async function save(kind, target, version, values, confirmation) {
    if (busy || (confirmation && !window.confirm(confirmation))) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await adminRequest(token, {
        kind,
        target,
        revision: version,
        data: values,
      });
      setNotice(
        {
          product: "Product saved.",
          variant: "Stock and prices saved.",
          settings: "Store settings saved.",
          delivery_pins: "Delivery PINs saved.",
          promo: "Promo code saved.",
          fulfilment: "Fulfilment saved.",
          shipping: "Shipping details saved.",
        }[kind],
      );
      try {
        await load();
      } catch (problem) {
        report(
          new Error(
            "Saved, but the latest values could not be loaded. Refresh before editing again.",
          ),
        );
        if (problem.status === 401) {
          setToken("");
          setData(null);
        }
      }
    } catch (problem) {
      report(problem);
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    setBusy(true);
    setError("");
    try {
      await load();
    } catch (problem) {
      report(problem);
    } finally {
      setBusy(false);
    }
  }
  async function moreOrders() {
    setBusy(true);
    setError("");
    try {
      const next = await adminRequest(
        token,
        null,
        "&before=" + data.orders.at(-1).number,
      );
      if (!next.orders.length) {
        setNotice("No older orders.");
        return;
      }
      setNotice("");
      setData((current) => ({
        ...current,
        orders: [...current.orders, ...next.orders],
      }));
    } catch (problem) {
      report(problem);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="merchAdmin">
      <header>
        <div>
          <Link to="/merch">← Storefront</Link>
          <h1>Merch admin</h1>
          {data && (
            <strong
              className="adminEnvironment"
              data-environment={data.environment}
            >
              {data.environment ?? "Environment unavailable"}
            </strong>
          )}
        </div>
        {data?.pilotOnly && <button type="button" disabled={busy || !data.checkout?.ready || !data.settings.enabled} onClick={async () => {
          setError(""); setNotice("");
          try {
            await adminRequest(token, {kind:"pilot"});
            setNotice("Operator checkout enabled in this browser for 20 minutes.");
          } catch (problem) { report(problem); }
        }}>Enable operator checkout</button>}
        {token && (
          <button
            type="button"
            onClick={() => {
              setToken("");
              setData(null);
              setNotice("");
              setError("");
            }}
          >
            Sign out
          </button>
        )}
      </header>
      {(error || notice) && (
        <div className="adminFeedback">
          {error && (
            <p className="adminError" role="alert">
              {error}
            </p>
          )}
          {notice && !error && (
            <p className="adminSuccess" role="status">
              {notice}
            </p>
          )}
        </div>
      )}
      {!data ? (
        <form className="adminCard adminLogin" onSubmit={login}>
          <h2>Sign in</h2>
          <label>
            Email
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      ) : (
        <>
          <nav aria-label="Admin sections">
            {tabs.map((tab) => (
              <button
                key={tab}
                type="button"
                aria-pressed={page === tab}
                onClick={() => {
                  setPage(tab);
                  setNotice("");
                }}
              >
                {tab}
              </button>
            ))}
            <button type="button" disabled={busy} onClick={refresh}>
              Refresh
            </button>
          </nav>
          <fieldset className="adminPanel" disabled={busy} key={revision}>
            <legend>{page}</legend>
            {page === "Products" && (
              <p className="adminInventoryTotal">
                <strong>{inventory(data.variants)} recorded units</strong>
                {" · Includes units held for checkout · "}
                {data.variants.filter(lowStock).length} low-stock variants (1–2
                units)
              </p>
            )}
            {page === "Products" &&
              data.products.map((product) => (
                <ProductPanel
                  key={product.id}
                  product={product}
                  variants={data.variants.filter(
                    (variant) => variant.product_id === product.id,
                  )}
                  save={save}
                />
              ))}
            {page === "Orders" && (
              <>
                {!data.orders.length && <p>No orders yet.</p>}
                {data.orders.map((order) => (
                  <OrderPanel
                    trackingLinks={data.trackingLinks}
                    key={order.id}
                    order={order}
                    save={save}
                    token={token}
                    onError={report}
                  />
                ))}
                {data.orders.length >= 30 && (
                  <button type="button" onClick={moreOrders}>
                    Load older orders
                  </button>
                )}
              </>
            )}
            {page === "Promotions" && (
              <>
                {data.promos.map((promo) => (
                  <PromoForm key={promo.code} promo={promo} save={save} />
                ))}
                <h3>New promotion</h3>
                <PromoForm save={save} />
              </>
            )}
            {page === "Store settings" && data.checkout && (
              <section className="adminCard" aria-label="Checkout readiness">
                <h3>Checkout readiness</h3>
                <ul>
                  <li>Technical configuration {data.checkout.configured ? "present" : "incomplete"}</li>
                  <li>Deployment checkout {data.checkout.deploymentEnabled ? "enabled" : "disabled"}</li>
                  {data.environment === "production" && (
                    <li>Delivery PIN allowlist {data.settings.serviceable_pins?.length ? "configured" : "empty"}</li>
                  )}
                  <li>Store switch {data.settings.enabled ? "on" : "off"}</li>
                </ul>
              </section>
            )}
            {page === "Store settings" && Array.isArray(data.settings.serviceable_pins) && (
              <form className="adminCard adminFields" onSubmit={(event) => {
                const pins = String(fields(event).get("pins") ?? "").split(/[\s,]+/).filter(Boolean);
                save("delivery_pins", "store", data.settings.revision, { pins }, pins.length ? null : "Clear the allowlist? New live checkout will be blocked.");
              }}>
                <label>
                  Serviceable delivery PINs
                  <textarea name="pins" rows={4} defaultValue={data.settings.serviceable_pins.join("\n")} />
                </label>
                <p>Enter six-digit PINs separated by commas or new lines. An empty list blocks live checkout.</p>
                <button>Save delivery PINs</button>
              </form>
            )}
            {page === "Store settings" && (
              <form
                className="adminCard adminFields"
                onSubmit={(event) => {
                  const values = fields(event);
                  const enabled = values.has("enabled");
                  save(
                    "settings",
                    "store",
                    data.settings.revision,
                    { shipping: paise(values.get("shipping")), enabled },
                    data.settings.enabled !== enabled
                      ? enabled
                        ? "Enable new checkouts for this store?"
                        : "Stop new checkouts? Existing payments can still settle."
                      : null,
                  );
                }}
              >
                <CurrencyInput
                  label="Flat shipping fee (₹)"
                  name="shipping"
                  value={data.settings.shipping}
                />
                <label className="adminCheck">
                  <input
                    type="checkbox"
                    name="enabled"
                    defaultChecked={data.settings.enabled}
                  />{" "}
                  Accept new checkouts
                </label>
                <button>Save settings</button>
              </form>
            )}
            {page === "Audit log" &&
              (data.audit.length ? (
                data.audit.map((entry) => (
                  <details
                    className="adminCard"
                    key={entry.created_at + entry.target}
                  >
                    <summary>
                      {date(entry.created_at)} · {entry.action} · {entry.target}
                    </summary>
                    <pre>{JSON.stringify(entry.changes, null, 2)}</pre>
                  </details>
                ))
              ) : (
                <p>No changes recorded.</p>
              ))}
          </fieldset>
        </>
      )}
    </section>
  );
}
