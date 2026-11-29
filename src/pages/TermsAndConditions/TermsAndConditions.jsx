import { NavLink, useNavigate } from "react-router-dom";

import "./style.css";

const tabs = [
  {
    label: "Privacy Policy",
    path: "/privacy-policy",
  },
  {
    label: "Terms & Conditions",
    path: "/terms-and-conditions",
  },
];

const termsData = {
  eyebrow: "The Studio / Legal",
  title: "Terms & Conditions",
  subtitle:
    "The ground rules for visiting our website and exploring the worlds we create.",
  note: "Draft legal copy · Review before publishing",
  updatedAt: "2026-11-21",
  sections: [
    {
      heading: "Using this website",
      body: [
        "These terms apply to your use of the Bad At Games website and the pages, news posts and materials published on it. By browsing the site you agree to follow them. Please use the website lawfully and in a way that respects other visitors. If you do not agree with these terms, you should stop using the website.",
        "Our Privacy Policy explains how we handle personal information and should be read alongside these terms.",
      ],
    },
    {
      heading: "Games and services",
      body: [
        "Bad At Games is an independent game studio that creates original IP and co-develops games with partners. This website introduces our studio, projects and services.",
        "Individual games, downloads, purchases and platform features may be subject to separate agreements, age requirements or store policies. Review any terms presented by a game or distribution platform before using those services.",
      ],
    },
    {
      heading: "Intellectual property",
      body: [
        "Game artwork, characters, logos, branding, text, music, code and other original materials on this website are owned by Bad At Games or its licensors and are protected by copyright, trademark and other intellectual property laws. Visiting the website does not give you ownership of, or a licence to use, any of those materials.",
        "You may view the website and share links to our pages for personal, non-commercial purposes. Please request permission before copying, distributing, modifying or using studio materials for commercial purposes.",
      ],
    },
    {
      heading: "Acceptable use",
      body: [
        "Do not attempt to gain unauthorised access to the website or its systems, introduce harmful software, interfere with its operation or use it to infringe another person’s rights. Automated activity, such as scraping or bulk requests, that disrupts access for other visitors is not permitted without our permission.",
        "We may restrict or block access if we reasonably believe these rules are being broken. Any permissions for approved integrations or use of materials should be agreed separately in writing.",
      ],
    },
    {
      heading: "Third-party links",
      body: [
        "Our website may link to stores, social platforms, event pages or other external services. Those services are operated independently and have their own terms and privacy policies.",
        "A link is provided for convenience and does not mean the studio controls or endorses the external service or its content. We are not responsible for third-party sites, so please review their terms before using them.",
      ],
    },
    {
      heading: "Submissions and ideas",
      body: [
        "If you send us a message, portfolio, job application, pitch or project proposal, please share only what you are comfortable with. We may review it, but sending something does not create a contract, partnership, employment or any other obligation for the studio.",
        "We generally do not accept unsolicited game ideas or concepts. If you send one anyway, you accept that we may already be working on something similar, and that, to the extent the law allows, we owe you no credit or compensation.",
      ],
    },
    {
      heading: "Availability and liability",
      body: [
        "Website information may change, and uninterrupted or error-free access cannot be guaranteed. The website and its content are provided “as is” and “as available” for general information only.",
        "To the extent permitted by law, Bad At Games is not liable for indirect or consequential loss arising from your use of the website or reliance on its content. Nothing in these terms is intended to exclude or limit a right, remedy or liability that cannot lawfully be excluded or limited.",
      ],
    },
    {
      heading: "Changes to these terms",
      body: [
        "These terms may be revised when the website, our services or legal requirements change. The current version will always be published on this page with the date it was last updated.",
        "Where a change is significant, we will take reasonable steps to let visitors know. Continuing to use the website after an update means you accept the revised terms. Separate agreements may continue to apply to particular games, services or collaborations.",
      ],
    },
    {
      heading: "Contact and applicable law",
      body: [
        "For questions about these terms, or to request permission to use studio materials, contact Bad At Games through the contact option on this website.",
        "These terms are governed by the laws of the country in which Bad At Games is established, and its courts have jurisdiction over disputes, unless mandatory consumer or data protection laws where you live give you rights that cannot be waived.",
      ],
    },
  ],
  contact: {
    title: "Questions about these terms?",
    label: "Contact the studio",
    link: "/contact",
  },
};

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
    timeZone: "UTC",
  });
};

const isExternal = (link = "") => /^(https?:|mailto:)/.test(link);

const TermsAndConditions = () => {
  const navigate = useNavigate();
  const updated = formatDate(termsData.updatedAt);

  const handleBackClick = () => {
    navigate(-1);
  };

  return (
    <section className="terms-section">
      <div className="terms-hero">
        <div className="back-cnt">
          <button type="button" onClick={handleBackClick}>
            <ArrowLeft />
            Back
          </button>
        </div>

        <div className="hero-copy">
          <p className="eyebrow">{termsData.eyebrow}</p>
          <h1 className="title">{termsData.title}</h1>
          <p className="subtitle">{termsData.subtitle}</p>
          <p className="note">
            {termsData.note}
            {updated && ` · Last updated ${updated}`}
          </p>
        </div>

        <nav className="legal-tabs">
          {tabs.map((tab) => (
            <NavLink
              key={tab.path}
              to={tab.path}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="terms-list">
        {termsData.sections.map((section, index) => (
          <div className="terms-row" key={section.heading}>
            <span className="num">{String(index + 1).padStart(2, "0")}</span>
            <h2>{section.heading}</h2>
            <div className="row-body">
              {section.body.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
            </div>
          </div>
        ))}

        <div className="terms-contact">
          <h2>{termsData.contact.title}</h2>
          {isExternal(termsData.contact.link) ? (
            <a
              href={termsData.contact.link}
              target="_blank"
              rel="noopener noreferrer"
            >
              {termsData.contact.label}
              <ArrowUpRight />
            </a>
          ) : (
            <a href="mailto:badatgamesstudio@gmail.com">
              {termsData.contact.label}
              <ArrowUpRight />
            </a>
          )}
        </div>
      </div>
    </section>
  );
};

export default TermsAndConditions;
