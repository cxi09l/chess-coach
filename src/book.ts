export type Book = Record<string, string | 0>;
let cache: Book | null = null;
/** The review still works without the book, so a failed download is not an error. */
export async function loadBook(): Promise<Book> {
  if (cache) return cache;
  try { const r = await fetch("/openings.json"); if (r.ok) cache = await r.json(); } catch { /* offline */ }
  return cache ?? {};
}
export interface Opening { name: string; plies: number }
/** Walks the game until its first position outside the book. */
export function findOpening(fens: string[], book: Book): Opening {
  let name = "", plies = 0;
  for (let i = 1; i < fens.length; i++) {
    const hit = book[fens[i].split(" ").slice(0, 4).join(" ")];
    if (hit === undefined) break;
    plies = i; if (hit) name = hit;
  }
  return { name: name.replace(/^[A-E]\d\d /, ""), plies };
}
