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

const privacyData = {
  eyebrow: "The Studio / Legal",
  title: "Privacy Policy",
  subtitle:
    "How information may be collected, used and protected when you connect with Bad At Games.",
  note: "Draft legal copy · Review before publishing",
  updatedAt: "2026-11-21",
  sections: [
    {
      heading: "About this policy",
      body: [
        "This policy explains how Bad At Games (“we”, “us”) handles personal information in connection with this studio website and enquiries sent to our team. By using the website you acknowledge this policy.",
        "Individual games, publishing platforms and partner services may have their own privacy notices. Please read the notice that applies to the service you use.",
      ],
    },
    {
      heading: "Information you provide",
      body: [
        "When you contact the studio, you may share your name, email address, company details and the contents of your message. If you send a portfolio, job application or project proposal, it may also contain personal information such as your work history, links or images.",
        "Please avoid sending sensitive information, such as government ID numbers, financial details or health information, that is not needed for your enquiry.",
      ],
    },
    {
      heading: "Information collected automatically",
      body: [
        "When you visit the website, standard technical information may be collected automatically, such as your IP address, browser and device type, operating system, language, referring page, pages viewed and the date and time of your visit.",
        "This data is generally used in aggregate to keep the website working, understand which content is useful, investigate technical issues and protect against misuse.",
      ],
    },
    {
      heading: "How information may be used",
      body: [
        "We use the information we collect to respond to enquiries, discuss collaborations, review job and partnership applications, send studio news you have asked for, and manage studio communications.",
        "We may also use it to maintain and secure the website, analyse how it is used, meet legal obligations and enforce our terms. Where the law requires a legal basis, we rely on your consent, our legitimate interest in running the studio, or the need to take steps you have requested, as appropriate.",
      ],
    },
    {
      heading: "Cookies and analytics",
      body: [
        "Some website features or third-party tools may use cookies or similar technologies to remember preferences, measure traffic and keep the site secure. Where required, a cookie notice will explain which tools are enabled and how to manage your preferences.",
        "You can also use your browser settings to control or delete cookies. Blocking some cookies may affect how parts of the website work.",
      ],
    },
    {
      heading: "Sharing information",
      body: [
        "We do not sell your personal information. It may be handled by service providers that support website hosting, data storage, email and other studio operations, and they may only use it to provide those services to us.",
        "We may also share information where required by law or to protect rights and safety, or with a successor if the studio is involved in a merger or sale. Third-party websites and game distribution platforms handle information under their own policies.",
      ],
    },
    {
      heading: "International transfers",
      body: [
        "Our service providers may be located in different countries, so information may be processed outside the country where you live. Where this happens, we take reasonable steps to make sure it is protected in line with this policy and applicable law.",
      ],
    },
    {
      heading: "Retention and security",
      body: [
        "Personal information is kept only as long as needed for the purpose for which it was collected, including to meet legal, accounting or reporting obligations, and is then deleted or anonymised.",
        "We use reasonable technical and organisational safeguards to protect it. However, no website, storage system or method of transmission can be guaranteed to be completely secure.",
      ],
    },
    {
      heading: "Your rights and choices",
      body: [
        "Depending on where you live and applicable law, such as the GDPR, the UK GDPR, India’s Digital Personal Data Protection Act 2023 or California privacy law, you may be able to request access to your personal information, ask for it to be corrected or deleted, object to or restrict certain uses, or ask for a copy of it. You may also withdraw consent where we rely on it.",
        "To exercise these choices, contact the studio. We may need to verify your identity first, and we will respond within the time required by law. You can also complain to your local data protection authority.",
      ],
    },
    {
      heading: "Children, external links and updates",
      body: [
        "Our website is not directed at children, and we do not knowingly collect personal information from them. If you are a parent or guardian with a concern about a child’s information, please contact the studio and we will delete it.",
        "Links to external sites are governed by those sites’ own privacy policies. We may revise this policy as our services or legal requirements change. The latest version will always be published on this page with its updated date.",
      ],
    },
  ],
  contact: {
    title: "Questions about your privacy?",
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

// "2026-11-21" -> "21 November 2026"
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

const PrivacyPolicy = () => {
  const navigate = useNavigate();
  const updated = formatDate(privacyData.updatedAt);

  const handleBackClick = () => {
    navigate(-1);
  };

  return (
    <section className="privacy-section">
      <div className="privacy-hero">
        <div className="back-cnt">
          <button type="button" onClick={handleBackClick}>
            <ArrowLeft />
            Back
          </button>
        </div>

        <div className="hero-copy">
          <p className="eyebrow">{privacyData.eyebrow}</p>
          <h1 className="title">{privacyData.title}</h1>
          <p className="subtitle">{privacyData.subtitle}</p>
          <p className="note">
            {privacyData.note}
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

      <div className="privacy-list">
        {privacyData.sections.map((section, index) => (
          <div className="privacy-row" key={section.heading}>
            <span className="num">{String(index + 1).padStart(2, "0")}</span>
            <h2>{section.heading}</h2>
            <div className="row-body">
              {section.body.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
            </div>
          </div>
        ))}

        <div className="privacy-contact">
          <h2>{privacyData.contact.title}</h2>
          {isExternal(privacyData.contact.link) ? (
            <a
              href={privacyData.contact.link}
              target="_blank"
              rel="noopener noreferrer"
            >
              {privacyData.contact.label}
              <ArrowUpRight />
            </a>
          ) : (
            <a href="mailto:badatgamesstudio@gmail.com">
              {privacyData.contact.label}
              <ArrowUpRight />
            </a>
          )}
        </div>
      </div>
    </section>
  );
};

export default PrivacyPolicy;
