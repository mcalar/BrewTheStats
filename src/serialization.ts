import { Champion } from "./ast.js";

export function serializeResults(champions: Champion[]): string {
  return `${JSON.stringify(champions, null, 2)}\n`;
}

export function generateChampionTypes(): string {
  return `export interface Champion {
  name: string;
  role: string;
  damage_type: string;
  mobility: string;
  difficulty: string;
  playstyle: string[];
  counters: {
    strong_vs: string[];
    weak_vs: string[];
  };
  builds: Record<string, string[]>;
}

export type ChampionData = Champion[];
`;
}
