export type ScalarValue = string;
export type FieldValue = ScalarValue | ScalarValue[];

export interface Champion {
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

export interface ChampionDefinition {
  name: string;
  properties: Record<string, FieldValue>;
  counters: {
    strong_vs?: string[];
    weak_vs?: string[];
  };
  builds: Record<string, string[]>;
}

export type ComparisonOperator = "==" | "!=" | "CONTAINS" | "NOT CONTAINS";
export type LogicalOperator = "AND" | "OR";

export interface Condition {
  field: string;
  operator: ComparisonOperator;
  value: string;
  joinWith?: LogicalOperator;
}

export interface Query {
  name: string;
  conditions: Condition[];
}

export interface BrewDocument {
  champions: ChampionDefinition[];
  queries: Query[];
}
