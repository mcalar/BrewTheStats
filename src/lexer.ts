import { createToken, Lexer } from "chevrotain";

export const WhiteSpace = createToken({
  name: "WhiteSpace",
  pattern: /\s+/,
  group: Lexer.SKIPPED,
});

export const Identifier = createToken({
  name: "Identifier",
  pattern: /[a-zA-Z_][a-zA-Z0-9_'-]*/,
});

export const ChampionKeyword = createToken({
  name: "ChampionKeyword",
  pattern: /champion/i,
  longer_alt: Identifier,
});
export const QueryKeyword = createToken({
  name: "QueryKeyword",
  pattern: /query/i,
  longer_alt: Identifier,
});
export const WhereKeyword = createToken({
  name: "WhereKeyword",
  pattern: /where/i,
  longer_alt: Identifier,
});
export const AndKeyword = createToken({
  name: "AndKeyword",
  pattern: /and/i,
  longer_alt: Identifier,
});
export const OrKeyword = createToken({
  name: "OrKeyword",
  pattern: /or/i,
  longer_alt: Identifier,
});
export const ContainsKeyword = createToken({
  name: "ContainsKeyword",
  pattern: /contains/i,
  longer_alt: Identifier,
});
export const NotKeyword = createToken({
  name: "NotKeyword",
  pattern: /not/i,
  longer_alt: Identifier,
});
export const CountersKeyword = createToken({
  name: "CountersKeyword",
  pattern: /counters/i,
  longer_alt: Identifier,
});
export const BuildsKeyword = createToken({
  name: "BuildsKeyword",
  pattern: /builds/i,
  longer_alt: Identifier,
});

export const NotEquals = createToken({
  name: "NotEquals",
  pattern: /!=/,
});
export const Equals = createToken({
  name: "Equals",
  pattern: /==/,
});
export const LeftBrace = createToken({ name: "LeftBrace", pattern: /\{/ });
export const RightBrace = createToken({ name: "RightBrace", pattern: /\}/ });
export const LeftBracket = createToken({ name: "LeftBracket", pattern: /\[/ });
export const RightBracket = createToken({ name: "RightBracket", pattern: /\]/ });
export const Colon = createToken({ name: "Colon", pattern: /:/ });
export const Dot = createToken({ name: "Dot", pattern: /\./ });
export const Comma = createToken({ name: "Comma", pattern: /,/ });

export const StringLiteral = createToken({
  name: "StringLiteral",
  pattern: /"(?:\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4})|[^"\\\r\n])*"/,
});

export const allTokens = [
  WhiteSpace,
  ChampionKeyword,
  QueryKeyword,
  WhereKeyword,
  AndKeyword,
  OrKeyword,
  ContainsKeyword,
  NotKeyword,
  CountersKeyword,
  BuildsKeyword,
  NotEquals,
  Equals,
  LeftBrace,
  RightBrace,
  LeftBracket,
  RightBracket,
  Colon,
  Dot,
  Comma,
  StringLiteral,
  Identifier,
];

export const brewLexer = new Lexer(allTokens, {
  ensureOptimizations: true,
});

export function tokenize(source: string) {
  return brewLexer.tokenize(source);
}
