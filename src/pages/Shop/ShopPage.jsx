import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { previewProducts, money } from "../../merch/catalog";
import { policies } from "../../merch/policies";
import "./merch.css";
import StorePreview from "./StorePreview";
export default function ShopPage() {
  return import.meta.env.VITE_MERCH_PREVIEW_ONLY !== "false" ? (
    <StorePreview />
  ) : (
    <CheckoutStore />
  );
}
async function api(action, body) {
  const response = await fetch(
    `/api/merch?action=${action}`,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || "Store unavailable. Please retry.");
    error.status = response.status;
    throw error;
  }
  return data;
}
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error("Could not load secure checkout."));
    };
    document.body.appendChild(script);
  });
}
function CheckoutStore() {
  const { slug } = useParams();
  const [catalog, setCatalog] = useState({
    products: previewProducts,
    enabled: false,
    shipping: null,
  });
  const [selections, setSelections] = useState({});
  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("bag-cart"));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("bag-order"));
    } catch {
      return null;
    }
  });
  const [result, setResult] = useState(null);
  useEffect(() => {
    api("catalog")
      .then(setCatalog)
      .catch(() =>
        setMessage("Store preview — checkout is not yet available."),
      );
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem("bag-cart", JSON.stringify(cart));
    } catch {
      /* Cart still works for this page. */
    }
  }, [cart]);
  function clearMissingOrder() {
    sessionStorage.removeItem("bag-order");
    setPending(null);
    setResult(null);
  }
  async function checkOrder(order = pending) {
    if (!order) return;
    try {
      const status = await api("status", order);
      setResult(status);
      if (["paid", "paid_review"].includes(status.status)) setCart([]);
      setMessage(
        status.status === "paid"
          ? "Payment verified. Your order is confirmed."
          : status.status === "paid_review"
            ? "Payment received; stock needs review. Contact support with your order number."
            : "Not confirmed yet. Check again shortly. If debited, do not pay again.",
      );
    } catch (error) {
      if (error.status === 404) clearMissingOrder();
      setMessage(error.message);
    }
  }
  useEffect(() => {
    if (!pending) return;
    let active = true;
    const poll = async () => {
      try {
        const status = await api("status", pending);
        if (active) {
          setResult(status);
          if (["paid", "paid_review"].includes(status.status)) setCart([]);
        }
      } catch (error) {
        if (active && error.status === 404) {
          sessionStorage.removeItem("bag-order");
          setPending(null);
          setResult(null);
        }
      }
    };
    poll();
    const timer = setInterval(poll, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [pending]);
  const variants = catalog.products.flatMap((p) =>
    p.variants.map((v) => ({ ...v, name: p.name })),
  );
  const lines = cart
    .filter((line) => variants.some((v) => v.id === line.variant))
    .map((line) => ({
      ...line,
      ...variants.find((v) => v.id === line.variant),
    }));
  const subtotal = lines.reduce(
    (sum, line) => sum + line.price * line.quantity,
    0,
  );
  function add(product) {
    const selected = selections[product.id] || {};
    const variant = product.variants.find((v) => v.id === selected.variant);
    const quantity = Number(selected.quantity || 1);
    if (
      !variant?.available ||
      variant.price == null ||
      !Number.isInteger(quantity) ||
      quantity < 1
    )
      return;
    setCart((current) => {
      const count =
        (current.find((l) => l.variant === variant.id)?.quantity || 0) +
        quantity;
      if (count > variant.available) {
        setMessage("That quantity is not available.");
        return current;
      }
      return [
        ...current.filter((l) => l.variant !== variant.id),
        { variant: variant.id, quantity: count },
      ];
    });
  }
  async function pay(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("Preparing secure checkout…");
    const customer = Object.fromEntries(new FormData(event.currentTarget));
    let attempted;
    try {
      await loadCheckout();
      const order = {
        id: crypto.randomUUID(),
        token: crypto.randomUUID() + crypto.randomUUID(),
      };
      attempted = order;
      sessionStorage.setItem("bag-order", JSON.stringify(order));
      setPending(null);
      setResult(null);
      const created = await api("create", {
        ...order,
        customer,
        items: cart,
        quotedTotal: subtotal + catalog.shipping,
      });
      setPending(order);
      openCheckout(created, order, customer);
    } catch (error) {
      if (error.status === 400) clearMissingOrder();
      else if (attempted) setPending(attempted);
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  function openCheckout(created, order, customer = {}) {
    const checkout = new window.Razorpay({
      key: created.key,
      order_id: created.razorpayOrderId,
      amount: created.total,
      currency: "INR",
      name: "Bad At Games",
      description: `Merch order ${created.number}`,
      prefill: {
        name: customer.name,
        email: customer.email,
        contact: customer.phone,
      },
      handler: async (payment) => {
        try {
          await api("verify", { ...order, ...payment });
          await checkOrder(order);
        } catch (error) {
          setMessage(`${error.message} Check payment status before retrying.`);
        }
      },
      modal: {
        ondismiss: () =>
          setMessage(
            "Checkout closed. If debited, check payment status before retrying. Otherwise your reservation expires automatically.",
          ),
      },
    });
    checkout.on("payment.failed", () =>
      setMessage(
        "Payment attempt failed. Retry within Razorpay or wait for the reservation to expire.",
      ),
    );
    checkout.open();
    setMessage("Complete payment in Razorpay Checkout.");
  }
  async function resume() {
    setBusy(true);
    try {
      await loadCheckout();
      openCheckout(await api("resume", pending), pending);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="bag-store">
      <Link to="/">← Back to the studio</Link>
      <header className="store-hero">
        <p>BAD AT GAMES / THE MERCH DROP</p>
        <h1>
          GOOD THREADS.
          <br />
          BAD AT GAMES.
        </h1>
        <p>Made for off-screen adventures.</p>
      </header>
      {!catalog.enabled && (
        <p className="store-notice">
          The merch drop is getting ready. Prices and availability will be
          announced before checkout opens.
        </p>
      )}
      {catalog.enabled && catalog.testMode && (
        <p className="store-notice">
          TEST CHECKOUT — no real payment. Use Razorpay test payment details
          only.
        </p>
      )}
      <div className="store-products">
        {catalog.products
          .filter((p) => !slug || p.slug === slug)
          .map((product) => {
            const selected = selections[product.id] || {};
            const variant = product.variants.find(
              (v) => v.id === selected.variant,
            );
            return (
              <article className="store-product" key={product.id}>
                <Link to={`/merch/${product.slug}`}>
                  <img
                    src={product.image}
                    alt={`${product.name} — product preview`}
                  />
                </Link>
                <div>
                  <p>
                    {product.status === "sold_out"
                      ? "SOLD OUT"
                      : "STUDIO ESSENTIALS"}
                  </p>
                  <h2>{product.name}</h2>
                  <p>{product.description}</p>
                  <p>{money(variant?.price ?? product.variants[0]?.price)}</p>
                  {product.variants.length > 0 && (
                    <>
                      <label>
                        Size
                        <select
                          value={selected.variant || ""}
                          onChange={(e) =>
                            setSelections({
                              ...selections,
                              [product.id]: {
                                ...selected,
                                variant: e.target.value,
                              },
                            })
                          }
                        >
                          <option value="">Choose size</option>
                          {product.variants.map((v) => (
                            <option
                              key={v.id}
                              value={v.id}
                              disabled={v.available === 0}
                            >
                              {v.size} / {v.colour}
                              {v.available === 0 ? " — sold out" : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Quantity
                        <input
                          type="number"
                          min="1"
                          max={variant?.available || 1}
                          value={selected.quantity || 1}
                          onChange={(e) =>
                            setSelections({
                              ...selections,
                              [product.id]: {
                                ...selected,
                                quantity: e.target.value,
                              },
                            })
                          }
                        />
                      </label>
                      <p>
                        {variant?.available == null
                          ? "Stock to be announced"
                          : `${variant.available} available`}
                      </p>
                      <details>
                        <summary>Size guide</summary>
                        <p>
                          Oversized fit. Chest width and length for S, M, XL and
                          2XL: [SUPPLIER MEASUREMENTS PENDING]. Confirm
                          measurements before ordering.
                        </p>
                      </details>
                    </>
                  )}
                  <button
                    disabled={
                      !catalog.enabled ||
                      product.status !== "active" ||
                      !variant?.available
                    }
                    onClick={() => add(product)}
                  >
                    {product.status === "sold_out"
                      ? "Sold out"
                      : catalog.enabled
                        ? "Add to bag"
                        : "Coming soon"}
                  </button>
                </div>
              </article>
            );
          })}
      </div>
      {slug && <Link to="/merch">View all merch →</Link>}
      {slug && !catalog.products.some((p) => p.slug === slug) && (
        <p>Product not found.</p>
      )}
      <section className="store-checkout">
        <div>
          <h2>Your bag</h2>
          {!lines.length && <p>Your bag is empty.</p>}
          {lines.map((line) => (
            <div className="store-line" key={line.variant}>
              <p>
                {line.name}
                <br />
                {line.size} / {line.colour} × {line.quantity} —{" "}
                {money(line.price * line.quantity)}
              </p>
              <button
                onClick={() =>
                  setCart(cart.filter((l) => l.variant !== line.variant))
                }
              >
                Remove
              </button>
            </div>
          ))}
          <p>Subtotal: {money(subtotal)}</p>
          <p>Shipping: {money(catalog.shipping)}</p>
          <strong>
            Total:{" "}
            {catalog.shipping == null
              ? "Pending shipping configuration"
              : money(subtotal + catalog.shipping)}
          </strong>
          <p>
            India delivery. Stock and prices are checked securely before
            payment.
          </p>
        </div>
        <form onSubmit={pay}>
          <h2>Shipping details</h2>
          {[
            ["name", "Full name", "text"],
            ["email", "Email", "email"],
            ["phone", "Phone (+91 or 10 digits)", "tel"],
            ["address1", "House / flat, building and street", "text"],
            ["address2", "Area / landmark (optional)", "text"],
            ["city", "City", "text"],
            ["state", "State / union territory", "text"],
            ["pin", "PIN code", "text"],
          ].map(([name, label, type]) => (
            <label key={name}>
              {label}
              <input
                name={name}
                type={type}
                required={name !== "address2"}
                maxLength={name === "pin" ? 6 : 200}
                pattern={
                  name === "pin"
                    ? "[1-9][0-9]{5}"
                    : name === "phone"
                      ? "(\\+91)?[6-9][0-9]{9}"
                      : undefined
                }
                autoComplete={
                  {
                    name: "name",
                    email: "email",
                    phone: "tel",
                    address1: "address-line1",
                    address2: "address-line2",
                    city: "address-level2",
                    state: "address-level1",
                    pin: "postal-code",
                  }[name]
                }
              />
            </label>
          ))}
          <label className="store-consent">
            <input type="checkbox" required /> I have read the terms, shipping
            and return policies below.
          </label>
          <button
            disabled={
              !catalog.enabled ||
              !lines.length ||
              busy ||
              (pending &&
                !["expired", "paid", "paid_review"].includes(result?.status))
            }
          >
            {busy ? "Preparing…" : "Review total above & pay securely"}
          </button>
        </form>
      </section>
      <div role="status" aria-live="polite" className="store-message">
        {message}
        {result && (
          <p>
            Order {result.number}:{" "}
            {result.status === "paid"
              ? "Confirmed — payment verified"
              : result.status}
            . {result.tracking && `Tracking: ${result.tracking}`}
          </p>
        )}
        {pending && (
          <button onClick={() => checkOrder()}>Check payment status</button>
        )}
        {result?.status === "reserved" && (
          <button disabled={busy} onClick={resume}>
            Resume secure checkout
          </button>
        )}
      </div>
      <nav className="store-policies" aria-label="Store policies">
        {Object.entries(policies).map(([key, value]) => (
          <Link key={key} to={`/merch/policies/${key}`}>
            {value[0]}
          </Link>
        ))}
      </nav>
    </section>
  );
}
