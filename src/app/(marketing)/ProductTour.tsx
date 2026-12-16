"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight, Check, ChevronRight, LayoutDashboard, RotateCcw, Sparkles } from "lucide-react";
import { SentimentOverview, SentimentTopics } from "../admin/customer-sentiment/SentimentSummary";
import "./product-tour.css";

const icon = (src: string) => (
  <img
    src={src}
    alt=""
    aria-hidden="true"
    className="tour-logo"
  />
);

const GITHUB_ICON = (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className="tour-logo"
  >
    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
  </svg>
);

const LINEAR_ICON = (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z" />
  </svg>
);

const ZAPIER_ICON = (
  <svg viewBox="0 0 32 32" aria-hidden="true" fill="#ff4f00">
    <path fillRule="evenodd" d="M13 1h6v8l5.7-5.7 4 4L23 13h8v6h-8l5.7 5.7-4 4L19 23v8h-6v-8l-5.7 5.7-4-4L9 19H1v-6h8L3.3 7.3l4-4L13 9zM13 13v6h6v-6z" />
  </svg>
);

const sources = [
  ["Slack", icon("/images/icons/slack-new.svg"), "Our security team needs SAML before we can roll this out to the other offices."],
  ["Discord", icon("/images/icons/discord.svg"), "Can we use our company identity provider instead of managing separate passwords?"],
  ["Google Meet · Pilot", icon("/images/icons/google-meet.svg"), "We’re ready to onboard 80 more seats once we have single sign-on."],
  ["GitHub", GITHUB_ICON, "Please support SAML sign-in for our managed accounts."],
  ["Zapier", ZAPIER_ICON, "New procurement requirement from the renewal call: company-wide SSO."],
  ["Intercom · Under review", icon("/images/icons/intercom.svg"), "Can admins enforce SSO for all members?"],
] as const;

const projectManagement = [
  ["Linear", LINEAR_ICON],
  ["GitHub", GITHUB_ICON],
] as const;

const portraits = [
  { style: "bob", paper: "#dce9ff", skin: "#e8a878", hair: "#302439", shirt: "#5467cc" },
  { style: "curls", paper: "#ffe8cc", skin: "#a96244", hair: "#281f29", shirt: "#28756f" },
  { style: "glasses", paper: "#d4f1ed", skin: "#ffcea8", hair: "#824127", shirt: "#354a83" },
  { style: "bun", paper: "#ece1ff", skin: "#cd8052", hair: "#322538", shirt: "#b65262" },
];

function SmilingAvatar({ style, paper, skin, hair, shirt }: typeof portraits[number]) {
  return (
    <svg className={`pt-avatar pt-avatar--${style}`} viewBox="0 0 48 48" focusable="false">
      <circle cx="24" cy="24" r="24" fill={paper} />
      {style === "bun" && <circle cx="29" cy="9" r="8" fill={hair} />}
      <rect x="9" y="8" width="30" height={style === "bob" ? 33 : 24} rx="14" fill={hair} />
      <path fill={shirt} d="M4 50Q6 36 24 36T44 50Z" />
      <g fill={skin}>
        <rect x="19" y="30" width="10" height="11" rx="5" />
        <circle cx="12" cy="25" r="3" /><circle cx="36" cy="25" r="3" />
        <rect x="12" y="11" width="24" height="26" rx="12" />
      </g>
      {style === "curls" ? (
        <g fill={hair}>{[12, 18, 24, 30, 36].map(x => (
          <circle key={x} cx={x} cy={10 + Math.abs(24 - x) / 2} r="5.5" />
        ))}</g>
      ) : (
        <path fill={hair} d={style === "bob" ? "M10 22Q10 6 25 7Q38 7 38 22L29 14Q21 21 10 22" : "M10 21Q10 6 24 7Q38 7 38 22Q25 18 19 13Q16 19 10 21"} />
      )}
      <g fill="none" stroke="#30202a" strokeWidth="1.8" strokeLinecap="round">
        <path d="M19 24v1m10-1v1" />
        {style === "glasses" && <>
          <circle cx="18.5" cy="24" r="4" /><circle cx="29.5" cy="24" r="4" />
          <path d="M23 24h2" />
        </>}
      </g>
      <path d="M19 29Q24 31 29 29Q24 38 19 29" fill="white" />
    </svg>
  );
}

