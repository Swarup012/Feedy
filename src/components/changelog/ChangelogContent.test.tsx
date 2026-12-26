import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ChangelogContent } from "./ChangelogContent";

describe("ChangelogContent", () => {
  it("renders legacy line-break tags as paragraphs without exposing the tags", () => {
    const { container } = render(
      <ChangelogContent content={"First update<br>Second update&lt;br /&gt;Third update"} />
    );

    expect(screen.getByText("First update")).toBeTruthy();
    expect(screen.getByText("Second update")).toBeTruthy();
    expect(screen.getByText("Third update")).toBeTruthy();
    expect(container.textContent).not.toContain("<br");
    expect(container.querySelectorAll("p")).toHaveLength(3);
  });
});
