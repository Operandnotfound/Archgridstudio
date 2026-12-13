#!/usr/bin/env node
/**
 * Internal link and asset checker for the built site.
 *
 * Every href/src that points inside the site must resolve to a file in dist/,
 * and every #fragment must exist in the target document. External links are
 * listed but not fetched (no network dependency in CI).
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

const htmlFiles = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (['_assets', 'fonts'].includes(entry)) continue;
      walk(full);
    } else if (extname(entry) === '.html') htmlFiles.push(full);
  }
};
walk(dist);

const exists = (path) => {
  if (existsSync(path)) return true;
  return existsSync(join(path, 'index.html'));
};

const rel = (file) => file.replace(dist, '') || '/';
const failures = [];
const externalHosts = new Set();

for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');

  // Strip inline JSON-LD so @id URLs are not treated as links to fetch.
  const withoutJsonLd = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');

  const refs = [
    ...withoutJsonLd.matchAll(/\s(?:href|src|action)="([^"]+)"/g),
    ...withoutJsonLd.matchAll(/\ssrcset="([^"]+)"/g),
    ...withoutJsonLd.matchAll(/\sposter="([^"]+)"/g),
  ].flatMap((m) => {
    const value = m[1];
    if (value.includes(',')) {
      // srcset: split into candidate URLs
      return value.split(',').map((part) => part.trim().split(/\s+/)[0]);
    }
    return [value];
  });

  for (const raw of refs) {
    if (!raw) continue;
    if (/^(mailto:|tel:|data:|javascript:|#)/.test(raw)) {
      if (raw.startsWith('#') && raw.length > 1) {
        const id = raw.slice(1);
        if (!html.includes(`id="${id}"`)) failures.push(`${rel(file)} → missing fragment ${raw}`);
      }
      continue;
    }
    if (/^https?:\/\//.test(raw)) {
      try {
        externalHosts.add(new URL(raw).host);
      } catch {
        /* ignore malformed */
      }
      continue;
    }
    if (/^\/\//.test(raw)) {
      externalHosts.add(raw.replace(/^\/\//, '').split('/')[0]);
      continue;
    }
    if (raw.startsWith('/api/')) continue; // PHP endpoints live on the server, not in dist
    if (raw.startsWith('/.well-known/')) {
      if (!exists(join(dist, raw))) failures.push(`${rel(file)} → missing ${raw}`);
      continue;
    }

    const [pathPart, hash] = raw.split('#');
    let target = pathPart || rel(file);
    target = target.split('?')[0];
    const diskPath = join(dist, decodeURIComponent(target));
    if (!exists(diskPath)) {
      failures.push(`${rel(file)} → broken ${raw}`);
      continue;
    }
    if (hash) {
      const resolved = existsSync(diskPath) ? diskPath : join(diskPath, 'index.html');
      const targetHtml = readFileSync(resolved, 'utf8');
      if (!targetHtml.includes(`id="${hash}"`)) {
        failures.push(`${rel(file)} → missing fragment #${hash} in ${target}`);
      }
    }
  }
}

console.log(`Checked ${htmlFiles.length} HTML files.`);
console.log(`External hosts referenced: ${[...externalHosts].join(', ') || 'none'}`);

if (failures.length > 0) {
  console.error(`\n${failures.length} broken internal reference(s):`);
  for (const failure of failures.slice(0, 60)) console.error(`  ✖ ${failure}`);
  if (failures.length > 60) console.error(`  …and ${failures.length - 60} more`);
  process.exit(1);
}
console.log('✔ All internal links, assets and fragments resolve.');
