#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve, basename } from "node:path";
import { pathToFileURL } from "node:url";
import pc from "picocolors";
import { executeAllQueries, executeQuery } from "./executor.js";
import {
  exportResults,
  generateChampionArtifacts,
} from "./exporter.js";
import { parseSource } from "./visitor.js";
import { validateDocument } from "./validator.js";

interface Options {
  positional: string[];
  file?: string;
  out?: string;
  outDir?: string;
  format?: string;
}

function validateCommandOptions(
  options: Options,
  command: string,
  allowed: Array<keyof Options>,
  maximumPositionals: number,
): void {
  for (const key of ["file", "out", "outDir", "format"] as const) {
    if (options[key] !== undefined && !allowed.includes(key)) {
      throw new Error(`Option for ${key} is not supported by ${command}`);
    }
  }
  if (options.positional.length > maximumPositionals) {
    throw new Error(`Too many arguments for ${command}`);
  }
}

function parseOptions(args: string[]): Options {
  const options: Options = { positional: [] };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--file" || argument === "--out" || argument === "--out-dir" || argument === "--format") {
      const value = args[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error(`Option ${argument} requires a value`);
      }
      if (argument === "--file") options.file = value;
      if (argument === "--out") options.out = value;
      if (argument === "--out-dir") options.outDir = value;
      if (argument === "--format") options.format = value;
      index += 1;
    } else if (argument.startsWith("--")) {
      throw new Error(`Unknown option "${argument}"`);
    } else {
      options.positional.push(argument);
    }
  }
  return options;
}

async function loadValidatedFile(file: string) {
  const source = await readFile(file, "utf8");
  const parsed = parseSource(source);
  const validated = validateDocument(parsed.document);
  return { parsed, validated };
}

function usage(): string {
  return `Usage:
  brewthestats parse <file.brew>
  brewthestats run <query_name> [--file <file.brew>]
  brewthestats run-all [--file <file.brew>]
  brewthestats export <query_name> [--file <file.brew>] [--format json] [--out <file>]
  brewthestats ast <query_name> [--file <file.brew>]
  brewthestats generate <file.brew> [--out-dir <directory>]

Query commands use meta.brew in the current directory unless --file is provided.
`;
}

function printTokens(tokens: ReturnType<typeof parseSource>["tokens"]): void {
  console.log(pc.bold("Tokens:"));
  for (const token of tokens) {
    console.log(
      `  ${pc.dim(`${token.startLine}:${token.startColumn}`)} ${pc.cyan(token.tokenType.name)} ${JSON.stringify(token.image)}`,
    );
  }
}

function printResults(queryName: string, names: string[]): void {
  console.log(pc.bold(`Query: ${queryName}`));
  console.log(`Results (${names.length}): ${names.join(", ")}`);
}

async function run(args: string[]): Promise<void> {
  const [command, ...commandArgs] = args;
  if (!command || command === "--help" || command === "-h") {
    console.log(usage());
    return;
  }

  const options = parseOptions(commandArgs);
  if (command === "parse") {
    validateCommandOptions(options, command, [], 1);
    const file = options.positional[0];
    if (!file) throw new Error("parse requires a .brew file path");
    const { parsed, validated } = await loadValidatedFile(file);
    printTokens(parsed.tokens);
    console.log(pc.bold("AST:"));
    console.log(JSON.stringify({ ...parsed.document, champions: validated.champions }, null, 2));
    return;
  }

  if (command === "generate") {
    validateCommandOptions(options, command, ["outDir"], 1);
    const file = options.positional[0];
    if (!file) throw new Error("generate requires a .brew file path");
    const { validated } = await loadValidatedFile(file);
    const outputDirectory = resolve(options.outDir ?? ".");
    const paths = await generateChampionArtifacts(
      validated.champions,
      outputDirectory,
    );
    console.log(`Generated: ${basename(paths.jsonPath)}, ${basename(paths.typesPath)}`);
    return;
  }

  if (!["run", "run-all", "export", "ast"].includes(command)) {
    throw new Error(`Unknown command "${command}"\n\n${usage()}`);
  }
  const allowedOptions: Array<keyof Options> =
    command === "export"
      ? ["file", "out", "format"]
      : ["file"];
  validateCommandOptions(
    options,
    command,
    allowedOptions,
    command === "run-all" ? 0 : 1,
  );

  const inputFile = resolve(options.file ?? "meta.brew");
  const { parsed, validated } = await loadValidatedFile(inputFile);

  if (command === "run") {
    const queryName = options.positional[0];
    if (!queryName) throw new Error("run requires a query name");
    const query = validated.queries.find((candidate) => candidate.name === queryName);
    if (!query) throw new Error(`Query "${queryName}" was not found`);
    const results = executeQuery(query, validated.champions);
    printResults(query.name, results.map((champion) => champion.name));
    return;
  }

  if (command === "run-all") {
    if (validated.queries.length === 0) {
      console.log("No queries found.");
      return;
    }
    const results = executeAllQueries(validated.queries, validated.champions);
    for (const query of validated.queries) {
      printResults(
        query.name,
        (results.get(query.name) ?? []).map((champion) => champion.name),
      );
    }
    return;
  }

  if (command === "ast") {
    const queryName = options.positional[0];
    if (!queryName) throw new Error("ast requires a query name");
    const query = parsed.document.queries.find(
      (candidate) => candidate.name === queryName,
    );
    if (!query) throw new Error(`Query "${queryName}" was not found`);
    console.log(JSON.stringify(query, null, 2));
    return;
  }

  if (command === "export") {
    const queryName = options.positional[0];
    if (!queryName) throw new Error("export requires a query name");
    if (options.format && options.format !== "json") {
      throw new Error(`Unsupported export format "${options.format}"; use json`);
    }
    const query = validated.queries.find((candidate) => candidate.name === queryName);
    if (!query) throw new Error(`Query "${queryName}" was not found`);
    const results = executeQuery(query, validated.champions);
    const outputPath = resolve(options.out ?? "results.json");
    await exportResults(results, outputPath);
    console.log(`Generated: ${basename(outputPath)}`);
    return;
  }

}

async function main(): Promise<void> {
  try {
    await run(process.argv.slice(2));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(pc.red(`Error: ${message}`));
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  void main();
}
