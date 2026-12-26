import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Rating } from "./analyse";
import { BADGE } from "./badges";
import type { Arrow } from "./threats";

const NAMES: Record<string, string> = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
const CELL = 45, SIZE = 360, DRAG_START = 5;
export const pieceUrl = (c: string): string => `/pieces/${c < "a" ? "w" : "b"}${c.toUpperCase()}.svg`;

interface Props {
  fen: string; from?: string; to?: string; rating?: Rating; flip: boolean;
  arrows?: Arrow[]; rings?: string[]; dots?: string[]; picked?: string;
  onSquare?: (sq: string) => void; onGrab?: (sq: string) => void; onDrop?: (from: string, to: string) => void;
}
interface Held { sq: string; x: number; y: number }

export default function Board({ fen, from, to, rating, flip, arrows = [], rings = [], dots = [], picked, onSquare, onGrab, onDrop }: Props) {
  const pressed = useRef<Held | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const cells = fen.split(" ")[0].split("/").flatMap((r) => [...r].flatMap((c) => (/\d/.test(c) ? Array<string>(+c).fill("") : [c])));
  const at = (i: number): [number, number] => { const v = flip ? 63 - i : i; return [(v % 8) * CELL, (v >> 3) * CELL]; };
  const idx = (q: string) => (8 - +q[1]) * 8 + q.charCodeAt(0) - 97;
  const mid = (q: string) => at(idx(q)).map((v) => v + CELL / 2);
  const name = (i: number) => "abcdefgh"[i % 8] + (8 - (i >> 3));
  const [bx, by] = to ? at(idx(to)) : [0, 0];

  function locate(e: PointerEvent<SVGSVGElement>): { x: number; y: number; sq: string | null } {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * SIZE, y = ((e.clientY - r.top) / r.height) * SIZE;
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return { x, y, sq: null };
    const i = Math.floor(y / CELL) * 8 + Math.floor(x / CELL);
    return { x, y, sq: name(flip ? 63 - i : i) };
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    if (!onDrop || e.button !== 0) return;
    const { x, y, sq } = locate(e);
    pressed.current = sq !== null && cells[idx(sq)] ? { sq, x, y } : null;
  }
  function drag(e: PointerEvent<SVGSVGElement>) {
    const start = pressed.current;
    if (start === null) return;
    const { x, y } = locate(e);
    if (held === null) {
      if (Math.hypot(x - start.x, y - start.y) < DRAG_START) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      onGrab?.(start.sq);
    }
    setHeld({ sq: start.sq, x, y });
  }
  function up(e: PointerEvent<SVGSVGElement>) {
    const { sq } = locate(e);
    if (held !== null && sq !== null && sq !== held.sq) onDrop?.(held.sq, sq);
    cancel();
  }
  function cancel() { pressed.current = null; setHeld(null); }

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="board" role={onSquare ? "group" : "img"} aria-label={onSquare ? "Chess board" : `Board position ${fen}`}
      style={onDrop ? { touchAction: "none" } : {}} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={cancel}>
      {cells.map((c, i) => {
        const [x, y] = at(i), dark = ((i % 8) + (i >> 3)) % 2, hl = (from && idx(from) === i) || (to && idx(to) === i);
        return (
          <g key={i} {...(onSquare && {
            role: "button", tabIndex: 0, style: { cursor: c ? "grab" : "default" }, "aria-pressed": picked === name(i),
            "aria-label": `${name(i)}${c ? ` ${c < "a" ? "white" : "black"} ${NAMES[c.toLowerCase()]}` : ""}${dots.includes(name(i)) ? ", legal move" : ""}`,
            onClick: () => onSquare(name(i)),
            onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSquare(name(i)); } },
          })}>
            <rect x={x} y={y} width={CELL} height={CELL} fill={picked === name(i) ? "#8fc151" : hl ? (dark ? "#c9b56e" : "#f1dc92") : dark ? "#8ba3b8" : "#e8edf2"} />
            {x === 0 && <text x="2.5" y={y + 10} fontSize="8.5" fontWeight="600" fill="#22303c" opacity=".7">{8 - (i >> 3)}</text>}
            {y === SIZE - CELL && <text x={x + 38} y="357" fontSize="8.5" fontWeight="600" fill="#22303c" opacity=".7">{"abcdefgh"[i % 8]}</text>}
            {c && <image href={pieceUrl(c)} x={x + 1} y={y + 1} width="43" height="43" opacity={held !== null && held.sq === name(i) ? 0.3 : 1} />}
            {dots.includes(name(i)) && (c ? <circle cx={x + 22.5} cy={y + 22.5} r="20" fill="none" stroke="#1f8a4c" strokeWidth="3" opacity=".8" /> : <circle cx={x + 22.5} cy={y + 22.5} r="6.5" fill="#1f8a4c" opacity=".75" />)}
          </g>
        );
      })}
      <g pointerEvents="none">
        {rings.map((q) => <circle key={q} cx={mid(q)[0]} cy={mid(q)[1]} r="20" fill="none" stroke="#c9302f" strokeWidth="2.5" />)}
        {arrows.map((a) => {
          const [x1, y1] = mid(a.from), [x2, y2] = mid(a.to), d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, ex = x2 - ux * 16, ey = y2 - uy * 16, col = a.kind === "better" ? "#1f8a4c" : "#c9302f";
          return <g key={a.kind} opacity=".8"><line x1={x1} y1={y1} x2={ex} y2={ey} stroke={col} strokeWidth="6" strokeLinecap="round" /><polygon fill={col} points={`${x2 - ux * 3},${y2 - uy * 3} ${ex - uy * 9},${ey + ux * 9} ${ex + uy * 9},${ey - ux * 9}`} /></g>;
        })}
        {rating && to && <g><circle cx={Math.min(349, bx + 42)} cy={Math.max(11, by + 5)} r="10.5" fill={BADGE[rating][1]} /><text x={Math.min(349, bx + 42)} y={Math.max(11, by + 5) + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={BADGE[rating][2]}>{BADGE[rating][0]}</text></g>}
        {held !== null && <image href={pieceUrl(cells[idx(held.sq)])} x={held.x - 25} y={held.y - 25} width="50" height="50" />}
      </g>
    </svg>
  );
}