function HeroIntegrations() {
  const layer = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = layer.current!;
    const hero = element.parentElement!;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let frame = 0;

    function update() {
      frame = 0;
      const { top, height } = hero.getBoundingClientRect();
      // Land while the dashboard is still approaching the top of the viewport.
      const progress = Math.min(1, Math.max(0, -top / Math.max(1, height * 0.68)));
      element.style.setProperty("--progress", String(progress));
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function syncMotion() {
      if (reduced?.matches) {
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
        cancelAnimationFrame(frame);
        frame = 0;
        element.style.removeProperty("--progress");
      } else {
        update();
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
      }
    }

    syncMotion();
    reduced?.addEventListener("change", syncMotion);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reduced?.removeEventListener("change", syncMotion);
    };
  }, []);

  return (
    <span className="pt-orbit" ref={layer} aria-hidden="true">
      {["Slack", "Google Meet", "Intercom", "Zapier"].map(name => (
        <span key={name}>{sources.find(([label]) => label.startsWith(name))?.[1]}</span>
      ))}
      {portraits.map(person => <SmilingAvatar key={person.style} {...person} />)}
    </span>
  );
}

const posts = [
  { title: "SAML single sign-on", votes: 37, accounts: [["Northstar", 8400], ["Orbit Labs", 6200], ["Meridian", 3800]], reason: "Security approval is holding up a rollout to three more offices." },
  { title: "Audit log exports", votes: 54, accounts: [["Northstar", 8400], ["Lumen", 2900]], reason: "Compliance teams need a record of changes for quarterly reviews." },
  { title: "Scheduled reports", votes: 86, accounts: [["Orbit Labs", 6200], ["Arc Studio", 1200]], reason: "Operations leads rebuild the same report every Monday." },
  { title: "Custom dashboards", votes: 112, accounts: [["Meridian", 3800], ["Tempo", 600]], reason: "Each team needs a different set of metrics in its weekly review." },
  { title: "Dark mode", votes: 218, accounts: [["Arc Studio", 1200], ["Tempo", 600]], reason: "Support teams on the night shift want a darker interface." },
] as const;

const money = (amount: number) => "$" + amount.toLocaleString("en-US");
const revenue = (post: typeof posts[number]) =>
  post.accounts.reduce<number>((sum, [, amount]) => sum + amount, 0);

const topics = [
  { topic: "access_branding", positive: 12, neutral: 5, mixed: 3, negative: 20, reports: 40 },
  { topic: "analytics", positive: 22, neutral: 3, mixed: 2, negative: 3, reports: 30 },
  { topic: "usability", positive: 26, neutral: 2, mixed: 1, negative: 1, reports: 30 },
].map(topic => ({ ...topic, previous_reports: 0, previous_negative: 0 }));

const percentages = { positive: 60, neutral: 10, mixed: 6, negative: 24 };
const overview = {
  totals: { ...percentages, reports_analyzed: 100 }, percentages,
  previous: { positive: 0, neutral: 0, mixed: 0, negative: 0, reports_analyzed: 0 },
  range: { from: "2026-09-01", to: "2026-09-28", weeks: 4, partial_current_week: false },
  weekly: [],
};

