import { useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import { money } from "../../merch/catalog";
import { merchMetadata, merchOrigin, siteTabTitle } from "../../merch/metadata";
import { policies, supportEmail } from "../../merch/policies";

const policyLabels = {
  privacy: "Privacy",
  terms: "Terms & conditions",
  shipping: "Shipping & delivery",
  refunds: "Cancellations & returns",
  contact: "Customer support",
};

export function MerchHead({ slug, policy, policyTitle, product }) {
  const privatePage = slug === "bag" || slug === "checkout";
  const title = product?.name || policyTitle || (slug === "bag" ? "Your bag" : slug === "checkout" ? "Checkout" : "Drop 001 · Studio merch");
  const fullTitle = !slug && !policy ? merchMetadata.title : title + " | Bad At Games";
  const description = product?.description || merchMetadata.description;
  const url = merchOrigin + "/merch" + (policy ? "/policies/" + policy : slug ? "/" + slug : "");
  const image = product?.image ? merchOrigin + product.image : merchMetadata.image;
  const alt = product?.name || merchMetadata.alt;
  const robots = privatePage || (slug && !product) ? "noindex, follow" : "index, follow";

  // Update the initial HTML tags in place so social and search tags stay unique.
  useEffect(() => {
    const values = {
      title: siteTabTitle,
      canonical: url,
      robots,
      description,
      "og:title": fullTitle,
      "og:description": description,
      "og:url": url,
      "og:image": image,
      "og:image:alt": alt,
      "twitter:title": fullTitle,
      "twitter:description": description,
      "twitter:image": image,
      "twitter:image:alt": alt,
    };
    const restore = [...document.head.querySelectorAll("[data-page-meta]")].map(tag => {
      const value = values[tag.dataset.pageMeta];
      const field = { TITLE: "textContent", LINK: "href", META: "content" }[tag.tagName];
      const previous = tag.dataset.siteValue ?? tag[field];
      tag[field] = value;
      return () => { tag[field] = previous; };
    });
    return () => restore.forEach(reset => reset());
  }, [fullTitle, url, robots, description, image, alt]);

  return null;
}

export function PolicyPage({ policy, content }) {
  const [heading, sections = []] = content || ["Page unavailable"];
  return (
    <article className="merchPolicy">
      <header>
        <Link to="/merch">← Back to the store</Link>
        <h1>{heading}</h1>
      </header>
      <div className="policyLayout">
        <aside aria-label="Merch policies" className="policyLinks">
          {Object.keys(policies).map(id => (
            <NavLink key={id} to={"/merch/policies/" + id}>{policyLabels[id]}</NavLink>
          ))}
        </aside>
        <div className="policyBody">
          {policy === "contact" && (
            <p className="policyContact">Email <a href={"mailto:" + supportEmail}>{supportEmail}</a> for help with an order.</p>
          )}
          {sections.map(([title, copy]) => (
            <div className="policyText" key={title}>
              <h2>{title}</h2>
              <p>{copy}</p>
            </div>
          ))}
          {content && policy !== "contact" && <Link className="policyContactLink" to="/merch/policies/contact">Contact customer support →</Link>}
        </div>
      </div>
    </article>
  );
}

const receiptCopy = {
  paid: ["Order confirmed", "Payment verified", "We’ll email your tracking details after dispatch.", "success"],
  paid_review: ["Payment received", "Stock under review", "We’re checking stock and will contact you about your order. Please do not pay again.", "warning"],
  refunded: ["Refund processed", "Refunded", "Your payment provider determines when the refund appears.", "info"],
  expired: ["Reservation expired", "Expired", "Check with support if you were charged before trying again.", "warning"],
  reserved: ["Awaiting payment", "Reserved", "If you were charged, check payment status before trying again.", "info"],
};

export function OrderReceipt({ result, busy, checkOrder, resume }) {
  const [title, status, next, tone] = receiptCopy[result?.status] ||
    ["Checking payment…", "Payment status", "Check again shortly if your payment is still processing.", "info"];
  const final = ["paid", "paid_review", "refunded"].includes(result?.status);
  return (
    <div className={final ? "receipt receiptFinal" : "receipt"} data-tone={tone}>
      <div role="status">
        {tone === "success" && <span className="receiptMark" aria-hidden="true">✓</span>}
        {final ? <h1>{title}</h1> : <h2>{title}</h2>}
        <dl className="receiptDetails">
          {result?.number && <div><dt>Order reference</dt><dd>{result.number}</dd></div>}
          <div><dt>Status</dt><dd>{status}</dd></div>
          {final && result.total != null && <div><dt>{result.status === "refunded" ? "Original payment" : "Amount paid"}</dt><dd>{money(result.total)}</dd></div>}
        </dl>
        <p>{next}</p>
        {result?.tracking && (
          <p>
            {result.courier} · Tracking {result.tracking}
            {result.trackingUrl && <> · <a href={result.trackingUrl} target="_blank" rel="noreferrer">Track your parcel</a></>}
          </p>
        )}
      </div>
      <div className="receiptActions">
        {result?.status === "reserved" && <button className="cta" disabled={busy} onClick={resume}>Resume secure checkout</button>}
        {checkOrder && <button type="button" onClick={() => checkOrder()}>Check payment status</button>}
        {final && <Link className="cta" to="/merch">Back to the store ↗</Link>}
        <Link to="/merch/policies/contact">Contact support →</Link>
      </div>
    </div>
  );
}
