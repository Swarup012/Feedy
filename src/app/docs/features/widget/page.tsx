import Link from "next/link";
import { docsMetadata } from "../../docs-nav";
import { DocsArticle } from "../../components/docs-article";
import { DocsH2, DocsH3 } from "../../components/docs-headings";
import { DocsCodeBlock } from "../../components/docs-code-block";
import { DocsCallout } from "../../components/docs-callout";
import { signingExamples } from "./signing-examples";

export const metadata = docsMetadata("/docs/features/widget");

export default function WidgetDocsPage() {
  return (
    <DocsArticle href="/docs/features/widget">
      <DocsH2>What you need</DocsH2>
      <p>
        Add a feedback button to your website so customers can read posts, share ideas,
        and vote without leaving your product. Each widget uses one public feedback board.
      </p>
      <ol>
        <li>Open <Link href="/admin/widgets">Admin → Widgets</Link> and create or select a widget with a default public board.</li>
        <li>Copy its <strong>API key</strong>. This public key belongs in your website.</li>
        <li>Copy the <strong>API secret</strong> when it is shown. If it is missing, choose <strong>Generate secret</strong>. Save it only on your server.</li>
        <li>Review <strong>Allowed domains</strong> and <strong>Require Secure Identity</strong> in the widget settings.</li>
      </ol>
      <p>
        You need a server that knows which customer is logged in. It signs their user ID,
        email, and name. The browser receives the signed identity, never the secret.
      </p>

      <DocsH2>Quick start</DocsH2>
      <p>
        Choose <strong>Copy Embed Code</strong> in Widgets. Paste the code before the
        closing <code>&lt;/body&gt;</code> tag on your website. Replace the placeholders
        below with the public key and widget origin from your own embed code.
      </p>
      <DocsCodeBlock title="Your website · HTML" code={`<script src="https://YOUR_FADDY_WIDGET_ORIGIN/widget.js"></script>
<script>
  FaddyWidget.init({
    apiKey: 'YOUR_PUBLIC_WIDGET_KEY',
    baseUrl: 'https://YOUR_FADDY_WIDGET_ORIGIN',
    color: '#3b82f6'
  });
</script>`} />
      <p>
        The widget origin serves <code>widget.js</code>, <code>widget.html</code>, and
        the widget API. You can now view posts. Set up signed identity below before
        customers create posts or vote in strict mode.
      </p>

      <DocsH2>Sign users on your server</DocsH2>
      <DocsCallout title="Use your authenticated session">
        <p>Read user details from your server session. A name or email typed into a browser form does not prove who the visitor is. Never sign arbitrary identities supplied by a visitor.</p>
      </DocsCallout>
      <p>
        Create an authenticated endpoint on your own server that returns a signed identity
        as JSON. Send <code>Cache-Control: no-store</code>. Store your secret in a
        server-only variable such as <code>WIDGET_SECRET</code>.
      </p>
      <p>
        These signing helpers use a fake user so you can check the format. Replace the
        fake ID, email, and name with the authenticated session values. Add the helper
        to your existing application; the commented endpoint examples need your own authentication.
        The examples use ASCII claims and empty custom fields.
      </p>
      {signingExamples.map((example) => (
        <section key={example.title}>
          <DocsH3>{example.title}</DocsH3>
          <DocsCodeBlock title={`${example.title} · server only`} language={example.language} code={example.code} />
        </section>
      ))}
      <DocsH3>Signing format</DocsH3>
      <p>
        Compute a lowercase hexadecimal HMAC-SHA256 signature over this compact UTF-8 JSON array:
      </p>
      <DocsCodeBlock title="Signing payload · no whitespace" language="json" code={'["faddy-widget-v2","USER_ID","normalized-email","TIMESTAMP","NAME",{}]'} />
      <p>
        Use strings for the user ID and Unix-seconds timestamp. Trim and lowercase email.
        Trim name or use <code>null</code> when absent. Empty custom fields must be an
        object, <code>{"{}"}</code>, not an array. If you add custom fields, recursively
        sort object keys in JavaScript string order, preserve array order, and use
        JavaScript-compatible JSON encoding. Check exact encoding for non-ASCII claims
        and custom fields in your language. Send exactly the signed fields unchanged.
      </p>
      <DocsH3>Try a local example</DocsH3>
      <p>
        <a href="/examples/widget-node.zip" download>Download the Node example app</a>.
        It includes the HTML page, a tiny server, an example configuration, and run steps.
        Use Node 20.12 or later and a test widget. No packages are required.
      </p>
      <p>
        This local example uses one fixed fake user. Keep it on your own computer;
        replace it with session-based authentication in your real application.
      </p>

      <DocsH2>Identify users</DocsH2>
      <p>
        After initializing the widget, fetch a fresh assertion from your own authenticated
        endpoint and pass the response unchanged to <code>FaddyWidget.identify()</code>:
      </p>
      <DocsCodeBlock title="Your website · after login" language="javascript" code={`async function identifyFaddyUser() {
  const response = await fetch('/widget-identity', { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not get widget identity');
  await FaddyWidget.identify(await response.json());
}

// Call after login and on page reload while the user is logged in.
await identifyFaddyUser();`} />
      <p>
        Call this after login and on each page reload. Signatures are valid within
        <strong> five minutes</strong> of the Faddy server clock and are checked again
        when posting or voting. Obtain a fresh signature before it expires, and re-sign
        whenever a signed claim changes. The widget does not refresh signatures for you.
      </p>
      <p>
        On logout, call <code>FaddyWidget.destroy()</code> to remove the widget and its
        stored identity. Initialize it again when needed.
      </p>
      <DocsCallout title="Sent does not mean verified">
        <p>The promise and console message from <code>identify()</code> confirm that the SDK sent a message. Check the <code>/api/widget/identify</code> response in Network to confirm backend acceptance.</p>
      </DocsCallout>

      <DocsH2>Options and methods</DocsH2>
      <p>
        Use <code>FaddyWidget</code> for new integrations. Existing sites using
        <code> FeedyWidget</code> continue to work through a compatibility alias.
      </p>
      <ul>
        <li><code>apiKey</code>: required public widget key.</li>
        <li><code>baseUrl</code>: widget origin; defaults to the host serving the SDK script.</li>
        <li><code>widgetId</code>: optional widget ID, which must match the key.</li>
        <li><code>color</code>: launcher color; default <code>#3b82f6</code>. The panel uses branding returned by the backend.</li>
        <li><code>position</code>: use top/bottom and left/right, such as <code>bottom-right</code> (default).</li>
        <li><code>zIndex</code>: launcher stack order; default <code>9999</code>.</li>
        <li><code>hideButton</code>: hides the launcher when true; call <code>open()</code> from your own button.</li>
      </ul>
      <DocsCodeBlock title="Control the widget" language="javascript" code={`FaddyWidget.open();
FaddyWidget.close();
FaddyWidget.showFeedbackPrompt({
  title: 'An idea',
  description: 'More details'
});
FaddyWidget.destroy(); // Remove widget and stored identity`} />
      <p>
        Call <code>showFeedbackPrompt()</code> after the iframe is ready. It opens the
        feedback form and can prefill title and description. <code>setContext()</code>
        only warns: include context in the next server-signed <code>custom_fields</code>.
        The current iframe does not handle messages sent by <code>track()</code>.
      </p>

      <DocsH2>Strict and non-strict mode</DocsH2>
      <p>
        <strong>Strict mode is on by default.</strong> Visitors can read posts. An accepted
        signed identity is required to post or vote.
      </p>
      <p>
        <strong>Non-strict mode</strong> allows an email-only, unverified post through the
        iframe. The iframe still requires a signed identity to vote. The backend also
        accepts certain unsigned identities for both operations in non-strict mode and
        records them as unverified. An entered email is not proof of ownership.
        Explicit anonymous identity mode is not supported.
      </p>

      <DocsH2>Troubleshooting</DocsH2>
      <DocsH3>Please identify yourself first</DocsH3>
      <p>
        The iframe has no accepted identity with a signature. Check that your server returns
        the complete signed payload and that <code>/api/widget/identify</code> succeeds.
        The SDK console message alone does not confirm this.
      </p>
      <DocsH3>401 on identify</DocsH3>
      <p>
        Read the failed request&apos;s response error. Check that the secret belongs to the
        same widget as the public key. Do not alter the name, timestamp, email, or custom
        fields after signing. Share the error message when asking for help, not your secret
        or signed assertion.
      </p>
      <DocsH3>Wrong key or empty panel</DocsH3>
      <p>
        Copy the public key from the correct widget and confirm its default public board.
        A wrong key is rejected by the API; the panel may look empty rather than display
        a clear error. For an origin error, inspect the request&apos;s Origin or Referer
        and the allowed domains configured for that widget.
      </p>
      <DocsH3>Expired signature or wrong server clock</DocsH3>
      <p>
        Obtain a new assertion and call <code>identify()</code> again. Keep the signing
        server clock synchronized: timestamps more than 300 seconds in the past or
        future are rejected. Use Unix seconds, not milliseconds.
      </p>

      <DocsH2>Security and secret rotation</DocsH2>
      <p>
        The public key belongs in browser code. The secret must stay on your server.
        Never put it in HTML, client bundles, URLs, logs, or source control. Treat signed
        assertions as short-lived credentials containing user data; do not log or share them.
      </p>
      <ol>
        <li>Open <Link href="/admin/widgets">Admin → Widgets</Link> and find your widget.</li>
        <li>Choose <strong>Rotate secret</strong> and copy the new value when shown.</li>
        <li>Update your server-only configuration and issue fresh signatures.</li>
      </ol>
      <p>
        The previous secret stops working after rotation, including signatures already
        issued with it. Coordinate the change with your server update. If a secret is
        exposed, rotate it promptly.
      </p>
    </DocsArticle>
  );
}
