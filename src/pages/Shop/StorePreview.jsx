import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { previewProducts, money } from "../../merch/catalog";
import { detailBlocks, dropPhotos, teeHighlights } from "../../merch/drop001";
import { policies } from "../../merch/policies";
import SEO from "../../components/SEOComp/SEO";
import "./drop001.css";

function Photo({
  photo,
  className = "",
  sizes = "(max-width: 760px) 100vw, 50vw",
  eager = false,
}) {
  return (
    <img
      className={className}
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={sizes}
      alt={photo.alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      width={photo.width}
      height={photo.height}
      style={{ objectPosition: photo.position }}
    />
  );
}

function ProductGallery({ product }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  const photos = product.gallery;
  const current = photos[active];
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);
  function move(direction) {
    setActive((index) => (index + direction + photos.length) % photos.length);
  }
  return (
    <div className="drop-gallery">
      <button
        className="drop-gallery-main"
        type="button"
        aria-label={`Enlarge photograph: ${current.label}`}
        onClick={() => {
          dialog.current.showModal();
          setOpen(true);
        }}
      >
        <Photo photo={current} sizes="(max-width: 760px) 90vw, 52vw" eager />
        <span className="drop-zoom" aria-hidden="true">
          ↗
        </span>
        <span className="drop-image-index">
          {String(active + 1).padStart(2, "0")} /{" "}
          {String(photos.length).padStart(2, "0")}
        </span>
      </button>
      <p className="drop-gallery-caption" aria-live="polite">
        {current.label}
        <span>REAL STUDIO MERCH / DROP 001</span>
      </p>
      <div
        className="drop-thumbnails"
        role="group"
        aria-label="Product photographs"
      >
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            aria-label={`Show photograph ${index + 1}: ${photo.label}`}
            aria-pressed={active === index}
            onClick={() => setActive(index)}
          >
            <Photo photo={photo} sizes="(max-width: 760px) 15vw, 8vw" />
            <span>{String(index + 1).padStart(2, "0")}</span>
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="drop-lightbox"
        aria-label="Enlarged product photographs"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current.close();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            move(1);
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            move(-1);
          }
        }}
      >
        {open && (
          <div className="drop-lightbox-content">
            <button
              type="button"
              className="drop-lightbox-close"
              onClick={() => dialog.current.close()}
            >
              CLOSE <span aria-hidden="true">×</span>
            </button>
            <img src={current.zoom} alt={current.alt} />
            <div className="drop-lightbox-controls">
              <button
                type="button"
                onClick={() => move(-1)}
                aria-label="Previous photograph"
              >
                ←
              </button>
              <p aria-live="polite">
                {active + 1} / {photos.length} — {current.label}
              </p>
              <button
                type="button"
                onClick={() => move(1)}
                aria-label="Next photograph"
              >
                →
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

function FeaturedTee({ product }) {
  const [selectedSize, setSelectedSize] = useState("");
  const selected = product.variants.find(
    (variant) => variant.size === selectedSize,
  );
  const price = selected?.price ?? product.variants[0]?.price;
  return (
    <section
      className="drop-feature drop-wrap"
      id="studio-tee"
      aria-labelledby="drop-tee-title"
    >
      <ProductGallery product={product} />
      <div className="drop-product-info">
        <p className="drop-eyebrow">DROP 001 / THE ORIGINAL</p>
        <h2 id="drop-tee-title" tabIndex={-1}>
          {product.title}
        </h2>
        <p className="drop-metadata">White / Oversized / 240 GSM</p>
        <p className="drop-tagline">{product.tagline}</p>
        <p className="drop-description">{product.details}</p>
        <dl className="drop-highlights">
          {teeHighlights.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <fieldset className="drop-size-options">
          <legend>
            SELECT SIZE{selectedSize && <span> / {selectedSize}</span>}
          </legend>
          {product.variants.map((variant) => (
            <button
              key={variant.id}
              type="button"
              aria-pressed={selectedSize === variant.size}
              disabled={variant.available === 0}
              onClick={() => setSelectedSize(variant.size)}
            >
              {variant.size}
              {variant.available === 0 && (
                <span className="drop-sr-only"> — sold out</span>
              )}
            </button>
          ))}
        </fieldset>
        <details className="drop-size-guide">
          <summary>
            SIZE GUIDE <span aria-hidden="true">+</span>
          </summary>
          <p>
            Measurements coming soon. Verified garment measurements will be
            added here before ordering opens.
          </p>
        </details>
        <div className="drop-purchase">
          <p className="drop-price">
            {price == null ? "Price to be announced" : money(price)}
          </p>
          <p className="drop-stock">
            {selected?.available == null
              ? "Stock availability to be announced."
              : selected.available === 0
                ? "This size is sold out."
                : `${selected.available} available in this size.`}
          </p>
          <button type="button" className="drop-checkout" disabled>
            COMING SOON <span aria-hidden="true">↗</span>
          </button>
          <p className="drop-preview-note">
            DROP 001 PREVIEW / CHECKOUT IS NOT OPEN YET
          </p>
        </div>
      </div>
    </section>
  );
}

function StudioCap({ product }) {
  return (
    <section
      className="drop-cap drop-wrap"
      id="studio-cap"
      aria-labelledby="drop-cap-title"
    >
      <div className="drop-cap-photo">
        <Photo photo={dropPhotos.cap} sizes="(max-width: 760px) 90vw, 45vw" />
      </div>
      <div className="drop-cap-copy">
        <p className="drop-eyebrow">THE OTHER STUDIO ESSENTIAL</p>
        <h2 id="drop-cap-title" tabIndex={-1}>
          {product.title}
        </h2>
        <p>{product.description}</p>
        <span className="drop-sold-out">
          {product.status === "sold_out" ? "SOLD OUT" : "COMING SOON"}
        </span>
        <p className="drop-muted">No restock date announced.</p>
      </div>
    </section>
  );
}

// Presentation only: uses the existing preview catalog; never loads a payment API.
export default function StorePreview() {
  const { slug } = useParams();
  const tee = previewProducts.find((product) => product.id === "tee");
  const cap = previewProducts.find((product) => product.id === "cap");
  const isCap = slug === cap.slug;
  if (slug && !previewProducts.some((product) => product.slug === slug))
    return (
      <section className="drop-store drop-not-found">
        <h1>PRODUCT NOT FOUND.</h1>
        <Link to="/merch">Back to the drop</Link>
      </section>
    );
  const explore = (event) => {
    event.preventDefault();
    const target = document.getElementById(isCap ? "studio-cap" : "studio-tee");
    target?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
    target?.querySelector("h2")?.focus({ preventScroll: true });
  };
  return (
    <div className="drop-store">
      <SEO
        title="DROP 001 — Official Merch"
        description="We make games. Sometimes clothes. Discover the original Bad At Games studio tee and cap."
        url="https://www.badatgames.net/merch"
        image="https://www.badatgames.net/merch/drop-001/lifestyle-hero-960.webp"
      />
      <a
        className="drop-skip-link"
        href={isCap ? "#studio-cap" : "#studio-tee"}
      >
        Skip to product
      </a>
      <section className="drop-hero drop-wrap" aria-labelledby="drop-title">
        <div className="drop-hero-copy">
          <p className="drop-eyebrow">BAD AT GAMES / OFFICIAL MERCH</p>
          <h1 id="drop-title">
            DROP <span>001.</span>
          </h1>
          <h2>
            GOOD GAMES.
            <br /> BAD JUDGEMENT.
          </h2>
          <p className="drop-hero-description">
            We make games. Sometimes clothes.
          </p>
          <a
            className="drop-explore"
            href={isCap ? "#studio-cap" : "#studio-tee"}
            onClick={explore}
          >
            EXPLORE THE DROP <span aria-hidden="true">↘</span>
          </a>
          <p className="drop-issue">STUDIO ISSUE / 001</p>
        </div>
        <figure className="drop-hero-photo">
          <Photo photo={dropPhotos.hero} eager />
          <figcaption>OFF THE SCREEN. OUT IN THE WORLD.</figcaption>
          <span className="drop-photo-corner" aria-hidden="true" />
        </figure>
      </section>
      <div className="drop-divider">
        <span>INDEPENDENT STUDIO. ORIGINAL MERCH.</span>
        <span>DROP 001 / BAD AT GAMES</span>
      </div>
      {!isCap && (
        <>
          <FeaturedTee product={tee} />
          <section
            className="drop-details drop-wrap"
            aria-labelledby="drop-details-title"
          >
            <div className="drop-section-heading">
              <p className="drop-eyebrow">NOTHING EXTRA. ALL US.</p>
              <h2 id="drop-details-title">THE DETAILS.</h2>
            </div>
            <div className="drop-detail-grid">
              {detailBlocks.map((detail, index) => (
                <figure
                  key={detail.title}
                  className={`drop-detail-card drop-detail-${detail.className}`}
                >
                  <div>
                    <Photo
                      photo={detail.photo}
                      sizes="(max-width: 500px) 90vw, (max-width: 1000px) 45vw, 24vw"
                    />
                  </div>
                  <figcaption>
                    <span>0{index + 1}</span>
                    {detail.title}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        </>
      )}
      {(!slug || isCap) && <StudioCap product={cap} />}
      <section
        className="drop-closing drop-wrap"
        aria-labelledby="drop-closing-title"
      >
        <div>
          <p className="drop-eyebrow">BAD AT GAMES / FROM THE STUDIO</p>
          <h2 id="drop-closing-title">
            SMALL TEAM.
            <br />
            BIG SWINGS.
            <br />
            <span>ZERO FILLER.</span>
          </h2>
          <p>
            Independent games. Original ideas. A little merch along the way.
          </p>
          <Link to="/" className="drop-back-link">
            BACK TO THE STUDIO <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <figure>
          <Photo
            photo={dropPhotos.packaged}
            sizes="(max-width: 760px) 90vw, 50vw"
          />
          <figcaption>STUDIO ISSUE / 001 — THE ORIGINALS</figcaption>
        </figure>
      </section>
      <nav className="drop-policies drop-wrap" aria-label="Store policies">
        {Object.entries(policies).map(([key, policy]) => (
          <Link key={key} to={`/merch/policies/${key}`}>
            {policy[0]}
          </Link>
        ))}
      </nav>
    </div>
  );
}
