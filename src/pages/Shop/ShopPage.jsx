import { useState } from "react";
import { Link } from "react-router-dom";

import { useGetBagMerchQuery } from "../../redux/slices/websiteApiSlice/websiteApiSlice";

import "./style.css";

const PRODUCT_PATH = "/merch";

const HOME_PATH = "/";

const ArrowLeft = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M13 8H3M7 4L3 8l4 4" />
  </svg>
);

const formatPrice = (price, currency) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(price) || 0);

const getBadge = (product) => {
  if (product.merchstatus === "sold_out" || product.merchstock === 0) {
    return "Sold out";
  }
  if (product.merchstatus === "coming_soon") return "Coming soon";
  return "";
};

const ProductCard = ({ product, featured = false }) => {
  const badge = getBadge(product);

  // Sold out / coming soon products are shown but cannot be opened
  const Wrapper = badge ? "div" : Link;
  const wrapperProps = badge
    ? {}
    : { to: `${PRODUCT_PATH}/${product.merchslug}` };

  return (
    <Wrapper
      {...wrapperProps}
      className={`product-card${featured ? " featured" : ""}${
        badge === "Sold out" ? " sold-out" : ""
      }${badge ? " disabled" : ""}`}
    >
      <div className="product-image">
        {product.merchimage1 && (
          <img
            className="main"
            src={product.merchimage1}
            alt={product.merchname}
          />
        )}
        {product.merchimage2 && (
          <img className="hover" src={product.merchimage2} alt="" />
        )}
        {badge && <span className="badge">{badge}</span>}
      </div>

      <div className="product-info">
        <p className="type">{product.merchtype}</p>
        <h3>{product.merchname}</h3>
        <p className="price">
          {formatPrice(product.merchprice, product.merchcurrency)}
        </p>
      </div>
    </Wrapper>
  );
};

const ShopPage = () => {
  const { data, isLoading } = useGetBagMerchQuery();
  const [activeType, setActiveType] = useState("All");

  const products = data || [];
  const featuredProducts = products.filter((item) => item.merchfeatured);
  const types = [
    "All",
    ...new Set(products.map((item) => item.merchtype).filter(Boolean)),
  ];
  const visibleProducts =
    activeType === "All"
      ? products
      : products.filter((item) => item.merchtype === activeType);

  return (
    <section className="shop-section">
      <div className="shop-hero">
        <div className="back-cnt">
          <Link to={HOME_PATH}>
            <ArrowLeft />
            Back to home
          </Link>
        </div>

        <p className="eyebrow">The Studio / Merch</p>
        <h1 className="title">Shop</h1>
        <p className="subtitle">Official Bad At Games merch.</p>
      </div>

      <div className="shop-body">
        {isLoading && <p className="shop-status">Loading...</p>}

        {!isLoading && products.length === 0 && (
          <p className="shop-status">Merch is coming soon.</p>
        )}

        {featuredProducts.length > 0 && (
          <div className="shop-block">
            <div className="block-head">
              <h2>Featured</h2>
            </div>
            <div className="featured-grid">
              {featuredProducts.map((item) => (
                <ProductCard key={item.id} product={item} featured />
              ))}
            </div>
          </div>
        )}

        {products.length > 0 && (
          <div className="shop-block">
            <div className="block-head">
              <h2>All products</h2>
              <div className="shop-filters">
                {types.map((type) => (
                  <button
                    key={type}
                    type="button"
                    className={activeType === type ? "active" : ""}
                    aria-pressed={activeType === type}
                    onClick={() => setActiveType(type)}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {visibleProducts.length > 0 ? (
              <div className="product-grid">
                {visibleProducts.map((item) => (
                  <ProductCard key={item.id} product={item} />
                ))}
              </div>
            ) : (
              <p className="shop-status">No products in this category yet.</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default ShopPage;
