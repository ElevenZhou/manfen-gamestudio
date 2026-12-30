import fs from "node:fs";
import path from "node:path";

const SCREENSHOT_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

function safeReadJson(filePath) {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return { ok: true, data: JSON.parse(raw), error: null };
  } catch (err) {
    return { ok: false, data: null, error: err.message };
  }
}

function listFilesRecursive(dir, maxDepth = 3, currentDepth = 0) {
  if (!fs.existsSync(dir) || currentDepth > maxDepth) return [];
  const results = [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".godot") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full, maxDepth, currentDepth + 1));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function computeGrade(score) {
  if (score >= 95) return "S";
  if (score >= 85) return "A";
  if (score >= 75) return "B";
  if (score >= 60) return "C";
  return "F";
}

/**
 * Independent Evaluator: inspects a target game project directory in read-only mode
 * and computes the Manfen 100-Point ScoreCard:
 *   - Build: 20
 *   - Runtime Zero-Error: 25
 *   - Visual Evidence: 20
 *   - Assertions: 25
 *   - Engineering Config: 10
 */
export function evaluateTarget(targetDir, options = {}) {
  const resolvedTarget = path.resolve(targetDir);
  if (!fs.existsSync(resolvedTarget) || !fs.statSync(resolvedTarget).isDirectory()) {
    throw new Error(`Target directory does not exist: ${resolvedTarget}`);
  }

  const pkgPath = path.join(resolvedTarget, "package.json");
  const godotPath = path.join(resolvedTarget, "project.godot");
  const hasPkg = fs.existsSync(pkgPath);
  const hasGodot = fs.existsSync(godotPath);

  const engine =
    hasPkg && hasGodot ? "hybrid" : hasPkg ? "web" : hasGodot ? "godot" : "unknown";

  const pkgRead = hasPkg ? safeReadJson(pkgPath) : { ok: false, data: null, error: null };

  // 1. Build (20 pts)
  const buildFindings = [];
  let buildScore = 0;

  if (engine === "web" || engine === "hybrid") {
    if (pkgRead.ok) {
      buildScore += 5;
      buildFindings.push("package.json valid");
    } else {
      buildFindings.push(`package.json invalid: ${pkgRead.error ?? "missing"}`);
    }

    const distDir = path.join(resolvedTarget, "dist");
    if (fs.existsSync(distDir) && fs.statSync(distDir).isDirectory()) {
      const distFiles = listFilesRecursive(distDir, 4);
      const nonEmptyFiles = distFiles.filter((f) => {
        try {
          return fs.statSync(f).size > 0;
        } catch {
          return false;
        }
      });
      const hasDistIndex = fs.existsSync(path.join(distDir, "index.html"));
      if (hasDistIndex && nonEmptyFiles.length > 0) {
        buildScore += 15;
        buildFindings.push(`dist/ ready (${nonEmptyFiles.length} non-empty artifacts, index.html present)`);
      } else if (nonEmptyFiles.length > 0) {
        buildScore += 8;
        buildFindings.push(`dist/ has ${nonEmptyFiles.length} files but missing index.html`);
      } else {
        buildFindings.push("dist/ exists but contains no non-empty artifacts");
      }
    } else {
      buildFindings.push("dist/ build directory not found");
    }
  } else if (engine === "godot") {
    const godotSize = fs.statSync(godotPath).size;
    if (godotSize > 0) {
      buildScore += 10;
      buildFindings.push(`project.godot valid (${godotSize} bytes)`);
    }
    const projectFiles = listFilesRecursive(resolvedTarget, 4);
    const sceneCount = projectFiles.filter((f) => f.endsWith(".tscn")).length;
    const scriptCount = projectFiles.filter((f) => f.endsWith(".gd")).length;
    if (sceneCount > 0 && scriptCount > 0) {
      buildScore += 10;
      buildFindings.push(`Godot scenes (${sceneCount}) and scripts (${scriptCount}) found`);
    } else if (sceneCount > 0 || scriptCount > 0) {
      buildScore += 5;
      buildFindings.push(`Partial Godot structure: scenes=${sceneCount}, scripts=${scriptCount}`);
    } else {
      buildFindings.push("No .tscn scenes or .gd scripts found");
    }
  } else {
    buildFindings.push("Neither package.json nor project.godot found");
  }

  // Locate QA report
  const reportCandidates = [
    path.join(resolvedTarget, "qa-evidence", "report.json"),
    path.join(resolvedTarget, "qa-evidence", "verify-report.json"),
  ];
  const reportPath = reportCandidates.find((p) => fs.existsSync(p)) ?? null;
  const reportRead = reportPath ? safeReadJson(reportPath) : { ok: false, data: null, error: "not found" };
  const report = reportRead.ok ? reportRead.data : null;

  // 2. Runtime Zero-Error (25 pts)
  const runtimeFindings = [];
  let runtimeScore = 0;
  let consoleErrorCount = null;
  let pageErrorCount = null;

  if (report) {
    consoleErrorCount =
      typeof report.consoleErrorCount === "number"
        ? report.consoleErrorCount
        : Array.isArray(report.consoleErrors)
          ? report.consoleErrors.length
          : 0;
    pageErrorCount =
      typeof report.pageErrorCount === "number"
        ? report.pageErrorCount
        : Array.isArray(report.pageErrors)
          ? report.pageErrors.length
          : 0;

    if (consoleErrorCount === 0 && pageErrorCount === 0) {
      runtimeScore = 25;
      runtimeFindings.push("Zero runtime errors (consoleErrorCount=0, pageErrorCount=0)");
    } else {
      runtimeScore = Math.max(0, 25 - consoleErrorCount * 5 - pageErrorCount * 10);
      runtimeFindings.push(
        `Runtime errors detected: consoleErrorCount=${consoleErrorCount}, pageErrorCount=${pageErrorCount}`
      );
    }
  } else {
    runtimeFindings.push("Missing qa-evidence/report.json");
  }

  // 3. Visual Evidence (20 pts)
  const visualFindings = [];
  let visualScore = 0;
  const screenshotDetails = [];
  const seenScreenshots = new Set();

  if (report && Array.isArray(report.screenshots)) {
    for (const rel of report.screenshots) {
      const full = path.isAbsolute(rel) ? rel : path.resolve(resolvedTarget, rel);
      seenScreenshots.add(full);
    }
  }

  const qaDir = path.join(resolvedTarget, "qa-evidence");
  if (fs.existsSync(qaDir) && fs.statSync(qaDir).isDirectory()) {
    for (const entry of fs.readdirSync(qaDir, { withFileTypes: true })) {
      if (entry.isFile() && SCREENSHOT_EXTS.has(path.extname(entry.name).toLowerCase())) {
        seenScreenshots.add(path.join(qaDir, entry.name));
      }
    }
  }

  for (const fullPath of [...seenScreenshots].sort()) {
    const exists = fs.existsSync(fullPath);
    const sizeBytes = exists ? fs.statSync(fullPath).size : 0;
    const valid = exists && sizeBytes > 0;
    screenshotDetails.push({
      path: path.relative(resolvedTarget, fullPath).replaceAll("\\", "/"),
      exists,
      sizeBytes,
      valid,
    });
  }

  const validScreenshots = screenshotDetails.filter((s) => s.valid);
  if (validScreenshots.length >= 3) {
    visualScore = 20;
    visualFindings.push(`${validScreenshots.length} non-empty screenshots verified`);
  } else if (validScreenshots.length === 2) {
    visualScore = 14;
    visualFindings.push("2 non-empty screenshots verified (3+ recommended for start/gameplay/end)");
  } else if (validScreenshots.length === 1) {
    visualScore = 8;
    visualFindings.push("Only 1 non-empty screenshot verified");
  } else {
    visualScore = 0;
    visualFindings.push("No valid non-empty screenshots found in qa-evidence/");
  }

  const canvas = report?.canvas ?? null;
  if (canvas && (canvas.width <= 0 || canvas.height <= 0)) {
    visualScore = Math.min(visualScore, 5);
    visualFindings.push(`Invalid canvas dimensions: ${canvas.width}x${canvas.height}`);
  } else if (canvas) {
    visualFindings.push(`Canvas verified: ${canvas.width}x${canvas.height}`);
  }

  // 4. Assertions (25 pts)
  const assertionFindings = [];
  let assertionsScore = 0;
  let assertionsTotal = 0;
  let assertionsPassed = 0;
  const failedAssertions = [];

  if (report && report.assertions && typeof report.assertions === "object") {
    if (Array.isArray(report.assertions)) {
      assertionsTotal = report.assertions.length;
      for (const item of report.assertions) {
        if (item?.passed === true || item === true) {
          assertionsPassed += 1;
        } else {
          failedAssertions.push(item?.name ?? String(item));
        }
      }
    } else {
      const entries = Object.entries(report.assertions);
      assertionsTotal = entries.length;
      for (const [key, val] of entries) {
        if (val === true) {
          assertionsPassed += 1;
        } else {
          failedAssertions.push(`${key}=${String(val)}`);
        }
      }
    }

    if (assertionsTotal > 0) {
      assertionsScore = Math.round((assertionsPassed / assertionsTotal) * 25);
      assertionFindings.push(
        `${assertionsPassed}/${assertionsTotal} assertions passed (${Math.round((assertionsPassed / assertionsTotal) * 100)}%)`
      );
      if (failedAssertions.length > 0) {
        assertionFindings.push(`Failed: ${failedAssertions.join(", ")}`);
      }
    } else {
      assertionFindings.push("report.json has an empty assertions block");
    }
  } else {
    assertionFindings.push("No assertions found in qa-evidence/report.json");
  }

  // 5. Engineering Config (10 pts)
  const engineeringFindings = [];
  let engineeringScore = 0;

  const configCandidates = [
    "src/config.ts",
    "src/config.js",
    "src/config.mjs",
    "src/config.json",
    "config.json",
    "data/config.json",
  ];
  const foundConfig = configCandidates.find((rel) => fs.existsSync(path.join(resolvedTarget, rel)));
  if (foundConfig) {
    engineeringScore += 4;
    engineeringFindings.push(`Parameterized config found: ${foundConfig}`);
  } else {
    const tresFiles = listFilesRecursive(resolvedTarget, 3).filter((f) => f.endsWith(".tres"));
    if (tresFiles.length > 0) {
      engineeringScore += 4;
      engineeringFindings.push(`Godot Resource configs found (${tresFiles.length} .tres files)`);
    } else {
      engineeringFindings.push("No dedicated parameterized config file found (e.g. src/config.ts)");
    }
  }

  const hasTypingConfig =
    fs.existsSync(path.join(resolvedTarget, "tsconfig.json")) || hasGodot;
  if (hasTypingConfig) {
    engineeringScore += 3;
    engineeringFindings.push(hasGodot ? "Godot project manifest present" : "tsconfig.json present");
  } else {
    engineeringFindings.push("tsconfig.json not found");
  }

  const hasVerifyScript =
    Boolean(pkgRead.data?.scripts?.verify) ||
    Boolean(pkgRead.data?.scripts?.build) ||
    fs.existsSync(path.join(resolvedTarget, "scripts"));
  if (hasVerifyScript) {
    engineeringScore += 3;
    engineeringFindings.push("Build/verify automation scripts present");
  } else {
    engineeringFindings.push("No build/verify scripts detected");
  }

  const totalScore =
    buildScore + runtimeScore + visualScore + assertionsScore + engineeringScore;
  const grade = computeGrade(totalScore);
  const zeroErrorPass = consoleErrorCount === 0 && pageErrorCount === 0;
  const verdict = totalScore >= 80 && zeroErrorPass ? "PASS" : "FAIL";

  const scorecard = {
    schemaVersion: "1.0.0",
    evaluator: "Manfen GameStudio Independent Evaluator",
    evaluatedAt: new Date().toISOString(),
    target: {
      path: resolvedTarget,
      name: path.basename(resolvedTarget),
      engine,
      reportPath: reportPath ? path.relative(resolvedTarget, reportPath).replaceAll("\\", "/") : null,
    },
    totalScore,
    maxScore: 100,
    grade,
    verdict,
    breakdown: {
      build: { score: buildScore, max: 20, findings: buildFindings },
      runtimeZeroError: {
        score: runtimeScore,
        max: 25,
        consoleErrorCount,
        pageErrorCount,
        findings: runtimeFindings,
      },
      visualEvidence: {
        score: visualScore,
        max: 20,
        canvas,
        validScreenshotCount: validScreenshots.length,
        screenshots: screenshotDetails,
        findings: visualFindings,
      },
      assertions: {
        score: assertionsScore,
        max: 25,
        passed: assertionsPassed,
        total: assertionsTotal,
        passRate: assertionsTotal > 0 ? Number((assertionsPassed / assertionsTotal).toFixed(4)) : 0,
        failedAssertions,
        findings: assertionFindings,
      },
      engineeringConfig: {
        score: engineeringScore,
        max: 10,
        findings: engineeringFindings,
      },
    },
  };

  if (options.out) {
    const resolvedOut = path.resolve(options.out);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });

    const isMd = resolvedOut.toLowerCase().endsWith(".md");
    const jsonPath = isMd ? resolvedOut.replace(/\.md$/i, ".json") : resolvedOut;
    const mdPath = isMd ? resolvedOut : resolvedOut.replace(/\.json$/i, ".md");
    const finalMdPath = mdPath === jsonPath ? `${jsonPath}.md` : mdPath;

    fs.writeFileSync(jsonPath, JSON.stringify(scorecard, null, 2) + "\n", "utf8");
    fs.writeFileSync(finalMdPath, formatScorecardMarkdown(scorecard), "utf8");
    scorecard.outputFiles = {
      json: jsonPath,
      markdown: finalMdPath,
    };
  }

  return scorecard;
}

