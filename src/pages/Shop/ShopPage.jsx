import { useRef, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { previewShipping, previewProducts, money, sortTeeVariants } from "../../merch/catalog";
import { validateCustomer } from "../../merch/customer";
import { policies } from "../../merch/policies";
import "./merch.css";
import logo from "../../assets/images/logo-head.png";
import { dropPhotos as photos } from "../../merch/drop001";
const pictures = {
  tee: previewProducts[0].gallery,
  cap: [photos.cleanCap, photos.cap],
};
const teeMeasurements = [
  ["S", "21", "27.5", "6.5", "6.5"],
  ["M", "22", "28.5", "7", "7"],
  ["L", "23", "29.5", "7.5", "7.5"],
  ["XL", "24", "30.5", "8", "7.75"],
  ["2XL", "25", "31.5", "8.5", "8"],
];
function Photo({
  photo,
  eager = false,
  sizes = "(max-width:700px) 100vw, 50vw",
}) {
  return (
    <img
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={photo.alt}
      loading={eager ? "eager" : "lazy"}
      style={{ objectPosition: photo.position }}
    />
  );
}
function TeeListing() {
  const [back, setBack] = useState(false);
  const touchStart = useRef(null);
  const swiped = useRef(false);
  return (
    <div
      className={back ? "listingPhotos showingBack" : "listingPhotos"}
      onTouchStart={({ touches }) => {
        swiped.current = false;
        const { clientX, clientY } = touches[0];
        touchStart.current = { clientX, clientY };
      }}
      onTouchEnd={({ changedTouches }) => {
        const start = touchStart.current;
        touchStart.current = null;
        if (!start) return;
        const dx = changedTouches[0].clientX - start.clientX;
        const dy = changedTouches[0].clientY - start.clientY;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
          swiped.current = true;
          setBack(dx < 0);
        }
      }}
      onTouchCancel={() => {
        touchStart.current = null;
      }}
    >
      <Link
        to="/merch/oversized-t-shirt"
        aria-label="BAG Studio Tee — Drop 001"
        onClick={(event) => {
          if (swiped.current && event.detail) event.preventDefault();
          swiped.current = false;
        }}
      >
        <Photo photo={photos.cleanFront} />
        <Photo photo={photos.cleanBack} />
      </Link>
      <div className="listingViews" aria-label="Tee image views">
        <button aria-pressed={!back} onClick={() => setBack(false)}>
          Front
        </button>
        <button aria-pressed={back} onClick={() => setBack(true)}>
          Back
        </button>
      </div>
    </div>
  );
}
function productAvailability(product) {
  if (product.status === "coming_soon") return "Coming soon";
  if (product.status === "active" && product.variants.some(v => v.available > 0 && v.price > 0))
    return "Available";
  return "Sold out";
}
function Product({ product, add, enabled, shipping }) {
  const gallery = pictures[product.id];
  const [current, select] = useState(gallery[0]);
  const [size, choose] = useState();
  const variant =
    product.variants.find((v) => v.id === size) ??
    (product.id === "cap" ? product.variants[0] : undefined);
  const zoom = useRef();
  const index = gallery.indexOf(current);
  function stepPhoto(delta) {
    select(gallery[(index + delta + gallery.length) % gallery.length]);
  }
  const availability = productAvailability(product);
  const sold = availability === "Sold out";
  return (
    <div className="split product">
      <div>
        <button
          className="focusPhoto"
          aria-label="Zoom photograph"
          onClick={() => zoom.current.showModal()}
        >
          <Photo photo={current} eager />
          <span>Zoom +</span>
        </button>
        <div className="galleryTools">
          <button
            aria-label="Previous photograph"
            onClick={() => stepPhoto(-1)}
          >
            ←
          </button>
          <span role="status">
            {current.label} · {index + 1} / {gallery.length}
          </span>
          <button aria-label="Next photograph" onClick={() => stepPhoto(1)}>
            →
          </button>
        </div>
        <div className="thumbs">
          {gallery.map((photo) => (
            <button
              key={photo.id}
              aria-pressed={current === photo}
              onClick={() => select(photo)}
            >
              <Photo photo={photo} sizes="80px" />
            </button>
          ))}
        </div>
        <dialog ref={zoom} aria-label="Product photograph">
          <button onClick={() => zoom.current.close()}>Close ×</button>
          <img src={current.zoom} alt={current.alt} loading="lazy" />
        </dialog>
      </div>
      <div className="copy">
        <Link to="/merch">← Drop 001</Link>
        <h1>{product.name}</h1>
        <strong className="productPrice">
          {money(variant?.price ?? product.price)}
        </strong>
        {(variant?.regularPrice ?? product.regularPrice) >
          (variant?.price ?? product.price) && (
          <del className="regularPrice">
            {money(variant?.regularPrice ?? product.regularPrice)}
          </del>
        )}
        <p>{product.description}</p>
        {product.id === "tee" && (
          <>
            <p>
              Small horizontal chest logo on the left. The back carries the full
              vertical mascot and wordmark.
            </p>
            <fieldset>
              <legend>Choose size</legend>
              {product.variants.map((v) => (
                <button
                  key={v.id}
                  aria-label={
                    v.available === 0 ? v.size + " — sold out" : v.size
                  }
                  disabled={sold || v.available === 0}
                  aria-pressed={variant?.id === v.id}
                  onClick={() => choose(v.id)}
                >
                  {v.size}
                </button>
              ))}
            </fieldset>
            <details>
              <summary>Fit and size chart</summary>
              <p>Oversized fit. Measurements are in inches.</p>
              <div className="sizeChart">
                <table aria-label="Studio tee size chart in inches">
                  <thead><tr><th scope="col">Size</th><th scope="col">Chest</th><th scope="col">Length</th><th scope="col">Shoulder</th><th scope="col">Sleeve opening</th></tr></thead>
                  <tbody>{teeMeasurements.map(([size, ...values]) => (
                    <tr key={size}><th scope="row">{size}</th>{values.map((value, i) => <td key={i}>{value}</td>)}</tr>
                  ))}</tbody>
                </table>
              </div>
              <Link to="/merch/policies/contact">Ask us about sizing</Link>
            </details>
          </>
        )}
        <div className="buy">
          <button
            className="cta"
            disabled={!enabled || sold || !variant?.available || !variant.price}
            onClick={() => add(variant)}
          >
            {availability !== "Available"
              ? availability
              : !enabled
                ? "Checkout unavailable"
                : !variant
                  ? "Select a size"
                  : "Add to bag"}
          </button>
        </div>
        <details>
          <summary>Shipping & returns</summary>Prepaid delivery within India.{" "}
          {shipping == null ? "Shipping is shown at checkout." : money(shipping) + " flat shipping."}{" "}
          <Link to="/merch/policies/refunds">Returns policy</Link>
        </details>
      </div>
    </div>
  );
}
const campaignSlides = [photos.rooftop, photos.sunlit, photos.crew];
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function CampaignHero() {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia(reducedMotionQuery).matches,
  );
  useEffect(() => {
    const preference = window.matchMedia(reducedMotionQuery);
    const onChange = (event) => setReducedMotion(event.matches);
    preference.addEventListener("change", onChange);
    return () => preference.removeEventListener("change", onChange);
  }, []);
  useEffect(() => {
    if (paused || reducedMotion) return;
    const timer = setInterval(() => {
      if (!document.hidden)
        setSlide((current) => (current + 1) % campaignSlides.length);
    }, 7500);
    return () => clearInterval(timer);
  }, [paused, reducedMotion]);

  return (
    <div className="campaign" data-campaign-photo={campaignSlides[slide].id}>
      <div className="campaignCopy">
        <small>BAD AT GAMES / STUDIO MERCH</small>
        <h1>
          DROP <em>001</em>
        </h1>
        <p>White oversized studio tee</p>
        <a className="cta" href="#collection">
          Explore Drop 001 ↗
        </a>
      </div>
      <div
        className="campaignControls"
        role="group"
        aria-label="Campaign photos"
      >
        {campaignSlides.map((photo, index) => (
          <button
            key={photo.id}
            className="campaignDot"
            aria-label={photo.label}
            aria-pressed={slide === index}
            onClick={() => {
              setPaused(true);
              setSlide(index);
            }}
          >
            <span aria-hidden="true" />
          </button>
        ))}
        {!reducedMotion && (
          <button
            className="campaignPlayback"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? "Play slideshow" : "Pause slideshow"}
            title={paused ? "Play slideshow" : "Pause slideshow"}
          >
            <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
          </button>
        )}
      </div>
      <div className="campaignImages">
        {campaignSlides.map((photo, index) => (
          <picture
            key={photo.id}
            data-campaign-photo={photo.id}
            className={index === slide ? "is-active" : undefined}
            aria-hidden={index !== slide}
          >
            {photo.id === photos.crew.id && (
              <source
                media="(max-width: 700px)"
                srcSet={photos.portrait.srcSet}
                sizes="max(100vw, 71svh)"
              />
            )}
            <img
              src={photo.src}
              srcSet={photo.srcSet}
              sizes="max(100vw, 157svh)"
              width={photo.width}
              height={photo.height}
              alt={photo.alt}
              loading={index === 0 ? "eager" : "lazy"}
              fetchPriority={index === 0 ? "high" : "low"}
            />
          </picture>
        ))}
      </div>
    </div>
  );
}
function Collection({ products, testMode }) {
  return (
    <>
      <CampaignHero />
      {testMode && (
        <p className="campaignTest" role="status">
          Test store · Simulated purchases only
        </p>
      )}
      <section id="collection">
        <header className="collectionHeader">
          <h2>The collection</h2>
          <p>Drop 001 · Studio merch</p>
        </header>
        {!products.length && <p>No products are listed right now.</p>}
        <div className="split">
          {products.map((product) => (
            <article key={product.id} className="collectionProduct">
              {product.id === "tee" ? (
                <TeeListing />
              ) : (
                <Link to={"/merch/" + product.slug}>
                  <Photo photo={pictures[product.id][0]} />
                </Link>
              )}
              <Link to={"/merch/" + product.slug} className="productLabel">
                <div className="row">
                  <b>{product.name}</b>
                  <strong>
                    {money(product.price)}
                    {product.regularPrice > product.price && (
                      <del className="regularPrice">
                        {money(product.regularPrice)}
                      </del>
                    )}
                  </strong>
                </div>
                <small>
                  White ·{" "}
                  {productAvailability(product)}
                </small>
              </Link>
            </article>
          ))}
        </div>
      </section>
      {products.some((product) => product.id === "tee") && (
        <div className="story split">
          <Photo photo={photos.lifestyle} />
          <div>
            <small>THE STUDIO UNIFORM</small>
            <h2>
              From the studio
              <br />
              to the show floor.
            </h2>
            <p>
              Our first drop puts the Bad At Games mascot on the back of a
              heavyweight white tee. Up front, we kept it small.
            </p>
            <Link to="/merch/oversized-t-shirt">Explore the tee →</Link>
          </div>
        </div>
      )}
    </>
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
export default function ShopPage() {
  const navigate = useNavigate();
  const { slug } = useParams();
  const [catalog, setCatalog] = useState({
    products: previewProducts,
    enabled: false,
    shipping: previewShipping,
  });
  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("bag-cart"));
      return Array.isArray(saved) &&
        saved.every(
          (l) =>
            typeof l?.variant === "string" &&
            Number.isInteger(l.quantity) &&
            l.quantity > 0 &&
            l.quantity <= 10,
        )
        ? saved
        : [];
    } catch {
      return [];
    }
  });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [reviewCustomer, setReviewCustomer] = useState(null);
  const [pending, setPending] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("bag-order"));
    } catch {
      return null;
    }
  });
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (import.meta.env.VITE_MERCH_PREVIEW_ONLY !== "false") return;
    api("catalog")
      .then((data) =>
        setCatalog({
          ...data,
          shipping: data.shipping ?? (data.enabled ? null : previewShipping),
        }),
      )
      .catch(() =>
        setMessage("Store preview — checkout is not yet available."),
      );
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("bag-cart", JSON.stringify(cart));
    } catch {
      /* Cart still works for this page. */
    }
  }, [cart]);
  function record(status, order) {
    setResult(status);
    if (["paid", "paid_review", "refunded"].includes(status.status))
      setMessage("");
    if (
      ["paid", "paid_review"].includes(status.status) &&
      order.snapshot &&
      JSON.parse(localStorage.getItem("bag-order") || "null")?.id ===
        order.id &&
      JSON.parse(localStorage.getItem("bag-order") || "null")?.snapshot ===
        order.snapshot
    ) {
      localStorage.setItem(
        "bag-order",
        JSON.stringify({ id: order.id, token: order.token }),
      );
      if (order.snapshot === localStorage.getItem("bag-cart")) setCart([]);
    }
  }
  function clearMissingOrder() {
    localStorage.removeItem("bag-order");
    setPending(null);
    setResult(null);
  }
  async function checkOrder(order = pending) {
    if (!order) return;
    try {
      const status = await api("status", order);
      record(status, order);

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
    if (
      !pending ||
      !["checkout", "bag"].includes(slug) ||
      ["paid", "paid_review", "expired", "refunded"].includes(result?.status)
    )
      return;
    let active = true;
    let timer;
    const poll = async () => {
      try {
        const status = await api("status", pending);
        if (active) {
          record(status, pending);
        }
      } catch (error) {
        if (active && error.status === 404) {
          localStorage.removeItem("bag-order");
          setPending(null);
          setResult(null);
        }
      }
      if (active) timer = setTimeout(poll, 5000);
    };
    poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pending, slug, result?.status]);
  const products = catalog.products
    .filter((p) => p.status !== "hidden" && Object.hasOwn(pictures, p.id))
    .map((p) => ({
      ...p,
      variants: p.id === "tee" ? sortTeeVariants(p.variants) : p.variants,
      name:
        p.id === "tee" && p.name === previewProducts[0].name
          ? "BAG Studio Tee — Drop 001"
          : p.name,
      regularPrice: p.variants.find((v) => v.price)?.regularPrice,
      price:
        p.variants.find((v) => v.price)?.price ??
        p.display_price ??
        previewProducts.find((item) => item.id === p.id)?.display_price,
    }));
  const variants = products.flatMap((p) =>
    p.variants.map((v) => ({
      ...v,
      price: v.price ?? p.price,
      name: p.name,
      product: p.id,
      active: p.status === "active" && !!v.price,
    })),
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
  const [promoCode, setPromoCode] = useState("");
  const [promoQuote, setPromoQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const bagKey = JSON.stringify(cart);
  const currentQuote =
    promoQuote?.bagKey === bagKey &&
    promoQuote.subtotal === subtotal &&
    promoQuote.shipping === catalog.shipping
      ? promoQuote
      : null;
  async function applyPromo() {
    setQuoting(true);
    setMessage("");
    try {
      const quote = await api("quote", { items: cart, promoCode });
      if (quote.code) setPromoQuote({ ...quote, bagKey });
    } catch (error) {
      setPromoQuote(null);
      setMessage(error.message);
    } finally {
      setQuoting(false);
    }
  }
  function change(variant, delta) {
    const quantity =
      (cart.find((l) => l.variant === variant)?.quantity || 0) + delta;
    const updated = cart.filter((l) => l.variant !== variant);
    if (quantity > 0) updated.push({ variant, quantity });
    try {
      localStorage.setItem("bag-cart", JSON.stringify(updated));
    } catch {
      setMessage(
        "Enable site storage to save your bag and recover payment status.",
      );
      return false;
    }
    setCart(updated);
    return true;
  }
  async function pay(event) {
    event.preventDefault();
    if (
      !valid ||
      busy ||
      quoting ||
      (promoQuote && !currentQuote) ||
      (pending && !paid && result?.status !== "expired")
    )
      return;
    if (!reviewCustomer) {
      try {
        setReviewCustomer(validateCustomer(Object.fromEntries(new FormData(event.currentTarget))));
        setMessage("");
      } catch (error) {
        setMessage(error.message);
      }
      return;
    }
    setBusy(true);
    setMessage("Preparing secure checkout…");
    const customer = reviewCustomer;
    let attempted;
    try {
      await loadCheckout();
      const order = {
        snapshot: JSON.stringify(cart),
        id: crypto.randomUUID(),
        token: crypto.randomUUID() + crypto.randomUUID(),
      };
      attempted = order;
      localStorage.setItem("bag-order", JSON.stringify(order));
      setPending(null);
      setResult(null);
      const created = await api("create", {
        ...order,
        customer,
        items: cart,
        quotedTotal: currentQuote?.total ?? subtotal + catalog.shipping,
        ...(currentQuote && { promoCode: currentQuote.code }),
      });
      setPending(order);
      openCheckout(created, order, customer);
    } catch (error) {
      if ([400, 429].includes(error.status)) clearMissingOrder();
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
      theme: { color: "#B91D19" },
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
  const { policy } = useParams();
  const policyContent = Object.hasOwn(policies, policy)
    ? policies[policy]
    : null;
  const product = products.find((p) => p.slug === slug);
  const checkout = slug === "checkout";
  const valid =
    lines.length > 0 &&
    lines.length === cart.length &&
    lines.every((l) => l.price && l.quantity <= l.available && l.active) &&
    catalog.enabled &&
    catalog.shipping != null;
  const paid = ["paid", "paid_review", "refunded"].includes(result?.status);
  const landing = !slug && !policy;
  const [scrolled, setScrolled] = useState(() => window.scrollY > 24);
  useEffect(() => {
    if (!landing) return;
    const update = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [landing]);
  return (
    <div className={landing ? "merch merchCampaign" : "merch"}>
      <nav data-scrolled={scrolled} aria-label="Merch navigation">
        <Link to="/">
          <img src={logo} alt="Bad At Games home" />
        </Link>
        <Link to="/merch">Drop 001</Link>
        {products.some((product) => product.id === "tee") && (
          <Link to="/merch/oversized-t-shirt">Apparel</Link>
        )}
        {products.some((product) => product.id === "cap") && (
          <Link to="/merch/cap">Caps</Link>
        )}
        <Link to="/merch/bag">
          Bag ({cart.reduce((n, l) => n + l.quantity, 0)})
        </Link>
      </nav>
      {catalog.testMode && !landing && (
        <p role="status">Test store · Simulated purchases only</p>
      )}
      {message && (
        <div className="paymentNote" role="status">
          {message}
          <button aria-label="Dismiss notice" onClick={() => setMessage("")}>
            ×
          </button>
        </div>
      )}
      {policy ? (
        <article>
          <Link to="/merch">← Store</Link>
          <h1>{policyContent?.[0] || "Page unavailable"}</h1>
          {policy === "contact" && <p>Email <a href="mailto:badatgamesstudio@gmail.com">badatgamesstudio@gmail.com</a> for help with an order.</p>}
          {policyContent?.[1]?.map(([title, copy]) => (
            <div className="policyText" key={title}>
              <h2>{title}</h2>
              <p>{copy}</p>
            </div>
          ))}
        </article>
      ) : !slug ? (
        <Collection products={products} testMode={catalog.testMode} />
      ) : product ? (
        <Product
          key={slug}
          product={product}
          enabled={
            catalog.enabled &&
            product.status === "active" &&
            product.variants.some((v) => v.available > 0)
          }
          shipping={catalog.enabled ? catalog.shipping : null}
          add={(v) => {
            if (
              (cart.find((l) => l.variant === v.id)?.quantity || 0) >=
              Math.min(10, v.available)
            )
              return setMessage("Maximum available quantity already in bag.");
            if (!change(v.id, 1)) return;
            navigate("/merch/bag");
          }}
        />
      ) : checkout || slug === "bag" ? (
        <section className="orderPage">
          <h1>
            {paid && !cart.length
              ? "Order confirmation"
              : checkout
                ? "Checkout"
                : "Your bag"}
          </h1>
          {pending && (!cart.length || (pending.snapshot && !paid)) && (
            <div
              className={paid ? "receipt receiptConfirmed" : "receipt"}
              role="status"
            >
              {result ? (
                <p>
                  Order {result.number} ·{" "}
                  {
                    {
                      paid: "Payment verified · Order confirmed",
                      paid_review: "Payment received · Stock under review",
                      refunded: "Refunded",
                      expired: "Reservation expired",
                      reserved: "Awaiting payment",
                    }[result.status]
                  }{" "}
                </p>
              ) : (
                "Checking payment…"
              )}
              {!paid && (
                <button onClick={() => checkOrder()}>
                  Check payment status
                </button>
              )}
              {result?.status === "reserved" && (
                <button className="cta" disabled={busy} onClick={resume}>
                  Resume secure checkout
                </button>
              )}
              {paid && result?.total != null && (
                <p>Total paid · {money(result.total)}</p>
              )}
              {result?.tracking && (
                <p>
                  {result.courier} · Tracking {result.tracking}
                  {result.trackingUrl && (
                    <> · <a href={result.trackingUrl} target="_blank" rel="noreferrer">Track your parcel</a></>
                  )}
                </p>
              )}
              <Link to="/merch/policies/contact">Contact support →</Link>
              {paid && (
                <Link className="receiptStore" to="/merch">
                  Back to the store ↗
                </Link>
              )}
            </div>
          )}
          <div className="split checkout">
            {checkout ? (
              <form
                id="merch-delivery"
                className="deliveryForm"
                onSubmit={pay}
                hidden={paid && !cart.length}
              >
                <h2>Delivery details</h2>
                <p>India only · Prepaid</p>
                {reviewCustomer && (
                  <section aria-label="Review delivery details">
                    <h3>Review your contact and address</h3>
                    <p>{reviewCustomer.name}<br />{reviewCustomer.email}<br />{reviewCustomer.phone}</p>
                    <p>{[reviewCustomer.address1, reviewCustomer.address2, reviewCustomer.city, reviewCustomer.state, reviewCustomer.pin, reviewCustomer.country].filter(Boolean).join(", ")}</p>
                    <button type="button" disabled={busy} onClick={() => setReviewCustomer(null)}>Edit details</button>
                  </section>
                )}
                <div hidden={!!reviewCustomer}>
                  <div className="deliveryFields">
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
                      <label
                        key={name}
                        className={
                          ["name", "address1", "address2"].includes(name)
                            ? "wide"
                            : undefined
                        }
                      >
                        {label}
                        <input
                          name={name}
                          inputMode={name === "pin" ? "numeric" : undefined}
                          type={type}
                          required={name !== "address2"}
                          maxLength={name === "pin" ? 6 : 200}
                          pattern={name === "pin" ? "[1-9][0-9]{5}" : undefined}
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
                  </div>
                  <label className="store-consent">
                    <input type="checkbox" required /> I have read the terms,
                    shipping and return policies below.
                  </label>
                </div>
              </form>
            ) : (
              <div className="bagItems">
                {!cart.length && !paid && <p>Your bag is empty.</p>}
                {lines.map((l) => (
                  <div key={l.variant} className="line">
                    <Photo photo={pictures[l.product][0]} sizes="100px" />
                    <div>
                      <b>{l.name}</b>
                      <p>White / {l.size}</p>
                      <button
                        aria-label="Decrease quantity"
                        disabled={l.quantity <= 1}
                        onClick={() => change(l.variant, -1)}
                      >
                        −
                      </button>{" "}
                      {l.quantity}{" "}
                      <button
                        aria-label="Increase quantity"
                        disabled={
                          !l.available ||
                          l.quantity >= Math.min(10, l.available)
                        }
                        onClick={() => change(l.variant, 1)}
                      >
                        +
                      </button>
                      <button onClick={() => change(l.variant, -l.quantity)}>
                        Remove
                      </button>
                      {(!l.active || !(l.available >= l.quantity)) && (
                        <p>Unavailable in this quantity</p>
                      )}
                    </div>
                    <strong>{money(l.price * l.quantity)}</strong>
                  </div>
                ))}
                {cart.length !== lines.length && (
                  <button
                    onClick={() =>
                      setCart(
                        cart.filter((l) =>
                          variants.some((v) => v.id === l.variant),
                        ),
                      )
                    }
                  >
                    Remove discontinued items
                  </button>
                )}
                <Link to="/merch">← Continue shopping</Link>
              </div>
            )}
            <div className="summary" hidden={paid && !cart.length}>
              <h2>Order summary</h2>
              {checkout && (
                <div className="bagItems">
                  {!cart.length && <p>{paid ? "" : "Your bag is empty."}</p>}
                  {lines.map((l) => (
                    <div key={l.variant} className="line">
                      <Photo photo={pictures[l.product][0]} sizes="100px" />
                      <div>
                        <b>{l.name}</b>
                        <p>White / {l.size}</p>
                        <button
                          aria-label="Decrease quantity"
                          disabled={l.quantity <= 1}
                          onClick={() => change(l.variant, -1)}
                        >
                          −
                        </button>{" "}
                        {l.quantity}{" "}
                        <button
                          aria-label="Increase quantity"
                          disabled={
                            !l.available ||
                            l.quantity >= Math.min(10, l.available)
                          }
                          onClick={() => change(l.variant, 1)}
                        >
                          +
                        </button>
                        <button onClick={() => change(l.variant, -l.quantity)}>
                          Remove
                        </button>
                        {(!l.active || !(l.available >= l.quantity)) && (
                          <p>Unavailable in this quantity</p>
                        )}
                      </div>
                      <strong>{money(l.price * l.quantity)}</strong>
                    </div>
                  ))}
                  {cart.length !== lines.length && (
                    <button
                      onClick={() =>
                        setCart(
                          cart.filter((l) =>
                            variants.some((v) => v.id === l.variant),
                          ),
                        )
                      }
                    >
                      Remove discontinued items
                    </button>
                  )}
                  <Link to="/merch">← Continue shopping</Link>
                </div>
              )}
              {catalog.promos && catalog.enabled && lines.length > 0 && (
                <div className="promoEntry">
                  {currentQuote ? (
                    <div className="promoApplied">
                      <span>{currentQuote.code} applied</span>
                      <button
                        type="button"
                        onClick={() => {
                          setPromoQuote(null);
                          setPromoCode("");
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <>
                      {promoQuote && (
                        <p role="status">
                          Bag changed. Apply your code again or remove it.
                        </p>
                      )}
                      <label>
                        Promo code
                        <input
                          value={promoCode}
                          maxLength={24}
                          onChange={(e) => setPromoCode(e.target.value)}
                          autoComplete="off"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={quoting || promoCode.trim().length < 3}
                        onClick={applyPromo}
                      >
                        {quoting ? "Checking…" : "Apply"}
                      </button>
                      {promoQuote && (
                        <button
                          type="button"
                          onClick={() => {
                            setPromoQuote(null);
                            setPromoCode("");
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
              {[
                ["Subtotal", subtotal],
                ["Shipping", lines.length ? catalog.shipping : 0],
                ...(currentQuote?.discount
                  ? [["Promo savings", -currentQuote.discount]]
                  : []),
                [
                  "Total",
                  lines.length
                    ? (currentQuote?.total ?? subtotal + catalog.shipping)
                    : 0,
                ],
              ].map(([key, n]) => (
                <div className="row" key={key}>
                  {key}
                  <b>{money(n)}</b>
                </div>
              ))}
              {!checkout ? (
                <button
                  className="cta"
                  disabled={!valid}
                  onClick={() => navigate("/merch/checkout")}
                >
                  Checkout →
                </button>
              ) : (
                <button
                  className="cta"
                  type="submit"
                  form="merch-delivery"
                  disabled={
                    !valid ||
                    quoting ||
                    (promoQuote && !currentQuote) ||
                    !lines.length ||
                    busy ||
                    (pending &&
                      !["expired", "paid", "paid_review", "refunded"].includes(
                        result?.status,
                      ))
                  }
                >
                  {busy ? "Preparing…" : reviewCustomer ? "Pay securely with Razorpay" : "Review delivery details"}
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <article>
          Product unavailable. <Link to="/merch">Shop Drop 001</Link>
        </article>
      )}
      <footer className="merchFooter">
        <Link to="/">
          <img src="/hero_logo.svg" alt="Bad At Games" />
        </Link>
        <div className="merchFooterLinks">
          {Object.entries(policies).map(([id, [title]]) => (
            <Link key={id} to={"/merch/policies/" + id}>
              {title}
            </Link>
          ))}
        </div>
      </footer>
    </div>
  );
}
