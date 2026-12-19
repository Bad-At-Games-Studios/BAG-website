import { Link } from "react-router-dom";
import ProjectCards from "../../components/ProjectCards/ProjectCards";

import { useGetBagGamesQuery } from "../../redux/slices/websiteApiSlice/websiteApiSlice";

import "./AllGameStyle.css";

const AllGame = () => {
  const { data, isLoading, isError } = useGetBagGamesQuery();


  return (
    <section className="all-game-section">
      <div className="back-cnt">
        <h2><Link to="/">Back to home</Link></h2>
      </div>
      <h1>Our games</h1>
      {!data?.length && <p role="status">{isLoading ? "Loading…" : isError ? "Games are temporarily unavailable." : "Games are unavailable right now."}</p>}
      <div className="all-game-grid">
        {data?.map((each) => (
          <ProjectCards key={each.id ?? each.name ?? each.title} cardDetail={each} />
        ))}
      </div>
    </section>
  );
};

export default AllGame;
