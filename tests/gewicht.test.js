import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inKg, inPfund } from '../gewicht.js';
import { liesZahl } from '../logik.js';

test('185,4 Pfund sind 84,10 kg und zurück wieder 185,4', () => {
  assert.equal(inKg(liesZahl('lb', '185,4')), 84.1);
  assert.equal(inPfund(84.1), 185.4);
});

test('Jeder Wert der Waage übersteht das Speichern in Kilogramm', () => {
  for (let zehntel = 670; zehntel <= 4400; zehntel++) assert.equal(inPfund(inKg(zehntel / 10)), zehntel / 10);
});

test('Gewicht: leer und Tippfehler', () => {
  assert.equal(liesZahl('lb', '185.4'), 185.4);
  assert.equal(liesZahl('lb', ''), null);
  for (const text of ['1854', '18,54', '185,45', 'abc']) assert.equal(liesZahl('lb', text), undefined, text);
});
