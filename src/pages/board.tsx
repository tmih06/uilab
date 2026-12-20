import { getBoard } from "@/boards";
import { BoardGround } from "@/components/docs/board-ground";
import { NotFoundPage } from "@/pages/not-found";

/** Full-screen design-board ground — no docs chrome, no page scroll. */
export function BoardPage({ slug }: { slug: string }) {
  const board = getBoard(slug);
  if (!board) {
    return <NotFoundPage />;
  }
  return <BoardGround board={board} />;
}
