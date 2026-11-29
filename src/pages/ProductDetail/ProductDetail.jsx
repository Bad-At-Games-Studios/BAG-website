import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import { A11y, Keyboard, Navigation, Pagination, Thumbs } from "swiper/modules";

import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import "swiper/css/thumbs";

import "./style.css";
import { useGetBagMerchBySlugQuery } from "../../redux/slices/websiteApiSlice/websiteApiSlice";

const CONTACT_PATH = "/contact";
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

const ArrowUpRight = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 11l6-6M6 5h5v5" />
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

// "S,M,L" -> ["S", "M", "L"]
const splitList = (value) =>
  (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

// merchdec: paragraphs separated by a blank line
const splitParagraphs = (value) =>
  (value || "")
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((item) => item.trim())
    .filter(Boolean);

const ProductDetail = () => {
  const { slug } = useParams();
  const { data, isLoading } = useGetBagMerchBySlugQuery(slug);
  const [thumbsSwiper, setThumbsSwiper] = useState(null);

  const navigate = useNavigate();

  const handleBackClick = () => {
    navigate(-1);
  };

  const backButton = (
    <div className="back-cnt">
      <button type="button" onClick={handleBackClick}>
        <ArrowLeft />
        Back to shop
      </button>
      <Link to={HOME_PATH}>
        <ArrowLeft />
        Back to home
      </Link>
    </div>
  );

  if (isLoading)
    return <section className="product-section">{backButton}</section>;

  if (!data) {
    return (
      <section className="product-section">
        {backButton}
        <p className="product-status">Product not found.</p>
      </section>
    );
  }

  const images = [
    data.merchimage1,
    data.merchimage2,
    data.merchimage3,
    data.merchimage4,
  ].filter(Boolean);
  const sizes = splitList(data.merchsizes);
  const colors = splitList(data.merchcolors);
  const paragraphs = splitParagraphs(data.merchdec);
  const badge = getBadge(data);

  return (
    <section className="product-section">
      {backButton}

      <div className="product-layout">
        <div className="product-gallery">
          {images.length > 0 && (
            <>
              <Swiper
                modules={[Navigation, Pagination, Thumbs, Keyboard, A11y]}
                navigation={images.length > 1}
                pagination={images.length > 1 ? { clickable: true } : false}
                keyboard={{ enabled: true }}
                thumbs={{
                  swiper:
                    thumbsSwiper && !thumbsSwiper.destroyed
                      ? thumbsSwiper
                      : null,
                }}
                className="main-slider"
              >
                {images.map((src, index) => (
                  <SwiperSlide key={src}>
                    <img
                      src={src}
                      alt={`${data.merchname} - image ${index + 1}`}
                    />
                  </SwiperSlide>
                ))}
              </Swiper>

              {images.length > 1 && (
                <Swiper
                  modules={[Thumbs]}
                  onSwiper={setThumbsSwiper}
                  slidesPerView={4}
                  spaceBetween={12}
                  watchSlidesProgress
                  className="thumb-slider"
                >
                  {images.map((src, index) => (
                    <SwiperSlide key={src}>
                      <img src={src} alt={`Show image ${index + 1}`} />
                    </SwiperSlide>
                  ))}
                </Swiper>
              )}
            </>
          )}
        </div>

        <div className="product-info">
          <p className="type">{data.merchtype}</p>
          <h1 className="name">{data.merchname}</h1>

          <div className="price-row">
            <p className="price">
              {formatPrice(data.merchprice, data.merchcurrency)}
            </p>
            {badge && <span className="badge">{badge}</span>}
          </div>

          {paragraphs.length > 0 && (
            <div className="desc">
              {paragraphs.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
            </div>
          )}

          {sizes.length > 0 && (
            <div className="option-block">
              <p className="label">Sizes</p>
              <div className="option-list">
                {sizes.map((size) => (
                  <span key={size}>{size}</span>
                ))}
              </div>
            </div>
          )}

          {colors.length > 0 && (
            <div className="option-block">
              <p className="label">Colours</p>
              <div className="option-list">
                {colors.map((color) => (
                  <span key={color}>{color}</span>
                ))}
              </div>
            </div>
          )}

          {!badge && (
            <Link to={CONTACT_PATH} className="product-cta">
              Contact the studio to order
              <ArrowUpRight />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
};

export default ProductDetail;
