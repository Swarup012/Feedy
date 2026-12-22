import { docsMetadata } from "../../docs-nav";
import { DocsArticle } from "../../components/docs-article";
import { DocsH2 } from "../../components/docs-headings";

export const metadata = docsMetadata("/docs/plans/comparison");

export default function PlansComparisonPage() {
  return (
    <DocsArticle href="/docs/plans/comparison">
      <DocsH2>Free</DocsH2>
      <p>
        <strong>$0</strong> — yearly: <strong>$0</strong>
      </p>
      <ul>
        <li>Unlimited boards &amp; posts</li>
        <li>20 tracked users (hard limit, no overage)</li>
        <li>3 team members, up to 3 admins</li>
        <li>Unlimited roadmap items</li>
        <li>Smart Flow with one active integration, including Zapier</li>
        <li>10 AI chat credits/month</li>
        <li>Advanced analytics</li>
        <li>Public roadmap &amp; changelog</li>
        <li>Feedback widget</li>
      </ul>

      <DocsH2>Starter</DocsH2>
      <p>
        <strong>$25/mo</strong> — yearly:{" "}
        <strong>$19/mo (billed $228/yr)</strong>
      </p>
      <ul>
        <li>Unlimited boards &amp; posts</li>
        <li>125 tracked users included</li>
        <li>5-user grace buffer (overage starts at 131)</li>
        <li>Graduated overage per started block of 10 above 130; see plan limits for rates</li>
        <li>Unlimited team members, 5 admins</li>
        <li>Unlimited roadmap items</li>
        <li>Smart Flow</li>
        <li>100 AI chat credits/month</li>
        <li>Three active integrations across Smart Flow and project tools, including Zapier</li>
        <li>Custom branding</li>
        <li>MRR insights</li>
        <li>High-Severity Feedback Alerts</li>
      </ul>

      <DocsH2>Pro</DocsH2>
      <p>
        <strong>$59/mo</strong> — yearly: <strong>$49/mo (billed $588/yr)</strong>
      </p>
      <ul>
        <li>Everything in Starter, plus:</li>
        <li>125 tracked users included</li>
        <li>5-user grace buffer (overage starts at 131)</li>
        <li>Graduated overage per started block of 10 above 130; see plan limits for rates</li>
        <li>Up to 10 admins</li>
        <li>300 AI chat credits/month</li>
        <li>Unlimited active integrations</li>
        <li>Smart Flow with advanced automation</li>
        <li>Advanced Severity Detection</li>
        <li>1 custom domain</li>
        <li>Priority support</li>
        <li>Advanced security</li>
        <li>Developer API &amp; Webhook Access</li>
      </ul>

      <DocsH2>Tracked Users &amp; Overage</DocsH2>
      <p>
        Both Starter and Pro include 125 tracked users plus five grace users.
        Starting at 131 users, graduated overage is charged per started block of 10.
        Paddle collects one charge based on your peak in the UTC month.
        This also applies to annual plans.
      </p>
      <p>
        Free plan has a hard cap of 20 tracked users — no overage is available.
        When the limit is reached, new users can still submit feedback but are
        not tracked.
      </p>
    </DocsArticle>
  );
}
