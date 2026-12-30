#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { evaluateTarget } from "./evaluator.mjs";
import { scanAssets } from "./ledger.mjs";
import { validateReplayScript } from "./replay.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STUDIO_ROOT = path.resolve(__dirname, "..");

const HUMAN_GATES = [
  {
    id: "gate_1_one_page_brief",
    title: "Gate 1 — 一页纸立项简报确认 (One-Page Brief Sign-off)",
    stage: "Stage 1 -> Stage 2",
    purpose: "在写出第一行大架构代码前，锁定核心玩法循环、操作映射、胜负条件与视觉方向，避免 AI 跑偏与文档膨胀。",
    checklist: [
      "核心玩法循环（Core Loop）可在 30 秒内向人类解释清楚",
      "输入操作映射（键盘/鼠标/手柄）与胜负/重开条件明确",
      "视觉方向、色调、镜头视角与目标分辨率/视口已确定",
      "核心数值参数表（速度/重力/血量/刷怪/计分）规划为独立配置文件",
      "人类确认放行，允许 Builder Agent 进入 Stage 2 骨架实现",
    ],
  },
  {
    id: "gate_2_playable_vertical_slice",
    title: "Gate 2 — 最小可玩核心闭环验收 (Playable Vertical Slice Sign-off)",
    stage: "Stage 2 -> Stage 3",
    purpose: "在堆叠美术特效与内容体量前，确认最小可玩版本具备完整 开始 -> 游玩 -> 结算 -> 重开 闭环与合格基础手感。",
    checklist: [
      "构建零报错，能直接打开并完整跑通 Start -> Play -> GameOver/Win -> Restart",
      "至少 1 条核心玩法确定性输入回放脚本通过 `manfen replay --validate`",
      "核心手感参数已抽离至独立配置文件（如 `src/config.ts` 或 `.tres`）",
      "无明显卡死、穿模或输入无响应问题",
      "人类试玩确认手感基线达标，允许进入 Stage 3 资产与打磨",
    ],
  },
  {
    id: "gate_3_visual_and_perf_signoff",
    title: "Gate 3 — 发布前视觉、零报错与合规签收 (Visual, Perf & Compliance Sign-off)",
    stage: "Stage 4 -> Stage 5",
    purpose: "由独立 Evaluator 在隔离环境输出 100 分制评分卡与截图证据，确认零控制台报错与资产版权合规后方可执行发布打包。",
    checklist: [
      "独立 Evaluator `manfen eval` 评分 >= 80 且 `consoleErrorCount === 0`、`pageErrorCount === 0`",
      "至少 3 张非空截图（开始界面 / 游玩中 / 探索或结算界面）经视觉抽查无文字重叠、无按钮裁切、无黑屏",
      "`qa-evidence/report.json` 关键断言全部通过",
      "`manfen ledger --scan` 资产版权台账已核对，无未登记来源/协议的商用风险资产",
      "人类最终签收，允许进入 Stage 5 打包归档交付",
    ],
  },
];

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else if (token === "-h") {
      flags.help = true;
    } else {
      positionals.push(token);
    }
  }
  return { command: positionals[0] ?? "help", positionals: positionals.slice(1), flags };
}

function printHelp() {
  console.log(`Manfen GameStudio CLI (@manfen/gamestudio)

Usage:
  manfen status [--json]
      Check manfen.studio.json and linked sibling projects in the Manfen suite.

  manfen eval --target <dir> [--out <file>] [--json]
      Run the Independent Evaluator against a game project directory and compute
      the Manfen 100-Point ScoreCard (saves JSON + Markdown when --out is given).

  manfen gate --show [--json]
      Print the 3 Human-in-the-Loop decision gates and sign-off checklists.

  manfen ledger --scan <dir> [--out <file>] [--include-qa] [--json]
      Scan game asset files and generate/update LICENSE_LEDGER.json flagging
      uncredited or unknown-license assets.

  manfen replay --validate <file> [--json]
      Validate a deterministic input replay JSON script schema.
`);
}

