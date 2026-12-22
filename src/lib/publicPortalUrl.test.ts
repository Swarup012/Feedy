import { describe, expect, it } from "vitest";
import { publicPortalUrl } from "./publicPortalUrl";

describe("publicPortalUrl", () => {
  it("uses the active organization host for feedback and roadmap paths", () => {
    expect(publicPortalUrl("acme")).toBe("https://acme.faddy.online/feedback");
    expect(publicPortalUrl("acme", "/roadmap")).toBe("https://acme.faddy.online/roadmap");
  });

  it("does not build a link without a valid organization subdomain", () => {
    expect(publicPortalUrl(null)).toBeNull();
    expect(publicPortalUrl("acme.example.com")).toBeNull();
  });
});
