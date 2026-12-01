import { Champion, Condition, Query } from "./ast.js";

function resolveField(champion: Champion, field: string): string | string[] | undefined {
  if (field.startsWith("counters.")) {
    const counter = field.slice("counters.".length);
    return champion.counters[counter as keyof Champion["counters"]];
  }
  if (field.startsWith("builds.")) {
    return champion.builds[field.slice("builds.".length)];
  }
  const value = champion[field as keyof Champion];
  return typeof value === "string" || Array.isArray(value) ? value : undefined;
}

export function evaluateCondition(
  champion: Champion,
  condition: Condition,
): boolean {
  const fieldValue = resolveField(champion, condition.field);
  switch (condition.operator) {
    case "==":
      return typeof fieldValue === "string" && fieldValue === condition.value;
    case "!=":
      return typeof fieldValue === "string" && fieldValue !== condition.value;
    case "CONTAINS":
      return typeof fieldValue === "string"
        ? fieldValue.includes(condition.value)
        : Array.isArray(fieldValue) && fieldValue.includes(condition.value);
    case "NOT CONTAINS":
      return typeof fieldValue === "string"
        ? !fieldValue.includes(condition.value)
        : !Array.isArray(fieldValue) || !fieldValue.includes(condition.value);
  }
}

export function executeQuery(query: Query, champions: Champion[]): Champion[] {
  if (query.conditions.length === 0) {
    return [];
  }
  return champions.filter((champion) => {
    let conjunctionGroup = evaluateCondition(champion, query.conditions[0]);
    let anyGroupMatches = false;
    for (const condition of query.conditions.slice(1)) {
      const matches = evaluateCondition(champion, condition);
      if (condition.joinWith === "OR") {
        anyGroupMatches ||= conjunctionGroup;
        conjunctionGroup = matches;
      } else {
        conjunctionGroup &&= matches;
      }
    }
    return anyGroupMatches || conjunctionGroup;
  });
}

export function executeAllQueries(
  queries: Query[],
  champions: Champion[],
): Map<string, Champion[]> {
  return new Map(
    queries.map((query) => [query.name, executeQuery(query, champions)]),
  );
}
