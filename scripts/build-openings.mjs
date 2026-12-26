// Turns the CC0 lichess-org/chess-openings tables into public/openings.json.
// Key: position (first four FEN fields). Value: "ECO Name", or 0 for a position on the way to a named line.
import { Chess } from "chess.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const book = {};
for (const f of "abcde") for (const row of readFileSync(`data/${f}.tsv`, "utf8").trim().split("\n").slice(1)) {
  const [eco, name, pgn] = row.split("\t"), g = new Chess();
  let key = "";
  for (const t of pgn.split(/\s+/)) {
    if (/^\d+\./.test(t)) continue;
    g.move(t); key = g.fen().split(" ").slice(0, 4).join(" "); book[key] ??= 0;
  }
  book[key] = `${eco} ${name}`;
}
mkdirSync("public", { recursive: true });
writeFileSync("public/openings.json", JSON.stringify(book));
console.log(`openings: ${Object.keys(book).length} positions`);
