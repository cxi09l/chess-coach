import type { Rating } from "./analyse";
import { BADGE } from "./badges";
import type { Arrow } from "./threats";
const G: Record<string, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };

const NAMES: Record<string, string> = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
interface Props {
  fen: string; from?: string; to?: string; rating?: Rating; flip: boolean;
  arrows?: Arrow[]; rings?: string[]; dots?: string[]; picked?: string; onSquare?: (sq: string) => void;
}

export default function Board({ fen, from, to, rating, flip, arrows = [], rings = [], dots = [], picked, onSquare }: Props) {
  const cells = fen.split(" ")[0].split("/").flatMap((r) => [...r].flatMap((c) => (/\d/.test(c) ? Array(+c).fill("") : [c])));
  const at = (i: number) => { const v = flip ? 63 - i : i; return [(v % 8) * 45, (v >> 3) * 45]; };
  const idx = (q: string) => (8 - +q[1]) * 8 + q.charCodeAt(0) - 97;
  const mid = (q: string) => at(idx(q)).map((v) => v + 22.5);
  const name = (i: number) => "abcdefgh"[i % 8] + (8 - (i >> 3));
  const [bx, by] = to ? at(idx(to)) : [0, 0];
  return (
    <svg viewBox="0 0 360 360" className="board" role={onSquare ? "group" : "img"} aria-label={onSquare ? "Chess board" : `Board position ${fen}`}>
      {cells.map((c, i) => {
        const [x, y] = at(i), dark = ((i % 8) + (i >> 3)) % 2, hl = (from && idx(from) === i) || (to && idx(to) === i);
        return (
          <g key={i} {...(onSquare && {
            role: "button", tabIndex: 0, style: { cursor: "pointer" }, "aria-pressed": picked === name(i),
            "aria-label": `${name(i)}${c ? ` ${c < "a" ? "white" : "black"} ${NAMES[c.toLowerCase()]}` : ""}${dots.includes(name(i)) ? ", legal move" : ""}`,
            onClick: () => onSquare(name(i)),
            onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSquare(name(i)); } },
          })}>
            <rect x={x} y={y} width="45" height="45" fill={picked === name(i) ? "#97C459" : hl ? (dark ? "#EF9F27" : "#FAC775") : dark ? "#7FA3C7" : "#E9EFF5"} />
            {x === 0 && <text x="2" y={y + 11} fontSize="10" fill="#042C53">{8 - (i >> 3)}</text>}
            {y === 315 && <text x={x + 37} y="357" fontSize="10" fill="#042C53">{"abcdefgh"[i % 8]}</text>}
            {c && <text x={x + 22.5} y={y + 36} textAnchor="middle" fontSize="38" className="piece" fill={c < "a" ? "#fff" : "#2c2c2c"} stroke={c < "a" ? "#2c2c2c" : "#fff"} strokeWidth={c < "a" ? 1.3 : 0.5}>{G[c.toLowerCase()] + "\uFE0E"}</text>}
            {dots.includes(name(i)) && <circle cx={x + 22.5} cy={y + 22.5} r="7" fill="#3B6D11" opacity=".75" />}
          </g>
        );
      })}
      <g pointerEvents="none">
        {rings.map((q) => <circle key={q} cx={mid(q)[0]} cy={mid(q)[1]} r="20" fill="none" stroke="#C9302F" strokeWidth="3" />)}
        {arrows.map((a) => {
          const [x1, y1] = mid(a.from), [x2, y2] = mid(a.to), d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, ex = x2 - ux * 16, ey = y2 - uy * 16, col = a.kind === "better" ? "#3B8F2A" : "#C9302F";
          return <g key={a.kind} opacity=".8"><line x1={x1} y1={y1} x2={ex} y2={ey} stroke={col} strokeWidth="6" strokeLinecap="round" /><polygon fill={col} points={`${x2 - ux * 3},${y2 - uy * 3} ${ex - uy * 9},${ey + ux * 9} ${ex + uy * 9},${ey - ux * 9}`} /></g>;
        })}
      </g>
      {rating && to && <g><circle cx={Math.min(349, bx + 42)} cy={Math.max(11, by + 5)} r="10.5" fill={BADGE[rating][1]} stroke="#2c2c2c" strokeWidth=".7" /><text x={Math.min(349, bx + 42)} y={Math.max(11, by + 5) + 4} textAnchor="middle" fontSize="11" fontWeight="600" fill={BADGE[rating][2]}>{BADGE[rating][0]}</text></g>}
    </svg>
  );
}
