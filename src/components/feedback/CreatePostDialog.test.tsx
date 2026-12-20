import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CreatePostDialog } from "./CreatePostDialog";

const createPost = vi.fn();
vi.mock("@/services/postService", () => ({
  postService: { createPost: (...args: unknown[]) => createPost(...args) },
}));
vi.mock("@/context/OrganizationContext", () => ({
  useOrganization: () => ({ organization: null }),
}));
vi.mock("@/lib/api", () => ({ default: { get: vi.fn() } }));

afterEach(() => {
  cleanup();
  createPost.mockReset();
});

it("creates feedback on the board chosen in the dialog", async () => {
  createPost.mockResolvedValue({ data: { post: { id: "post-1" } } });
  const onPostCreated = vi.fn();
  render(
    <CreatePostDialog
      open
      onOpenChange={() => {}}
      boardSlug="general"
      boardOptions={[
        { slug: "general", name: "General" },
        { slug: "developers", name: "Developers" },
      ]}
      onPostCreated={onPostCreated}
    />,
  );

  fireEvent.change(screen.getByRole("combobox", { name: "Board" }), { target: { value: "developers" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Title (required)" }), {
    target: { value: "Improve editor" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create post" }));

  await waitFor(() => expect(createPost).toHaveBeenCalledWith("developers", expect.objectContaining({ title: "Improve editor" })));
  expect(onPostCreated).toHaveBeenCalled();
});