function Priorities({ voted }: { voted: boolean }) {
  const [byVotes, setByVotes] = useState(false);
  const [selected, setSelected] = useState<typeof posts[number]>(posts[0]);
  const votes = (post: typeof posts[number]) => post.votes + Number(voted && post === posts[0]);
  const score = byVotes ? votes : revenue;
  const ranked = [...posts].sort((a, b) => score(b) - score(a));
  function rank(useVotes: boolean) {
    setByVotes(useVotes);
    setSelected(useVotes ? posts[4] : posts[0]);
  }
  return (
    <section className="pt-surface pt-dashboard" id="priorities" tabIndex={-1} aria-label="Sample dashboard">
      <div className="pt-bar"><LayoutDashboard /> Dashboard <span>/</span> Revenue <small>Sample workspace</small></div>
      <div className="pt-columns">
        <div>
          <div className="pt-heading"><b>Top posts by {byVotes ? "votes" : "MRR"}</b>
            <div className="pt-switch">
              <button aria-pressed={!byVotes} onClick={() => rank(false)}>MRR</button>
              <button aria-pressed={byVotes} onClick={() => rank(true)}>Votes</button>
            </div>
          </div>
          {ranked.map(post => (
            <button key={post.title} className="pt-post" aria-pressed={post === selected} onClick={() => setSelected(post)}>
              <span>{post.title}<small>{votes(post)} votes · {post.accounts.length} accounts</small></span>
              <span className="pt-track"><i style={{ width: score(post) / score(ranked[0]) * 100 + "%" }} /></span>
              <b>{money(revenue(post))}</b><ChevronRight />
            </button>
          ))}
          <small>MRR is monthly recurring revenue from accounts linked to each post. An account can appear on several posts.</small>
        </div>
        <aside aria-live="polite">
          <small>Post details</small>
          <h3>{selected.title}</h3>
          <strong>{money(revenue(selected))} <small>MRR</small></strong>
          {selected.accounts.map(([name, amount]) => (
            <div className="pt-account" key={name}><span>{name[0]}</span>{name}<b>{money(amount)}</b></div>
          ))}
          <article key={selected.title}><b><Sparkles /> AI briefing</b>{selected.reason}</article>
        </aside>
      </div>
    </section>
  );
}

function SmartFlow() {
  const [source, setSource] = useState(0);
  const [tool, setTool] = useState("Linear");
  const [created, setCreated] = useState<string[]>([]);
  return (
    <section className="pt-part pt-smart-flow">
      <small>Smart Flow &amp; project management</small>
      <h2 className="type-marketing-section">Give engineering the request and the reason behind it.</h2>
      <p>Pick a source to follow a request into review. Your team decides what becomes an issue.</p>
      <div className="pt-flow">
        <div className="pt-sources" role="group" aria-labelledby="pt-source-heading">
          <h3 id="pt-source-heading" className="type-section-title">Smart Flow sources</h3>
          {sources.map(([name, logo], i) => (
            <button key={name} aria-pressed={source === i} onClick={() => setSource(i)}>{logo}{name}</button>
          ))}
        </div>
        <ArrowRight />
        <div className="pt-surface">
          <small>Sample workspace · Review queue</small>
          <blockquote key={source} aria-live="polite">“{sources[source][2]}”</blockquote>
          <b>{sources[source][1]} {sources[source][0]}</b>
          <div className="pt-ticket"><small>Related post</small>{posts[0].title}</div>
        </div>
        <ArrowRight />
        <div className="pt-surface" role="group" aria-labelledby="pt-project-heading">
          <h3 id="pt-project-heading" className="type-section-title">Project management</h3>
          <div className="pt-switch">
            {projectManagement.map(([name, logo]) => <button key={name} aria-pressed={tool === name} onClick={() => setTool(name)}>{logo}{name}</button>)}
          </div>
          <div className="pt-ticket"><small>{tool} · Issue preview</small><b>{posts[0].title}</b>Support SAML for managed accounts so security teams can approve rollout.</div>
          <button className="pt-primary" disabled={created.includes(tool)} onClick={() => setCreated([...created, tool])}>
            {created.includes(tool) ? <><Check /> Sample issue created</> : "Create sample issue"}
          </button>
        </div>
      </div>
    </section>
  );
}

function IntegrationsOverview() {
  return (
    <section className="pt-part pt-integrations-overview" aria-label="Integrations">
      <div className="pt-integration-groups">
        {[
          { title: "Smart Flow sources", tools: sources },
          { title: "Project management integrations", tools: projectManagement },
        ].map(({ title, tools }) => (
          <div className="pt-surface" key={title}>
            <h2 className="type-section-title">{title}</h2>
            <ul>
              {tools.map(([name, logo]) => <li key={name}>{logo}{name}</li>)}
            </ul>
          </div>
        ))}
      </div>
      <a href="/integrations#integrations">Explore all integrations <ArrowRight aria-hidden="true" /></a>
    </section>
  );
}

const prompts = [
  ["Which request should we investigate first?", "Start with single sign-on. Three accounts worth $18,400 in monthly revenue need it. Confirm the security requirements with Northstar before scoping the work."],
  ["What’s driving negative feedback?", "Access & branding accounts for 20 of 24 negative reports. In Slack, one team said security approval was blocking its rollout."],
  ["What would we miss by counting votes?", "Dark mode leads with 218 votes. Its requesting accounts contribute $1,800 in MRR, less than a tenth of the MRR behind single sign-on."],
];

