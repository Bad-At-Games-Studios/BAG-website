import { Link } from "react-router-dom";
<<<<<<< Updated upstream
import "./style.css";

const sitemapSections = [
  {
    title: "Main Navigation",
    description: "Explore BADAT Games and our studio.",
    links: [
      { name: "Home", path: "/" },
      { name: "All Games", path: "/game" },
      { name: "Our Team", path: "/team" },
      { name: "News", path: "/news" },
      { name: "Contact", path: "/contact" },
    ],
  },
  {
    title: "Our Games",
    description: "Discover games developed and published by BADAT Games.",
    links: [
      { name: "Not Compatible", path: "/game/not-compatible" },
      { name: "Uninvited", path: "/game/uninvited" },
      { name: "Stay Ahead", path: "/game/stayahead" },
      { name: "Supermarket Showdown", path: "/game/supermarketshowdown" },
    ],
  },
  {
    title: "Studio",
    description: "Learn more about our work and services.",
    links: [
      { name: "About Us", path: "/about" },
      { name: "Co-Development", path: "/co-development" },
      { name: "Careers", path: "/careers" },
    ],
  },
  {
    title: "Legal",
    description: "Our policies and legal information.",
    links: [
      { name: "Privacy Policy", path: "/pp" },
      { name: "Terms & Conditions", path: "/tc" },
    ],
  },
];

const SiteMapPage = () => {
  return (
    <section className="sitemap-page">
      <div className="sitemap-container">
        <div className="sitemap-header">
          <span className="sitemap-label">EXPLORE BADAT GAMES</span>
          <h1>Site Map</h1>
          <p>
            Find your way around BADAT Games. Explore our games, studio, team,
            news, and everything we have to offer.
          </p>
        </div>

        <div className="sitemap-grid">
          {sitemapSections.map((section, index) => (
            <section className="sitemap-section" key={index}>
              <span className="sitemap-number">
                {String(index + 1).padStart(2, "0")}
              </span>

              <h2>{section.title}</h2>
              <p>{section.description}</p>

              <ul>
                {section.links.map((link) => (
                  <li key={link.path}>
                    <Link to={link.path}>
                      <span>{link.name}</span>
                      <span className="sitemap-arrow">↗</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="sitemap-footer">
          <p>Can't find what you're looking for?</p>
          <a href="mailto:badatgamesstudio@gmail.com">Get in touch with us ↗</a>
        </div>
      </div>
    </section>
  );
};

export default SiteMapPage;
=======
// App already referenced this page, but its module was missing from the repository.
export default function SiteMapPage() {
  return (
    <section style={{ padding: "140px 6% 60px" }}>
      <h1>Sitemap</h1>
      <ul>
        {[
          ["/", "Home"],
          ["/game", "Games"],
          ["/team", "Team"],
          ["/news", "News"],
          ["/merch", "Merch"],
          ["/pp", "Privacy Policy"],
          ["/tc", "Terms and Conditions"],
        ].map(([path, label]) => (
          <li key={path}>
            <Link to={path}>{label}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
>>>>>>> Stashed changes
