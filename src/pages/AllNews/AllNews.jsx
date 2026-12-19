import { Link } from "react-router-dom";

import { useGetBagNewsQuery } from "../../redux/slices/websiteApiSlice/websiteApiSlice";

import NewsCards from "../../components/NewsCards/NewsCards";

import "./AllNewsStyle.css";

const AllNews = () => {
  const { data, isLoading, isError } = useGetBagNewsQuery();


  return (
    <section className="allnews-section">
      <div className="back-cnt">
        <h2><Link to="/">Back to home</Link></h2>
      </div>
      <h1>Studio news</h1>
      {!data?.length && <p role="status">{isLoading ? "Loading…" : isError ? "Studio updates are temporarily unavailable." : "Studio updates are unavailable right now."}</p>}
      <div className="allnews-bottom">
        {data?.map((each) => (
          <NewsCards key={each.id ?? each.name ?? each.title} cardDetail={each} />
        ))}
      </div>
    </section>
  );
};
export default AllNews;
