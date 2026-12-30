// Rechnet mit Zyklen, Wochen und Sätzen. Kennt weder Bildschirm noch Datenbank.
//
// stand = {
//   uebungen:  [{id, name, gruppe, eigene}],
//   zyklen:    [{id, name, beschreibung, beginn, wochen, proWoche, deload, deloadSaetze, deloadGewicht, archiviert}],
//   trainings: [{id, zyklus, woche, name, datum, erledigt, automatisch, bemerkung,
//                uebungen: [{id, uebung, benchmark, bemerkung, saetze: [{id, wdh, kg, rpe}]}]}],
// }
// Ein leerer Wert in einem Satz ist null, ein fehlendes Datum ''.

export const SAETZE_ZU_BEGINN = 4;
export const neueId = () => crypto.randomUUID();

// --- Datum, immer als Text JJJJ-MM-TT in Ortszeit
const alsDatum = (text) => new Date(text + 'T12:00');
const zweistellig = (zahl) => String(zahl).padStart(2, '0');
export const alsText = (d) => `${d.getFullYear()}-${zweistellig(d.getMonth() + 1)}-${zweistellig(d.getDate())}`;
export const heute = () => alsText(new Date());
export function plusTage(text, tage) {
  const d = alsDatum(text);
  d.setDate(d.getDate() + tage);
  return alsText(d);
}
export const tageZwischen = (von, bis) => Math.round((alsDatum(bis) - alsDatum(von)) / 864e5);

// --- Wochen eines Zyklus. Woche 0 gibt es nur mit Deload.
export const ersteWoche = (z) => (z.deload ? 0 : 1);
export const istDeload = (z, woche) => z.deload && woche === 0;
export const wochenBeginn = (z, woche) => plusTage(z.beginn, 7 * (woche - ersteWoche(z)));
export const zyklusEnde = (z) => plusTage(wochenBeginn(z, z.wochen), 6);
export function aktuelleWoche(z, tag = heute()) {
  const woche = Math.floor(tageZwischen(z.beginn, tag) / 7) + ersteWoche(z);
  return Math.max(ersteWoche(z), Math.min(z.wochen, woche));
}
export const nachBeginn = (stand) => [...stand.zyklen].sort((a, b) => (a.beginn < b.beginn ? -1 : 1));
export const trainingsIn = (stand, z, woche) =>
  stand.trainings
    .filter((t) => t.zyklus === z.id && t.woche === woche)
    .sort((a, b) => ((a.datum || '9') < (b.datum || '9') ? -1 : 1));

// Alle normalen Wochen vor dieser, die neueste zuerst. Der Deload zählt nicht als Vergleich.
function wochenDavor(stand, zyklus, woche) {
  const ergebnis = [];
  for (const z of nachBeginn(stand).reverse()) {
    if (z.beginn > zyklus.beginn) continue;
    for (let w = z.id === zyklus.id ? woche - 1 : z.wochen; w >= 1; w--) ergebnis.push({ zyklus: z, woche: w });
  }
  return ergebnis;
}
// Die letzte normale Woche davor, in der Trainings stehen
export const quelleFuer = (stand, zyklus, woche) =>
  wochenDavor(stand, zyklus, woche).find((q) => trainingsIn(stand, q.zyklus, q.woche).length);

const gemacht = (saetze) => saetze.filter((s) => s.wdh != null);
// Wie weit ist das Training? Ein Satz zählt, sobald Wiederholungen eingetragen sind.
export function fortschritt(training) {
  const saetze = training.uebungen.flatMap((u) => u.saetze);
  return { fertig: saetze.filter((s) => s.wdh != null).length, gesamt: saetze.length };
}

// Welche Übungen eines Trainings zugeklappt sind: beim Öffnen und bei „Alle zuklappen“ alle
export const klappen = (training, zu) => Object.fromEntries(training.uebungen.map((u) => [u.id, zu]));

export const summe = (saetze) => saetze.reduce((n, s) => n + (s.wdh ?? 0), 0);

const tagName = (training) => training.name.trim().toLowerCase();
const gleicherTag = (training) => (t) => tagName(t) === tagName(training);
// Die letzten Werte dieser Übung vor diesem Training. Verglichen wird nur mit gleichnamigen Trainings.
export function letzteWerte(stand, training, uebung, passt = gleicherTag(training)) {
  const zyklus = stand.zyklen.find((z) => z.id === training.zyklus);
  for (const q of wochenDavor(stand, zyklus, training.woche)) {
    const treffer = trainingsIn(stand, q.zyklus, q.woche)
      .filter(passt)
      .map((t) => t.uebungen.find((u) => u.uebung === uebung && gemacht(u.saetze).length))
      .filter(Boolean);
    if (treffer.length) return { ...q, saetze: gemacht(treffer.at(-1).saetze), bemerkung: treffer.at(-1).bemerkung };
  }
  return null;
}
const gewichtAusVorwoche = (letzte, i) => (letzte?.saetze[i] ?? letzte?.saetze.at(-1))?.kg ?? null;

