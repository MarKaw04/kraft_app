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

test('Vorwoche: verglichen wird nur mit dem gleichnamigen Training', () => {
  const z = zyklus('A', '2026-12-07', 4);
  const s = stand([z], [
    training('A', 1, 'Unterkörper', '2026-12-07', eintrag('strecker', '10 10', 60)),
    training('A', 1, 'Ganzkörper', '2026-12-10', eintrag('strecker', '15 15', 40), eintrag('presse', '8 8', 120)),
    training('A', 2, 'Ganzkörper', '2026-12-17', eintrag('strecker', '16 16', 40)),
    training('A', 2, 'Unterkörper', '2026-12-14', eintrag('strecker', '- -', 60)),
    training('A', 3, ' unterkörper ', '2026-12-21', eintrag('strecker', '- -', 60)),
  ]);
  const [, , ganz2, unter2, unter3] = s.trainings;
  assert.deepEqual(wdh(L.letzteWerte(s, ganz2, 'strecker')), [15, 15]);
  assert.deepEqual(wdh(L.letzteWerte(s, unter2, 'strecker')), [10, 10]);
  // In Woche 2 gibt es nur Werte vom Ganzkörpertag, also gilt Unterkörper aus Woche 1
  assert.equal(L.letzteWerte(s, unter3, 'strecker').woche, 1);
  assert.deepEqual(wdh(L.letzteWerte(s, unter3, 'strecker')), [10, 10]);
  assert.equal(L.letzteWerte(s, unter2, 'presse'), null);
});

test('Vorwoche: die Bemerkung zur Übung kommt vom gleichen Trainingstag mit', () => {
  const z = zyklus('A', '2026-12-07', 4), mit = (bemerkung, wdh) => ({ ...eintrag('strecker', wdh, 60), bemerkung });
  const s = stand([z], [
    training('A', 1, 'Unterkörper', '2026-12-07', mit('Sitz auf 4', '10 10')),
    training('A', 1, 'Ganzkörper', '2026-12-10', mit('Sitz auf 5', '15 15')),
    training('A', 2, 'Unterkörper', '2026-12-14', mit('', '- -')),
  ]);
  assert.equal(L.letzteWerte(s, s.trainings[2], 'strecker').bemerkung, 'Sitz auf 4');
});

