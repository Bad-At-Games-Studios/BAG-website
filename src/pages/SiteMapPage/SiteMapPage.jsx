import { Link } from "react-router-dom";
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
      { name: "Merch", path: "/merch" },
    ],
  },
  {
    title: "Our Games",
    description: "Discover games developed and published by BADAT Games.",
    links: [
      { name: "Not Compatible", path: "/notcompatible" },
      { name: "Uninvited", path: "/uninvited" },
      { name: "Stay Ahead", path: "/stayahead" },
      { name: "Supermarket Showdown", path: "/supermarketshowdown" },
    ],
  },
  {
    title: "Studio",
    description: "Learn more about our work and services.",
    links: [
      { name: "About Us", path: "/#aboutId" },
      { name: "Co-Development", path: "/#servicesId" },
      { name: "Team", path: "/team" },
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
