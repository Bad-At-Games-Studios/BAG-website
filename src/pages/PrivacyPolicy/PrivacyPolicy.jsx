import { Link } from "react-router-dom";
import { supportEmail } from "../../merch/policies";

export default function PrivacyPolicy() {
  return (
    <section className="siteInformation">
      <h1>Privacy Policy</h1>
      <h2>Visiting the site</h2>
      <p>Bad At Games uses Vercel Analytics and Speed Insights to understand site usage and performance. Where enabled, Google reCAPTCHA helps protect the site from automated abuse.</p>
      <h2>Contact and orders</h2>
      <p>If you email us, we use the information you provide to respond. The <Link to="/merch/policies/privacy">merch privacy policy</Link> explains how we handle order and delivery information. The store saves your bag and order reference in your browser so you can return to them.</p>
      <h2>Privacy enquiries</h2>
      <p>For questions or requests about your information, email <a href={`mailto:${supportEmail}`}>{supportEmail}</a>.</p>
    </section>
  );
}
