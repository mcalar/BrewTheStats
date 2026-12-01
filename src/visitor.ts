import {
  CstNode,
  CstChildrenDictionary,
  IToken,
} from "chevrotain";
import {
  BrewDocument,
  ChampionDefinition,
  Condition,
  FieldValue,
  Query,
} from "./ast.js";
import { tokenize } from "./lexer.js";
import { BrewParser } from "./parser.js";

export class BrewSyntaxError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "BrewSyntaxError";
  }
}

function childNodes(children: CstChildrenDictionary, key: string): CstNode[] {
  return (children[key] ?? []).filter(
    (entry): entry is CstNode => "children" in entry,
  );
}

function childTokens(children: CstChildrenDictionary, key: string): IToken[] {
  return (children[key] ?? []).filter(
    (entry): entry is IToken => !("children" in entry),
  );
}

function firstToken(children: CstChildrenDictionary, key: string): IToken {
  const token = childTokens(children, key)[0];
  if (!token) {
    throw new Error(`Invalid syntax tree: missing ${key}`);
  }
  return token;
}

function decodeString(token: IToken): string {
  return JSON.parse(token.image) as string;
}

const AstVisitorBase = new BrewParser().getBaseCstVisitorConstructorWithDefaults();

class BrewAstVisitor extends AstVisitorBase {
  public constructor() {
    super();
    this.validateVisitor();
  }

  public document(children: CstChildrenDictionary): BrewDocument {
    const champions = childNodes(children, "championDefinition").map(
      (node) => this.visit(node) as ChampionDefinition,
    );
    const queries = childNodes(children, "queryDefinition").map(
      (node) => this.visit(node) as Query,
    );
    return { champions, queries };
  }

  public championDefinition(children: CstChildrenDictionary): ChampionDefinition {
    const name = this.visit(childNodes(children, "declarationName")[0]) as string;
    const properties = Object.create(null) as Record<string, FieldValue>;
    for (const node of childNodes(children, "propertyDefinition")) {
      const property = this.visit(node) as { name: string; value: FieldValue };
      if (property.name in properties) {
        throw new BrewSyntaxError(
          `Champion "${name}" defines "${property.name}" more than once`,
        );
      }
      properties[property.name] = property.value;
    }

    const counterNodes = childNodes(children, "countersDefinition");
    const buildNodes = childNodes(children, "buildsDefinition");
    if (counterNodes.length > 1 || buildNodes.length > 1) {
      throw new BrewSyntaxError(
        `Champion "${name}" may define counters and builds only once`,
      );
    }
    const countersNode = counterNodes[0];
    const buildsNode = buildNodes[0];
    const counters = countersNode
      ? (this.visit(countersNode) as ChampionDefinition["counters"])
      : {};
    const builds = buildsNode
      ? (this.visit(buildsNode) as Record<string, string[]>)
      : {};
    return { name, properties, counters, builds };
  }

  public queryDefinition(children: CstChildrenDictionary): Query {
    const name = this.visit(childNodes(children, "declarationName")[0]) as string;
    const conditionEntries = [
      ...childNodes(children, "condition"),
      ...childNodes(children, "condition2"),
      ...childNodes(children, "condition3"),
    ]
      .map((node) => ({
        node,
        offset: node.location?.startOffset ?? Number.MAX_SAFE_INTEGER,
      }))
      .sort((left, right) => left.offset - right.offset);
    const connectors = [
      ...childTokens(children, "AndKeyword").map((token) => ({
        operator: "AND" as const,
        offset: token.startOffset,
      })),
      ...childTokens(children, "OrKeyword").map((token) => ({
        operator: "OR" as const,
        offset: token.startOffset,
      })),
    ].sort((left, right) => left.offset - right.offset);

    const conditions = conditionEntries.map(({ node }, index) => {
      const condition = this.visit(node) as Condition;
      return index === 0
        ? condition
        : { ...condition, joinWith: connectors[index - 1]?.operator };
    });
    return { name, conditions };
  }

  public declarationName(children: CstChildrenDictionary): string {
    const token =
      childTokens(children, "Identifier")[0] ??
      childTokens(children, "StringLiteral")[0];
    if (!token) {
      throw new Error("Invalid syntax tree: missing declaration name");
    }
    return token.tokenType.name === "StringLiteral" ? decodeString(token) : token.image;
  }

