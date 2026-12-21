import type { Board } from "@/services/boardService";
import type { Post } from "@/services/postService";
import { publicPortalUrl } from "./publicPortalUrl";

export function memberBoardHref(board: Board, subdomain: string | null | undefined): string | null {
  return board.is_private
    ? `/admin/feedback/boards/${encodeURIComponent(board.slug)}`
    : publicPortalUrl(subdomain, `/feedback/boards/${encodeURIComponent(board.slug)}`);
}

export function memberPostHref(post: Post, boards: Board[], subdomain: string | null | undefined): string | null {
  const board = boards.find((item) => item.id === post.board?.id);
  if (!board) return null;
  return board.is_private
    ? `${memberBoardHref(board, subdomain)}?post=${encodeURIComponent(post.id)}`
    : publicPortalUrl(subdomain, `/feedback/${encodeURIComponent(post.id)}`);
}
