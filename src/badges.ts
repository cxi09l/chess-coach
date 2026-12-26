import type { Rating } from "./analyse";
/** symbol, background, text */
export const BADGE: Record<Rating, [string, string, string]> = {
  book: ["B", "#D1D1D1", "#2C2C2C"],
  brilliant: ["!!", "#5DCAA5", "#04342C"], great: ["!", "#85B7EB", "#042C53"], best: ["★", "#97C459", "#173404"],
  excellent: ["✓✓", "#C0DD97", "#173404"], good: ["✓", "#EAF3DE", "#173404"], inaccuracy: ["?!", "#FAC775", "#412402"],
  mistake: ["?", "#F0997B", "#4A1B0C"], miss: ["✕", "#ED93B1", "#4B1528"], blunder: ["??", "#C9302F", "#FFFFFF"],
};
export const RATINGS: Rating[] = ["book", "brilliant", "great", "best", "excellent", "good", "inaccuracy", "mistake", "miss", "blunder"];
