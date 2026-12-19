import { Link } from "react-router-dom";
import { sellerAddress, supportEmail } from "../../merch/policies";

export default function TermsAndConditions() {
  return (
    <section className="siteInformation">
      <h1>Terms and Conditions</h1>
      <h2>About Bad At Games</h2>
      <p>This website is operated by Bad At Games, an individual proprietorship at {sellerAddress}.</p>
      <h2>Games and external links</h2>
      <p>Game availability can change. When you follow a link to a game store, social platform or other external service, that service’s terms apply to your use of it.</p>
      <h2>Merchandise</h2>
      <p>Merch orders are governed by the <Link to="/merch/policies/terms">merch terms</Link>, <Link to="/merch/policies/shipping">shipping policy</Link> and <Link to="/merch/policies/refunds">cancellation and returns policy</Link>. Applicable consumer rights are preserved.</p>
      <h2>Contact</h2>
      <p>For questions, email <a href={`mailto:${supportEmail}`}>{supportEmail}</a>.</p>
    </section>
  );
}
