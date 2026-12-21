import { describe, expect, it } from "vitest";
import type { Board } from "@/services/boardService";
import type { Post } from "@/services/postService";
import { memberBoardHref, memberPostHref } from "./memberFeedbackUrl";

const publicBoard = { id: "public", slug: "ideas", is_private: false } as Board;
const privateBoard = { id: "private", slug: "team", is_private: true } as Board;
const post = (id: string, boardId: string) => ({ id, board: { id: boardId } }) as Post;

describe("member feedback destinations", () => {
  it("opens a public board and its post on the active organization host", () => {
    expect(memberBoardHref(publicBoard, "acme")).toBe("https://acme.faddy.online/feedback/boards/ideas");
    expect(memberPostHref(post("p1", "public"), [publicBoard], "acme"))
      .toBe("https://acme.faddy.online/feedback/p1");
  });

  it("keeps private posts on the signed-in board detail route", () => {
    expect(memberPostHref(post("p2", "private"), [privateBoard], "acme"))
      .toBe("/admin/feedback/boards/team?post=p2");
  });

  it("does not create a public link for a board outside the member's list", () => {
    expect(memberPostHref(post("p3", "unknown"), [publicBoard], "acme")).toBeNull();
    expect(memberBoardHref(publicBoard, null)).toBeNull();
  });
});