// Sätze, deren Gewicht nicht zur Vorwoche passt. Ohne Gewicht eingetragen zählt als 0.
export function abweichungen(letzte, saetze) {
  if (!letzte) return [];
  return saetze
    .map((s, i) => ({ satz: i, kg: s.kg, vorher: gewichtAusVorwoche(letzte, i) ?? 0 }))
    .filter((x) => x.kg != null && x.kg !== x.vorher);
}

// Ein neues Gewicht gilt auch für die folgenden Sätze, die noch leer sind und das alte haben. Gibt sie zurück.
export function uebernimmGewicht(saetze, ab, alt) {
  const { kg } = saetze[ab];
  if (kg == null || kg === alt) return [];
  const folgende = saetze.slice(ab + 1).filter((s) => s.wdh == null && s.kg === alt);
  for (const s of folgende) s.kg = kg;
  return folgende;
}

// --- Benchmark eines Zyklus: höchstes Gewicht, dann die meisten Wiederholungen damit, dann insgesamt
function leistung(saetze) {
  const kg = Math.max(...saetze.map((s) => s.kg ?? 0));
  return [kg, summe(saetze.filter((s) => (s.kg ?? 0) === kg)), summe(saetze)];
}
function istBesser(a, b) {
  const x = leistung(a.saetze), y = leistung(b.saetze), i = x.findIndex((wert, k) => wert !== y[k]);
  return i >= 0 && x[i] > y[i];
}
// Bester Wert am gleichen Trainingstag: in diesem Zyklus vor dieser Woche und im letzten Zyklus, in dem die Übung Benchmark war
export function benchmarks(stand, training, uebung) {
  const zyklus = stand.zyklen.find((z) => z.id === training.zyklus);
  const alle = wochenDavor(stand, zyklus, training.woche).flatMap((q) =>
    trainingsIn(stand, q.zyklus, q.woche).filter(gleicherTag(training)).flatMap((t) =>
      t.uebungen
        .filter((u) => u.uebung === uebung && u.benchmark && gemacht(u.saetze).length)
        .map((u) => ({ ...q, saetze: gemacht(u.saetze) }))));
  const bester = (z) => alle.filter((x) => x.zyklus === z).reduce((a, b) => (a && !istBesser(b, a) ? a : b), null);
  return { letzter: bester(alle.find((x) => x.zyklus !== zyklus)?.zyklus), dieser: bester(zyklus) };
}

// --- Wochen kopieren
const auf2_5 = (kg) => Math.round(kg / 2.5) * 2.5;

function kopie(stand, zyklus, woche) {
  const quelle = quelleFuer(stand, zyklus, woche);
  if (!quelle) return [];
  const deload = istDeload(zyklus, woche);
  const versatz = tageZwischen(wochenBeginn(quelle.zyklus, quelle.woche), wochenBeginn(zyklus, woche));
  return trainingsIn(stand, quelle.zyklus, quelle.woche).map((t) => ({
    id: neueId(),
    zyklus: zyklus.id,
    woche,
    name: t.name,
    datum: t.datum ? plusTage(t.datum, versatz) : '',
    erledigt: false,
    automatisch: deload,
    bemerkung: '',
    uebungen: t.uebungen.map((u) => {
      const anzahl = deload ? Math.max(1, Math.round((u.saetze.length * zyklus.deloadSaetze) / 100)) : u.saetze.length;
      return {
        id: neueId(),
        uebung: u.uebung,
        benchmark: u.benchmark,
        bemerkung: '',
        saetze: u.saetze.slice(0, anzahl).map((s) => ({
          id: neueId(),
          wdh: null,
          kg: deload && s.kg ? auf2_5((s.kg * zyklus.deloadGewicht) / 100) : s.kg,
          rpe: null,
        })),
      };
    }),
  }));
}
export const kopiereWoche = (stand, zyklus, woche) => stand.trainings.push(...kopie(stand, zyklus, woche));

const ohneId = (trainings) => JSON.stringify(trainings, (name, wert) => (name === 'id' ? undefined : wert));

// Der Deload rechnet sich aus dem Zyklus davor, bis jemand etwas darin ändert.
export function erneuereDeload(stand, zyklus) {
  if (!zyklus.deload) return;
  const alt = trainingsIn(stand, zyklus, 0);
  if (!alt.length || !alt.every((t) => t.automatisch)) return;
  const neu = kopie(stand, zyklus, 0);
  if (!neu.length || ohneId(neu) === ohneId(alt)) return;
  stand.trainings = stand.trainings.filter((t) => !alt.includes(t));
  stand.trainings.push(...neu);
}
export function vonHandGeaendert(stand, training) {
  for (const t of stand.trainings) if (t.zyklus === training.zyklus && t.woche === training.woche) t.automatisch = false;
}

