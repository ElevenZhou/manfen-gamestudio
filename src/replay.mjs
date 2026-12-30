import fs from "node:fs";
import path from "node:path";

export const SUPPORTED_STEP_TYPES = new Set([
  "wait",
  "keydown",
  "keyup",
  "click",
  "assert",
]);

const VALID_BUTTONS = new Set(["left", "right", "middle"]);
const VALID_ASSERT_OPS = new Set([
  "==",
  "!=",
  ">",
  ">=",
  "<",
  "<=",
  "truthy",
  "falsy",
  "contains",
]);

/**
 * Validates a deterministic input replay script (file path or parsed object).
 */
export function validateReplayScript(input) {
  let script = input;
  let sourcePath = null;

  if (typeof input === "string") {
    sourcePath = path.resolve(input);
    if (!fs.existsSync(sourcePath)) {
      return {
        valid: false,
        sourcePath,
        errors: [`Replay script file not found: ${sourcePath}`],
        warnings: [],
        summary: null,
      };
    }
    try {
      script = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
    } catch (err) {
      return {
        valid: false,
        sourcePath,
        errors: [`Invalid JSON in ${sourcePath}: ${err.message}`],
        warnings: [],
        summary: null,
      };
    }
  }

  const errors = [];
  const warnings = [];

  if (!script || typeof script !== "object" || Array.isArray(script)) {
    return {
      valid: false,
      sourcePath,
      errors: ["Root value must be a JSON object."],
      warnings,
      summary: null,
    };
  }

  if (typeof script.name !== "string" || script.name.trim() === "") {
    errors.push("Field 'name' is required and must be a non-empty string.");
  }

  if (script.version !== undefined && typeof script.version !== "string") {
    errors.push("Field 'version' must be a string when provided.");
  }

  if (
    script.seed !== undefined &&
    typeof script.seed !== "number" &&
    typeof script.seed !== "string"
  ) {
    errors.push("Field 'seed' must be a number or string when provided.");
  } else if (script.seed === undefined) {
    warnings.push("No 'seed' specified; deterministic RNG replay is recommended.");
  }

  if (script.viewport !== undefined) {
    if (
      !script.viewport ||
      typeof script.viewport !== "object" ||
      !Number.isInteger(script.viewport.width) ||
      script.viewport.width <= 0 ||
      !Number.isInteger(script.viewport.height) ||
      script.viewport.height <= 0
    ) {
      errors.push("Field 'viewport' must have positive integer 'width' and 'height'.");
    }
  }

  if (!Array.isArray(script.steps) || script.steps.length === 0) {
    errors.push("Field 'steps' is required and must be a non-empty array.");
  }

  const stepCountsByType = {};
  let estimatedDurationMs = 0;

  if (Array.isArray(script.steps)) {
    script.steps.forEach((step, idx) => {
      const prefix = `steps[${idx}]`;
      if (!step || typeof step !== "object" || Array.isArray(step)) {
        errors.push(`${prefix}: step must be an object.`);
        return;
      }

      if (!SUPPORTED_STEP_TYPES.has(step.type)) {
        errors.push(
          `${prefix}: unsupported type '${String(step.type)}'. Expected one of: ${[...SUPPORTED_STEP_TYPES].join(", ")}.`
        );
        return;
      }

      stepCountsByType[step.type] = (stepCountsByType[step.type] ?? 0) + 1;

      switch (step.type) {
        case "wait": {
          if (typeof step.ms !== "number" || !Number.isFinite(step.ms) || step.ms < 0) {
            errors.push(`${prefix} (wait): 'ms' must be a finite number >= 0.`);
          } else {
            estimatedDurationMs += step.ms;
          }
          break;
        }
        case "keydown":
        case "keyup": {
          if (typeof step.key !== "string" || step.key.trim() === "") {
            errors.push(`${prefix} (${step.type}): 'key' must be a non-empty string.`);
          }
          if (step.code !== undefined && typeof step.code !== "string") {
            errors.push(`${prefix} (${step.type}): 'code' must be a string when provided.`);
          }
          break;
        }
        case "click": {
          const hasCoords =
            typeof step.x === "number" &&
            Number.isFinite(step.x) &&
            typeof step.y === "number" &&
            Number.isFinite(step.y);
          const hasSelector =
            typeof step.selector === "string" && step.selector.trim() !== "";
          if (!hasCoords && !hasSelector) {
            errors.push(
              `${prefix} (click): requires finite numeric 'x' & 'y' or a non-empty 'selector'.`
            );
          }
          if (step.button !== undefined && !VALID_BUTTONS.has(step.button)) {
            errors.push(
              `${prefix} (click): 'button' must be one of left, right, middle.`
            );
          }
          break;
        }
        case "assert": {
          const hasExpr = typeof step.expr === "string" && step.expr.trim() !== "";
          const hasStructured =
            typeof step.target === "string" &&
            step.target.trim() !== "" &&
            VALID_ASSERT_OPS.has(step.op);
          if (!hasExpr && !hasStructured) {
            errors.push(
              `${prefix} (assert): requires non-empty 'expr' or ('target' + valid 'op').`
            );
          }
          if (
            hasStructured &&
            step.op !== "truthy" &&
            step.op !== "falsy" &&
            step.expected === undefined
          ) {
            errors.push(
              `${prefix} (assert): operator '${step.op}' requires an 'expected' value.`
            );
          }
          break;
        }
      }
    });
  }

  return {
    valid: errors.length === 0,
    sourcePath,
    errors,
    warnings,
    summary: {
      name: typeof script.name === "string" ? script.name : null,
      version: script.version ?? "1.0",
      seed: script.seed ?? null,
      stepCount: Array.isArray(script.steps) ? script.steps.length : 0,
      stepCountsByType,
      estimatedDurationMs,
    },
  };
}
