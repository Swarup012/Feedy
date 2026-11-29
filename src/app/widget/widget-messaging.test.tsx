import { act, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import WidgetPage from "./page";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

it("accepts identity only from the explicitly configured parent window and origin", async () => {
  const parentOrigin = "https://customer.example.invalid";
  window.history.replaceState({}, "", "/?apiKey=mock&parentOrigin=" + encodeURIComponent(parentOrigin));
  const fetchMock = vi.fn(async (_url: string) => ({ json: async () => ({ success: false }) }));
  vi.stubGlobal("fetch", fetchMock);
  const posted = vi.spyOn(window.parent, "postMessage").mockImplementation(() => {});
  await act(async () => { render(<WidgetPage />); });

  const dispatch = (origin: string, source: Window | null) => {
    act(() => {
      window.dispatchEvent(new MessageEvent("message", {
        source,
        origin,
        data: { type: "IDENTIFY", data: { userID: "visitor", hash: "mock-signature" } },
      }));
    });
  };
  const identityCalls = () => fetchMock.mock.calls.filter((args) => String(args[0]).includes("/identify"));

  dispatch(parentOrigin, null);
  dispatch("https://unrelated.example.invalid", window.parent);
  expect(identityCalls()).toHaveLength(0);
  dispatch(parentOrigin, window.parent);
  await waitFor(() => expect(identityCalls()).toHaveLength(1));
  expect(posted).toHaveBeenCalledWith({ type: "READY" }, parentOrigin);
});