function runStatus(flags) {
  const configPath = path.join(STUDIO_ROOT, "manfen.studio.json");
  if (!fs.existsSync(configPath)) {
    throw new Error(`Studio config not found: ${configPath}`);
  }
  const studioConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));

  const siblingsToCheck = [
    { id: "manfen-webforge", relPath: "../manfen-webforge" },
    { id: "manfen-godot-bridge", relPath: "../manfen-godot-bridge" },
    { id: "manfen-skillpack", relPath: "../manfen-skillpack" },
  ];

  const linkedProjects = siblingsToCheck.map((item) => {
    const absPath = path.resolve(STUDIO_ROOT, item.relPath);
    const exists = fs.existsSync(absPath) && fs.statSync(absPath).isDirectory();
    const hasReadme = exists && fs.existsSync(path.join(absPath, "README.md"));
    const hasPkg = exists && fs.existsSync(path.join(absPath, "package.json"));
    return {
      id: item.id,
      path: absPath,
      exists,
      hasReadme,
      hasPackageJson: hasPkg,
      status: exists ? "READY" : "MISSING",
    };
  });

  const internalAssets = {
    pipelineDoc: fs.existsSync(path.join(STUDIO_ROOT, "workflows", "pipeline.md")),
    sampleReplay: fs.existsSync(path.join(STUDIO_ROOT, "examples", "sample-replay.json")),
  };

  const readyCount = linkedProjects.filter((p) => p.exists).length;
  const payload = {
    brand: studioConfig.brand,
    project: studioConfig.project,
    version: studioConfig.version,
    studioRoot: STUDIO_ROOT,
    models: studioConfig.models,
    evaluatorIsolation: studioConfig.evaluatorIsolation,
    humanGates: studioConfig.humanGates,
    linkedProjects,
    internalAssets,
    suiteReadiness: `${readyCount}/${linkedProjects.length} sibling modules linked`,
  };

  if (flags.json) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  console.log(`=== ${payload.brand} :: ${payload.project} v${payload.version} ===`);
  console.log(`Studio Root : ${payload.studioRoot}`);
  console.log(
    `Isolation   : ${payload.evaluatorIsolation?.enabled ? "ENABLED" : "DISABLED"} (zeroConsoleErrors=${payload.evaluatorIsolation?.requireZeroConsoleErrors}, screenshots=${payload.evaluatorIsolation?.requireScreenshots}, replay=${payload.evaluatorIsolation?.requireReplayPass})`
  );
  console.log(`Models      : architect=${payload.models.architect} | builder=${payload.models.builder} | evaluator=${payload.models.evaluator}`);
  console.log("");
  console.log("Linked Manfen Suite Projects:");
  for (const p of linkedProjects) {
    console.log(`  - [${p.status}] ${p.id} -> ${p.path}`);
  }
  console.log("");
  console.log(`Internal Docs : pipeline.md=${internalAssets.pipelineDoc ? "OK" : "MISSING"}, sample-replay.json=${internalAssets.sampleReplay ? "OK" : "MISSING"}`);
  console.log(`Suite Status  : ${payload.suiteReadiness}`);
}

function runEval(flags) {
  const target = flags.target;
  if (!target || typeof target !== "string") {
    throw new Error("Missing required flag: --target <dir>");
  }
  const out = typeof flags.out === "string" ? flags.out : undefined;
  const scorecard = evaluateTarget(target, { out });

  if (flags.json) {
    console.log(JSON.stringify(scorecard, null, 2));
    return;
  }

  const b = scorecard.breakdown;
  console.log(`=== Manfen 100-Point ScoreCard :: ${scorecard.target.name} ===`);
  console.log(`Engine  : ${scorecard.target.engine}`);
  console.log(`Score   : ${scorecard.totalScore} / ${scorecard.maxScore} (Grade ${scorecard.grade}) -> ${scorecard.verdict}`);
  console.log("");
  console.log(`  [Build Artifacts   ] ${String(b.build.score).padStart(2)} / ${b.build.max}  — ${b.build.findings.join("; ")}`);
  console.log(`  [Runtime Zero-Error] ${String(b.runtimeZeroError.score).padStart(2)} / ${b.runtimeZeroError.max}  — ${b.runtimeZeroError.findings.join("; ")}`);
  console.log(`  [Visual Evidence   ] ${String(b.visualEvidence.score).padStart(2)} / ${b.visualEvidence.max}  — ${b.visualEvidence.findings.join("; ")}`);
  console.log(`  [Assertions        ] ${String(b.assertions.score).padStart(2)} / ${b.assertions.max}  — ${b.assertions.findings.join("; ")}`);
  console.log(`  [Engineering Config] ${String(b.engineeringConfig.score).padStart(2)} / ${b.engineeringConfig.max}  — ${b.engineeringConfig.findings.join("; ")}`);
  if (scorecard.outputFiles) {
    console.log("");
    console.log(`Saved JSON     : ${scorecard.outputFiles.json}`);
    console.log(`Saved Markdown : ${scorecard.outputFiles.markdown}`);
  }
}

