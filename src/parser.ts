import { CstParser } from "chevrotain";
import {
  AndKeyword,
  allTokens,
  BuildsKeyword,
  ChampionKeyword,
  Colon,
  Comma,
  ContainsKeyword,
  CountersKeyword,
  Dot,
  Equals,
  Identifier,
  LeftBrace,
  LeftBracket,
  NotEquals,
  NotKeyword,
  OrKeyword,
  QueryKeyword,
  RightBrace,
  RightBracket,
  StringLiteral,
  WhereKeyword,
} from "./lexer.js";

export class BrewParser extends CstParser {
  public readonly document = this.RULE("document", () => {
    this.MANY(() => {
      this.OR([
        { ALT: () => this.SUBRULE(this.championDefinition) },
        { ALT: () => this.SUBRULE(this.queryDefinition) },
      ]);
    });
  });

  private readonly championDefinition = this.RULE(
    "championDefinition",
    () => {
      this.CONSUME(ChampionKeyword);
      this.SUBRULE(this.declarationName);
      this.CONSUME(LeftBrace);
      this.MANY(() => {
        this.OR([
          { ALT: () => this.SUBRULE(this.propertyDefinition) },
          { ALT: () => this.SUBRULE(this.countersDefinition) },
          { ALT: () => this.SUBRULE(this.buildsDefinition) },
        ]);
      });
      this.CONSUME(RightBrace);
    },
  );

  private readonly queryDefinition = this.RULE("queryDefinition", () => {
    this.CONSUME(QueryKeyword);
    this.SUBRULE(this.declarationName);
    this.CONSUME(LeftBrace);
    this.CONSUME(WhereKeyword);
    this.SUBRULE(this.condition);
    this.MANY(() => {
      this.OR([
        {
          ALT: () => {
            this.CONSUME(AndKeyword);
            this.SUBRULE2(this.condition);
          },
        },
        {
          ALT: () => {
            this.CONSUME(OrKeyword);
            this.SUBRULE3(this.condition);
          },
        },
      ]);
    });
    this.CONSUME(RightBrace);
  });

  private readonly declarationName = this.RULE("declarationName", () => {
    this.OR([
      { ALT: () => this.CONSUME(Identifier) },
      { ALT: () => this.CONSUME(StringLiteral) },
    ]);
  });

  private readonly propertyDefinition = this.RULE(
    "propertyDefinition",
    () => {
      this.CONSUME(Identifier);
      this.CONSUME(Colon);
      this.SUBRULE(this.value);
    },
  );

  private readonly countersDefinition = this.RULE(
    "countersDefinition",
    () => {
      this.CONSUME(CountersKeyword);
      this.CONSUME(LeftBrace);
      this.MANY(() => {
        this.CONSUME2(Identifier);
        this.CONSUME(Colon);
        this.SUBRULE(this.arrayValue);
      });
      this.CONSUME(RightBrace);
    },
  );

  private readonly buildsDefinition = this.RULE("buildsDefinition", () => {
    this.CONSUME(BuildsKeyword);
    this.CONSUME(LeftBrace);
    this.MANY(() => {
      this.CONSUME2(Identifier);
      this.CONSUME(Colon);
      this.SUBRULE(this.arrayValue);
    });
    this.CONSUME(RightBrace);
  });

  private readonly value = this.RULE("value", () => {
    this.OR([
      { ALT: () => this.CONSUME(StringLiteral) },
      { ALT: () => this.SUBRULE(this.arrayValue) },
    ]);
  });

  private readonly arrayValue = this.RULE("arrayValue", () => {
    this.CONSUME(LeftBracket);
    this.OPTION(() => {
      this.CONSUME(StringLiteral);
      this.MANY(() => {
        this.CONSUME(Comma);
        this.CONSUME2(StringLiteral);
      });
      this.OPTION2(() => this.CONSUME2(Comma));
    });
    this.CONSUME(RightBracket);
  });

  private readonly condition = this.RULE("condition", () => {
    this.SUBRULE(this.fieldSegment);
    this.MANY(() => {
      this.CONSUME(Dot);
      this.SUBRULE2(this.fieldSegment);
    });
    this.OR([
      {
        ALT: () => {
          this.CONSUME(Equals);
          this.CONSUME(StringLiteral);
        },
      },
      {
        ALT: () => {
          this.CONSUME(NotEquals);
          this.CONSUME2(StringLiteral);
        },
      },
      {
        ALT: () => {
          this.CONSUME(ContainsKeyword);
          this.CONSUME3(StringLiteral);
        },
      },
      {
        ALT: () => {
          this.CONSUME(NotKeyword);
          this.CONSUME2(ContainsKeyword);
          this.CONSUME4(StringLiteral);
        },
      },
    ]);
  });

  private readonly fieldSegment = this.RULE("fieldSegment", () => {
    this.OR([
      { ALT: () => this.CONSUME(Identifier) },
      { ALT: () => this.CONSUME(CountersKeyword) },
      { ALT: () => this.CONSUME(BuildsKeyword) },
    ]);
  });

  public constructor() {
    super(allTokens, {
      recoveryEnabled: false,
      nodeLocationTracking: "full",
    });
    this.performSelfAnalysis();
  }
}

export const brewParser = new BrewParser();