  public propertyDefinition(children: CstChildrenDictionary): {
    name: string;
    value: FieldValue;
  } {
    const name = firstToken(children, "Identifier").image;
    return {
      name,
      value: this.visit(childNodes(children, "value")[0]) as FieldValue,
    };
  }

  public countersDefinition(
    children: CstChildrenDictionary,
  ): ChampionDefinition["counters"] {
    const fields = this.readNamedArrays(children, "counter");
    return {
      ...(fields.strong_vs ? { strong_vs: fields.strong_vs } : {}),
      ...(fields.weak_vs ? { weak_vs: fields.weak_vs } : {}),
    };
  }

  public buildsDefinition(children: CstChildrenDictionary): Record<string, string[]> {
    return this.readNamedArrays(children, "build");
  }

  public value(children: CstChildrenDictionary): FieldValue {
    const array = childNodes(children, "arrayValue")[0];
    return array
      ? (this.visit(array) as string[])
      : decodeString(firstToken(children, "StringLiteral"));
  }

  public arrayValue(children: CstChildrenDictionary): string[] {
    return childTokens(children, "StringLiteral").map(decodeString);
  }

  public condition(children: CstChildrenDictionary): Condition {
    const field = childNodes(children, "fieldSegment")
      .map((node) => this.visit(node) as string)
      .join(".");
    const valueToken = [
      "StringLiteral",
      "StringLiteral2",
      "StringLiteral3",
      "StringLiteral4",
    ]
      .flatMap((key) => childTokens(children, key))
      .sort((left, right) => left.startOffset - right.startOffset)[0];
    if (!valueToken) {
      throw new Error("Invalid syntax tree: missing condition value");
    }

    let operator: Condition["operator"];
    if (childTokens(children, "Equals").length > 0) {
      operator = "==";
    } else if (childTokens(children, "NotEquals").length > 0) {
      operator = "!=";
    } else if (childTokens(children, "NotKeyword").length > 0) {
      operator = "NOT CONTAINS";
    } else {
      operator = "CONTAINS";
    }
    return { field, operator, value: decodeString(valueToken) };
  }

  public fieldSegment(children: CstChildrenDictionary): string {
    const token = [
      ...childTokens(children, "Identifier"),
      ...childTokens(children, "CountersKeyword"),
      ...childTokens(children, "BuildsKeyword"),
    ][0];
    if (!token) {
      throw new Error("Invalid syntax tree: missing field segment");
    }
    return token.image;
  }

  private readNamedArrays(
    children: CstChildrenDictionary,
    kind: "counter" | "build",
  ): Record<string, string[]> {
    const identifiers = childTokens(children, "Identifier");
    const names = identifiers.map((token) => token.image);
    const arrays = childNodes(children, "arrayValue").map(
      (node) => this.visit(node) as string[],
    );
    const seen = new Set<string>();
    for (const name of names) {
      if (seen.has(name)) {
        throw new BrewSyntaxError(`Duplicate ${kind} field "${name}"`);
      }
      seen.add(name);
    }
    return Object.fromEntries(names.map((name, index) => [name, arrays[index] ?? []]));
  }
}

export interface ParsedSource {
  document: BrewDocument;
  tokens: IToken[];
}

export function parseSource(source: string): ParsedSource {
  const lexResult = tokenize(source);
  if (lexResult.errors.length > 0) {
    const errors = lexResult.errors.map(
      (error) =>
        `line ${error.line}, column ${error.column}: ${error.message}`,
    );
    throw new BrewSyntaxError(errors.join("\n"));
  }

  const parser = new BrewParser();
  parser.input = lexResult.tokens;
  const cst = parser.document();
  if (parser.errors.length > 0) {
    const errors = parser.errors.map(
      (error) =>
        `line ${error.token.startLine}, column ${error.token.startColumn}: ${error.message}`,
    );
    throw new BrewSyntaxError(errors.join("\n"));
  }

  const visitor = new BrewAstVisitor();
  return {
    document: visitor.visit(cst) as BrewDocument,
    tokens: lexResult.tokens,
  };
}
