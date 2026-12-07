import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EngineeringIssue, seedGitHubDraft } from "../EngineeringIssue";
import { PostDetails } from "../PostDetails";
import { PostDetailSheet } from "../PostDetailSheet";
import type { Post } from "@/services/postService";

const mocks = vi.hoisted(() => ({
  postIssue: vi.fn(), repositories: vi.fn(), role: "admin",
}));
vi.mock("@/hooks/useAuth", () => {
  const user = { id: "viewer", organization_role: "admin" };
  return {
    useAuth: () => {
      user.organization_role = mocks.role;
      return { user };
    },
  };
});
vi.mock("@/context/OrganizationContext", () => ({
  useOrganization: () => ({ organization: { id: "org" } }),
}));
vi.mock("@/context/CustomHostContext", () => ({ useIsCustomHost: () => false }));
vi.mock("@/hooks/usePostRealtime", () => ({ usePostRealtime: () => {} }));
vi.mock("@/lib/api", () => ({
  default: { get: async () => ({ data: { data: { comments: [], posts: [], labels: [] } } }) },
}));
vi.mock("@/services/githubService", () => ({ githubService: mocks }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.role = "admin";
  mocks.postIssue.mockResolvedValueOnce({ issue: null, pending: false, enabled: true });
  mocks.repositories.mockResolvedValue({
    repositories: [{ id: "20", name: "acme/web", visibility: "private" }], canCreate: true,
  });
});
afterEach(cleanup);

const post: Post = {
  id: "post", board_id: "board", title: "Invite link fails", author_id: null,
  status: "planned", upvotes: 0, comment_count: 0, is_pinned: false, is_archived: false,
  created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z",
};

describe.each(["inline", "drawer"] as const)("Engineering issue in the %s view", view => {
  function renderView() {
    const props = { post, currentBoard: null, onPostUpdated: vi.fn(), onPostDeleted: vi.fn() };
    return render(view === "inline"
      ? <PostDetails {...props} showEngineeringIssue />
      : <PostDetailSheet {...props} open onOpenChange={vi.fn()} />);
  }

  it("previews repository visibility and submits the edited draft before displaying the link", async () => {
    mocks.postIssue.mockResolvedValueOnce({
      issue: { number: 42, url: "https://github.com/acme/web/issues/42", repository: "acme/web", state: "open", stateReason: null }, pending: false,
    });
    renderView();
    const add = await screen.findByRole("button", { name: "Add issue" });
    expect(screen.queryByRole("button", { name: "Link existing issue" })).toBeNull();
    fireEvent.click(add);
    const dialog = await screen.findByRole("dialog", { name: "Add issue" });
    expect(within(dialog).getByText("GitHub")).toBeTruthy();
    expect(within(dialog).queryByLabelText("Provider")).toBeNull();
    expect(mocks.repositories).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Create new issue" }));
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
    expect(screen.getByText("GitHub")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add issue" })).toBeNull();
  });

  it("links an existing issue and displays its state", async () => {
    mocks.role = "owner";
    mocks.postIssue.mockResolvedValueOnce({
      issue: { number: 12, url: "https://github.com/acme/web/issues/12", repository: "acme/web", state: "closed", stateReason: "not_planned" },
      pending: false,
    });
    renderView();
    fireEvent.click(await screen.findByRole("button", { name: "Add issue" }));
    fireEvent.click(screen.getByRole("button", { name: "Link existing issue" }));
    await screen.findByRole("option", { name: "acme/web · private" });
    fireEvent.change(screen.getByRole("textbox", { name: "GitHub issue URL or number" }), {
      target: { value: "https://github.com/acme/web/issues/12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Link issue" }));
    expect(mocks.postIssue).toHaveBeenLastCalledWith("org", "post", expect.objectContaining({
      action: "link", repositoryId: "20", reference: "https://github.com/acme/web/issues/12",
    }));
    expect(await screen.findByRole("link", { name: "acme/web#12" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Closed · Not planned");
  });

  it("keeps the section and its requests hidden from members", async () => {
    mocks.role = "member";
    renderView();
    await screen.findByText("Invite link fails");
    expect(screen.queryByText("Engineering issue")).toBeNull();
    expect(mocks.postIssue).not.toHaveBeenCalled();
    expect(mocks.repositories).not.toHaveBeenCalled();
  });

  it("hides Add issue when Project Management is disabled", async () => {
    mocks.postIssue.mockReset().mockResolvedValue({ issue: null, pending: false, enabled: false });
    renderView();
    await screen.findByText("Invite link fails");
    expect(mocks.postIssue).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Add issue" })).toBeNull();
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
    renderView();
    expect((await screen.findByRole("link", { name: "acme/web#12" })).getAttribute("href"))
      .toBe("https://github.com/acme/web/issues/12");
    expect(screen.getByText("GitHub")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add issue" })).toBeNull();
    expect(screen.getByRole("status").textContent).toBe(label);
  });

});

it("redacts customer email and invite URL in the title and starts with a review template", () => {
  const draft = seedGitHubDraft("Invite fails for jane@example.test https://app.test/invite?token=secret");
  expect(draft.title).toBe("Invite fails for [redacted] [redacted]");
  expect(draft.description).toContain("Steps to reproduce");
});

it("refreshes Open, Closed and reopened states while keeping the link on failure", async () => {
  const issue = { number: 12, url: "https://github.com/acme/web/issues/12", repository: "acme/web" };
  mocks.postIssue.mockReset()
    .mockResolvedValueOnce({ issue: { ...issue, state: "open", stateReason: null }, pending: false })
    .mockResolvedValueOnce({ issue: { ...issue, state: "closed", stateReason: "completed" }, pending: false })
    .mockResolvedValueOnce({ issue: { ...issue, state: "open", stateReason: null }, pending: false })
    .mockRejectedValueOnce(new Error("Network error"));
  vi.useFakeTimers();
  const visibility = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  try {
    await act(async () => { render(<EngineeringIssue orgId="org" postId="post" postTitle="Invite link fails" />); });
    expect(screen.getByRole("status").textContent).toBe("Open");
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(screen.getByRole("status").textContent).toBe("Closed · Completed");
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(screen.getByRole("status").textContent).toBe("Open");
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(screen.getByRole("status").textContent).toBe("GitHub status unavailable");
    expect(screen.getByRole("link", { name: "acme/web#12" }).getAttribute("href"))
      .toBe(issue.url);
  } finally {
    cleanup();
    visibility.mockRestore();
    vi.useRealTimers();
  }
});
