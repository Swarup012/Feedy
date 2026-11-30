import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
    issue: { number: 42, url: "https://github.com/acme/web/issues/42", repository: "acme/web" }, pending: false,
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
});

it("redacts customer email and invite URL in the title and starts with a review template", () => {
  const draft = seedGitHubDraft("Invite fails for jane@example.test https://app.test/invite?token=secret");
  expect(draft.title).toBe("Invite fails for [redacted] [redacted]");
  expect(draft.description).toContain("Steps to reproduce");
});
