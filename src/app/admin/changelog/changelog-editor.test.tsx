import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const h = vi.hoisted(() => ({ getAll: vi.fn(), create: vi.fn(), toast: vi.fn() }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock("@/context/OrganizationContext", () => ({ useOrganization: () => ({ organizationRole: "admin" }) }));
vi.mock("@/services/changelogService", () => ({ changelogService: {
  getAllChangelogs: h.getAll,
  createChangelog: h.create,
} }));

import ChangelogPage from "./page";

describe("admin changelog editor", () => {
  it("previews the entry while the admin writes", async () => {
    h.getAll.mockResolvedValue({ data: { changelogs: [] } });
    h.create.mockResolvedValue({ data: { changelog: { id: "entry-1" } } });
    render(<ChangelogPage />);

    fireEvent.click(await screen.findByRole("button", { name: "New Entry" }));
    const editor = screen.getByRole("dialog", { name: "New entry" });
    fireEvent.change(within(editor).getByLabelText("Title"), { target: { value: "Export CSV" } });
    fireEvent.change(within(editor).getByLabelText("Content"), { target: { value: "Available now<br>For all teams" } });

    const preview = within(editor).getByLabelText("Live preview");
    await waitFor(() => expect(within(preview).getByText("Export CSV")).toBeTruthy());
    expect(within(preview).getByText("Available now")).toBeTruthy();
    expect(within(preview).getByText("For all teams")).toBeTruthy();
    expect(preview.textContent).not.toContain("<br>");

    fireEvent.click(within(editor).getByRole("button", { name: "Save Draft" }));
    await waitFor(() => expect(h.create).toHaveBeenCalledWith(expect.objectContaining({
      title: "Export CSV",
      content: "Available now<br>For all teams",
      status: "draft",
    })));
  });

  it("offers a way back when filters hide every entry", async () => {
    h.getAll.mockResolvedValue({ data: { changelogs: [{
      id: "entry-1", title: "Existing update", content: "Details", type: "new",
      status: "draft", labels: [],
    }] } });
    render(<ChangelogPage />);

    await screen.findByText("Existing update");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search updates" }), {
      target: { value: "missing" },
    });
    expect(screen.getByText("No matching updates")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByText("Existing update")).toBeTruthy();
  });
});