// --- Übungen im Training
// Das Startgewicht ist nur ein Vorschlag, deshalb hilft notfalls auch ein anderer Trainingstag.
const startWerte = (stand, training, uebung) =>
  letzteWerte(stand, training, uebung) ?? letzteWerte(stand, training, uebung, () => true);
export function fuegeUebungHinzu(stand, training, uebung) {
  const letzte = startWerte(stand, training, uebung);
  const saetze = Array.from({ length: SAETZE_ZU_BEGINN }, (_, i) => ({
    id: neueId(), wdh: null, kg: gewichtAusVorwoche(letzte, i), rpe: null,
  }));
  const neu = { id: neueId(), uebung, benchmark: false, bemerkung: '', saetze };
  training.uebungen.push(neu);
  return neu;
}
// Schon eingetragene Wiederholungen bleiben stehen, sonst kommt das Gewicht der neuen Übung.
export function tauscheUebung(stand, training, eintrag, uebung) {
  eintrag.uebung = uebung;
  if (gemacht(eintrag.saetze).length) return;
  const letzte = startWerte(stand, training, uebung);
  eintrag.saetze.forEach((s, i) => (s.kg = gewichtAusVorwoche(letzte, i)));
}

// --- Zyklus anlegen (id fehlt) oder ändern. Gibt {fehler} oder {zyklus, verschoben} zurück.
export function speichereZyklus(stand, id, werte) {
  const alt = stand.zyklen.find((z) => z.id === id);
  if (!werte.name) return { fehler: 'Bitte gib dem Zyklus einen Namen.' };
  if (!werte.beginn) return { fehler: 'Bitte wähl ein Datum für den Beginn.' };
  if (alt) {
    const letzte = Math.max(0, ...stand.trainings.filter((t) => t.zyklus === id).map((t) => t.woche));
    if (letzte > werte.wochen)
      return { fehler: `In Woche ${letzte} stehen schon Trainings. Lösch sie zuerst oder lass den Zyklus so lang.` };
    if (alt.deload && !werte.deload && trainingsIn(stand, alt, 0).length)
      return { fehler: 'Im Deload stehen schon Trainings. Lösch sie zuerst.' };
  }
  const neu = { ...(alt ?? { id: neueId(), archiviert: false }), ...werte };
  const altesEnde = alt && zyklusEnde(alt);
  const spaetere = alt ? stand.zyklen.filter((z) => z !== alt && z.beginn > altesEnde) : [];
  const ende = zyklusEnde(neu);
  if (stand.zyklen.some((z) => z !== alt && !spaetere.includes(z) && neu.beginn <= zyklusEnde(z) && ende >= z.beginn))
    return { fehler: 'In dieser Zeit läuft schon ein anderer Zyklus.' };

  const verschiebe = (zyklus, tage) => {
    for (const t of stand.trainings)
      if (t.zyklus === zyklus.id && !t.erledigt && t.datum) t.datum = plusTage(t.datum, tage);
  };
  if (!alt) {
    stand.zyklen.push(neu);
    if (neu.deload) kopiereWoche(stand, neu, 0);
    return { zyklus: neu, verschoben: false };
  }
  const alterBeginn = wochenBeginn(alt, 1);
  const deloadIstNeu = neu.deload && !alt.deload;
  Object.assign(alt, neu);
  verschiebe(alt, tageZwischen(alterBeginn, wochenBeginn(alt, 1)));
  if (deloadIstNeu) kopiereWoche(stand, alt, 0);
  const versatz = tageZwischen(altesEnde, ende);
  for (const z of spaetere) {
    z.beginn = plusTage(z.beginn, versatz);
    verschiebe(z, versatz);
  }
  return { zyklus: alt, verschoben: versatz !== 0 && spaetere.length > 0 };
}

// --- Eingaben lesen: Zahl, null für leer oder undefined für ungültig
const GRENZEN = { wdh: [0, 1000], kg: [0, 2000], rpe: [1, 10], lb: [67, 440], koerper: [30, 200] };
export function liesZahl(feld, text) {
  const roh = text.trim().replace(',', '.');
  if (roh === '') return null;
  const zahl = /^\d+(\.\d*)?$/.test(roh) ? Number(roh) : NaN;
  const [von, bis] = GRENZEN[feld];
  const stellen = { wdh: 1, kg: 100, rpe: 10, lb: 10, koerper: 10 }[feld];
  const passt = zahl >= von && zahl <= bis && Math.abs(zahl * stellen - Math.round(zahl * stellen)) < 1e-6;
  return passt ? zahl : undefined;
}
