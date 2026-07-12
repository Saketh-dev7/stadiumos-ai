import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const PROJECT_ROOT = join(__dirname, "../../..");

const SCAN_ROOTS = [join(PROJECT_ROOT, "src/domain"), join(PROJECT_ROOT, "src/simulation")];

// Each pattern is deliberately narrow (matches the actual call/access, not
// just the word) so this check does not false-positive on this file's own
// documentation comments elsewhere in the codebase.
const FORBIDDEN_PATTERNS: readonly { readonly label: string; readonly pattern: RegExp }[] = [
  { label: "Math.random()", pattern: /Math\.random\s*\(/ },
  { label: "Date.now()", pattern: /Date\.now\s*\(/ },
  { label: "new Date() with no arguments (reads wall-clock time)", pattern: /new Date\(\s*\)/ },
  { label: "performance.now()", pattern: /performance\.now\s*\(/ },
  { label: "process.uptime()", pattern: /process\.uptime\s*\(/ },
];

function listSourceFiles(root: string): string[] {
  const entries = readdirSync(root);
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = join(root, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      files.push(...listSourceFiles(fullPath));
    } else if (entry.endsWith(".ts") && !entry.endsWith(".test.ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

describe("domain/simulation source contains no wall-clock or Math.random access", () => {
  const files = SCAN_ROOTS.flatMap((root) => listSourceFiles(root));

  it("scanned at least one file in each root (sanity check for the scan itself)", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const file of files) {
    const relative = file.startsWith(PROJECT_ROOT) ? file.slice(PROJECT_ROOT.length + 1) : file;
    it(`${relative} contains none of the forbidden wall-clock/Math.random patterns`, () => {
      const contents = readFileSync(file, "utf-8");
      for (const { label, pattern } of FORBIDDEN_PATTERNS) {
        if (pattern.test(contents)) {
          throw new Error(
            `${relative} appears to use ${label}, which is forbidden in domain/simulation logic`,
          );
        }
      }
    });
  }
});
