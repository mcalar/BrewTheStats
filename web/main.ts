import sampleBrew from "../meta.brew?raw";
import { executeAllQueries, executeQuery } from "../src/executor.js";
import { generateChampionTypes, serializeResults } from "../src/serialization.js";
import { parseSource, type ParsedSource } from "../src/visitor.js";
import {
  validateDocument,
  type ValidatedDocument,
} from "../src/validator.js";
import type { Champion } from "../src/ast.js";
import "./style.css";

const sourceInput = document.querySelector<HTMLTextAreaElement>("#source")!;
const fileInput = document.querySelector<HTMLInputElement>("#file-input")!;
const parseButton = document.querySelector<HTMLButtonElement>("#parse-button")!;
const querySelect = document.querySelector<HTMLSelectElement>("#query-select")!;
const runButton = document.querySelector<HTMLButtonElement>("#run-button")!;
const runAllButton = document.querySelector<HTMLButtonElement>("#run-all-button")!;
const downloadResultsButton =
  document.querySelector<HTMLButtonElement>("#download-results")!;
const downloadChampionsButton =
  document.querySelector<HTMLButtonElement>("#download-champions")!;
const downloadTypesButton =
  document.querySelector<HTMLButtonElement>("#download-types")!;
const statusElement = document.querySelector<HTMLSpanElement>("#status")!;
const errorOutput = document.querySelector<HTMLPreElement>("#error-output")!;
const tokensOutput = document.querySelector<HTMLPreElement>("#tokens-output")!;
const astOutput = document.querySelector<HTMLPreElement>("#ast-output")!;
const resultOutput = document.querySelector<HTMLPreElement>("#result-output")!;
const resultSummary =
  document.querySelector<HTMLDivElement>("#result-summary")!;
const countsElement = document.querySelector<HTMLSpanElement>("#counts")!;

let parsedSource: string | undefined;
let parsed: ParsedSource | undefined;
let validated: ValidatedDocument | undefined;
let currentResults: Champion[] | undefined;

function setDownloadsEnabled(enabled: boolean): void {
  downloadChampionsButton.disabled = !enabled;
  downloadTypesButton.disabled = !enabled;
}

function resetQueryResults(): void {
  currentResults = undefined;
  downloadResultsButton.disabled = true;
  resultSummary.textContent = !validated
    ? "Parse a file to begin."
    : parsedSource !== sourceInput.value
      ? "Parse edits before running."
      : "Choose a query and run it.";
  resultOutput.textContent = "";
}

function showError(error: unknown): void {
  parsed = undefined;
  validated = undefined;
  parsedSource = undefined;
  statusElement.textContent = "Needs attention";
  statusElement.classList.add("status-error");
  errorOutput.hidden = false;
  errorOutput.textContent =
    error instanceof Error ? error.message : String(error);
  tokensOutput.textContent = "";
  astOutput.textContent = "";
  countsElement.textContent = "No parsed data";
  querySelect.replaceChildren();
  querySelect.disabled = true;
  runButton.disabled = true;
  runAllButton.disabled = true;
  setDownloadsEnabled(false);
  resetQueryResults();
}

function renderTokens(): void {
  if (!parsed) return;
  tokensOutput.textContent = parsed.tokens
    .map(
      (token) =>
        `${token.startLine}:${token.startColumn}  ${token.tokenType.name.padEnd(20)} ${JSON.stringify(token.image)}`,
    )
    .join("\n");
}

function parseAndValidate(): void {
  try {
    const result = parseSource(sourceInput.value);
    const checked = validateDocument(result.document);
    parsed = result;
    validated = checked;
    parsedSource = sourceInput.value;
    errorOutput.hidden = true;
    errorOutput.textContent = "";
    statusElement.textContent = "Valid";
    statusElement.classList.remove("status-error", "status-dirty");
    renderTokens();
    astOutput.textContent = JSON.stringify(result.document, null, 2);
    countsElement.textContent =
      `${checked.champions.length} champions / ${checked.queries.length} queries / ${result.tokens.length} tokens`;

    querySelect.replaceChildren(
      ...checked.queries.map((query) => {
        const option = document.createElement("option");
        option.value = query.name;
        option.textContent = query.name;
        return option;
      }),
    );
    querySelect.disabled = checked.queries.length === 0;
    runButton.disabled = checked.queries.length === 0;
    runAllButton.disabled = checked.queries.length === 0;
    setDownloadsEnabled(true);
    resetQueryResults();
  } catch (error) {
    showError(error);
  }
}

function ensureCurrentParse(): boolean {
  if (parsedSource !== sourceInput.value) {
    parseAndValidate();
  }
  return Boolean(parsed && validated);
}

function runSelectedQuery(): void {
  if (!ensureCurrentParse() || !validated) return;
  const query = validated.queries.find(
    (candidate) => candidate.name === querySelect.value,
  );
  if (!query) {
    showError(new Error("Select a query defined in the current Brew file."));
    return;
  }
  currentResults = executeQuery(query, validated.champions);
  resultSummary.textContent =
    `${query.name} returned ${currentResults.length} champion${currentResults.length === 1 ? "" : "s"}.`;
  resultOutput.textContent = currentResults
    .map((champion) => champion.name)
    .join("\n");
  downloadResultsButton.disabled = false;
}

function runAllQueries(): void {
  if (!ensureCurrentParse() || !validated) return;
  const results = executeAllQueries(validated.queries, validated.champions);
  const lines = validated.queries.map((query) => {
    const champions = results.get(query.name) ?? [];
    return `${query.name} (${champions.length}): ${champions.map((champion) => champion.name).join(", ")}`;
  });
  currentResults = undefined;
  downloadResultsButton.disabled = true;
  resultSummary.textContent = `${validated.queries.length} queries executed.`;
  resultOutput.textContent = lines.join("\n\n");
}

function downloadFile(filename: string, contents: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

parseButton.addEventListener("click", parseAndValidate);
runButton.addEventListener("click", runSelectedQuery);
runAllButton.addEventListener("click", runAllQueries);

querySelect.addEventListener("change", resetQueryResults);
sourceInput.addEventListener("input", () => {
  statusElement.textContent = "Unparsed edits";
  statusElement.classList.add("status-dirty");
  querySelect.disabled = true;
  runButton.disabled = true;
  runAllButton.disabled = true;
  setDownloadsEnabled(false);
  resetQueryResults();
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    sourceInput.value = await file.text();
    fileInput.value = "";
    parseAndValidate();
  } catch (error) {
    showError(error);
  }
});

downloadResultsButton.addEventListener("click", () => {
  if (!currentResults) return;
  downloadFile(
    "results.json",
    serializeResults(currentResults),
    "application/json",
  );
});

downloadChampionsButton.addEventListener("click", () => {
  if (!validated) return;
  downloadFile(
    "champions.json",
    serializeResults(validated.champions),
    "application/json",
  );
});

downloadTypesButton.addEventListener("click", () => {
  if (!validated) return;
  downloadFile(
    "champions.d.ts",
    generateChampionTypes(),
    "text/plain",
  );
});

sourceInput.value = sampleBrew;
parseAndValidate();
