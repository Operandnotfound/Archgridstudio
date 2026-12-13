#!/usr/bin/env node
/**
 * Static PHP review.
 *
 * This sandbox has no PHP interpreter, so `php -l` cannot run here. This script
 * performs the checks that do not need an interpreter:
 *   - balanced braces, brackets and parentheses (outside strings/comments)
 *   - every file opens with `<?php` and `declare(strict_types=1)`
 *   - no short open tags, no closing `?>` at end of file
 *   - no mysql_* APIs, no eval/exec/system/assert, no extract()
 *   - no interpolated superglobals in SQL, no `$_GET`/`$_POST` inside queries
 *   - dash for `=` typos is out of scope; operators are checked only for balance
 *
 * It is a safety net, not a replacement for `php -l`. DEPLOYMENT.md and
 * SECURITY.md state plainly that the owner runs `php -l` and the integration
 * suite on the Hostinger host before launch.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const files = [];
const walk = (dir) => {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === 'vendor' || entry === 'node_modules') continue;
      walk(full);
    } else if (entry.endsWith('.php')) {
      files.push(full);
    }
  }
};
walk(join(root, 'php'));
walk(join(root, 'tests'));

const problems = [];

/** Strip strings and comments so bracket counting is meaningful. */
function stripLiterals(source) {
  let out = '';
  let i = 0;
  const n = source.length;
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;
  let inHeredoc = null;

  while (i < n) {
    const c = source[i];
    const next = source[i + 1];

    if (inLineComment) {
      if (c === '\n') {
        inLineComment = false;
        out += '\n';
      }
      i++;
      continue;
    }
    if (inBlockComment) {
      if (c === '*' && next === '/') {
        inBlockComment = false;
        i += 2;
        continue;
      }
      if (c === '\n') out += '\n';
      i++;
      continue;
    }
    if (inHeredoc) {
      if (source.startsWith(inHeredoc, i)) {
        i += inHeredoc.length;
        inHeredoc = null;
        continue;
      }
      i++;
      continue;
    }
    if (inSingle) {
      if (c === '\\') {
        i += 2;
        continue;
      }
      if (c === "'") inSingle = false;
      i++;
      continue;
    }
    if (inDouble) {
      if (c === '\\') {
        i += 2;
        continue;
      }
      if (c === '"') inDouble = false;
      i++;
      continue;
    }

    if (c === '/' && next === '/') {
      inLineComment = true;
      i += 2;
      continue;
    }
    if (c === '/' && next === '*') {
      inBlockComment = true;
      i += 2;
      continue;
    }
    if (c === '#' && next !== '[') {
      inLineComment = true;
      i++;
      continue;
    }
    if (c === "'") {
      inSingle = true;
      i++;
      continue;
    }
    if (c === '"') {
      inDouble = true;
      i++;
      continue;
    }
    if (c === '<' && source.startsWith('<<<', i)) {
      const match = source.slice(i).match(/^<<<(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1\n/);
      if (match) {
        inHeredoc = match[2];
        i += match[0].length;
        continue;
      }
    }

    out += c;
    i++;
  }

  return out;
}

for (const file of files) {
  const relative = file.replace(root, '.');
  const source = readFileSync(file, 'utf8');

  if (!source.trimStart().startsWith('<?php')) {
    problems.push(`${relative}: does not start with <?php`);
    continue;
  }
  // `<?=` is always available (short echo), so only bare `<?` is a real problem.
  if (/<\?(?!php|=)/.test(source)) {
    problems.push(`${relative}: contains a short open tag`);
  }
  if (!source.includes('declare(strict_types=1)')) {
    // The .htaccess and template-only files do not need it, but every PHP file here does.
    problems.push(`${relative}: missing declare(strict_types=1)`);
  }
  if (/\?>\s*$/.test(source)) {
    problems.push(`${relative}: closing ?> at end of file (whitespace risk)`);
  }

  const code = stripLiterals(source);

  const stack = [];
  const pairs = { ')': '(', ']': '[', '}': '{' };
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch === '(' || ch === '[' || ch === '{') stack.push({ ch, i });
    else if (ch === ')' || ch === ']' || ch === '}') {
      const top = stack.pop();
      if (!top || top.ch !== pairs[ch]) {
        const line = code.slice(0, i).split('\n').length;
        problems.push(`${relative}:${line}: unbalanced "${ch}"`);
        break;
      }
    }
  }
  if (stack.length > 0) {
    const line = code.slice(0, stack[stack.length - 1].i).split('\n').length;
    problems.push(`${relative}:${line}: unclosed "${stack[stack.length - 1].ch}"`);
  }

  const banned = [
    [/\bmysql_(query|connect|fetch_array)\s*\(/, 'legacy mysql_* API'],
    [/\beval\s*\(/, 'eval()'],
    [/(?<!->)\bexec\s*\(/, 'exec()'],
    [/\bsystem\s*\(/, 'system()'],
    [/\bpassthru\s*\(/, 'passthru()'],
    [/\bextract\s*\(/, 'extract()'],
    [/\bassert\s*\(\s*\$/, 'assert() on a variable'],
    [/\$_REQUEST\b/, '$_REQUEST (use explicit sources)'],
    [/\bmd5\s*\(/, 'md5() for security purposes'],
  ];
  for (const [pattern, label] of banned) {
    if (pattern.test(code)) problems.push(`${relative}: uses ${label}`);
  }

  // Very rough check: a superglobal interpolated directly inside a quote that
  // also contains SQL keywords is a red flag even if the query is prepared.
  const sqlWithInterpolation = /(SELECT|INSERT|UPDATE|DELETE)[^;]{0,200}\{\$_(GET|POST|REQUEST)/i.test(source);
  if (sqlWithInterpolation) problems.push(`${relative}: superglobal interpolated into SQL`);
}

if (files.length === 0) {
  console.log('No PHP files found (nothing to check).');
  process.exit(0);
}

if (problems.length > 0) {
  console.error(`PHP static review: ${problems.length} problem(s) across ${files.length} file(s)`);
  for (const problem of problems) console.error(`  ✖ ${problem}`);
  process.exit(1);
}

console.log(`✔ PHP static review passed: ${files.length} files, balanced syntax, no banned constructs.`);
console.log('  (A real `php -l` and the integration suite still run on the host — see DEPLOYMENT.md.)');
