import {
  BrewDocument,
  Champion,
  ChampionDefinition,
  Condition,
  Query,
} from "./ast.js";

const scalarFields = new Set([
  "role",
  "damage_type",
  "mobility",
  "difficulty",
]);
const listFields = new Set(["playstyle", "counters.strong_vs", "counters.weak_vs"]);
const requiredProperties = [
  "role",
  "damage_type",
  "mobility",
  "difficulty",
  "playstyle",
] as const;
const allowedProperties = new Set<string>(requiredProperties);
const allowedCounterFields = new Set(["strong_vs", "weak_vs"]);

export class BrewValidationError extends Error {
  public readonly issues: string[];

  public constructor(issues: string[]) {
    super(issues.join("\n"));
    this.name = "BrewValidationError";
    this.issues = issues;
  }
}

export interface ValidatedDocument {
  champions: Champion[];
  queries: Query[];
}

function readString(
  value: unknown,
  label: string,
  issues: string[],
): string | undefined {
  if (typeof value !== "string") {
    issues.push(`${label} must be a string`);
    return undefined;
  }
  return value;
}

function readStringArray(
  value: unknown,
  label: string,
  issues: string[],
): string[] | undefined {
  if (
    !Array.isArray(value) ||
    !value.every((item: unknown) => typeof item === "string")
  ) {
    issues.push(`${label} must be an array of strings`);
    return undefined;
  }
  return value;
}

function validateChampion(
  definition: ChampionDefinition,
  index: number,
  issues: string[],
): Champion | undefined {
  const label = `Champion "${definition.name || index + 1}"`;
  const firstIssueIndex = issues.length;
  if (!definition.name.trim()) {
    issues.push(`${label} must have a non-empty name`);
  }

  for (const property of Object.keys(definition.properties)) {
    if (!allowedProperties.has(property)) {
      issues.push(`${label} has unknown field "${property}"`);
    }
  }
  for (const property of requiredProperties) {
    if (!(property in definition.properties)) {
      issues.push(`${label} is missing required field "${property}"`);
    }
  }
  const role = readString(definition.properties.role, `${label}.role`, issues);
  const damageType = readString(
    definition.properties.damage_type,
    `${label}.damage_type`,
    issues,
  );
  const mobility = readString(
    definition.properties.mobility,
    `${label}.mobility`,
    issues,
  );
  const difficulty = readString(
    definition.properties.difficulty,
    `${label}.difficulty`,
    issues,
  );
  const playstyle = readStringArray(
    definition.properties.playstyle,
    `${label}.playstyle`,
    issues,
  );

  for (const key of Object.keys(definition.counters)) {
    if (!allowedCounterFields.has(key)) {
      issues.push(`${label} has unknown counters field "${key}"`);
    }
  }
  const strongVs = definition.counters.strong_vs
    ? readStringArray(
        definition.counters.strong_vs,
        `${label}.counters.strong_vs`,
        issues,
      )
    : undefined;
  const weakVs = definition.counters.weak_vs
    ? readStringArray(
        definition.counters.weak_vs,
        `${label}.counters.weak_vs`,
        issues,
      )
    : undefined;
  if (definition.counters.strong_vs === undefined) {
    issues.push(`${label} is missing counters.strong_vs`);
  }
  if (definition.counters.weak_vs === undefined) {
    issues.push(`${label} is missing counters.weak_vs`);
  }
  for (const [build, items] of Object.entries(definition.builds)) {
    readStringArray(items, `${label}.builds.${build}`, issues);
  }

  if (
    issues.length > firstIssueIndex ||
    role === undefined ||
    damageType === undefined ||
    mobility === undefined ||
    difficulty === undefined ||
    playstyle === undefined ||
    strongVs === undefined ||
    weakVs === undefined
  ) {
    return undefined;
  }

  return {
    name: definition.name,
    role,
    damage_type: damageType,
    mobility,
    difficulty,
    playstyle,
    counters: {
      strong_vs: strongVs,
      weak_vs: weakVs,
    },
    builds: definition.builds,
  };
}

function validateCondition(
  condition: Condition,
  availableBuilds: Set<string>,
  queryName: string,
  issues: string[],
): void {
  const field = condition.field;
  const isList = listFields.has(field) || availableBuilds.has(field);
  const isScalar = scalarFields.has(field);
  if (!isList && !isScalar) {
    issues.push(`Query "${queryName}" references unknown field "${field}"`);
    return;
  }

  if ((condition.operator === "==" || condition.operator === "!=") && isList) {
    issues.push(
      `Query "${queryName}" uses ${condition.operator} with list field "${field}"; use CONTAINS or NOT CONTAINS`,
    );
  }
}

export function validateDocument(document: BrewDocument): ValidatedDocument {
  const issues: string[] = [];
  const champions: Champion[] = [];
  const championNames = new Set<string>();

  document.champions.forEach((definition, index) => {
    if (championNames.has(definition.name)) {
      issues.push(`Duplicate champion name "${definition.name}"`);
    }
    championNames.add(definition.name);
    const champion = validateChampion(definition, index, issues);
    if (champion) {
      champions.push(champion);
    }
  });

  const queryNames = new Set<string>();
  const availableBuilds = new Set<string>();
  for (const champion of champions) {
    for (const buildName of Object.keys(champion.builds)) {
      availableBuilds.add(`builds.${buildName}`);
    }
  }

  for (const query of document.queries) {
    if (queryNames.has(query.name)) {
      issues.push(`Duplicate query name "${query.name}"`);
    }
    queryNames.add(query.name);
    if (query.conditions.length === 0) {
      issues.push(`Query "${query.name}" must contain at least one condition`);
    }
    query.conditions.forEach((condition) =>
      validateCondition(condition, availableBuilds, query.name, issues),
    );
  }

  if (issues.length > 0) {
    throw new BrewValidationError(issues);
  }
  return { champions, queries: document.queries };
}
