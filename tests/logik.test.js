import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../logik.js';

// Kurzschreibweise: saetze('6 5 4', 80) ergibt drei Sätze, '-' ist ein leerer Satz
const saetze = (wdh, kg) => wdh.split(' ').map((w) => ({ id: L.neueId(), wdh: w === '-' ? null : +w, kg, rpe: null }));
const eintrag = (uebung, wdh, kg, benchmark = false) => ({ id: L.neueId(), uebung, benchmark, bemerkung: 'alt', saetze: saetze(wdh, kg) });
const training = (zyklus, woche, name, datum, ...uebungen) => ({ id: L.neueId(), zyklus, woche, name, datum, erledigt: true, automatisch: false, bemerkung: 'alt', uebungen });
const zyklus = (id, beginn, wochen, deload = false) => ({ id, name: id, beginn, wochen, proWoche: 3, deload, deloadSaetze: 50, deloadGewicht: 90, archiviert: false });
const stand = (zyklen, trainings) => ({ uebungen: [], zyklen, trainings });
const wdh = (letzte) => letzte.saetze.map((s) => s.wdh);
const WERTE = { proWoche: 3, deloadSaetze: 50, deloadGewicht: 90 };

test('Wochen zählen ab dem Tag, an dem der Zyklus beginnt', () => {
  const ohne = zyklus('A', '2026-12-31', 4), mit = zyklus('B', '2026-12-31', 4, true); // ein Donnerstag
  assert.equal(L.wochenBeginn(ohne, 1), '2026-12-31');
  assert.equal(L.wochenBeginn(mit, 1), '2027-01-07');
  assert.equal(L.zyklusEnde(ohne), '2027-01-27');
  assert.equal(L.zyklusEnde(mit), '2027-02-03');
  assert.equal(L.aktuelleWoche(mit, '2027-01-06'), 0);
  assert.equal(L.aktuelleWoche(mit, '2027-01-07'), 1);
  assert.equal(L.aktuelleWoche(mit, '2030-01-01'), 4);
});

test('Woche kopieren: Sätze, Gewicht und Benchmark kommen mit, Wiederholungen und RPE nicht', () => {
  const z = zyklus('A', '2026-12-07', 4);
  const s = stand([z], [training('A', 1, 'Oben', '2026-12-09', eintrag('bank', '6 5 4 4', 80, true))]);
  s.trainings[0].uebungen[0].saetze[0].rpe = 9;
  L.kopiereWoche(s, z, 2);
  const [neu] = L.trainingsIn(s, z, 2);
  assert.equal(neu.datum, '2026-12-16');
  assert.equal(neu.erledigt, false);
  assert.equal(neu.bemerkung, '');
  assert.equal(neu.uebungen[0].benchmark, true);
  assert.deepEqual(neu.uebungen[0].saetze.map(({ wdh, kg, rpe }) => [wdh, kg, rpe]), Array(4).fill([null, 80, null]));
  assert.deepEqual(wdh(L.letzteWerte(s, neu, 'bank')), [6, 5, 4, 4]);
  assert.notEqual(neu.uebungen[0].id, s.trainings[0].uebungen[0].id);
});

test('Vorwoche: eine ausgelassene Woche wird übersprungen', () => {
  const z = zyklus('A', '2026-12-07', 4);
  const s = stand([z], [
    training('A', 1, 'Oben', '2026-12-07', eintrag('bank', '6 5', 80)),
    training('A', 2, 'Oben', '2026-12-14', eintrag('bank', '- -', 80)),
    training('A', 3, 'Oben', '2026-12-21', eintrag('bank', '- -', 80)),
  ]);
  const letzte = L.letzteWerte(s, s.trainings[2], 'bank');
  assert.equal(letzte.woche, 1);
  assert.equal(L.summe(letzte.saetze), 11);
  assert.equal(L.letzteWerte(s, s.trainings[2], 'dips'), null);
});

test('Vorwoche: das gleichnamige Training geht vor', () => {
  const z = zyklus('A', '2026-12-07', 4);
  const s = stand([z], [
    training('A', 1, 'Schwer', '2026-12-07', eintrag('bank', '5 5', 90)),
    training('A', 1, 'Leicht', '2026-12-10', eintrag('bank', '12 12', 60)),
    training('A', 2, 'Schwer', '2026-12-14', eintrag('bank', '- -', 90)),
  ]);
  assert.deepEqual(wdh(L.letzteWerte(s, s.trainings[2], 'bank')), [5, 5]);
});

test('Vorwoche: nach dem Deload gilt die letzte normale Woche des alten Zyklus, auch wenn er archiviert ist', () => {
  const a = { ...zyklus('A', '2026-11-02', 2), archiviert: true }, b = zyklus('B', '2026-11-16', 4, true);
  const s = stand([b, a], [
    training('A', 2, 'Oben', '2026-11-09', eintrag('bank', '6 5 4 4', 80)),
    training('B', 0, 'Oben', '2026-11-16', eintrag('bank', '6 6', 72.5)),
    training('B', 1, 'Oben', '2026-11-23', eintrag('bank', '- - - -', 80)),
  ]);
  assert.deepEqual(wdh(L.letzteWerte(s, s.trainings[2], 'bank')), [6, 5, 4, 4]);
  s.trainings.pop();
  L.kopiereWoche(s, b, 1); // kopiert die normale Woche, nicht den Deload
  assert.equal(L.trainingsIn(s, b, 1)[0].uebungen[0].saetze.length, 4);
});

