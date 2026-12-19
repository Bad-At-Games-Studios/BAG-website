import { Link, useParams } from "react-router-dom";

import { useGetBagNewsByIdQuery } from "../../redux/slices/websiteApiSlice/websiteApiSlice";

import "./AboutNewsStyle.css";

const AboutNews = () => {
  const { id } = useParams();
  const { data, isLoading } = useGetBagNewsByIdQuery(id);


  return (
    <section className="brief-news-section">
      <div className="back-cnt">
        <h2><Link to="/news">Back to studio news</Link></h2>
      </div>
      {!data ? <p role="status">{isLoading ? "Loading article…" : "This article is unavailable."}</p> : <div className="news-wrapper">
        <div className="type-date">
          <p>{data?.newstype}</p>
          <p>{data?.created_at}</p>
        </div>
        <h1 className="title">{data?.newstitle}</h1>
        <div className="image">
          {data.newsimage && <img src={data.newsimage} alt="" />}
        </div>
        <p className="dec">{data?.newsdec}</p>
        <div className="news-links">
          {data?.gamelink && (
            <Link to={data?.gamelink} target="_blank">
              Game Link
            </Link>
          )}
          {data?.newslink && (
            <Link to={data?.newslink} target="_blank">
              News Article
            </Link>
          )}
        </div>
      </div>}
    </section>
  );
};

export default AboutNews;
