import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { previewProducts } from "../../merch/catalog";
import { policies } from "../../merch/policies";
import "./merch.css";

// Display-only catalog. No API calls, checkout script, orders or stock writes.
export default function StorePreview() {
  const { slug } = useParams();
  const [selections, setSelections] = useState({});
  const products = previewProducts.filter(
    (product) => !slug || product.slug === slug,
  );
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
      <p className="store-notice">
        <strong>Storefront preview.</strong> Product illustrations are
        placeholders. Prices and stock are not set yet. Checkout is coming soon.
      </p>
      <div className="store-products">
        {products.map((product) => {
          const selection = selections[product.id] || { size: "", quantity: 1 };
          const soldOut = product.status === "sold_out";
          return (
            <article className="store-product" key={product.id}>
              <Link to={`/merch/${product.slug}`}>
                <img
                  src={product.image}
                  alt={`${product.name} — placeholder illustration`}
                  width="600"
                  height="640"
                />
              </Link>
              <div>
                <p className="store-eyebrow">
                  {soldOut ? "SOLD OUT" : "STUDIO ESSENTIALS"}
                </p>
                <h2>{product.name}</h2>
                <p>{product.description}</p>
                <p className="store-price">Price to be announced</p>
                {!soldOut && (
                  <>
                    <label>
                      Size
                      <select
                        value={selection.size}
                        onChange={(event) =>
                          setSelections({
                            ...selections,
                            [product.id]: {
                              ...selection,
                              size: event.target.value,
                            },
                          })
                        }
                      >
                        <option value="">Choose your size</option>
                        {product.variants.map((variant) => (
                          <option key={variant.id} value={variant.size}>
                            {variant.size}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Quantity
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={selection.quantity}
                        onChange={(event) =>
                          setSelections({
                            ...selections,
                            [product.id]: {
                              ...selection,
                              quantity: event.target.value,
                            },
                          })
                        }
                      />
                    </label>
                    <details>
                      <summary>Size guide</summary>
                      <p>
                        Oversized fit. Measurements for S, M, XL and 2XL will be
                        added after supplier confirmation.
                      </p>
                    </details>
                    <p>Stock availability will be announced with the drop.</p>
                  </>
                )}
                <button disabled type="button">
                  {soldOut ? "Sold out" : "Coming soon"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {!products.length && <p>Product not found.</p>}
      {slug && (
        <p>
          <Link to="/merch">View all merch →</Link>
        </p>
      )}
      <nav className="store-policies" aria-label="Store policies">
        {Object.entries(policies).map(([key, policy]) => (
          <Link key={key} to={`/merch/policies/${key}`}>
            {policy[0]}
          </Link>
        ))}
      </nav>
    </section>
  );
}
