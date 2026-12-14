/**
 * The nine studies — one description, used by the design gallery and by the home
 * page's looping strip. The failures worth testing are the quiet ones: a key
 * that is not in the image manifest, a service link to a route that does not
 * exist, or a caption that forgets it is a concept rather than a photograph.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import images from '../../src/data/images.json' with { type: 'json' };
import { studies, studyItem, studyItems, studyByKey, CONCEPT_LABEL } from '../../src/lib/studies.ts';

const SERVICE_SLUGS = new Set([
  'interior-design-and-execution',
  'residential-projects',
  'commercial-projects',
  'false-ceiling-and-electrical',
  'tiles-and-flooring',
  'epoxy-flooring',
  'wall-design-and-finishes',
  'wooden-and-modular',
  'aluminium-and-glass',
  'structural-and-architectural-consultancy',
]);

test('there are nine studies, each with a unique key', () => {
  assert.equal(studies.length, 9);
  assert.equal(new Set(studies.map((s) => s.key)).size, 9);
});

test('every study resolves against the image manifest', () => {
  for (const study of studies) {
    const item = studyItem(study, images);
    assert.ok(item.src.startsWith('/images/generated/'), `${study.key} has no generated source`);
    assert.ok(item.width >= 320, `${study.key} width`);
    assert.ok(item.height > 0, `${study.key} height`);
    assert.ok(item.alt.length > 10, `${study.key} alt text is too thin`);
  }
});

test('every srcset lists every width the manifest holds, for all three formats', () => {
  for (const item of studyItems(images)) {
    const widths = ['avif', 'webp', 'jpg'].map((format) => item[format].split(',').length);
    assert.deepEqual(widths, [widths[0], widths[0], widths[0]], `${item.key} formats disagree`);
    assert.ok(widths[0] >= 2, `${item.key} has fewer than two widths`);
    assert.match(item.jpg, /768w/);
  }
});

test('height follows the intrinsic ratio of the source image', () => {
  const living = studyByKey('living-room', images);
  assert.ok(living);
  // 768 wide from a 496x325 source.
  assert.equal(living.width, 768);
  assert.equal(living.height, Math.round(768 / (496 / 325)));
});

test('every caption carries the concept label, because it is not a photograph', () => {
  for (const item of studyItems(images)) {
    assert.ok(item.labelled.endsWith(CONCEPT_LABEL), `${item.key}: ${item.labelled}`);
    assert.equal(item.caption.includes(CONCEPT_LABEL), false, 'the caption must not carry the label already');
    assert.equal(item.labelled.split(CONCEPT_LABEL).length, 2, 'the label appears exactly once');
  }
});

test('every study points at a service route that exists', () => {
  for (const item of studyItems(images)) {
    assert.match(item.serviceHref, /^\/services\/[a-z-]+\/$/, item.key);
    const slug = item.serviceHref.split('/')[2];
    assert.ok(SERVICE_SLUGS.has(slug), `${item.key} → unknown service ${slug}`);
  }
});

test('an unknown key is undefined rather than a crash', () => {
  assert.equal(studyByKey('not-a-study', images), undefined);
});
