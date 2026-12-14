/**
 * The infinite strip has one piece of arithmetic that a browser cannot check for
 * us: how long one seamless lap takes. Get it wrong and the strip either crawls
 * or sprints, and it is invisible to every other gate — the CSS is valid, the
 * HTML is valid, the images are there.
 *
 * So it is a pure function with tests, and the component asks it the question.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

const { lapSeconds, DEFAULT_PACE, MIN_LAP } = await import('../../src/lib/marquee.ts');

test('a lap is the half-track width divided by the pace', () => {
  // 3800px of cloned half-track at 38px/s is 100 seconds.
  assert.equal(lapSeconds(3800), 100);
  assert.equal(lapSeconds(3800, 38), 100);
  assert.equal(lapSeconds(1900), 50);
});

test('a narrow strip still takes a readable amount of time', () => {
  // Nine small cells at a phone width: a literal 2s lap would strobe.
  assert.equal(lapSeconds(200), MIN_LAP);
  assert.equal(lapSeconds(0), MIN_LAP);
  assert.equal(lapSeconds(1), MIN_LAP);
});

test('nonsense in never becomes NaN in a style attribute', () => {
  for (const value of [Number.NaN, Number.POSITIVE_INFINITY, -100]) {
    assert.equal(lapSeconds(value), MIN_LAP);
  }
  assert.equal(lapSeconds(3800, 0), MIN_LAP);
  assert.equal(lapSeconds(3800, Number.NaN), MIN_LAP);
});

test('the lap is a whole number of seconds', () => {
  assert.equal(lapSeconds(3811), Math.round(3811 / DEFAULT_PACE));
  assert.equal(Number.isInteger(lapSeconds(3811)), true);
});

test('a slower pace means a longer lap', () => {
  assert.ok(lapSeconds(4000, 20) > lapSeconds(4000, 40));
});
