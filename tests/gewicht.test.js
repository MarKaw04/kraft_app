import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ausKg, inKg, tageIn } from '../gewicht.js';
import { liesZahl } from '../logik.js';

test('185,4 Pfund sind 84,10 kg und zurück wieder 185,4', () => {
  assert.equal(inKg(liesZahl('lb', '185,4'), 'lb'), 84.1);
  assert.equal(ausKg(84.1, 'lb'), 185.4);
});

test('Jeder Wert der Waage übersteht das Speichern in Kilogramm', () => {
  for (let zehntel = 670; zehntel <= 4400; zehntel++) assert.equal(ausKg(inKg(zehntel / 10, 'lb'), 'lb'), zehntel / 10);
});

test('Gewicht: leer und Tippfehler', () => {
  assert.equal(liesZahl('lb', '185.4'), 185.4);
  assert.equal(liesZahl('lb', ''), null);
  for (const text of ['1854', '18,54', '185,45', 'abc']) assert.equal(liesZahl('lb', text), undefined, text);
});

test('Kilogramm: jeder Wert übersteht das Speichern und die Wochenansicht in Pfund', () => {
  for (let zehntel = 300; zehntel <= 2000; zehntel++) {
    const wert = zehntel / 10;
    assert.equal(ausKg(inKg(wert, 'kg'), 'kg'), wert);
    assert.equal(tageIn({ mo: ausKg(wert, 'lb') }, 'kg')[0], wert);
  }
});

test('Wochenansicht: Pfund bleibt, wie es ist, leere Tage bleiben leer', () => {
  assert.deepEqual(tageIn({ mo: 185.4, di: null, mi: 185, do: null, fr: null, sa: null, so: 184.9 }, 'lb'), [185.4, null, 185, null, null, null, 184.9]);
  assert.deepEqual(tageIn({ mo: 185.4, di: null, mi: null, do: null, fr: null, sa: null, so: null }, 'kg'), [84.1, null, null, null, null, null, null]);
});

test('Kilogramm: ein Wert in Pfund fällt auf, wenn er zu groß ist', () => {
  assert.equal(liesZahl('koerper', '84,1'), 84.1);
  for (const text of ['200,1', '29,9', '84,15']) assert.equal(liesZahl('koerper', text), undefined, text);
});
