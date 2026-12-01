import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Champion } from "./ast.js";
import { generateChampionTypes, serializeResults } from "./serialization.js";

export { generateChampionTypes, serializeResults };

export async function exportResults(
  champions: Champion[],
  outputPath: string,
): Promise<void> {
  await writeFile(outputPath, serializeResults(champions), "utf8");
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
