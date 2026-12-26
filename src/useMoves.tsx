import type { Move } from "chess.js";
import { useState, type ReactNode } from "react";
import { pieceUrl } from "./Board";

const PROMOTIONS = ["q", "r", "b", "n"];
interface Held { fen: string; square: string; promotion: Move[] }
interface Moves {
  picked: string; dots: string[]; promotion: ReactNode;
  onSquare: (sq: string) => void; onGrab: (sq: string) => void; onDrop: (from: string, to: string) => void;
}

/** Tap, drag and promotion for one position. A new position clears what was picked up. */
export function useMoves(fen: string, legal: Move[], onMove: (m: Move) => void): Moves {
  const [state, setState] = useState<Held>({ fen, square: "", promotion: [] });
  const held = state.fen === fen ? state : { fen, square: "", promotion: [] };
  const put = (square: string, promotion: Move[]) => setState({ fen, square, promotion });

  function onDrop(from: string, to: string) {
    const tries = legal.filter((m) => m.from === from && m.to === to), first = tries.at(0) ?? null;
    put("", tries.length > 1 ? tries : []);
    if (first !== null && tries.length === 1) onMove(first);
  }
  const onGrab = (sq: string) => put(legal.some((m) => m.from === sq) ? sq : "", []);
  const onSquare = (sq: string) => (legal.some((m) => m.from === held.square && m.to === sq) ? onDrop(held.square, sq) : onGrab(sq === held.square ? "" : sq));

  const promotion = held.promotion.length > 0 && (
    <div className="promote" role="group" aria-label="Promote to">
      {PROMOTIONS.flatMap((p) => held.promotion.filter((m) => m.promotion === p)).map((m) => (
        <button key={m.san} aria-label={m.san} onClick={() => { put("", []); onMove(m); }}><img alt="" src={pieceUrl(m.color === "w" ? (m.promotion ?? "q").toUpperCase() : m.promotion ?? "q")} /></button>
      ))}
      <button onClick={() => put("", [])}>Cancel</button>
    </div>
  );
  return { picked: held.square, dots: held.square ? legal.filter((m) => m.from === held.square).map((m) => m.to) : [], promotion, onSquare, onGrab, onDrop };
}
