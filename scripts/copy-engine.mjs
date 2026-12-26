// Copies the small single-threaded Stockfish build into public/engine.
import { cpSync, mkdirSync } from "node:fs";
mkdirSync("public/engine", { recursive: true });
for (const ext of ["js", "wasm"])
  cpSync(`node_modules/stockfish/bin/stockfish-19-lite-single.${ext}`, `public/engine/stockfish.${ext}`);
cpSync("node_modules/stockfish/Copying.txt", "public/engine/COPYING.txt");