export function formatScorecardMarkdown(sc) {
  const b = sc.breakdown;
  const lines = [
    `# Manfen 100-Point ScoreCard — ${sc.target.name}`,
    "",
    `- **Verdict**: \`${sc.verdict}\` | **Score**: **${sc.totalScore} / ${sc.maxScore}** (Grade **${sc.grade}**)`,
    `- **Engine**: \`${sc.target.engine}\``,
    `- **Target**: \`${sc.target.path}\``,
    `- **Evaluated At**: ${sc.evaluatedAt}`,
    "",
    "## Score Breakdown",
    "",
    "| Dimension | Score | Max | Key Evidence |",
    "| --- | ---: | ---: | --- |",
    `| Build Artifacts | ${b.build.score} | ${b.build.max} | ${b.build.findings.join("; ")} |`,
    `| Runtime Zero-Error | ${b.runtimeZeroError.score} | ${b.runtimeZeroError.max} | ${b.runtimeZeroError.findings.join("; ")} |`,
    `| Visual Evidence | ${b.visualEvidence.score} | ${b.visualEvidence.max} | ${b.visualEvidence.findings.join("; ")} |`,
    `| Assertions | ${b.assertions.score} | ${b.assertions.max} | ${b.assertions.findings.join("; ")} |`,
    `| Engineering Config | ${b.engineeringConfig.score} | ${b.engineeringConfig.max} | ${b.engineeringConfig.findings.join("; ")} |`,
    `| **Total** | **${sc.totalScore}** | **${sc.maxScore}** | **Grade ${sc.grade} (${sc.verdict})** |`,
    "",
    "## Screenshot Evidence",
    "",
  ];

  if (b.visualEvidence.screenshots.length === 0) {
    lines.push("- None found.");
  } else {
    for (const s of b.visualEvidence.screenshots) {
      lines.push(
        `- \`${s.path}\` — ${s.valid ? "OK" : "MISSING/EMPTY"} (${s.sizeBytes} bytes)`
      );
    }
  }

  lines.push("");
  return lines.join("\n");
}
