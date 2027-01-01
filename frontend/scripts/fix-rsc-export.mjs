import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve(process.cwd(), "out");

if (!fs.existsSync(outDir)) {
  process.exit(0);
}

/**
 * Workaround for Next.js 16 static export (output: "export") mismatch:
 * Build outputs nested RSC segment files as `<route>/__next.<seg>/__PAGE__.txt`,
 * while client-side <Link> navigation requests `<route>/__next.<seg>.__PAGE__.txt`.
 * Without the dotted copy, SPA fallback returns index.html and navigation silently aborts.
 */
function walk(dir, relPrefix = "") {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let copied = 0;

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const fullPath = path.join(dir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;

    if (entry.name.startsWith("__next.")) {
      copied += copyNestedRscFiles(dir, fullPath, entry.name);
    } else if (entry.name !== "_next") {
      copied += walk(fullPath, relPath);
    }
  }

  return copied;
}

function copyNestedRscFiles(parentDir, currentDir, dottedName) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  let copied = 0;

  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    const nextDotted = `${dottedName}.${entry.name}`;
    if (entry.isDirectory()) {
      copied += copyNestedRscFiles(parentDir, fullPath, nextDotted);
    } else if (entry.isFile() && entry.name.endsWith(".txt")) {
      const destPath = path.join(parentDir, nextDotted);
      if (!fs.existsSync(destPath)) {
        fs.copyFileSync(fullPath, destPath);
        copied += 1;
        console.log(
          `[fix-rsc-export] copied ${path.relative(outDir, fullPath)} -> ${path.relative(outDir, destPath)}`
        );
      }
    }
  }

  return copied;
}

const total = walk(outDir);
console.log(`[fix-rsc-export] done (${total} file(s) copied)`);
