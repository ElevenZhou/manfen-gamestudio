import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const ASSET_EXTENSIONS = {
  ".png": "image",
  ".jpg": "image",
  ".jpeg": "image",
  ".webp": "image",
  ".svg": "image",
  ".glb": "3d-model",
  ".gltf": "3d-model",
  ".ogg": "audio",
  ".wav": "audio",
  ".mp3": "audio",
  ".ttf": "font",
  ".woff2": "font",
};

const DEFAULT_IGNORE_DIRS = new Set([
  "node_modules",
  ".git",
  ".godot",
  "dist",
  "qa-evidence",
]);

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

function walkAssets(rootDir, currentDir, ignoreDirs, outList) {
  let entries;
  try {
    entries = fs.readdirSync(currentDir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (ignoreDirs.has(entry.name)) continue;
      walkAssets(rootDir, path.join(currentDir, entry.name), ignoreDirs, outList);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (Object.prototype.hasOwnProperty.call(ASSET_EXTENSIONS, ext)) {
        const fullPath = path.join(currentDir, entry.name);
        const relPath = path.relative(rootDir, fullPath).replaceAll("\\", "/");
        outList.push({
          fullPath,
          relPath,
          ext,
          category: ASSET_EXTENSIONS[ext],
        });
      }
    }
  }
}

/**
 * Scans a directory for game asset files and builds/updates a structured LICENSE_LEDGER.json.
 * Preserves existing manual attribution records when updating an existing ledger file.
 */
export function scanAssets(targetDir, options = {}) {
  const resolvedTarget = path.resolve(targetDir);
  if (!fs.existsSync(resolvedTarget) || !fs.statSync(resolvedTarget).isDirectory()) {
    throw new Error(`Scan directory does not exist: ${resolvedTarget}`);
  }

  const ignoreDirs = new Set(options.ignoreDirs ?? DEFAULT_IGNORE_DIRS);
  if (options.includeQaEvidence) {
    ignoreDirs.delete("qa-evidence");
  }

  // Load existing ledger records if updating an existing output file
  const existingMap = new Map();
  const outPath = options.out ? path.resolve(options.out) : null;
  if (outPath && fs.existsSync(outPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(outPath, "utf8"));
      if (Array.isArray(prev.assets)) {
        for (const item of prev.assets) {
          if (item?.path) existingMap.set(item.path, item);
        }
      }
    } catch {
      // Ignore malformed previous ledger and rebuild cleanly
    }
  }

  const found = [];
  walkAssets(resolvedTarget, resolvedTarget, ignoreDirs, found);
  found.sort((a, b) => a.relPath.localeCompare(b.relPath));

  const byCategory = {};
  const assets = found.map((file) => {
    const stat = fs.statSync(file.fullPath);
    const sha256 = sha256File(file.fullPath);
    const prev = existingMap.get(file.relPath);

    const source = prev?.source && prev.source !== "" ? prev.source : "UNKNOWN";
    const license = prev?.license && prev.license !== "" ? prev.license : "UNKNOWN";
    const author = prev?.author ?? "UNKNOWN";
    const usage = prev?.usage ?? "unclassified";

    const isCompliant =
      source.toUpperCase() !== "UNKNOWN" && license.toUpperCase() !== "UNKNOWN";

    byCategory[file.category] = (byCategory[file.category] ?? 0) + 1;

    return {
      path: file.relPath,
      ext: file.ext,
      category: file.category,
      sizeBytes: stat.size,
      sha256,
      source,
      license,
      author,
      usage,
      status: isCompliant ? "compliant" : "flagged_uncredited",
    };
  });

  const flaggedAssets = assets.filter((a) => a.status !== "compliant");
  const ledger = {
    schemaVersion: "1.0.0",
    generator: "Manfen GameStudio Asset License Ledger",
    scannedAt: new Date().toISOString(),
    rootDirectory: resolvedTarget,
    summary: {
      totalAssets: assets.length,
      compliant: assets.length - flaggedAssets.length,
      flagged: flaggedAssets.length,
      byCategory,
      flaggedPaths: flaggedAssets.map((a) => a.path),
    },
    assets,
  };

  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(ledger, null, 2) + "\n", "utf8");
    ledger.outputFile = outPath;
  }

  return ledger;
}
