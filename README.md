# BrewTheStats

BrewTheStats is a small language and browser workbench for defining League of Legends champion data and filtering it with named queries. It uses Chevrotain to parse `.brew` files, checks them for mistakes, and can run queries against champion data. The local browser page is designed for trying the project without needing command-line experience.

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

## Browser workbench

You can use the public [BrewTheStats workbench](https://mcalar.github.io/BrewTheStats/) without installing anything or running a local server. It opens in your browser and includes the sample champion data.

To run a local copy instead:

```sh
npm run web
```

Open the local URL printed by Vite. The sample `meta.brew` is loaded automatically. Click **Parse + validate**, select a query, and click **Run query** to see matching champions. You can also open another `.brew` file, inspect its tokens and AST, run all queries, and download JSON or generated champion types. Whether you use the public or local page, workbench edits stay in the browser and are not saved back to the file you opened.

The **New to Brew? Read the quick guide** link in the workbench explains the file format and parser terms in plain language. It lists the values used in `meta.brew` (such as `cc`, `aggressive`, `mid`, and `high`) and explains that these are example labels rather than a fixed vocabulary; use matching spellings in your data and queries.

The GitHub Pages workflow deploys this static workbench on pushes to `main`. The deployed page is public and makes no backend calls.

For the architecture, implementation, tests, limitations, and contribution history, see the [technical report in Spanish](REPORTE_TECNICO.md).

## Development

```sh
npm test
npm run typecheck
npm run typecheck:web
npm run build
npm run web:build
```