test('Startgewicht: zuerst vom gleichen Trainingstag, sonst von einem anderen', () => {
  const z = zyklus('A', '2026-12-07', 4);
  const s = stand([z], [
    training('A', 1, 'Unterkörper', '2026-12-07', eintrag('strecker', '10 10', 60)),
    training('A', 2, 'Ganzkörper', '2026-12-17', eintrag('strecker', '16 16', 40), eintrag('presse', '8 8', 120)),
    training('A', 3, 'Unterkörper', '2026-12-21'),
  ]);
  const kg = (uebung) => L.fuegeUebungHinzu(s, s.trainings[2], uebung).saetze[0].kg;
  assert.equal(kg('strecker'), 60);
  assert.equal(kg('presse'), 120);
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

test('Benchmark: die beste Leistung je Zyklus, nur aus markierten Übungen und ohne Deload', () => {
  const alt = zyklus('Alt', '2026-09-07', 2), a = zyklus('A', '2026-11-02', 3), b = zyklus('B', '2026-11-23', 5, true);
  const s = stand([b, a, alt], [
    training('Alt', 1, 'Oben', '2026-09-07', eintrag('bank', '9 9', 120, true), eintrag('dips', '5', 20, true)),
    training('A', 1, 'Oben', '2026-11-02', eintrag('bank', '6 5 4', 80, true)),
    training('A', 2, 'Oben', '2026-11-09', eintrag('bank', '12 12 12', 75, true)), // mehr Wiederholungen, weniger Gewicht
    training('A', 3, 'Oben', '2026-11-16', eintrag('bank', '9 9 9', 90)), // nicht markiert
    training('B', 0, 'Oben', '2026-11-23', eintrag('bank', '9', 200, true)),
    training('B', 1, 'Oben', '2026-11-30', eintrag('bank', '6 6 4', 80, true)),
    training('B', 2, 'Oben', '2026-12-07', eintrag('bank', '6 5 4', 80, true)),
    training('B', 3, 'Oben', '2026-12-14', eintrag('bank', '- -', 100, true)),
    training('B', 4, 'Oben', '2026-12-21', eintrag('bank', '9 9', 150, true)),
  ]);
  const von = (i, uebung = 'bank') => {
    const { letzter, dieser } = L.benchmarks(s, s.trainings[i], uebung);
    return [letzter, dieser].map((x) => x && [x.zyklus.id, x.woche, wdh(x)]);
  };
  assert.deepEqual(von(7), [['A', 1, [6, 5, 4]], ['B', 1, [6, 6, 4]]]);
  assert.deepEqual(von(5), [['A', 1, [6, 5, 4]], null]);
  assert.deepEqual(von(7, 'dips'), [['Alt', 1, [5]], null]);
  assert.deepEqual(von(0), [null, null]);
});

test('Benchmark: nur der gleichnamige Trainingstag zählt', () => {
  const a = zyklus('A', '2026-11-02', 2), b = zyklus('B', '2026-11-16', 4);
  const s = stand([a, b], [
    training('A', 1, 'Unterkörper', '2026-11-02', eintrag('strecker', '10 10', 50, true)),
    training('A', 2, 'Ganzkörper', '2026-11-09', eintrag('strecker', '9 9', 80, true)),
    training('B', 1, 'unterkörper ', '2026-11-16', eintrag('strecker', '8 8', 60, true)),
    training('B', 1, 'Ganzkörper', '2026-11-18', eintrag('strecker', '7 7', 90, true)),
    training('B', 2, 'Unterkörper', '2026-11-23', eintrag('strecker', '- -', 60, true)),
  ]);
  const { letzter, dieser } = L.benchmarks(s, s.trainings[4], 'strecker');
  assert.deepEqual([wdh(letzter), wdh(dieser)], [[10, 10], [8, 8]]);
});

test('Benchmark: bei gleichem Höchstgewicht zählen zuerst die Wiederholungen damit', () => {
  const z = zyklus('A', '2026-12-07', 4);
  const mitGewicht = (...paare) => ({ ...eintrag('bank', '1', 0, true), saetze: paare.map(([w, kg]) => ({ id: L.neueId(), wdh: w, kg, rpe: null })) });
  const s = stand([z], [
    training('A', 1, 'Oben', '2026-12-07', mitGewicht([12, 60], [5, 80])),
    training('A', 2, 'Oben', '2026-12-14', mitGewicht([8, 70], [6, 80])),
    training('A', 3, 'Oben', '2026-12-21', mitGewicht([1, 70])),
  ]);
  assert.equal(L.benchmarks(s, s.trainings[2], 'bank').dieser.woche, 2);
});

test('Anderes Gewicht als in der Vorwoche wird je Satz erkannt', () => {
  const letzte = { saetze: saetze('8 7', 46) };
  const anders = (...kg) => L.abweichungen(letzte, kg.map((x) => ({ wdh: null, kg: x }))).map((x) => [x.satz, x.kg, x.vorher]);
  assert.deepEqual(anders(46, 46, 46), []);
  assert.deepEqual(anders(46, 64, 40), [[1, 64, 46], [2, 40, 46]]);
  assert.deepEqual(anders(null, 46), []);
  assert.deepEqual(L.abweichungen(null, saetze('8', 46)), []);
  assert.deepEqual(L.abweichungen({ saetze: saetze('8', null) }, saetze('8 8', 0)), []);
});

test('Neues Gewicht gilt für folgende leere Sätze mit dem alten Gewicht', () => {
  const saetze = [{ wdh: null, kg: 40 }, { wdh: null, kg: 42.5 }, { wdh: null, kg: 40 }, { wdh: 8, kg: 40 }, { wdh: null, kg: 50 }, { wdh: null, kg: 40 }];
  assert.deepEqual(L.uebernimmGewicht(saetze, 1, 40), [saetze[2], saetze[5]]);
  assert.deepEqual(saetze.map((s) => s.kg), [40, 42.5, 42.5, 40, 50, 42.5]); // davor, eingetragen und abweichend bleiben
  assert.deepEqual(L.uebernimmGewicht(saetze, 1, 42.5), []); // unverändert
});

test('Neues Gewicht füllt Sätze ohne Gewicht, ein gelöschtes leert keine', () => {
  const saetze = [{ wdh: null, kg: 20 }, { wdh: null, kg: null }];
  L.uebernimmGewicht(saetze, 0, null);
  assert.equal(saetze[1].kg, 20);
  saetze[0].kg = null;
  assert.deepEqual(L.uebernimmGewicht(saetze, 0, 20), []);
  assert.equal(saetze[1].kg, 20);
});

test('Eingaben: Komma, leer und ungültig', () => {
  assert.equal(L.liesZahl('kg', ' 72,5 '), 72.5);
  assert.equal(L.liesZahl('kg', '0'), 0);
  assert.equal(L.liesZahl('wdh', ''), null);
  assert.equal(L.liesZahl('rpe', '8,5'), 8.5);
  for (const [feld, text] of [['wdh', '7,5'], ['wdh', '-1'], ['rpe', '11'], ['rpe', '0'], ['rpe', '8,25'], ['kg', 'abc'], ['kg', '1e3']])
    assert.equal(L.liesZahl(feld, text), undefined, `${feld} ${text}`);
});

test('Fortschritt zählt Sätze mit Wiederholungen über alle Übungen, auch null Wiederholungen', () => {
  assert.deepEqual(L.fortschritt(training('A', 1, 'Oben', '', eintrag('bank', '6 0 - -', 80), eintrag('rudern', '8 -', 40))), { fertig: 3, gesamt: 6 });
  assert.deepEqual(L.fortschritt(training('A', 1, 'Leer', '')), { fertig: 0, gesamt: 0 });
});

test('Beim Öffnen eines Trainings sind alle Übungen zugeklappt', () => {
  const t = training('A', 1, 'Tag 1', '2026-12-28', eintrag('Bank', '5 5', 80), eintrag('Beuge', '5 5', 100));
  assert.deepEqual(L.klappen(t, true), { [t.uebungen[0].id]: true, [t.uebungen[1].id]: true });
  assert.deepEqual(L.klappen({ uebungen: [] }, true), {});
});
