import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { executeQuery } from "../src/executor.js";
import { exportResults, generateChampionArtifacts } from "../src/exporter.js";
import { parseSource } from "../src/visitor.js";
import { BrewValidationError, validateDocument } from "../src/validator.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

function championSource(
  name: string,
  role: string,
  mobility: string,
  difficulty: string,
  playstyle: string[],
  strongVs: string[] = [],
  weakVs: string[] = [],
): string {
  return `champion ${name} {
role: "${role}"
damage_type: "ad"
mobility: "${mobility}"
difficulty: "${difficulty}"
playstyle: [${playstyle.map((value) => `"${value}"`).join(", ")}]
counters {
strong_vs: [${strongVs.map((value) => `"${value}"`).join(", ")}]
weak_vs: [${weakVs.map((value) => `"${value}"`).join(", ")}]
}
builds {
crit: ["IE", "RFC"]
}
}`;
}

function acceptanceSource(): string {
  const featured = [
    championSource("Yasuo", "mid", "high", "high", ["aggressive", "burst"], ["fighters"], ["cc"]),
    championSource("Zed", "mid", "high", "medium", ["aggressive", "assassin"], ["assassins"], ["cc"]),
    championSource("Kha'Zix", "mid", "high", "medium", ["aggressive", "assassin"], ["assassins"], ["cc"]),
    championSource("Akali", "mid", "high", "medium", ["aggressive", "assassin"], ["assassins"], ["cc"]),
    championSource("Fizz", "mid", "high", "low", ["aggressive", "assassin"], ["assassins"], ["cc"]),
  ];
  const additional = Array.from({ length: 20 }, (_, index) =>
    championSource(
      `Champion${index + 1}`,
      "top",
      "low",
      "medium",
      ["durable"],
      ["assassins"],
      [],
    ),
  );
  return [
    ...featured,
    ...additional,
    `query aggressive_mid_recs {
WHERE role == "mid"
AND playstyle CONTAINS "aggressive"
AND mobility == "high"
}
query anti_assassin_recs {
WHERE counters.strong_vs CONTAINS "assassins"
AND difficulty != "high"
}
query either_mid_or_durable {
WHERE role == "mid"
OR playstyle CONTAINS "durable"
}
query crit_users {
WHERE builds.crit CONTAINS "IE"
}
query not_controlled {
WHERE counters.weak_vs NOT CONTAINS "cc"
}
query precedence {
WHERE role == "mid"
OR playstyle CONTAINS "durable"
AND mobility == "high"
}`,
  ].join("\n\n");
}

describe("BrewTheStats DSL", () => {
  it("parses and validates 25 champions and five predefined queries", () => {
    const parsed = parseSource(acceptanceSource());
    const validated = validateDocument(parsed.document);

    expect(validated.champions).toHaveLength(25);
    expect(validated.queries).toHaveLength(6);
    expect(parsed.tokens.length).toBeGreaterThan(100);
  });

  it("executes scalar, list, nested, and mixed logical conditions", () => {
    const { document } = parseSource(acceptanceSource());
    const { champions, queries } = validateDocument(document);
    const byName = new Map(queries.map((query) => [query.name, query]));

    expect(
      executeQuery(byName.get("aggressive_mid_recs")!, champions).map(
        (champion) => champion.name,
      ),
    ).toEqual(["Yasuo", "Zed", "Kha'Zix", "Akali", "Fizz"]);
    expect(
      executeQuery(byName.get("anti_assassin_recs")!, champions).map(
        (champion) => champion.name,
      ),
    ).toEqual(["Zed", "Kha'Zix", "Akali", "Fizz", ...Array.from({ length: 20 }, (_, index) => `Champion${index + 1}`)]);
    expect(
      executeQuery(byName.get("either_mid_or_durable")!, champions),
    ).toHaveLength(25);
    expect(
      executeQuery(byName.get("crit_users")!, champions),
    ).toHaveLength(25);
    expect(
      executeQuery(byName.get("not_controlled")!, champions),
    ).toHaveLength(20);
    expect(
      executeQuery(byName.get("precedence")!, champions),
    ).toHaveLength(5);
  });

  it("evaluates AND before OR", () => {
    const source = [
      championSource("MidLow", "mid", "low", "low", []),
      championSource("TopHigh", "top", "high", "high", []),
      `query precedence_check {
WHERE role == "mid"
OR mobility == "high"
AND difficulty == "high"
}`,
    ].join("\n\n");
    const { document } = parseSource(source);
    const { champions, queries } = validateDocument(document);

    expect(executeQuery(queries[0], champions).map(({ name }) => name)).toEqual([
      "MidLow",
      "TopHigh",
    ]);
  });

  it("reports unknown fields, incompatible operators, and invalid property types", () => {
    const unknownField = parseSource(
      `${championSource("Yasuo", "mid", "high", "high", ["aggressive"])}
query invalid_field {
WHERE lane == "mid"
}`,
    ).document;
    expect(() => validateDocument(unknownField)).toThrow(/unknown field "lane"/);

    const wrongOperator = parseSource(
      `${championSource("Yasuo", "mid", "high", "high", ["aggressive"])}
query invalid_operator {
WHERE playstyle == "aggressive"
}`,
    ).document;
    expect(() => validateDocument(wrongOperator)).toThrow(/list field "playstyle"/);

    const wrongType = parseSource(`champion Yasuo {
role: ["mid"]
damage_type: "ad"
mobility: "high"
difficulty: "high"
playstyle: ["aggressive"]
counters {
strong_vs: []
weak_vs: []
}
}`).document;
    expect(() => validateDocument(wrongType)).toThrow(BrewValidationError);
    expect(() => validateDocument(wrongType)).toThrow(/role must be a string/);
  });

  it("generates backend JSON and TypeScript declarations from validated data", async () => {
    const { document } = parseSource(acceptanceSource());
    const { champions } = validateDocument(document);
    const outputDirectory = await mkdtemp(join(tmpdir(), "brewthestats-"));
    temporaryDirectories.push(outputDirectory);

    const queryResults = executeQuery(
      document.queries[0],
      champions,
    );
    const queryResultsPath = join(outputDirectory, "results.json");
    await exportResults(queryResults, queryResultsPath);
    const output = await generateChampionArtifacts(champions, outputDirectory);
    const exportedResults = JSON.parse(
      await readFile(queryResultsPath, "utf8"),
    ) as unknown[];
    const json = JSON.parse(await readFile(output.jsonPath, "utf8")) as unknown[];
    const declaration = await readFile(output.typesPath, "utf8");

    expect(exportedResults).toHaveLength(5);
    expect(json).toHaveLength(25);
    expect(declaration).toContain("export interface Champion");
    expect(declaration).toContain("builds: Record<string, string[]>;");
  });
});
