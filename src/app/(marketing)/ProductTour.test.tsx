import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ProductTour } from "./ProductTour";

it("compares votes and account MRR and resets the sample workflow", () => {
  render(<ProductTour />);
  const click = (name: string) => fireEvent.click(screen.getByText(name, { selector: "button" }));
  const dashboard = () => within(screen.getByLabelText("Sample dashboard"));
  const first = () => dashboard().getAllByText(/votes ·/i)[0].closest("button")!.textContent;
  expect(first()).toContain("$18,400");
  click("Votes");
  expect(first()).toContain("Dark mode");
  click("MRR");
  fireEvent.click(screen.getByLabelText("Vote for single sign-on"));
  expect(first()).toContain("38 votes");
  click("Shipped");
  expect(screen.getByText(/single sign-on is here/)).toBeTruthy();
  click("Discord");
  expect(screen.getByText(/managing separate passwords/)).toBeTruthy();
  click("Create sample issue");
  expect(screen.getByText("Sample issue created")).toBeTruthy();
  fireEvent.click(screen.getAllByText("GitHub", { selector: "button" })[1]);
  expect(screen.getByText("Create sample issue")).toBeTruthy();
  click("Reset demo");
  expect(first()).toContain("37 votes");
  expect(screen.queryByText(/single sign-on is here/)).toBeNull();
});

it("moves all four integration badges with the hero and reverses on scroll up", async () => {
  const { container } = render(<ProductTour />);
  const badges = container.querySelector<HTMLElement>(".pt-orbit")!;
  expect(badges.querySelectorAll(":scope > span")).toHaveLength(4);
  expect(badges.querySelectorAll(".pt-avatar")).toHaveLength(4);
  const bounds = vi.spyOn(badges.parentElement!, "getBoundingClientRect");
  for (const [top, progress] of [[-170, "0.5"], [-400, "1"], [60, "0"]] as const) {
    bounds.mockReturnValue(new DOMRect(0, top, 1280, 500));
    fireEvent.scroll(window);
    await waitFor(() => expect(badges.style.getPropertyValue("--progress")).toBe(progress));
  }
});

it("keeps the badges stationary when reduced motion is requested", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  try {
    const { container } = render(<ProductTour />);
    const badges = container.querySelector<HTMLElement>(".pt-orbit")!;
    expect(badges.style.getPropertyValue("--progress")).toBe("");
  } finally {
    vi.unstubAllGlobals();
  }
});
