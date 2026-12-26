import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Speicher, alsZeilen, ausZeilen } from '../speicher.js';

// Ersatz für Supabase: hält die Tabellen im Speicher und merkt sich die Aufrufe
function ersatz(tabellen = {}) {
  const db = { tabellen, aufrufe: [], stoerung: null, from };
  function from(name) {
    const zeilen = (tabellen[name] ??= []);
    const fertig = (tu) => {
      if (db.stoerung?.(name)) return Promise.resolve({ error: { message: 'gestört' } });
      return Promise.resolve({ data: tu(), error: null });
    };
    return {
      select: () => ({ order: () => ({ range: (von, bis) => fertig(() => structuredClone(zeilen.slice(von, bis + 1))) }) }),
      upsert: (neue) => fertig(() => {
        db.aufrufe.push(['schreiben', name, neue.length]);
        for (const z of structuredClone(neue)) { const i = zeilen.findIndex((x) => x.id === z.id); i < 0 ? zeilen.push(z) : (zeilen[i] = z); }
      }),
      delete: () => ({ in: (_, ids) => fertig(() => { db.aufrufe.push(['löschen', name, ids.length]); tabellen[name] = zeilen.filter((z) => !ids.includes(z.id)); }) }),
    };
  }
  return db;
}
const beispiel = () => ({
  uebungen: [{ id: 'u1', name: 'Bankdrücken', gruppe: 'Brust', eigene: false }],
  zyklen: [{ id: 'z1', name: 'Block', beschreibung: 'Oben und unten im Wechsel', beginn: '2026-12-07', wochen: 4, proWoche: 3, deload: true, deloadSaetze: 50, deloadGewicht: 90, archiviert: false }],
  trainings: [{ id: 't1', zyklus: 'z1', woche: 1, name: 'Oben', datum: '', erledigt: false, automatisch: false, bemerkung: '', uebungen: [
    { id: 'e1', uebung: 'u1', benchmark: true, bemerkung: 'Griff eng', saetze: [{ id: 's1', wdh: 6, kg: 72.5, rpe: 8.5 }, { id: 's2', wdh: null, kg: null, rpe: null }] },
  ] }],
});

test('Stand und Tabellenzeilen lassen sich verlustfrei ineinander übersetzen', () => {
  assert.deepEqual(ausZeilen(alsZeilen(beispiel())), beispiel());
});

test('Ein Zyklus ohne Beschreibung bleibt beim Laden und Speichern unverändert', async () => {
  const stand = beispiel();
  stand.zyklen[0].beschreibung = '';
  const zeilen = alsZeilen(stand);
  assert.equal(zeilen.kraft_zyklen[0].beschreibung, null);
  const db = ersatz(zeilen), sp = new Speicher(db), geladen = await sp.lade();
  assert.equal(geladen.zyklen[0].beschreibung, '');
  await sp.sichere(() => geladen);
  assert.deepEqual(db.aufrufe, []);
});

test('Reihenfolge der Sätze kommt aus der Nummer, nicht aus der Reihenfolge der Zeilen', () => {
  const zeilen = alsZeilen(beispiel());
  zeilen.kraft_saetze.reverse();
  assert.deepEqual(ausZeilen(zeilen), beispiel());
});

test('Gespeichert wird nur, was sich geändert hat', async () => {
  const db = ersatz(alsZeilen(beispiel())), sp = new Speicher(db), stand = await sp.lade();
  assert.equal(await sp.sichere(() => stand), true);
  assert.deepEqual(db.aufrufe, []);
  stand.trainings[0].uebungen[0].saetze[1].wdh = 5;
  await sp.sichere(() => stand);
  assert.deepEqual(db.aufrufe, [['schreiben', 'kraft_saetze', 1]]);
  assert.equal(db.tabellen.kraft_saetze[1].wiederholungen, 5);
});

test('Laden holt auch mehr als 1000 Zeilen', async () => {
  const stand = beispiel();
  stand.trainings[0].uebungen[0].saetze = Array.from({ length: 2001 }, (_, i) => ({ id: `s${i}`, wdh: i, kg: null, rpe: null }));
  const geladen = await new Speicher(ersatz(alsZeilen(stand))).lade();
  assert.equal(geladen.trainings[0].uebungen[0].saetze.length, 2001);
});

test('Nach einem Fehler bleibt das Offene offen und kommt beim nächsten Mal an', async () => {
  const meldungen = [], db = ersatz(alsZeilen(beispiel())), sp = new Speicher(db, (z) => meldungen.push(z)), stand = await sp.lade();
  stand.trainings[0].name = 'Neu';
  stand.trainings[0].uebungen[0].saetze.pop();
  db.stoerung = (tabelle) => tabelle === 'kraft_trainings';
  assert.equal(await sp.sichere(() => stand), false);
  assert.equal(meldungen.at(-1), 'fehler');
  assert.deepEqual(sp.aenderungen(stand).map((a) => a.tabelle), ['kraft_trainings']);
  db.stoerung = null;
  assert.equal(await sp.sichere(() => stand), true);
  assert.equal(db.tabellen.kraft_trainings[0].name, 'Neu');
  assert.deepEqual(sp.aenderungen(stand), []);
});

test('Eingaben während des Speicherns gehen nicht verloren', async () => {
  const db = ersatz(alsZeilen(beispiel())), sp = new Speicher(db), stand = await sp.lade();
  stand.trainings[0].name = 'Eins';
  const lauf = sp.sichere(() => stand);
  stand.trainings[0].name = 'Zwei';
  await Promise.all([lauf, sp.sichere(() => stand)]);
  assert.equal(db.tabellen.kraft_trainings[0].name, 'Zwei');
});
