/**
 * telHref / waHref — the two strings that make a phone number dialable and a
 * WhatsApp number reachable. Written before the helpers existed.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { telHref, waHref, TEL_RE } from '../../src/lib/contact.ts';

test('tel: keeps the leading plus and drops every separator', () => {
  assert.equal(telHref('+91-8796122271'), 'tel:+918796122271');
  assert.equal(telHref('+91 87961 22271'), 'tel:+918796122271');
  assert.equal(telHref('(011) 4100-2222'), 'tel:01141002222');
});

test('tel: output is a valid RFC 3966 tel URI', () => {
  assert.match(telHref('+91-8796122271'), TEL_RE);
});

test('wa.me takes digits only, with the country code and no plus', () => {
  assert.equal(waHref('+91-8796122271'), 'https://wa.me/918796122271');
});

test('wa.me carries a pre-filled message, encoded', () => {
  const href = waHref('+91-8796122271', 'Hello ARCHGRID STUDIO, I would like to discuss a project.');
  assert.match(href, /^https:\/\/wa\.me\/918796122271\?text=Hello%20ARCHGRID%20STUDIO/);
});