function runGate(flags) {
  if (!flags.show) {
    throw new Error("Use `manfen gate --show` to display the 3 Human-in-the-Loop gates.");
  }
  if (flags.json) {
    console.log(JSON.stringify({ gates: HUMAN_GATES }, null, 2));
    return;
  }

  console.log("=== Manfen GameStudio :: 3 Human-in-the-Loop Decision Gates ===");
  for (const gate of HUMAN_GATES) {
    console.log("");
    console.log(`[${gate.id}] ${gate.title}`);
    console.log(`  Transition : ${gate.stage}`);
    console.log(`  Purpose    : ${gate.purpose}`);
    console.log("  Checklist  :");
    for (const item of gate.checklist) {
      console.log(`    [ ] ${item}`);
    }
  }
}

function runLedger(flags) {
  const scanDir = flags.scan;
  if (!scanDir || typeof scanDir !== "string") {
    throw new Error("Missing required flag: --scan <dir>");
  }
  const out = typeof flags.out === "string" ? flags.out : undefined;
  const ledger = scanAssets(scanDir, {
    out,
    includeQaEvidence: Boolean(flags["include-qa"]),
  });

  if (flags.json) {
    console.log(JSON.stringify(ledger, null, 2));
    return;
  }

  console.log(`=== Manfen Asset License Ledger :: ${ledger.rootDirectory} ===`);
  console.log(
    `Scanned : ${ledger.summary.totalAssets} assets | Compliant: ${ledger.summary.compliant} | Flagged (uncredited/unknown): ${ledger.summary.flagged}`
  );
  if (Object.keys(ledger.summary.byCategory).length > 0) {
    console.log(`By Type : ${JSON.stringify(ledger.summary.byCategory)}`);
  }
  if (ledger.summary.flaggedPaths.length > 0) {
    console.log("Flagged Assets:");
    for (const p of ledger.summary.flaggedPaths.slice(0, 20)) {
      console.log(`  - [FLAGGED] ${p}`);
    }
    if (ledger.summary.flaggedPaths.length > 20) {
      console.log(`  ... and ${ledger.summary.flaggedPaths.length - 20} more`);
    }
  }
  if (ledger.outputFile) {
    console.log(`Saved Ledger : ${ledger.outputFile}`);
  }
}

function runReplay(flags) {
  const file = flags.validate;
  if (!file || typeof file !== "string") {
    throw new Error("Missing required flag: --validate <file>");
  }
  const result = validateReplayScript(file);

  if (flags.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`=== Manfen Deterministic Replay Validator ===`);
    console.log(`File   : ${result.sourcePath}`);
    console.log(`Valid  : ${result.valid ? "PASS" : "FAIL"}`);
    if (result.summary) {
      console.log(
        `Script : ${result.summary.name} (seed=${result.summary.seed ?? "none"}, steps=${result.summary.stepCount}, waitMs=${result.summary.estimatedDurationMs})`
      );
      console.log(`Steps  : ${JSON.stringify(result.summary.stepCountsByType)}`);
    }
    for (const w of result.warnings) {
      console.log(`  [WARN ] ${w}`);
    }
    for (const e of result.errors) {
      console.log(`  [ERROR] ${e}`);
    }
  }

  if (!result.valid) {
    process.exitCode = 1;
  }
}

function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  if (flags.help || command === "help") {
    printHelp();
    return;
  }

  switch (command) {
    case "status":
      runStatus(flags);
      break;
    case "eval":
      runEval(flags);
      break;
    case "gate":
      runGate(flags);
      break;
    case "ledger":
      runLedger(flags);
      break;
    case "replay":
      runReplay(flags);
      break;
    default:
      console.error(`Unknown command: ${command}\n`);
      printHelp();
      process.exitCode = 1;
  }
}

try {
  main();
} catch (err) {
  console.error(`[manfen] Error: ${err.message}`);
  process.exitCode = 1;
}