function Insights() {
  const [question, setQuestion] = useState(0);
  return (
    <section className="pt-part">
      <small>Customer sentiment &amp; AI Chat</small>
      <h2 className="type-marketing-section">Find out what’s blocking adoption.</h2>
      <p>Look beyond the overall score. Ask about a pattern, then check the original feedback.</p>
      <div className="pt-surface pt-columns">
        <div className="pt-report">
          <b>Customer sentiment</b><small>Sample workspace · Last 4 weeks</small>
          <SentimentOverview overview={overview} topics={topics} />
          <SentimentTopics topics={topics} weeks={4} />
        </div>
        <aside>
          <b><Sparkles /> Faddy AI</b><small>Try a sample question</small>
          {prompts.map(([prompt], i) => <button key={prompt} aria-pressed={i === question} onClick={() => setQuestion(i)}>{prompt}</button>)}
          <article key={question} aria-live="polite">{prompts[question][1]}</article>
          <details><summary>View Slack evidence</summary>“{sources[0][2]}”</details>
        </aside>
      </div>
    </section>
  );
}

const stages = ["Open", "Planned", "In progress", "Shipped"];

export function ProductTour() {
  const [voted, setVoted] = useState(false);
  const [stage, setStage] = useState(1);
  const [session, setSession] = useState(0);
  return (
    <div className="pt-tour">
      <div className="pt-intro">
        <h1 className="type-hero">See the revenue behind <em>customer requests.</em></h1>
        <p>Faddy connects feedback to account revenue. Dark mode has 218 votes. Single sign-on has {37 + Number(voted)}. Which one is blocking a rollout?</p>
        <div><a className="lp-btn" href="/signup">Start free <ArrowRight /></a><a className="lp-btn lp-btn--quiet" href="#priorities">Compare requests <ArrowDown /></a></div>
        <small>Free plan available. No credit card required.</small>
        <HeroIntegrations />
      </div>
      <div className="pt-field"><Priorities key={session} voted={voted} /></div>
      <div className="pt-content">
        <div className="pt-caption">Interactive sample data
          <button onClick={() => { setSession(session + 1); setVoted(false); setStage(1); }}><RotateCcw /> Reset demo</button>
        </div>
        <Insights key={"insights" + session} />
        <SmartFlow key={"flow" + session} />
        <IntegrationsOverview />
        <section className="pt-part">
          <small>Customer portal · Roadmap · Changelog</small>
          <h2 className="type-marketing-section">Give customers an answer before they ask again.</h2>
          <p>Vote on a request, then move it through the roadmap to see the customer’s view change.</p>
          <div className="pt-surface pt-columns">
            <div>
              <b>Public roadmap</b><small>Sample workspace</small>
              <div className="pt-ticket">{posts[0].title}</div>
              <div className="pt-switch">{stages.map((name, i) => <button key={name} aria-pressed={stage === i} onClick={() => setStage(i)}>{name}</button>)}</div>
            </div>
            <aside aria-live="polite">
              <b>My feedback</b>
              <div className="pt-member">
                <button aria-label="Vote for single sign-on" aria-pressed={voted} onClick={() => setVoted(!voted)}>↑ {37 + Number(voted)}</button>
                {posts[0].title}<small>{stages[stage]}</small>
              </div>
              <article><b>Changelog</b>{stage === 3 ? "SAML single sign-on is here. Connect your company identity provider in security settings." : "The release note will appear here when the team ships SSO."}</article>
            </aside>
          </div>
        </section>
        <section className="pt-part pt-faq">
          <h2 className="type-marketing-section">Frequently asked questions</h2>
          <details><summary>How do I get started?</summary>Create a workspace, set up a feedback board and share it with your customers.</details>
          <details><summary>What if some accounts have no revenue data?</summary>Review votes and original feedback alongside MRR. A missing amount tells you nothing about how important the request is.</details>
          <details><summary>Who can see my feedback?</summary>Check your board visibility and workspace permissions before sharing. <a href="/docs">Read the documentation</a></details>
          <details><summary>Does this demo send anything to my tools?</summary>No. All accounts, messages, votes and issues shown here are fictional and stay on this page.</details>
        </section>
      </div>
    </div>
  );
}