test('Neuer Zyklus mit Deload füllt Woche 0 aus dem Zyklus, der nach Datum davor liegt', () => {
  const s = stand([zyklus('Spaeter', '2027-03-01', 2), zyklus('A', '2026-11-02', 2)], [
    training('A', 2, 'Oben', '2026-11-10', eintrag('bank', '6 5 4 4', 80), eintrag('klimm', '8 7 6', 0), eintrag('dips', '9', null)),
    training('Spaeter', 1, 'Oben', '2027-03-01', eintrag('bank', '1', 200)),
  ]);
  const { zyklus: neu } = L.speichereZyklus(s, undefined, { ...WERTE, name: 'B', beginn: '2026-11-16', wochen: 3, deload: true });
  const [t] = L.trainingsIn(s, neu, 0);
  assert.equal(t.datum, '2026-11-17');
  assert.equal(t.automatisch, true);
  assert.deepEqual(t.uebungen.map((u) => u.saetze.map((x) => x.kg)), [[72.5, 72.5], [0, 0], [null]]);
});

test('Der Deload rechnet sich neu, bis jemand etwas ändert', () => {
  const s = stand([zyklus('A', '2026-11-02', 2)], [training('A', 2, 'Oben', '2026-11-10', eintrag('bank', '6 5 4 4', 80))]);
  const { zyklus: b } = L.speichereZyklus(s, undefined, { ...WERTE, name: 'B', beginn: '2026-11-16', wochen: 3, deload: true });
  const kg = () => L.trainingsIn(s, b, 0)[0].uebungen[0].saetze[0].kg;
  const vorher = L.trainingsIn(s, b, 0)[0];
  L.erneuereDeload(s, b);
  assert.equal(L.trainingsIn(s, b, 0)[0], vorher, 'ohne Änderung bleibt alles, wie es ist');
  s.trainings[0].uebungen[0].saetze.forEach((x) => (x.kg = 100));
  L.erneuereDeload(s, b);
  assert.equal(kg(), 90);
  L.vonHandGeaendert(s, L.trainingsIn(s, b, 0)[0]);
  s.trainings[0].uebungen[0].saetze.forEach((x) => (x.kg = 120));
  L.erneuereDeload(s, b);
  assert.equal(kg(), 90);
});

test('Zyklus verlängern: spätere Zyklen und ihre offenen Trainings rücken mit, erledigte bleiben', () => {
  const a = zyklus('A', '2026-11-02', 2), b = zyklus('B', '2026-11-16', 2);
  const s = stand([a, b], [training('B', 1, 'Fertig', '2026-11-16'), { ...training('B', 1, 'Offen', '2026-11-18'), erledigt: false }]);
  const r = L.speichereZyklus(s, 'A', { ...WERTE, name: 'A', beginn: '2026-11-02', wochen: 3, deload: false });
  assert.equal(r.verschoben, true);
  assert.equal(b.beginn, '2026-11-23');
  assert.deepEqual(s.trainings.map((t) => t.datum), ['2026-11-16', '2026-11-25']);
});

test('Zyklus speichern lehnt ab, was Trainings verlieren oder Zyklen überlappen würde', () => {
  const s = stand([zyklus('A', '2026-11-02', 3), zyklus('B', '2026-11-23', 2)], [training('A', 3, 'Oben', '2026-11-16')]);
  const fehler = (id, werte) => L.speichereZyklus(s, id, { ...WERTE, name: 'X', beginn: '2026-11-02', wochen: 3, deload: false, ...werte }).fehler;
  const vorher = JSON.stringify(s);
  assert.match(fehler('A', { wochen: 2 }), /Woche 3/);
  assert.match(fehler('A', { name: '' }), /Namen/);
  assert.match(fehler(undefined, { beginn: '2026-11-30' }), /anderer Zyklus/);
  assert.match(fehler('B', { beginn: '2026-11-16', wochen: 2 }), /anderer Zyklus/);
  assert.equal(JSON.stringify(s), vorher);
});

test('Neue Übung startet mit 4 Sätzen und dem letzten Gewicht, auch beim Tauschen', () => {
  const z = zyklus('A', '2026-12-07', 4);
  const s = stand([z], [
    training('A', 1, 'Oben', '2026-12-07', eintrag('bank', '6 5', 80), eintrag('dips', '9 9', 10)),
    training('A', 2, 'Oben', '2026-12-14'),
  ]);
  const t = s.trainings[1], neu = L.fuegeUebungHinzu(s, t, 'bank');
  assert.deepEqual(neu.saetze.map((x) => [x.wdh, x.kg]), Array(4).fill([null, 80]));
  assert.deepEqual(L.fuegeUebungHinzu(s, t, 'unbekannt').saetze.map((x) => x.kg), [null, null, null, null]);
  L.tauscheUebung(s, t, neu, 'dips');
  assert.deepEqual(neu.saetze.map((x) => x.kg), [10, 10, 10, 10]);
  neu.saetze[0].wdh = 8;
  L.tauscheUebung(s, t, neu, 'bank');
  assert.deepEqual([neu.uebung, neu.saetze[0].wdh, neu.saetze[0].kg], ['bank', 8, 10]);
});

test('Eingaben: Komma, leer und ungültig', () => {
  assert.equal(L.liesZahl('kg', ' 72,5 '), 72.5);
  assert.equal(L.liesZahl('kg', '0'), 0);
  assert.equal(L.liesZahl('wdh', ''), null);
  assert.equal(L.liesZahl('rpe', '8,5'), 8.5);
  for (const [feld, text] of [['wdh', '7,5'], ['wdh', '-1'], ['rpe', '11'], ['rpe', '0'], ['rpe', '8,25'], ['kg', 'abc'], ['kg', '1e3']])
    assert.equal(L.liesZahl(feld, text), undefined, `${feld} ${text}`);
});
