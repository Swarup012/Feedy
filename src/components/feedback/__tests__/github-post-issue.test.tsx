import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GitHubPostIssue, seedGitHubDraft } from "../GitHubPostIssue";

const mocks = vi.hoisted(() => ({ postIssue: vi.fn(), repositories: vi.fn() }));
vi.mock("@/services/githubService", () => ({ githubService: mocks }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.postIssue.mockResolvedValueOnce({ issue: null, pending: false, enabled: true });
  mocks.repositories.mockResolvedValue({
    repositories: [{ id: "20", name: "acme/web", visibility: "private" }], canCreate: true,
  });
});
afterEach(cleanup);

it("previews repository visibility and submits the edited draft before displaying the link", async () => {
  mocks.postIssue.mockResolvedValueOnce({
    issue: { number: 42, url: "https://github.com/acme/web/issues/42", repository: "acme/web", state: "open", stateReason: null }, pending: false,
  });
  render(<GitHubPostIssue orgId="org" postId="post" postTitle="Invite link fails" />);
  fireEvent.click(await screen.findByRole("button", { name: "Create GitHub issue" }));
  expect(await screen.findByRole("option", { name: "acme/web · private" })).toBeTruthy();
  fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Reviewed invite bug" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "Safe reproduction" } });
  fireEvent.click(screen.getByRole("button", { name: "Create issue" }));
  expect(mocks.postIssue).toHaveBeenLastCalledWith("org", "post", expect.objectContaining({
    action: "create", repositoryId: "20", title: "Reviewed invite bug", description: "Safe reproduction",
  }));
  expect((await screen.findByRole("link", { name: "acme/web#42" })).getAttribute("href"))
    .toBe("https://github.com/acme/web/issues/42");
  expect(screen.getByRole("status").textContent).toBe("Open");
});

it("redacts customer email and invite URL in the title and starts with a review template", () => {
  const draft = seedGitHubDraft("Invite fails for jane@example.test https://app.test/invite?token=secret");
  expect(draft.title).toBe("Invite fails for [redacted] [redacted]");
  expect(draft.description).toContain("Steps to reproduce");
});

it.each([
  ["closed", "not_planned", "Closed · Not planned"],
  ["closed", "completed", "Closed · Completed"],
  ["closed", null, "Closed"],
  [null, null, "GitHub status unavailable"],
])("shows the saved issue link and status %s (%s)", async (state, stateReason, label) => {
  mocks.postIssue.mockReset().mockResolvedValue({
    issue: { number: 12, url: "https://github.com/acme/web/issues/12", repository: "acme/web", state, stateReason },
    pending: false,
  });
  render(<GitHubPostIssue orgId="org" postId="post" postTitle="Invite link fails" />);
  expect(await screen.findByRole("link", { name: "acme/web#12" })).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe(label);
});

it("updates a visible linked issue from Closed to Open and clears the reason", async () => {
  const issue = { number: 12, url: "https://github.com/acme/web/issues/12", repository: "acme/web" };
  mocks.postIssue.mockReset()
    .mockResolvedValueOnce({ issue: { ...issue, state: "closed", stateReason: "completed" }, pending: false })
    .mockResolvedValueOnce({ issue: { ...issue, state: "open", stateReason: null }, pending: false });
  vi.useFakeTimers();
  const visibility = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  try {
    await act(async () => { render(<GitHubPostIssue orgId="org" postId="post" postTitle="Invite link fails" />); });
    expect(screen.getByRole("status").textContent).toBe("Closed · Completed");
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(screen.getByRole("status").textContent).toBe("Open");
  } finally {
    cleanup();
    visibility.mockRestore();
    vi.useRealTimers();
  }
});
