/**
 * buildSrcset — the one place that turns an image manifest entry into a
 * `srcset` string. Written before the function existed (TDD): the first run of
 * this file failed with "does not provide an export named 'buildSrcset'".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildSrcset } from '../../src/lib/srcset.ts';

const entry = {
  widths: [480, 768],
  sources: {
    '480': { avif: '/a-480.avif', webp: '/a-480.webp', jpg: '/a-480.jpg' },
    '768': { avif: '/a-768.avif', webp: '/a-768.webp', jpg: '/a-768.jpg' },
  },
};

test('emits one candidate per width, in ascending order', () => {
  assert.equal(buildSrcset(entry, 'jpg'), '/a-480.jpg 480w, /a-768.jpg 768w');
});

test('picks the requested format', () => {
  assert.equal(buildSrcset(entry, 'avif'), '/a-480.avif 480w, /a-768.avif 768w');
  assert.equal(buildSrcset(entry, 'webp'), '/a-480.webp 480w, /a-768.webp 768w');
});

test('sorts unordered width lists rather than trusting the manifest order', () => {
  const shuffled = { widths: [768, 480], sources: entry.sources };
  assert.equal(buildSrcset(shuffled, 'jpg'), '/a-480.jpg 480w, /a-768.jpg 768w');
});

test('works for a single-width image', () => {
  const single = { widths: [320], sources: { '320': { avif: '/s.avif', webp: '/s.webp', jpg: '/s.jpg' } } };
  assert.equal(buildSrcset(single, 'jpg'), '/s.jpg 320w');
});

test('throws when a listed width has no source, instead of emitting a broken URL', () => {
  const broken = { widths: [480, 768], sources: { '480': entry.sources['480'] } };
  assert.throws(() => buildSrcset(broken, 'jpg'), /768/);
});
