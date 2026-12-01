# BrewTheStats

BrewTheStats is a Node.js command-line DSL for defining League of Legends champion data and filtering it with named queries. It uses Chevrotain for parsing and validates definitions before execution or export.

## Setup

```sh
npm install
npm run build
```

Run the development CLI with `npm run cli -- <command>`. After building, `dist/cli.js` is the package executable (`brewthestats` when installed).

## DSL

Champion definitions provide the scalar fields `role`, `damage_type`, `mobility`, and `difficulty`, a string-array `playstyle`, both counter lists, and optional named item builds:

```brew
champion Yasuo {
role: "mid"
damage_type: "ad"
mobility: "high"
difficulty: "high"
playstyle: ["aggressive", "burst", "melee"]
counters {
strong_vs: ["melee", "fighters"]
weak_vs: ["cc", "mages"]
}
builds {
crit: ["IE", "RFC", "BT"]
}
}

query aggressive_mid_recs {
WHERE role == "mid"
AND playstyle CONTAINS "aggressive"
AND mobility == "high"
}
```

Strings use double quotes. Arrays contain comma-separated strings. Fields available to queries are `role`, `damage_type`, `mobility`, `difficulty`, `playstyle`, `counters.strong_vs`, `counters.weak_vs`, and declared `builds.<name>` fields. `==` and `!=` compare scalar fields; `CONTAINS` and `NOT CONTAINS` match substrings in scalar fields or exact members of string arrays. `AND` binds more tightly than `OR`.

The repository includes `meta.brew` as a runnable example. Query commands use it by default and accept `--file <path>` to select another input.

## CLI

```text
brewthestats parse <file.brew>                 # Show tokens and validated AST
brewthestats run <query_name> [--file <path>]  # Run one query
brewthestats run-all [--file <path>]           # Run every query
brewthestats export <query_name> [--file <path>] [--format json] [--out <path>]
brewthestats ast <query_name> [--file <path>]  # Show one query AST
brewthestats generate <file.brew> [--out-dir <dir>]
```

`export` writes a JSON array to `results.json` by default. `generate` validates the champion definitions and writes `champions.json` and `champions.d.ts` to the current directory unless `--out-dir` is specified. The generated JSON is an array of objects matching the `Champion` schema.

## Local browser workbench

For a small browser-based way to try the parser without running CLI commands:

```sh
npm run web
```

Open the local URL printed by Vite. The page starts with `meta.brew`; you can edit it or open another `.brew` file, inspect tokens and AST, run one or all queries, and download query JSON or generated champion artifacts. It runs locally and is not integrated into SpillTheStats.

The GitHub Pages workflow also deploys this static workbench on pushes to `main` and `mcalar-brewthestats-dsl`. The deployed page is public and makes no backend calls.

## Development

```sh
npm test
npm run typecheck
npm run build
```