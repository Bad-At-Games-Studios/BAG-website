import { Link, useParams } from "react-router-dom";
import { policies } from "../../merch/policies";
import "./merch.css";
export default function MerchPolicy() {
  const { policy } = useParams();
  const item = policies[policy];
  return (
    <section className="bag-store">
      <Link to="/merch">← Back to merch</Link>
      <h1>{item?.[0] || "Policy not found"}</h1>
      <p className="store-notice">
        DRAFT — seller details and policy review pending.
      </p>
      <p>{item?.[1]}</p>
    </section>
  );
}
