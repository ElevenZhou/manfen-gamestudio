import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateReplayScript } from "../src/replay.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STUDIO_ROOT = path.resolve(__dirname, "..");
const CLI_PATH = path.join(STUDIO_ROOT, "src", "cli.mjs");

function runCli(args) {
  return execFileSync(process.execPath, [CLI_PATH, ...args], {
    cwd: STUDIO_ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

console.log("=== Manfen GameStudio Self-Test ===\n");

// 1. status
console.log("[1/5] Running: manfen status");
const statusOut = runCli(["status"]);
assert.ok(statusOut.includes("Manfen GameStudio"), "status output should include project title");
assert.ok(statusOut.includes("manfen-webforge"), "status output should check manfen-webforge");
console.log(statusOut.trim());
console.log("");

// 2. gate --show
console.log("[2/5] Running: manfen gate --show");
const gateOut = runCli(["gate", "--show"]);
assert.ok(gateOut.includes("gate_1_one_page_brief"), "gate output should include gate 1");
assert.ok(gateOut.includes("gate_2_playable_vertical_slice"), "gate output should include gate 2");
assert.ok(gateOut.includes("gate_3_visual_and_perf_signoff"), "gate output should include gate 3");
console.log("Verified 3 Human-in-the-Loop gates printed.\n");

// 3. replay --validate examples/sample-replay.json
console.log("[3/5] Running: manfen replay --validate examples/sample-replay.json");
const replayOut = runCli(["replay", "--validate", "examples/sample-replay.json"]);
assert.ok(replayOut.includes("Valid  : PASS"), "sample replay should pass validation");
console.log(replayOut.trim());

// Negative unit test for replay validator
const invalidCheck = validateReplayScript({ name: "", steps: [{ type: "fly" }] });
assert.equal(invalidCheck.valid, false, "invalid replay should fail validation");
assert.ok(invalidCheck.errors.length >= 2, "invalid replay should report schema errors");
console.log("Verified invalid replay script is properly rejected.\n");

// 4. ledger --scan
const sampleTarget = path.resolve(
  STUDIO_ROOT,
  "../../runs/20261228_gemini-helium-medium_02-web-3d"
);
const ledgerOutPath = path.join(STUDIO_ROOT, "qa-evidence", "sample-ledger.json");
console.log("[4/5] Running: manfen ledger --scan ../../runs/20261228_gemini-helium-medium_02-web-3d");
const ledgerOut = runCli([
  "ledger",
  "--scan",
  sampleTarget,
  "--include-qa",
  "--out",
  ledgerOutPath,
]);
assert.ok(fs.existsSync(ledgerOutPath), "sample-ledger.json should be written");
const ledgerJson = JSON.parse(fs.readFileSync(ledgerOutPath, "utf8"));
assert.ok(ledgerJson.summary.totalAssets >= 3, "should detect image files when scanning with --include-qa");
assert.equal(ledgerJson.summary.flagged, ledgerJson.summary.totalAssets, "unattributed assets should be flagged");
console.log(ledgerOut.trim());
console.log("");

// 5. eval --target ../../runs/20261228_gemini-helium-medium_02-web-3d
const scorecardOutPath = path.join(STUDIO_ROOT, "qa-evidence", "sample-scorecard.json");
const scorecardMdPath = path.join(STUDIO_ROOT, "qa-evidence", "sample-scorecard.md");
console.log("[5/5] Running: manfen eval --target ../../runs/20261228_gemini-helium-medium_02-web-3d");
const evalOut = runCli([
  "eval",
  "--target",
  sampleTarget,
  "--out",
  scorecardOutPath,
]);
assert.ok(fs.existsSync(scorecardOutPath), "sample-scorecard.json should exist");
assert.ok(fs.existsSync(scorecardMdPath), "sample-scorecard.md should exist");
const sc = JSON.parse(fs.readFileSync(scorecardOutPath, "utf8"));
assert.equal(sc.maxScore, 100, "maxScore must be 100");
assert.ok(sc.totalScore >= 0 && sc.totalScore <= 100, "totalScore must be within 0..100");
assert.equal(sc.verdict, "PASS", "reference 3D web game run should PASS");
assert.equal(sc.breakdown.runtimeZeroError.consoleErrorCount, 0);
assert.equal(sc.breakdown.runtimeZeroError.pageErrorCount, 0);
assert.equal(sc.breakdown.assertions.passed, 7);
assert.equal(sc.breakdown.assertions.total, 7);
console.log(evalOut.trim());

console.log("\n=== ALL 5 SELF-TESTS PASSED ===");
