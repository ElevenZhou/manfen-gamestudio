import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

function createMockGameFixture(baseDir) {
  const gameDir = path.join(baseDir, "mock-web-game");
  fs.mkdirSync(path.join(gameDir, "src"), { recursive: true });
  fs.mkdirSync(path.join(gameDir, "dist"), { recursive: true });
  fs.mkdirSync(path.join(gameDir, "qa-evidence"), { recursive: true });

  fs.writeFileSync(
    path.join(gameDir, "package.json"),
    JSON.stringify(
      {
        name: "mock-web-game",
        version: "0.1.0",
        scripts: {
          build: "echo build",
          verify: "echo verify",
        },
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(gameDir, "tsconfig.json"),
    JSON.stringify({ compilerOptions: { strict: true } }, null, 2) + "\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(gameDir, "src", "config.ts"),
    "export const GAME_CONFIG = { speed: 240, gravity: 980 };\n",
    "utf8"
  );

  fs.writeFileSync(
    path.join(gameDir, "dist", "index.html"),
    "<!doctype html><html><body><canvas width=\"1280\" height=\"720\"></canvas></body></html>\n",
    "utf8"
  );

  // Minimal 1x1 PNG bytes for non-empty screenshot evidence
  const tinyPng = Buffer.from(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
    "hex"
  );
  const shots = [
    "qa-evidence/01-title.png",
    "qa-evidence/02-gameplay.png",
    "qa-evidence/03-gameover.png",
  ];
  for (const rel of shots) {
    fs.writeFileSync(path.join(gameDir, rel), tinyPng);
  }

  fs.writeFileSync(
    path.join(gameDir, "qa-evidence", "report.json"),
    JSON.stringify(
      {
        consoleErrorCount: 0,
        pageErrorCount: 0,
        canvas: { width: 1280, height: 720 },
        screenshots: shots,
        assertions: {
          titleRendered: true,
          gameplayActive: true,
          restartWorks: true,
        },
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  return gameDir;
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "manfen-gamestudio-ci-"));

try {
  console.log("=== Manfen GameStudio Standalone CI Test ===\n");

  // 1. gate --show
  console.log("[1/4] Testing: node src/cli.mjs gate --show");
  const gateOut = runCli(["gate", "--show"]);
  assert.ok(gateOut.includes("gate_1_one_page_brief"), "missing gate 1");
  assert.ok(gateOut.includes("gate_2_playable_vertical_slice"), "missing gate 2");
  assert.ok(gateOut.includes("gate_3_visual_and_perf_signoff"), "missing gate 3");
  console.log("PASS: 3 Human-in-the-Loop gates verified.\n");

  // 2. replay --validate examples/sample-replay.json
  console.log("[2/4] Testing: node src/cli.mjs replay --validate examples/sample-replay.json");
  const replayOut = runCli(["replay", "--validate", "examples/sample-replay.json"]);
  assert.ok(replayOut.includes("Valid  : PASS"), "sample replay should pass validation");
  console.log("PASS: sample-replay.json validated.\n");

  // 3. ledger --scan examples --out <temp>/ledger.json
  const ledgerOutPath = path.join(tmpRoot, "ledger.json");
  console.log("[3/4] Testing: node src/cli.mjs ledger --scan examples --out <temp>/ledger.json");
  const ledgerOut = runCli(["ledger", "--scan", "examples", "--out", ledgerOutPath]);
  assert.ok(fs.existsSync(ledgerOutPath), "ledger.json should be created");
  const ledgerJson = JSON.parse(fs.readFileSync(ledgerOutPath, "utf8"));
  assert.ok(typeof ledgerJson.summary?.totalAssets === "number", "ledger summary should exist");
  assert.ok(ledgerOut.includes("Manfen Asset License Ledger"), "ledger CLI output header expected");
  console.log("PASS: ledger scan and JSON export verified.\n");

  // 4. eval against temporary mock game fixture
  const mockGameDir = createMockGameFixture(tmpRoot);
  const scorecardOutPath = path.join(tmpRoot, "scorecard.json");
  const scorecardMdPath = path.join(tmpRoot, "scorecard.md");
  console.log("[4/4] Testing: node src/cli.mjs eval --target <temp>/mock-web-game");
  const evalOut = runCli(["eval", "--target", mockGameDir, "--out", scorecardOutPath]);
  assert.ok(fs.existsSync(scorecardOutPath), "scorecard.json should exist");
  assert.ok(fs.existsSync(scorecardMdPath), "scorecard.md should exist");
  const scorecard = JSON.parse(fs.readFileSync(scorecardOutPath, "utf8"));
  assert.equal(scorecard.maxScore, 100, "maxScore should be 100");
  assert.equal(scorecard.totalScore, 100, "mock fixture should score 100/100");
  assert.equal(scorecard.grade, "S", "mock fixture should earn Grade S");
  assert.equal(scorecard.verdict, "PASS", "mock fixture should PASS");
  assert.ok(evalOut.includes("100 / 100"), "eval CLI output should show 100 / 100");
  console.log("PASS: Independent Evaluator 100-Point ScoreCard verified.\n");

  console.log("=== ALL 4 STANDALONE CI TESTS PASSED ===");
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
