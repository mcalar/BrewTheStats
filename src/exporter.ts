import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Champion } from "./ast.js";

export function serializeResults(champions: Champion[]): string {
  return `${JSON.stringify(champions, null, 2)}\n`;
}

export async function exportResults(
  champions: Champion[],
  outputPath: string,
): Promise<void> {
  await writeFile(outputPath, serializeResults(champions), "utf8");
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

export async function generateChampionArtifacts(
  champions: Champion[],
  outputDirectory: string,
): Promise<{ jsonPath: string; typesPath: string }> {
  await mkdir(outputDirectory, { recursive: true });
  const jsonPath = join(outputDirectory, "champions.json");
  const typesPath = join(outputDirectory, "champions.d.ts");
  await Promise.all([
    writeFile(jsonPath, serializeResults(champions), "utf8"),
    writeFile(typesPath, generateChampionTypes(), "utf8"),
  ]);
  return { jsonPath, typesPath };
}
