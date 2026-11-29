import { useNavigate, useParams } from "react-router-dom";

import { useGetBagNewsByIdQuery } from "../../redux/slices/websiteApiSlice/websiteApiSlice";

import "./AboutNewsStyle.css";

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

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const renderDec = (text = "") =>
  text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block, i) => {
      if (block.startsWith("## ")) return <h3 key={i}>{block.slice(3)}</h3>;
      if (block.startsWith("# ")) return <h2 key={i}>{block.slice(2)}</h2>;
      return (
        <p key={i}>
          {block
            .split(/\*\*(.+?)\*\*/g)
            .map((part, j) => (j % 2 ? <strong key={j}>{part}</strong> : part))}
        </p>
      );
    });

const AboutNews = () => {
  const { id } = useParams();
  const { data, isLoading } = useGetBagNewsByIdQuery(id);

  const navigate = useNavigate();

  const handleBackClick = () => {
    navigate(-1);
  };

  return (
    <section className="brief-news-section">
      <div className="back-cnt">
        <button type="button" onClick={handleBackClick}>
          <ArrowLeft />
          Back to news
        </button>
      </div>

      {!isLoading && !data ? (
        <div className="news-wrapper">
          <div className="dec">
            <p>News not found.</p>
          </div>
        </div>
      ) : (
        <article className="news-wrapper">
          <header className="news-head">
            <div className="type-date">
              <p className="type-name">{data?.newstype}</p>
              <p>{formatDate(data?.created_at)}</p>
            </div>
            <h1 className="title">{data?.newstitle}</h1>
          </header>

          {data?.newsimage && (
            <div className="image">
              <img src={data.newsimage} alt={data.newstitle} />
            </div>
          )}

          <div className="dec">{renderDec(data?.newsdec)}</div>

          {(data?.gamelink || data?.newslink) && (
            <div className="news-links">
              {data?.gamelink && (
                <a
                  className="game-link"
                  href={data.gamelink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {data?.gamename ? `Play ${data.gamename}` : "Game Link"}
                  <ArrowUpRight />
                </a>
              )}
              {data?.newslink && (
                <a
                  href={data.newslink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  News Article
                  <ArrowUpRight />
                </a>
              )}
            </div>
          )}
        </article>
      )}
    </section>
  );
};

export default AboutNews;
