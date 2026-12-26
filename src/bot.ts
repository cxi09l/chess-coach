import { Chess } from "chess.js";
import type { Line } from "./engine";

/** `slip` is the chance of a random legal move. `spread` is how many of the engine's top moves it picks from. */
export interface Level { name: string; detail: string; nodes: number; slip: number; spread: number }
export const LEVELS: Level[] = [
  { name: "Beginner", detail: "Makes many mistakes", nodes: 2_000, slip: 0.35, spread: 3 },
  { name: "Casual", detail: "Makes some mistakes", nodes: 5_000, slip: 0.15, spread: 3 },
  { name: "Club", detail: "Slips now and then", nodes: 20_000, slip: 0.04, spread: 2 },
  { name: "Strong", detail: "Punishes most mistakes", nodes: 60_000, slip: 0, spread: 1 },
  { name: "Full strength", detail: "The hardest level", nodes: 1_000_000, slip: 0, spread: 1 },
];

/** The bot's move in UCI notation. Null when the game is over. */
export function pickMove(fen: string, lines: Line[], level: Level, random: () => number): string | null {
  const legal = new Chess(fen).moves({ verbose: true });
  const any = legal.at(Math.floor(random() * legal.length)) ?? null;
  if (any === null) return null;
  if (random() < level.slip) return any.lan;
  const top = lines.slice(0, level.spread).filter((l) => l?.pv[0]);
  return top.at(Math.floor(random() * top.length))?.pv.at(0) ?? any.lan;
}
