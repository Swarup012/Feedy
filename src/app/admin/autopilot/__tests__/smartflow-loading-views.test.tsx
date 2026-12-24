/**
 * Smartflow (/admin/autopilot) first-paint behavior:
 *  - while the integration/connection check is in flight, a skeleton is shown
 *    (never the main view, never the connect-apps view)
 *  - after resolve: connected orgs see the main view, unconnected orgs see the
 *    connect-apps view
 *  - a failed check shows an error + retry, not the connect-apps empty state
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";

const h = vi.hoisted(() => ({
  getStatus: {
    intercom: vi.fn(),
    discord: vi.fn(),
    slack: vi.fn(),
    github: vi.fn(),
  },
  meetStatus: vi.fn(),
  ingest: vi.fn(),
  attach: vi.fn(),
  listSuggestions: vi.fn(),
  getAllBoards: vi.fn(),
  apiGet: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: any; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock("@/components/ProtectedRoute", () => ({
  ProtectedRoute: ({ children }: { children?: any }) => <>{children}</>,
}));
vi.mock("@/components/PaidFeatureGate", () => ({
  PaidFeatureGate: ({ children }: { children?: any }) => <>{children}</>,
}));
vi.mock("@/context/OrganizationContext", () => ({
  useOrganization: () => ({
    organization: { id: "org1", subscription_plan: "pro" },
    loading: false,
    organizationRole: "admin",
  }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock("@/lib/api", () => ({
  default: { get: h.apiGet, post: vi.fn() },
  isPlanUpgradeRequired: () => false,
}));
vi.mock("@/services/boardService", () => ({
  boardService: { getAllBoards: h.getAllBoards },
}));
vi.mock("@/services/autopilotService", () => ({
  autopilotService: {
    listSuggestions: h.listSuggestions,
    approve: vi.fn(),
    attach: h.attach,
    reject: vi.fn(),
    ingest: h.ingest,
  },
}));
vi.mock("@/services/googleMeetService", () => ({
  googleMeetService: { getStatus: h.meetStatus },
}));
vi.mock("@/services/intercomService", () => ({
  intercomService: { getStatus: h.getStatus.intercom, startConnect: vi.fn() },
}));
vi.mock("@/services/discordService", () => ({
  discordService: { getStatus: h.getStatus.discord, startConnect: vi.fn() },
}));
vi.mock("@/services/slackService", () => ({
  slackService: { getStatus: h.getStatus.slack, startConnect: vi.fn() },
}));
vi.mock("@/services/githubService", () => ({
  githubService: { getStatus: h.getStatus.github, startConnect: vi.fn() },
}));

import AutopilotPage from "@/app/admin/autopilot/page";

const SUGGESTION = {
  id: "s1",
  organization_id: "org1",
  source_text: "please add csv export",
  suggested_title: "Add CSV export",
  suggested_body: null,
  possible_duplicate_post_id: null,
  status: "pending",
  created_at: "2026-10-01T10:00:00Z",
  reviewed_by: null,
  reviewed_at: null,
};

const INACTIVE = { data: { status: "disconnected" } };
const ACTIVE = { data: { status: "active" } };

function allInactive() {
  h.getStatus.intercom.mockResolvedValue(INACTIVE);
  h.getStatus.discord.mockResolvedValue(INACTIVE);
  h.getStatus.slack.mockResolvedValue(INACTIVE);
  h.getStatus.github.mockResolvedValue(INACTIVE);
}

beforeEach(() => {
  Object.values(h.getStatus).forEach((fn) => fn.mockReset());
  h.meetStatus.mockReset().mockResolvedValue({ available: false });
  h.attach.mockReset().mockResolvedValue({ success: true });
  h.listSuggestions.mockReset();
  h.getAllBoards.mockReset();
  h.apiGet.mockReset();
  h.listSuggestions.mockResolvedValue({
    success: true,
    data: { suggestions: [] },
  });
  h.getAllBoards.mockResolvedValue({ data: { boards: [] } });
  h.apiGet.mockResolvedValue({ data: { users: [] } });
});

describe("Smartflow page — loading views", () => {
  it("renders the skeleton — not the main or connect-apps view — while the connection check is pending", () => {
    allInactive();
    const pending = new Promise(() => {});
    h.getStatus.intercom.mockReturnValue(pending);
    h.getStatus.discord.mockReturnValue(pending);
    h.getStatus.slack.mockReturnValue(pending);
    h.getStatus.github.mockReturnValue(pending);

    render(<AutopilotPage />);

    expect(screen.getByTestId("smartflow-loading")).toBeTruthy();
    expect(screen.queryByText("Get Started with Smartflow")).toBeNull();
    expect(screen.queryByText("Submit Feedback")).toBeNull();
  });

  it("shows the main view after resolve when an integration is connected and suggestions exist", async () => {
    h.getStatus.intercom.mockResolvedValue(ACTIVE);
    h.getStatus.discord.mockResolvedValue(INACTIVE);
    h.getStatus.slack.mockResolvedValue(INACTIVE);
    h.getStatus.github.mockResolvedValue(INACTIVE);
    h.listSuggestions.mockResolvedValue({
      success: true,
      data: { suggestions: [SUGGESTION] },
    });

    render(<AutopilotPage />);

    await waitFor(() =>
      expect(screen.getByText("Submit Feedback")).toBeTruthy(),
    );
    expect(screen.queryByText("Get Started with Smartflow")).toBeNull();
    expect(screen.queryByTestId("smartflow-loading")).toBeNull();
    expect(screen.getByText("Add CSV export")).toBeTruthy();
  });

  it("shows a Meet-only workspace and attaches feedback only after admin review", async () => {
    allInactive();
    h.meetStatus.mockResolvedValue({
      available: true, extraction_ready: true, enabled: true, account_email: "host@example.test",
    });
    h.listSuggestions.mockResolvedValue({
      data: { suggestions: [{
        ...SUGGESTION,
        source_platform: "google_meet",
        possible_duplicate_post_id: "post-1",
        meet_reference: { url: "https://meet.google.com/abc-defg-hij", started_at: SUGGESTION.created_at },
      }, {
        ...SUGGESTION, id: "s2", organization_id: "org2", suggested_title: "Private to another organization",
      }] },
    });
    render(<AutopilotPage />);
    expect(await screen.findByText(/please add csv export/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Meeting/ }).getAttribute("href")).toBe("https://meet.google.com/abc-defg-hij");
    expect(screen.queryByText("Private to another organization")).toBeNull();
    expect(h.attach).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Approve and attach"));
    await waitFor(() => expect(h.attach).toHaveBeenCalledWith("org1", "s1", "post-1"));
  });

  it("lists Google Meet alongside the other source tiles when available", async () => {
    allInactive();
    h.meetStatus.mockResolvedValue({ available: true, account_email: null });
    render(<AutopilotPage />);
    const meetTile = await screen.findByRole("button", { name: "Google Meet" });
    const slackTile = screen.getByRole("button", { name: /Slack/ });
    expect(meetTile.className).toBe(slackTile.className);
  });

  it("shows the connect-apps view after resolve when nothing is connected", async () => {
    allInactive();

    render(<AutopilotPage />);

    await waitFor(() =>
      expect(screen.getByText("Get Started with Smartflow")).toBeTruthy(),
    );
    expect(screen.queryByText("Submit Feedback")).toBeNull();
    expect(screen.queryByTestId("smartflow-loading")).toBeNull();
  });

  it("shows an error with retry — not the connect-apps view — when every status check fails", async () => {
    h.getStatus.intercom.mockRejectedValue(new Error("network"));
    h.getStatus.discord.mockRejectedValue(new Error("network"));
    h.getStatus.slack.mockRejectedValue(new Error("network"));
    h.getStatus.github.mockRejectedValue(new Error("network"));

    render(<AutopilotPage />);

    await waitFor(() =>
      expect(screen.getByText(/load Smartflow/i)).toBeTruthy(),
    );
    expect(screen.queryByText("Get Started with Smartflow")).toBeNull();

    h.getStatus.intercom.mockResolvedValue(ACTIVE);
    fireEvent.click(screen.getByText("Retry"));

    await waitFor(() =>
      expect(screen.getByText("Submit Feedback")).toBeTruthy(),
    );
  });
});


describe("Smartflow manual customer email", () => {
  async function openForm() {
    allInactive();
    h.getStatus.intercom.mockResolvedValue(ACTIVE);
    h.getAllBoards.mockResolvedValue({ data: { boards: [{ id: "board1", name: "Feedback" }] } });
    h.ingest.mockReset();
    h.ingest.mockResolvedValue({ data: { discarded: false } });
    h.toast.mockClear();
    render(<AutopilotPage />);
    await screen.findByText("Submit Feedback");
    fireEvent.change(screen.getByPlaceholderText("Paste your feedback text here..."), { target: { value: "Please add export" } });
  }

  it.each(["", "only a name", "bad@"])('blocks missing or invalid email: %s', async email => {
    await openForm();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
    // Pick the board using the real Radix select.
    fireEvent.click(screen.getByRole("combobox", { name: "" }));
    fireEvent.click(await screen.findByRole("option", { name: "Feedback" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(h.ingest).not.toHaveBeenCalled();
    expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ description: "Please enter a valid user email." }));
  });

  it('submits normalized email and chosen board, then clears the email', async () => {
    await openForm();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "Customer@Example.com" } });
    fireEvent.click(screen.getByRole("combobox", { name: "" }));
    fireEvent.click(await screen.findByRole("option", { name: "Feedback" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(h.ingest).toHaveBeenCalledWith("org1", "Please add export", { submitter_email: "customer@example.com" }, "board1"));
    await waitFor(() => expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe(""));
  });
});

describe('Smartflow source filter', () => {
  async function openQueue() {
    allInactive();
    h.getStatus.intercom.mockResolvedValue(ACTIVE);
    h.listSuggestions.mockResolvedValue({ data: { suggestions: [
      { ...SUGGESTION, id: 'discord-p', source_platform: 'discord', suggested_title: 'Discord pending' },
      { ...SUGGESTION, id: 'discord-a', source_platform: 'discord', status: 'approved', suggested_title: 'Discord approved' },
      { ...SUGGESTION, id: 'discord-r', source_platform: 'discord', status: 'rejected', suggested_title: 'Discord rejected' },
      { ...SUGGESTION, id: 'github', source_platform: 'github', suggested_title: 'GitHub draft' },
      { ...SUGGESTION, id: 'intercom', source_platform: 'intercom', suggested_title: 'Intercom draft' },
      { ...SUGGESTION, id: 'slack', source_platform: 'slack', suggested_title: 'Slack draft' },
      { ...SUGGESTION, id: 'meet', source_platform: 'google_meet', suggested_title: 'Meet draft' },
      { ...SUGGESTION, id: 'zapier', source: 'zapier', suggested_title: 'Zapier draft' },
      { ...SUGGESTION, id: 'manual', source_platform: 'manual', suggested_title: 'Manual draft' },
      { ...SUGGESTION, id: 'legacy', source_platform: null, suggested_title: 'Legacy manual draft' },
    ] } });
    render(<AutopilotPage />);
    await screen.findByText('Discord pending');
  }
  async function selectSource(name: string) {
    fireEvent.click(screen.getByRole('combobox', { name: 'Source' }));
    fireEvent.click(await screen.findByRole('option', { name, exact: true }));
  }

  it.each([
    ['Discord', 'Discord pending'], ['GitHub', 'GitHub draft'], ['Intercom', 'Intercom draft'],
    ['Slack', 'Slack draft'], ['Google Meet', 'Meet draft'], ['Zapier', 'Zapier draft'], ['Manual', 'Manual draft'],
  ])('filters pending cards by %s', async (source, title) => {
    await openQueue();
    await selectSource(source);
    expect(screen.getByText(title)).toBeTruthy();
    if (source !== 'Discord') expect(screen.queryByText('Discord pending')).toBeNull();
    if (source !== 'GitHub') expect(screen.queryByText('GitHub draft')).toBeNull();
    if (source === 'Manual') expect(screen.getByText('Legacy manual draft')).toBeTruthy();
  });

  it('combines source with each status, updates counts, and restores all sources', async () => {
    await openQueue();
    await selectSource('Discord');
    for (const status of ['Pending', 'Approved', 'Rejected']) {
      const tab = screen.getByRole('tab', { name: new RegExp(status) });
      expect(tab.textContent).toBe(`${status}1`);
      fireEvent.click(tab);
      expect(screen.getByText(`Discord ${status.toLowerCase()}`)).toBeTruthy();
      expect(screen.queryByText('GitHub draft')).toBeNull();
    }
    await selectSource('GitHub');
    expect(screen.getByText('No feedback from this source in this status. Try another source or status.')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /Pending/ }));
    expect(screen.getByText('GitHub draft')).toBeTruthy();
    await selectSource('All sources');
    expect(screen.getByText('Discord pending')).toBeTruthy();
    expect(screen.getByText('GitHub draft')).toBeTruthy();
  });
});
