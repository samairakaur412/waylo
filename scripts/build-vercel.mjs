import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ALLOWLIST_PATH = path.join(ROOT_DIR, 'frontend-deploy-allowlist.txt');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const FORBIDDEN_PATTERNS = [
  /^backend(?:\/|$)/i,
  /^supabase(?:\/|$)/i,
  /^scratch(?:\/|$)/i,
  /^\.git(?:\/|$)/i,
  /^\.env/i,
  /\.bak/i,
  /\.backup/i,
  /\.sqlite3/i,
  /\.py$/i,
  /\.pem$/i,
  /\.key$/i,
];

function parseAllowlist(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing allowlist file: ${filePath}`);
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  const entries = [];
  const seen = new Set();

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.includes('\\') || line.startsWith('/') || line.includes('..')) {
      throw new Error(`Unsafe allowlist path: ${line}`);
    }
    for (const pattern of FORBIDDEN_PATTERNS) {
      if (pattern.test(line)) {
        throw new Error(`Allowlist entry matches forbidden pattern: ${line}`);
      }
    }
    if (!seen.has(line)) {
      seen.add(line);
      entries.push(line);
    }
  }

  if (entries.length === 0) {
    throw new Error('Allowlist produced zero files.');
  }
  return entries;
}

function walkFiles(dir, baseDir = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, baseDir));
    } else if (entry.isFile()) {
      out.push(path.relative(baseDir, full).replace(/\\/g, '/'));
    }
  }
  return out.sort();
}

function main() {
  const allowedFiles = parseAllowlist(ALLOWLIST_PATH);

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  for (const relPath of allowedFiles) {
    const src = path.join(ROOT_DIR, relPath);
    const dst = path.join(DIST_DIR, relPath);
    if (!fs.existsSync(src) || !fs.statSync(src).isFile()) {
      throw new Error(`Allowlisted frontend asset not found: ${relPath}`);
    }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }

  const expected = [...allowedFiles].sort();
  const actual = walkFiles(DIST_DIR);
  if (JSON.stringify(expected) !== JSON.stringify(actual)) {
    throw new Error(`Built dist/ mismatch! Expected ${expected.length} files, got ${actual.length}`);
  }

  console.log(`[build-vercel] Built ${actual.length} allowlisted static assets into dist/ cleanly.`);
}

main();
