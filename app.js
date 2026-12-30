// Bildschirm und Bedienung. Jede Ansicht ist eine Funktion, die HTML liefert. Knöpfe tragen data-tu="Name der Aktion".
import * as L from './logik.js';
import { Speicher } from './speicher.js';
import * as G from './gewicht.js';
import { ADRESSE, SCHLUESSEL } from './einstellungen.js';

const GRUPPEN = ['Brust', 'Rücken', 'Beine', 'Schultern', 'Arme', 'Rumpf'];
const FELDER = { wdh: 'Wiederholungen', kg: 'Kilogramm', rpe: 'RPE' };

const db = window.supabase.createClient(ADRESSE, SCHLUESSEL);
const speicher = new Speicher(db, zeigeSpeichern);
let stand = null;
// Wo ich gerade bin und was aufgeklappt ist
let ort = { ansicht: 'zyklen' };
let suche = '', gruppe = '';
let zuletztGeladen = 0;
// Seite Gewicht: gewählter Tag, Eingabe, vorhandener Wert des Tages und die letzten Wochen
let waage = null;
// Einheit der Waage, auf diesem Handy gemerkt: 'lb', 'kg' oder null, solange niemand gewählt hat
const EINHEIT = 'kraft-einheit';
let einheit = null;
try { einheit = localStorage.getItem(EINHEIT); } catch { /* dann fragt die Seite */ }
// So viele Wochen standen zuletzt da: So viel Platz hält die Tabelle beim Laden frei.
const WOCHENZAHL = 'kraft-wochenzahl';
let wochenzahl = G.WOCHEN;
try { wochenzahl = +(localStorage.getItem(WOCHENZAHL) ?? G.WOCHEN); } catch { /* nur Bequemlichkeit */ }

// --- Kleine Helfer
const $ = (auswahl) => document.querySelector(auswahl);
const h = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`);
const komma = (zahl) => String(zahl).replace('.', ',');
const datum = (text, form = { weekday: 'short', day: '2-digit', month: '2-digit' }) =>
  text ? new Date(text + 'T12:00').toLocaleDateString('de-DE', form) : 'ohne Datum';
const KURZ = { day: '2-digit', month: '2-digit' };
const zyklus = (id = ort.zyklus) => stand.zyklen.find((z) => z.id === id);
const training = (id = ort.training) => stand.trainings.find((t) => t.id === id);
const uebung = (id) => stand.uebungen.find((u) => u.id === id);
const eintragVon = (element) => training()?.uebungen.find((u) => u.id === element.closest('.ex')?.dataset.id);
const wochenName = (z, w) => (L.istDeload(z, w) ? 'Woche 0, Deload' : `Woche ${w}`);
function gewichte(saetze) {
  const werte = [...new Set(saetze.map((s) => s.kg).filter((kg) => kg != null))];
  if (!werte.length || (werte.length === 1 && !werte[0])) return 'ohne Zusatzgewicht';
  if (werte.length > 2) return `${komma(Math.min(...werte))} bis ${komma(Math.max(...werte))} kg`;
  return `${werte.map(komma).join(' und ')} kg`;
}
const lageText = (t) => datum(t.datum) + (t.erledigt ? ', erledigt' : '');

const HAKEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5L20 7"/></svg>';
const PFEIL = '<svg class="pfeil" width="12" height="18" viewBox="0 0 12 18" aria-hidden="true"><path d="M2 2l7 7-7 7"/></svg>';
const LINKS = '<svg width="12" height="18" viewBox="0 0 12 18" fill="none" stroke="currentColor" stroke-width="3" style="flex:none" aria-hidden="true"><path d="M10 2L3 9l7 7"/></svg>';
const PUNKTE = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
// Einstellungen liegen immer hinter drei Punkten.
const punkte = (tu, name, offen, id = '') => `<button class="punkte" data-tu="${tu}" data-id="${id}" ${offen == null ? '' : `aria-expanded="${offen}"`} aria-label="Einstellungen zu ${h(name)}">${PUNKTE}</button>`;
const punkt = (an) => `<span class="punkt ${an ? 'an' : ''}">${an ? HAKEN : ''}</span>`;
const FEEDBACK = '<button data-tu="oeffneFeedback">Feedback</button>';
const KOPFKNOEPFE = `<span><button data-tu="oeffneGewicht">Gewicht</button> ${FEEDBACK}</span>`;
const oben = (knopf) => `<div class="reihe oben">${knopf}${FEEDBACK}</div>`;
const zurueck = (ansicht, text) => oben(`<button class="zurueck" data-tu="gehe" data-ziel="${ansicht}">${LINKS}${h(text)}</button>`);
const seite = (kopf, inhalt) => `<header><div class="w">${kopf}</div></header><main class="w">${inhalt}</main>`;

// Steht da, solange die Daten laden: Kopf und Umrisse der Ansicht, die gleich kommt, in derselben Höhe
function platzhalter(ansicht) {
  const zurueck = oben('<span class="grau knopf"></span>');
  const kopf = {
    zyklus: `${zurueck}<div class="reihe"><h1 class="klein">&nbsp;</h1><span class="grau knopf punkte"></span></div><p>&nbsp;</p><div class="wochen">${'<span class="grau"></span>'.repeat(5)}</div>`,
    training: `${zurueck}<div class="reihe"><div><h1>&nbsp;</h1><p>&nbsp;</p></div><span class="grau knopf punkte"></span></div>`,
    uebungen: `${zurueck}<h1>&nbsp;</h1><p>&nbsp;</p>`,
  }[ansicht] ?? `<div class="reihe"><h1>Zyklen</h1>${KOPFKNOEPFE}</div>`;
  return `<header inert><div class="w">${kopf}</div></header><main class="w" role="status" aria-label="Lädt">${'<div class="grau karte"></div>'.repeat(3)}</main>`;
}

// Der Knopf sagt, was er gerade tut. Danach steht wieder sein eigener Text da.
async function mitStand(knopf, arbeit, tu) {
  const text = knopf.textContent;
  knopf.disabled = true;
  knopf.setAttribute('aria-busy', 'true');
  knopf.innerHTML = `<i class="kreis"></i>${arbeit}`;
  try { return await tu(); } finally {
    knopf.disabled = false;
    knopf.removeAttribute('aria-busy');
    knopf.textContent = text;
  }
}

// --- Ansichten
const ANSICHTEN = {
  anmelden: () => seite('<h1>Kraft</h1><p>Bitte melde dich an</p>', `<form id="anmeldung">
    <label>E-Mail<input id="a-mail" type="email" autocomplete="username" required></label>
    <label>Passwort<input id="a-passwort" type="password" autocomplete="current-password" required></label>
    <p id="formfehler" class="rot" role="alert"></p><button class="haupt breit">Anmelden</button></form>`),

  zyklen() {
    const archiv = !!ort.archiv;
    const imArchiv = stand.zyklen.filter((z) => z.archiviert).length;
    const karten = L.nachBeginn(stand).reverse().filter((z) => z.archiviert === archiv).map((z) => {
      const heute = L.heute(), ende = L.zyklusEnde(z);
      const lage = heute > ende ? 'beendet' : heute < z.beginn ? 'geplant' : 'läuft';
      const erledigt = stand.trainings.filter((t) => t.zyklus === z.id && t.erledigt).length;
      return `<section class="zyklus" data-id="${z.id}"><button class="zeile" data-tu="oeffneZyklus" data-id="${z.id}">
        ${punkt(lage === 'beendet')}<span><b>${h(z.name)}</b><span class="s">${datum(z.beginn, KURZ)} bis ${datum(ende, KURZ)},
        ${z.wochen} ${z.wochen === 1 ? 'Woche' : 'Wochen'}${z.deload ? ' plus Deload' : ''}, ${z.proWoche}× pro Woche<br>${lage}, ${erledigt} ${erledigt === 1 ? 'Training' : 'Trainings'} erledigt</span></span>${PFEIL}</button>
        ${punkte('menue', z.name, ort.menue === z.id, z.id)}${ort.menue === z.id ? `<div class="menue"><button data-tu="bearbeiteZyklus" data-id="${z.id}">Bearbeiten</button><button data-tu="archiviere" data-id="${z.id}">${z.archiviert ? 'Zurückholen' : 'Archivieren'}</button></div>` : ''}</section>`;
    }).join('');
    const leer = `<div class="leer"><h2>${archiv ? 'Das Archiv ist leer' : 'Noch kein Zyklus'}</h2>${archiv ? '' : '<p class="s">Leg deinen ersten Trainingszyklus an.</p>'}</div>`;
    return seite(
      (archiv ? oben(`<button class="zurueck" data-tu="archiv">${LINKS}Zyklen</button>`) : '') + `<div class="reihe"><h1>${archiv ? 'Archiv' : 'Zyklen'}</h1>${archiv ? '' : KOPFKNOEPFE}</div>`,
      (karten || leer) + (archiv ? '' : `<button class="haupt breit" data-tu="neuerZyklus">Neuer Zyklus</button>
        ${imArchiv ? `<button class="breit" data-tu="archiv">Archiv öffnen (${imArchiv})</button>` : ''}
        <div class="zwei"><button class="breit" data-tu="oeffnePasswort">Passwort ändern</button><button class="breit" data-tu="abmelden">Abmelden</button></div>`));
  },

  zyklus() {
    const z = zyklus();
    L.erneuereDeload(stand, z);
    const w = (ort.woche = Math.max(L.ersteWoche(z), Math.min(z.wochen, ort.woche)));
    const liste = L.trainingsIn(stand, z, w);
    const quelle = L.quelleFuer(stand, z, w);
    const deload = L.istDeload(z, w);
    const naechste = w < z.wochen ? w + 1 : null;
    const quellenName = quelle && h((quelle.zyklus === z ? '' : quelle.zyklus.name + ', ') + wochenName(quelle.zyklus, quelle.woche));
    let wochen = '';
    for (let i = L.ersteWoche(z); i <= z.wochen; i++) {
      const t = L.trainingsIn(stand, z, i);
      wochen += `<button data-tu="woche" data-woche="${i}" aria-current="${i === w}">${i}<small>${L.istDeload(z, i) ? 'Deload' : t.length ? `${t.filter((x) => x.erledigt).length} / ${t.length}` : 'leer'}</small></button>`;
    }
    const berechnet = deload && quelle && liste.length && liste.every((t) => t.automatisch);
    return seite(`${zurueck('zyklen', z.archiviert ? 'Archiv' : 'Zyklen')}<div class="reihe"><h1 class="klein">${h(z.name)}</h1>${punkte('bearbeiteZyklus', z.name, null, z.id)}</div>
      <p>${wochenName(z, w)}, ${datum(L.wochenBeginn(z, w))} bis ${datum(L.plusTage(L.wochenBeginn(z, w), 6))}</p><div class="wochen">${wochen}</div>`,
      (liste.map((t) => `<button class="zeile" data-tu="oeffneTraining" data-id="${t.id}">${punkt(t.erledigt)}<span><b>${h(t.name)}</b>${t.uebungen.length ? '' : '<span class="s">noch keine Übungen</span>'}</span><span class="s">${datum(t.datum)}</span>${PFEIL}</button>`).join('')
        || `<div class="leer"><h2>Noch kein Training in dieser Woche</h2><p class="s">${quelle ? 'Übernimm eine frühere Woche oder leg ein neues an.' : 'Leg das erste an.'}</p></div>`)
      + (!liste.length && quelle ? `<button class="haupt breit" data-tu="kopiere" data-woche="${w}">${quellenName} übernehmen${deload ? ' und reduzieren' : ''}</button>` : '')
      + `<button class="breit ${liste.length || quelle ? '' : 'haupt'}" data-tu="neuesTraining">Training hinzufügen</button>`
      + (liste.length && naechste && !deload && !L.trainingsIn(stand, z, naechste).length ? `<button class="haupt breit" data-tu="kopiere" data-woche="${naechste}">In Woche ${naechste} kopieren</button>` : '')
      + `<p class="s abstand">${liste.filter((t) => t.erledigt).length} von ${z.proWoche} geplanten Trainings erledigt.${deload ? ` Deload: ${z.deloadSaetze} % der Sätze, ${z.deloadGewicht} % des Gewichts${berechnet ? `, berechnet aus ${quellenName}` : ''}.` : ''}</p>`);
  },

  training() {
    const t = training(), z = zyklus(t.zyklus);
    const alleZu = t.uebungen.every((u) => ort.zu?.[u.id]), leer = !t.uebungen.length;
    const abschliessen = (klasse) => `<button class="${klasse}" data-tu="schliesseAb">${t.erledigt ? 'Wieder öffnen' : 'Training abschließen'}</button>`;
    const uebungen = t.uebungen.map((u) => {
      const letzte = L.letzteWerte(stand, t, u.uebung);
      const name = h(uebung(u.uebung)?.name), zu = !!ort.zu?.[u.id], menue = ort.menue === u.id;
      const fertig = u.saetze.filter((s) => s.wdh != null).length;
      const anders = L.abweichungen(letzte, u.saetze);
      return `<section class="ex ${zu ? 'zu' : ''}" data-id="${u.id}">
        <div class="kopf"><button class="titel" data-tu="klappe" aria-expanded="${!zu}">${PFEIL}<span><h2>${name}</h2><span class="s ${istFertig(u) ? 'fertig' : ''}" data-fertig>${fertigText(u)}</span></span></button>${punkte('uebungMenue', uebung(u.uebung)?.name, menue)}</div>
        ${menue ? `<section class="einstellungen" aria-label="Einstellungen zu ${name}"><div class="zwei"><button class="benchmark" data-tu="benchmark" aria-pressed="${u.benchmark}"><i></i>Benchmark</button><button data-tu="tausche">Übung tauschen</button></div>
        <button class="breit gefahr" data-tu="entferneUebung">Entfernen</button></section>` : ''}
        <div class="inhalt" ${zu ? 'hidden' : ''}>
        <div class="anders" data-anders role="status">${andersText(t, anders)}</div>
        <div data-vergleich>${vergleich(t, u, letzte, anders)}</div>
        <div class="saetze"><small></small><small>Wdh.</small><small>kg</small><small>RPE</small><small></small>
        ${u.saetze.map((s, j) => `<span class="nr">${j + 1}</span>${Object.entries(FELDER).map(([feld, lang]) =>
          `<input id="${s.id}-${feld}" data-satz="${j}" data-feld="${feld}" inputmode="${feld === 'wdh' ? 'numeric' : 'decimal'}" enterkeyhint="next" autocomplete="off" aria-label="Satz ${j + 1}, ${lang}" value="${s[feld] == null ? '' : komma(s[feld])}">`).join('')}<button data-tu="entferneSatz" data-satz="${j}" aria-label="Satz ${j + 1} entfernen">×</button>`).join('')}</div>
        <p class="s rot" data-ungueltig role="alert" hidden></p>
        <div class="fuss"><button data-tu="neuerSatz">Satz hinzufügen</button><span class="s" data-summe>${summenText(u, letzte, anders)}</span></div>
        <label class="notiz">Bemerkung<textarea id="${u.id}-notiz" rows="1" data-notiz aria-label="Bemerkung zu ${name}">${h(u.bemerkung)}</textarea></label>
        <div data-davor>${bemerkungDavor(t, letzte)}</div></div></section>`;
    }).join('');
    return seite(`${zurueck('zyklus', `${z.name}, ${wochenName(z, t.woche)}`)}<div class="reihe"><div><h1 id="t-titel">${h(t.name)}</h1><p id="t-lage">${lageText(t)}</p></div>${punkte('menue', t.name, ort.menue === t.id, t.id)}</div>`,
      `${ort.menue === t.id ? `<section class="einstellungen" aria-label="Einstellungen"><div class="zwei"><label>Name<input id="t-name" data-training="name" value="${h(t.name)}"></label><label>Datum<input id="t-datum" type="date" data-training="datum" value="${h(t.datum)}"></label></div>
      <button class="breit gefahr" data-tu="loescheTraining">Training löschen</button></section>` : ''}
      ${t.uebungen.length > 1 ? `<div class="fuss oben"><span class="s">Übung gedrückt halten und ziehen, um sie zu verschieben</span><button data-tu="alleKlappen">${alleZu ? 'Alle aufklappen' : 'Alle zuklappen'}</button></div>` : ''}
      <div id="uebungen">${uebungen}</div>
      ${leer ? '<div class="leer"><h2>Noch keine Übungen</h2><p class="s">Füg unten deine erste Übung hinzu. Danach trägst du hier deine Sätze ein.</p></div>' : '<button class="breit" data-tu="waehleUebung">Übung hinzufügen</button>'}
      <label>Bemerkung zum Training<textarea id="t-bemerkung" data-training="bemerkung" rows="2">${h(t.bemerkung)}</textarea></label>
      ${leer ? abschliessen('breit') : ''}`)
      + `<div class="leiste"><div class="w">${leer ? '<button class="haupt" data-tu="waehleUebung">Übung hinzufügen</button>'
        : `<span id="t-fortschritt">${fortschrittText(t)}</span>${abschliessen(t.erledigt ? '' : 'haupt')}`}</div></div>`;
  },

  formular() {
    const f = ort.formular;
    return seite(`${zurueck(f.id && f.von === 'zyklus' ? 'zyklus' : 'zyklen', 'Abbrechen')}<h1>${f.id ? 'Zyklus bearbeiten' : 'Neuer Zyklus'}</h1>`, `<form id="zyklusform">
      <label>Name<input id="z-name" required value="${h(f.name)}"></label>
      <label>Beschreibung<textarea id="z-beschreibung" rows="3">${h(f.beschreibung)}</textarea></label>
      <label>Beginn<input id="z-beginn" type="date" required value="${f.beginn}"></label>
      <div class="zwei"><label>Wochen ohne Deload<input id="z-wochen" type="number" min="1" max="30" required value="${f.wochen}"></label><label>Trainings pro Woche<input id="z-proWoche" type="number" min="1" max="14" required value="${f.proWoche}"></label></div>
      <label class="wahl"><input id="z-deload" type="checkbox" ${f.deload ? 'checked' : ''}>Mit Deload als Woche 0 beginnen</label>
      <div class="zwei" id="deloadwerte" ${f.deload ? '' : 'hidden'}><label>Sätze im Deload, %<input id="z-deloadSaetze" type="number" min="10" max="100" required value="${f.deloadSaetze}"></label><label>Gewicht im Deload, %<input id="z-deloadGewicht" type="number" min="10" max="100" required value="${f.deloadGewicht}"></label></div>
      <p class="s abstand">Eine Woche zählt ab dem Tag, an dem der Zyklus beginnt. Der Deload füllt sich aus dem Zyklus, der nach Datum davor liegt.</p>
      <p id="formfehler" class="rot" role="alert"></p><button class="haupt breit">Speichern</button></form>`);
  },

  passwort: () => seite(`${zurueck('zyklen', 'Abbrechen')}<h1>Passwort ändern</h1>`, `<form id="passwortform">
      <label>Bisheriges Passwort<input id="p-alt" type="password" autocomplete="current-password" required></label>
      <label>Neues Passwort, mindestens 8 Zeichen<input id="p-neu" type="password" autocomplete="new-password" minlength="8" required></label>
      <label>Neues Passwort wiederholen<input id="p-nochmal" type="password" autocomplete="new-password" required></label>
      <p id="formfehler" class="rot" role="alert"></p><button class="haupt breit">Passwort ändern</button></form>`),

  gewicht: () => seite(`${zurueck('zyklen', 'Zyklen')}<h1>Gewicht</h1>`, !einheit ? `<h2>Was zeigt deine Waage?</h2>
      <p class="s">Die App merkt sich das auf diesem Handy.</p>${einheitWahl()}` : `<form id="gewichtform">
      <div class="menue">${[['Heute', L.heute()], ['Gestern', L.plusTage(L.heute(), -1)]].map(([name, tag]) => `<button type="button" data-tu="waageTag" data-datum="${tag}" aria-pressed="${waage.datum === tag}">${name}</button>`).join('')}</div>
      <div class="zwei"><label>Datum<input id="g-datum" type="date" required max="${L.heute()}" value="${waage.datum}"></label>
      <label>${G.EINHEITEN[einheit].name} (${einheit})<input id="g-wert" inputmode="decimal" autocomplete="off" value="${h(waage.text)}"></label></div>
      <p id="g-vorhanden" class="s abstand">${vorhanden()}</p>
      <p id="formfehler" class="rot" role="alert"></p><button id="g-speichern" class="haupt breit">Für ${datum(waage.datum)} speichern</button></form>
      <h2 class="abstand">Letzte Wochen</h2><div id="g-wochen">${wochenTabelle()}</div>
      <h2 class="abstand">Einheit der Waage</h2>${einheitWahl()}`),

  uebungen() {
    const imTraining = !!ort.training;
    return seite(`${imTraining ? zurueck('training', 'Zurück zum Training') : oben('<span></span>')}<h1>${imTraining ? (ort.tausch ? 'Übung tauschen' : 'Übung auswählen') : 'Übungen'}</h1><p>${stand.uebungen.length} Übungen in deiner Liste</p>`,
      `<input id="suche" type="search" placeholder="Suchen oder neue Übung eingeben" aria-label="Übung suchen" value="${h(suche)}">
      <div class="gruppen">${['', ...GRUPPEN].map((g) => `<button data-tu="gruppe" data-gruppe="${g}" aria-pressed="${gruppe === g}">${gruppe === g ? HAKEN : ''}${g || 'Alle'}</button>`).join('')}</div>
      <div id="treffer">${treffer()}</div>`);
  },
};

const istFertig = (u) => u.saetze.length > 0 && u.saetze.every((s) => s.wdh != null);
const fertigText = (u) => {
  const fertig = u.saetze.filter((s) => s.wdh != null).length;
  return istFertig(u) ? `${HAKEN}fertig` : `${fertig} von ${u.saetze.length} Sätzen`;
};
const fortschrittText = (t) => {
  const { fertig, gesamt } = L.fortschritt(t);
  return `<b>${fertig} von ${gesamt}</b> ${gesamt === 1 ? 'Satz' : 'Sätzen'}`;
};
const wocheVon = (t, wert) => `Woche ${wert.woche}${wert.zyklus.id === t.zyklus ? '' : ', ' + h(wert.zyklus.name)}`;
// Im Deload ist weniger Gewicht gewollt, dort gibt es keinen Hinweis.
function andersText(t, anders) {
  if (!anders.length || L.istDeload(zyklus(t.zyklus), t.woche)) return '';
  const gleiche = Map.groupBy(anders, (x) => `${komma(x.kg)} statt ${komma(x.vorher)} kg`);
  return `<b>Anderes Gewicht</b><br>${[...gleiche].map(([text, liste]) => `Satz ${liste.map((x) => x.satz + 1).join(', ')}: ${text}`).join('<br>')}`;
}
// Bei anderem Gewicht sagen die Wiederholungen der Vorwoche nichts aus und fallen weg.
function vergleich(t, u, letzte, anders) {
  if (u.benchmark) {
    const { letzter, dieser } = L.benchmarks(stand, t, u.uebung);
    return `<div class="benchmarks">${[['Letzter Zyklus', letzter], ['Dieser Zyklus', dieser]].map(([name, wert]) => `<div><b>${name}</b>${wert
      ? `<strong>${wert.saetze.map((s) => s.wdh).join(', ')}</strong><span class="s">${new Set(wert.saetze.map((s) => s.kg ?? 0)).size > 1 ? wert.saetze.map((s) => komma(s.kg ?? 0)).join(', ') + ' kg' : gewichte(wert.saetze)}<br>${wocheVon(t, wert)}</span>`
      : '<span class="s">Noch kein Benchmark</span>'}</div>`).join('')}</div>`;
  }
  if (!letzte) return `<div class="vorwoche"><span class="s">Noch keine früheren Werte für „${h(t.name.trim())}“</span></div>`;
  if (anders.length) return `<div class="vorwoche"><span class="s">Zuletzt ${gewichte(letzte.saetze)}<br>${wocheVon(t, letzte)}</span></div>`;
  return `<div class="vorwoche"><span class="s">Zuletzt</span><strong>${L.summe(letzte.saetze)}</strong><span class="s">Wiederholungen gesamt, ${gewichte(letzte.saetze)}<br>${wocheVon(t, letzte)}</span></div>`;
}
const bemerkungDavor = (t, letzte) => (letzte?.bemerkung.trim() ? `<div class="notiz davor">Bemerkung aus ${wocheVon(t, letzte)}<p>${h(letzte.bemerkung.trim())}</p></div>` : '');
function zeigeVergleich(t, u, kasten) {
  const letzte = L.letzteWerte(stand, t, u.uebung), anders = L.abweichungen(letzte, u.saetze);
  kasten.querySelector('[data-anders]').innerHTML = andersText(t, anders);
  kasten.querySelector('[data-vergleich]').innerHTML = vergleich(t, u, letzte, anders);
  kasten.querySelector('[data-summe]').textContent = summenText(u, letzte, anders);
  kasten.querySelector('[data-davor]').innerHTML = bemerkungDavor(t, letzte);
}
function summenText(u, letzte, anders) {
  const heute = L.summe(u.saetze);
  if (!heute) return '';
  if (!letzte || u.benchmark || anders.length) return `Heute ${heute}`;
  const vorher = L.summe(letzte.saetze), mehr = heute - vorher;
  if (u.saetze.some((s) => s.wdh == null)) return `Heute ${heute} von ${vorher}`;
  return `Heute ${heute}, ${mehr > 0 ? `+${mehr} gegenüber` : mehr < 0 ? `−${-mehr} gegenüber` : 'gleich wie'} Woche ${letzte.woche}`;
}
function treffer() {
  const text = suche.trim(), klein = text.toLowerCase();
  const liste = stand.uebungen
    .filter((u) => (!gruppe || u.gruppe === gruppe) && u.name.toLowerCase().includes(klein))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const neu = text && !stand.uebungen.some((u) => u.name.toLowerCase() === klein)
    ? `<div class="neu"><h2>„${h(text)}“ neu anlegen</h2><p class="s">Muskelgruppe wählen:</p><div class="menue">${GRUPPEN.map((g) => `<button data-tu="legeUebungAn" data-gruppe="${g}">${g}</button>`).join('')}</div></div>` : '';
  return neu + liste.map((u) => ort.training
    ? `<button class="zeile" data-tu="nimmUebung" data-id="${u.id}"><span><b>${h(u.name)}</b></span><span class="s">${u.gruppe}</span></button>`
    : `<div class="zeile flach"><span><b>${h(u.name)}</b></span><span class="s">${u.gruppe}${u.eigene ? ', eigene' : ''}</span></div>`).join('');
}

// --- Gewicht
const einheitWahl = () => `<div class="menue">${Object.entries(G.EINHEITEN).map(([kurz, { name }]) => `<button data-tu="waehleEinheit" data-einheit="${kurz}" aria-pressed="${einheit === kurz}">${name} (${kurz})</button>`).join('')}</div>`;
const vorhanden = () => (waage.tag == null ? '' : `Für diesen Tag steht schon ${komma(waage.tag)} ${einheit}. Speichern ersetzt den Wert.`);
function wochenTabelle() {
  const reihen = waage.wochen ?? Array(wochenzahl).fill(null); // null: lädt noch
  const zelle = (wert) => `<td>${wert == null ? '' : komma(wert.toFixed(1))}</td>`;
  const mitZeichen = (zahl) => (zahl == null ? '' : zahl > 0 ? `+${komma(zahl)}` : zahl < 0 ? `−${komma(-zahl)}` : '0');
  return `<table><thead><tr>${['KW', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So', 'Ø kg', '+/−'].map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${reihen.map((w) => !w ? `<tr aria-hidden="true">${'<td><span class="grau">00,0</span></td>'.repeat(10)}</tr>` :
    `<tr><th>${w.kw}</th>${G.tageIn(w, einheit).map(zelle).join('')}${zelle(w.durchschnitt_kg)}<td>${mitZeichen(w.delta_vorwoche)}</td></tr>`).join('')}</tbody></table>
    <p class="s abstand">Tage in ${G.EINHEITEN[einheit].name}, Schnitt und Veränderung in Kilogramm.</p>`;
}
const gewichtFehler = (tat, fehler) => { if (ort.ansicht === 'gewicht') $('#formfehler').textContent = `${tat} hat nicht geklappt: ${fehlerText(fehler.message)}`; };
// Holt, was für den gewählten Tag schon eingetragen ist. Was ich selbst getippt habe, bleibt stehen.
async function ladeTag() {
  const { datum: tag } = waage, fuer = einheit;
  try {
    const wert = await G.ladeTag(db, tag, fuer);
    if (ort.ansicht !== 'gewicht' || waage.datum !== tag || einheit !== fuer) return;
    waage.tag = wert;
    $('#g-vorhanden').textContent = vorhanden();
    if (waage.getippt) return;
    const feld = $('#g-wert');
    feld.value = waage.text = wert == null ? '' : komma(wert);
    if (document.activeElement === feld) feld.select();
  } catch (fehler) { gewichtFehler('Laden', fehler); }
}
async function ladeWochen() {
  try {
    const wochen = await G.ladeWochen(db);
    waage.wochen = wochen;
    wochenzahl = wochen.length;
    try { localStorage.setItem(WOCHENZAHL, wochenzahl); } catch { /* nur Bequemlichkeit */ }
    if (ort.ansicht === 'gewicht') $('#g-wochen').innerHTML = wochenTabelle();
  } catch (fehler) {
    if (ort.ansicht === 'gewicht' && !waage.wochen) $('#g-wochen').innerHTML = '<p class="s">Konnte nicht geladen werden.</p>';
    gewichtFehler('Laden', fehler);
  }
}
let hakenZeit;
function zeigeSpeicherknopf(gespeichert) {
  const knopf = $('#g-speichern');
  clearTimeout(hakenZeit);
  if (!knopf || knopf.disabled) return;
  knopf.innerHTML = gespeichert ? `${HAKEN}Gespeichert` : `Für ${datum(waage.datum)} speichern`;
  if (gespeichert) hakenZeit = setTimeout(zeigeSpeicherknopf, 1500);
}
function waehleTag(tag) {
  Object.assign(waage, { datum: tag, tag: null });
  if (!waage.getippt) $('#g-wert').value = waage.text = '';
  if ($('#g-datum').value !== tag) $('#g-datum').value = tag;
  document.querySelectorAll('[data-tu=waageTag]').forEach((knopf) => knopf.setAttribute('aria-pressed', knopf.dataset.datum === tag));
  zeigeSpeicherknopf();
  $('#g-vorhanden').textContent = $('#formfehler').textContent = '';
  ladeTag();
}
function oeffneGewicht() {
  waage = { datum: L.heute(), geoeffnet: L.heute(), text: '', getippt: false, tag: null, wochen: null };
  ort = { ansicht: 'gewicht' };
  zeichne(true);
  if (!einheit) return;
  ladeTag();
  ladeWochen();
}
async function speichereGewicht(knopf) {
  const { name, feld, beispiel } = G.EINHEITEN[einheit];
  const { datum: tag, text } = waage, wert = L.liesZahl(feld, text);
  if (wert == null) { $('#formfehler').textContent = `Bitte gib dein Gewicht in ${name} ein, zum Beispiel ${beispiel}.`; return; }
  clearTimeout(hakenZeit);
  $('#formfehler').textContent = '';
  try {
    await mitStand(knopf, 'Speichert …', () => G.speichere(db, tag, wert, einheit));
    if (ort.ansicht !== 'gewicht') return;
    if (waage.datum === tag && waage.text === text) waage.getippt = false;
    hinweis(`${komma(wert)} ${einheit} für ${datum(tag)} gespeichert`);
    zeigeSpeicherknopf(waage.datum === tag);
    ladeTag();
    ladeWochen();
  } catch (fehler) {
    if (ort.ansicht === 'gewicht') zeigeSpeicherknopf();
    gewichtFehler('Speichern', fehler);
  }
}

// --- Feedback: liegt als Fenster über der Seite, darunter bleibt alles, wie es war
function ortName() {
  const z = zyklus();
  switch (ort.ansicht) {
    case 'zyklen': return ort.archiv ? 'Archiv' : 'Zyklen';
    case 'zyklus': return `${z.name}, ${wochenName(z, ort.woche)}`;
    case 'training': return `Training ${training().name}, ${wochenName(z, training().woche)}`;
    case 'formular': return ort.formular.id ? 'Zyklus bearbeiten' : 'Neuer Zyklus';
    case 'passwort': return 'Passwort ändern';
    case 'uebungen': return ort.training ? `Übung auswählen, Training ${training().name}` : 'Übungen';
    default: return 'Gewicht';
  }
}
async function oeffneFeedback() {
  const feld = $('#f-text'), liste = $('#f-offen');
  if (!feld.value.trim()) $('#f-ort').textContent = ortName(); // ein angefangener Text behält seine Stelle
  $('#f-fehler').textContent = '';
  liste.innerHTML = '<p class="s">Lädt …</p>';
  $('#feedback').showModal();
  merkeVerlauf();
  feld.focus();
  const { data, error } = await db.from('kraft_feedback').select('*').eq('status', 'offen').order('id', { ascending: false });
  liste.innerHTML = error
    ? `<p class="rot">Laden hat nicht geklappt: ${h(fehlerText(error.message))}</p>`
    : data.map((f) => `<div class="punktzeile"><p>${h(f.text)}</p><p class="s">${h(f.ort)}, ${new Date(f.angelegt).toLocaleDateString('de-DE', KURZ)}${f.ticket ? `, Ticket ${f.ticket}` : ''}</p></div>`).join('') || '<p class="s">Nichts offen</p>';
}
async function speichereFeedback(knopf) {
  const feld = $('#f-text'), text = feld.value.trim();
  if (!text) { $('#f-fehler').textContent = 'Bitte schreib zuerst, was dir aufgefallen ist.'; return; }
  $('#f-fehler').textContent = '';
  const { error } = await mitStand(knopf, 'Speichert …', () => db.from('kraft_feedback').insert({ text, ort: $('#f-ort').textContent }));
  if (error) { $('#f-fehler').textContent = `Speichern hat nicht geklappt: ${fehlerText(error.message)}. Dein Text bleibt hier stehen.`; return; }
  feld.value = '';
  $('#feedback').close();
  hinweis('Feedback gespeichert');
}

// --- Zeichnen, Hinweise, Speichern
const fehlerText = (text) => (/fetch|network/i.test(text) ? 'Keine Verbindung' : text);
// Je Tiefe die Stelle der Seite, an der ich war. Wer zurückkommt, landet wieder dort.
const stellen = [];
let gezeigt = 0;
let offenesMenue = null; // zuletzt gezeigtes Menü, damit es nur beim Öffnen wächst
function zeichne(nachOben) {
  const ebene = tiefe(), zurueck = ebene < gezeigt;
  if (ebene > gezeigt) stellen[gezeigt] = scrollY;
  gezeigt = ebene;
  const leiste = ort.ansicht === 'zyklus' || (ort.ansicht === 'uebungen' && !ort.training);
  $('#app').innerHTML = ANSICHTEN[ort.ansicht]() + (leiste
    ? `<nav><div class="w"><button data-tu="reiter" data-ziel="zyklus" aria-current="${ort.ansicht === 'zyklus'}">Training</button><button data-tu="reiter" data-ziel="uebungen" aria-current="${ort.ansicht === 'uebungen'}">Übungen</button></div></nav>` : '');
  if (ort.menue && ort.menue !== offenesMenue) $('.einstellungen, .zyklus .menue')?.classList.add('waechst');
  offenesMenue = ort.menue;
  const gewaehlt = $('.wochen [aria-current=true], .gruppen [aria-pressed=true]');
  if (gewaehlt) gewaehlt.parentNode.scrollLeft = gewaehlt.offsetLeft - gewaehlt.parentNode.offsetLeft - 90;
  if (nachOben) {
    scrollTo(0, (zurueck && stellen[ebene]) || 0);
    $('#hinweis').hidden = true;
  }
  merkeOrt();
  merkeVerlauf();
  sichereBald();
}
const ORT = 'kraft-ort';
function merkeOrt() {
  if (!stand) return;
  const { ansicht, zyklus, woche, training, zu } = ort;
  try { localStorage.setItem(ORT, JSON.stringify(ansicht === 'formular' ? { ansicht: 'zyklen' } : { ansicht, zyklus, woche, training, zu })); } catch { /* nur Bequemlichkeit */ }
}
function pruefeOrt() {
  if (ort.training && !training()) ort = { ...ort, ansicht: 'zyklus', training: null };
  if (ort.ansicht === 'training' && !ort.training) ort.ansicht = 'zyklus';
  if (ort.ansicht === 'gewicht' && waage) return;
  if (!zyklus()) ort = { ansicht: 'zyklen' };
}

// --- Zurück-Taste des Handys: Der Verlauf des Browsers hat so viele Einträge, wie Ansichten über der Startseite liegen.
history.scrollRestoration = 'manual';
let stelle = history.state?.tiefe ?? 0;
function tiefe() {
  if (!stand) return 0;
  const woche = zyklus()?.archiviert ? 2 : 1;
  switch (ort.ansicht) {
    case 'zyklen': return ort.archiv ? 1 : 0;
    case 'zyklus': return woche;
    case 'training': return woche + 1;
    case 'uebungen': return ort.training ? woche + 2 : woche + 1;
    case 'formular': return ort.formular.von === 'zyklus' ? woche + 1 : 1;
    default: return 1;
  }
}
// Ein offenes Fenster ist ein eigener Schritt. Ein Sprung im Verlauf dauert kurz: Erst wenn er angekommen ist, geht es weiter.
let springt = false, wache = null;
function merkeVerlauf() {
  if (springt) return;
  const ziel = tiefe() + ($('dialog[open]') ? 1 : 0);
  if (ziel < stelle) { springt = true; history.go(ziel - stelle); return; }
  while (stelle < ziel) history.pushState({ tiefe: ++stelle }, '');
  bewache();
}
// Vor dem ersten Tippen überspringt Chrome alle Einträge, Zurück würde die App verlassen. Bis dahin fängt ein CloseWatcher die Taste ab.
function bewache() {
  wache?.destroy();
  wache = null;
  if (!stelle || !window.CloseWatcher || navigator.userActivation.hasBeenActive) return;
  wache = new CloseWatcher();
  wache.onclose = () => { wache = null; history.back(); };
}
addEventListener('click', bewache);
for (const fenster of document.querySelectorAll('dialog')) fenster.addEventListener('close', merkeVerlauf);
addEventListener('popstate', ({ state }) => {
  const neu = state?.tiefe ?? 0, zurueck = !springt && neu < stelle, fenster = $('dialog[open]');
  springt = false;
  stelle = neu;
  if (!zurueck) return merkeVerlauf();
  if (fenster) return fenster.close(); // die Ansicht darunter bleibt
  const knopf = $('#app .zurueck');
  if (knopf) AKTIONEN[knopf.dataset.tu](knopf.dataset);
  else AKTIONEN.reiter({ ziel: 'zyklus' }); // die Übungsliste hat statt des Knopfs die Leiste unten
});

let hinweisZeit, rueckgaengig = null;
function hinweis(text, vorher) {
  rueckgaengig = vorher ?? null;
  $('#hinweis').innerHTML = `<span>${h(text)}</span>${vorher ? '<button data-tu="rueckgaengig">Rückgängig</button>' : ''}`;
  $('#hinweis').hidden = false;
  clearTimeout(hinweisZeit);
  hinweisZeit = setTimeout(() => ($('#hinweis').hidden = true), 6000);
}
// Rückgängig holt den ganzen Stand von vorher zurück. Nach jeder weiteren Änderung gilt es deshalb nicht mehr.
function verwirfRueckgaengig() {
  if (!rueckgaengig) return;
  rueckgaengig = null;
  $('#hinweis').hidden = true;
}
// Die Übungsliste bleibt draußen: Eine neu angelegte Übung verschwindet durch Rückgängig nicht.
const merke = (anders) => JSON.stringify({ zyklen: stand.zyklen, trainings: stand.trainings, ort: { ...ort, ...anders }, stelle: scrollY });
function aendere(text, tu) {
  const vorher = merke();
  tu();
  zeichne();
  hinweis(text, vorher);
}

// Fragt nach, bevor Eingetragenes verloren geht. Alles außer „Löschen“ heißt nein.
function frageNach(titel, text) {
  const fenster = $('#frage');
  $('#q-titel').textContent = titel;
  $('#q-text').textContent = text;
  fenster.returnValue = '';
  fenster.showModal();
  merkeVerlauf();
  return new Promise((fertig) => fenster.addEventListener('close', () => fertig(fenster.returnValue === 'ja' && !!stand), { once: true }));
}
const eingetragen = (uebungen) => {
  const n = uebungen.flatMap((u) => u.saetze).filter((s) => s.wdh != null).length;
  return n && `${n} ${n === 1 ? 'eingetragener Satz' : 'eingetragene Sätze'}`;
};

let sichernZeit, fehlversuche = 0;
function sichereBald(warte = 400) {
  if (!stand) return;
  clearTimeout(sichernZeit);
  sichernZeit = setTimeout(sichere, warte);
}
async function sichere() {
  clearTimeout(sichernZeit);
  if (!stand) return;
  if (await speicher.sichere(() => stand)) fehlversuche = 0;
  else if (stand) sichereBald(Math.min(60000, 4000 * 2 ** fehlversuche++));
}
function zeigeSpeichern(zustand, text) {
  const feld = $('#fehler');
  feld.hidden = zustand !== 'fehler' && (zustand === 'gespeichert' || feld.hidden);
  if (zustand === 'fehler') feld.innerHTML = `<span><b>Noch nicht gespeichert.</b> Lass die App offen, ich versuche es weiter.<br><small>${h(fehlerText(text))}</small></span><button data-tu="sichereJetzt">Jetzt</button>`;
}
const offen = () => stand && speicher.aenderungen(stand).length > 0;

// --- Aktionen
const uebungWaehlen = (tausch) => {
  Object.assign(ort, { ansicht: 'uebungen', tausch });
  suche = gruppe = '';
  zeichne(true);
};
function vonHand() {
  verwirfRueckgaengig();
  if (training()) L.vonHandGeaendert(stand, training());
}
const zeigeUebung = (id) => $(`.ex[data-id="${id}"] .titel`)?.scrollIntoView({ block: 'center' });
function nimmUebung(id) {
  vonHand();
  const t = training(), alt = ort.tausch && t.uebungen.find((u) => u.id === ort.tausch);
  const vorher = merke({ ansicht: 'training', tausch: null });
  const alterName = alt && uebung(alt.uebung).name;
  let ziel = alt;
  if (alt) L.tauscheUebung(stand, t, alt, id);
  else ziel = L.fuegeUebungHinzu(stand, t, id);
  Object.assign(ort, { ansicht: 'training', tausch: null, menue: null });
  zeichne();
  zeigeUebung(ziel.id);
  if (alt) hinweis(`${alterName} getauscht gegen ${uebung(id).name}`, vorher);
}

const AKTIONEN = {
  gehe({ ziel }) {
    Object.assign(ort, { ansicht: ziel, tausch: null, menue: null });
    if (ziel === 'zyklen') ort.archiv = !!zyklus()?.archiviert;
    if (ziel !== 'training') ort.training = null;
    zeichne(true);
  },
  reiter({ ziel }) { suche = gruppe = ''; Object.assign(ort, { ansicht: ziel, training: null }); zeichne(true); },
  // Zyklen
  oeffneZyklus({ id }) { ort = { ansicht: 'zyklus', zyklus: id, woche: L.aktuelleWoche(zyklus(id)) }; zeichne(true); },
  menue({ id }) { ort.menue = ort.menue === id ? null : id; zeichne(); },
  archiv() { ort = { ansicht: 'zyklen', archiv: !ort.archiv }; zeichne(true); },
  archiviere({ id }) {
    const z = zyklus(id);
    aendere(z.archiviert ? `${z.name} ist zurück in der Übersicht` : `${z.name} archiviert`, () => { z.archiviert = !z.archiviert; ort.menue = null; });
  },
  neuerZyklus() {
    const letzter = L.nachBeginn(stand).at(-1), heute = L.heute();
    const beginn = letzter && L.zyklusEnde(letzter) >= heute ? L.plusTage(L.zyklusEnde(letzter), 1) : heute;
    ort.formular = { name: '', beschreibung: '', beginn, wochen: letzter?.wochen ?? 5, proWoche: letzter?.proWoche ?? 3, deload: !!letzter, deloadSaetze: letzter?.deloadSaetze ?? 50, deloadGewicht: letzter?.deloadGewicht ?? 90 };
    ort.ansicht = 'formular';
    zeichne(true);
  },
  bearbeiteZyklus({ id }) { Object.assign(ort, { formular: { ...zyklus(id), von: ort.ansicht }, ansicht: 'formular', menue: null }); zeichne(true); },
  // Gewicht
  oeffneGewicht: () => oeffneGewicht(),
  waageTag: ({ datum: tag }) => waehleTag(tag),
  // Wochen
  woche({ woche }) { ort.woche = +woche; zeichne(); },
  kopiere({ woche }) {
    const z = zyklus();
    aendere(L.istDeload(z, +woche) ? 'Woche übernommen und reduziert' : 'Woche kopiert, Wiederholungen sind leer', () => { L.kopiereWoche(stand, z, +woche); ort.woche = +woche; });
  },
  neuesTraining() {
    const z = zyklus(), woche = ort.woche;
    const t = { id: L.neueId(), zyklus: z.id, woche, name: `Training ${L.trainingsIn(stand, z, woche).length + 1}`, datum: L.wochenBeginn(z, woche), erledigt: false, automatisch: false, bemerkung: '', uebungen: [] };
    stand.trainings.push(t);
    L.vonHandGeaendert(stand, t);
    Object.assign(ort, { ansicht: 'training', training: t.id, menue: t.id }); // gleich offen, zum Benennen
    zeichne(true);
  },
  // Training
  oeffneTraining({ id }) { Object.assign(ort, { ansicht: 'training', training: id, zu: L.klappen(training(id), true) }); zeichne(true); },
  klappe(_, element) { const { id } = eintragVon(element); ort.zu = { ...ort.zu, [id]: !ort.zu?.[id] }; zeichne(); },
  alleKlappen() {
    const liste = training().uebungen, zu = !liste.every((u) => ort.zu?.[u.id]);
    ort.zu = L.klappen(training(), zu);
    ort.menue = null;
    zeichne();
  },
  uebungMenue(_, element) { const { id } = eintragVon(element); ort.menue = ort.menue === id ? null : id; zeichne(); },
  benchmark(_, element) { vonHand(); const u = eintragVon(element); u.benchmark = !u.benchmark; zeichne(); },
  tausche: (_, element) => uebungWaehlen(eintragVon(element).id),
  waehleUebung: () => uebungWaehlen(null),
  async entferneUebung(_, element) {
    const u = eintragVon(element), { name } = uebung(u.uebung), verloren = eingetragen([u]);
    if (verloren && !(await frageNach(`${name} entfernen?`, `Darin: ${verloren}.`))) return;
    aendere(`${name} entfernt`, () => { vonHand(); const t = training(); t.uebungen = t.uebungen.filter((x) => x !== u); });
  },
  neuerSatz(_, element) { vonHand(); const u = eintragVon(element); u.saetze.push({ id: L.neueId(), wdh: null, kg: u.saetze.at(-1)?.kg ?? null, rpe: null }); zeichne(); document.getElementById(`${u.saetze.at(-1).id}-wdh`).focus(); },
  async entferneSatz({ satz }, element) {
    const u = eintragVon(element), { wdh, kg } = u.saetze[satz];
    if (wdh != null && !(await frageNach(`Satz ${+satz + 1} löschen?`, `${uebung(u.uebung).name}: ${wdh} Wiederholungen${kg ? ` mit ${komma(kg)} kg` : ''}.`))) return;
    aendere('Satz entfernt', () => { vonHand(); u.saetze.splice(+satz, 1); });
  },
  schliesseAb() {
    const t = training();
    vonHand();
    if (t.erledigt) { t.erledigt = false; zeichne(); return; }
    const vorher = merke(), leer = t.uebungen.flatMap((u) => u.saetze).filter((s) => s.wdh == null).length;
    t.erledigt = true;
    Object.assign(ort, { ansicht: 'zyklus', training: null, menue: null });
    zeichne(true);
    $(`.zeile[data-id="${t.id}"] .punkt`)?.classList.add('geschafft');
    hinweis(`${t.name} erledigt${leer ? `, ${leer} ${leer > 1 ? 'Sätze' : 'Satz'} ohne Wiederholungen` : ''}`, vorher);
  },
  async loescheTraining() {
    const t = training(), n = t.uebungen.length;
    const inhalt = [n && `${n} ${n === 1 ? 'Übung' : 'Übungen'}`, eingetragen(t.uebungen)].filter(Boolean).join(' und ');
    if (!(await frageNach(`Training ${t.name} löschen?`, inhalt ? `Darin: ${inhalt}.` : 'Es ist noch leer.'))) return;
    aendere(`${t.name} gelöscht`, () => { vonHand(); stand.trainings = stand.trainings.filter((x) => x !== t); Object.assign(ort, { ansicht: 'zyklus', training: null, menue: null }); });
  },
  // Übungsliste
  gruppe({ gruppe: g }) { gruppe = g; zeichne(); },
  legeUebungAn({ gruppe: g }) {
    const u = { id: L.neueId(), name: suche.trim(), gruppe: g, eigene: true };
    stand.uebungen.push(u);
    suche = '';
    if (ort.training) nimmUebung(u.id);
    else { zeichne(); hinweis(`${u.name} angelegt`); }
  },
  nimmUebung: ({ id }) => nimmUebung(id),
  // Allgemein
  oeffneFeedback: () => oeffneFeedback(),
  schliesseFeedback: () => $('#feedback').close(),
  rueckgaengig() {
    if (!rueckgaengig) return;
    const vorher = JSON.parse(rueckgaengig), insTraining = vorher.ort.ansicht === 'training' && ort.ansicht !== 'training';
    Object.assign(stand, { zyklen: vorher.zyklen, trainings: vorher.trainings });
    ort = vorher.ort;
    rueckgaengig = null;
    zeichne();
    if (insTraining) scrollTo(0, vorher.stelle);
    $('#hinweis').hidden = true;
  },
  sichereJetzt: () => sichere(),
  waehleEinheit({ einheit: neu }) {
    einheit = neu;
    try { localStorage.setItem(EINHEIT, neu); } catch { /* dann fragt die Seite nächstes Mal wieder */ }
    oeffneGewicht();
  },
  oeffnePasswort() { ort = { ansicht: 'passwort' }; zeichne(true); },
  async abmelden() {
    await sichere();
    if (offen()) return hinweis('Bitte erst abmelden, wenn alles gespeichert ist');
    zeigeAnmeldung();
    await db.auth.signOut({ scope: 'local' });
  },
};

// --- Eingaben
const ERLAUBT = { wdh: 'Wiederholungen: nur ganze Zahlen bis 1000.', kg: 'Gewicht: nur Zahlen bis 2000, zum Beispiel 42,5.', rpe: 'RPE: nur Zahlen von 1 bis 10, zum Beispiel 8,5.' };
function zeigeUngueltig(kasten) {
  const felder = new Set([...kasten.querySelectorAll('.falsch')].map((f) => f.dataset.feld)), zeile = kasten.querySelector('[data-ungueltig]');
  zeile.hidden = !felder.size;
  zeile.textContent = [...felder].map((f) => ERLAUBT[f]).join(' ');
}
document.addEventListener('input', ({ target: feld }) => {
  const d = feld.dataset;
  if (feld.id === 'suche') { suche = feld.value; $('#treffer').innerHTML = treffer(); return; }
  if (feld.id === 'z-deload') { $('#deloadwerte').hidden = !feld.checked; return; }
  if (feld.id === 'g-datum') { if (feld.value && feld.validity.valid) waehleTag(feld.value); return; }
  if (feld.id === 'g-wert') { Object.assign(waage, { text: feld.value, getippt: feld.value.trim() !== '' }); return; }
  if (d.training) {
    training()[d.training] = feld.value;
    if (d.training === 'name') {
      $('#t-titel').textContent = feld.value || 'Training';
      for (const kasten of document.querySelectorAll('.ex')) zeigeVergleich(training(), eintragVon(kasten), kasten); // der Name bestimmt den Vergleich
    }
    if (d.training === 'datum') $('#t-lage').textContent = lageText(training());
  } else if ('notiz' in d) eintragVon(feld).bemerkung = feld.value;
  else if (d.feld) {
    const u = eintragVon(feld), zahl = L.liesZahl(d.feld, feld.value);
    feld.classList.toggle('falsch', zahl === undefined);
    feld.setAttribute('aria-invalid', zahl === undefined);
    zeigeUngueltig(feld.closest('.ex'));
    if (zahl === undefined) return; // der letzte gültige Wert bleibt
    u.saetze[d.satz][d.feld] = zahl;
    const kasten = feld.closest('.ex'), letzte = L.letzteWerte(stand, training(), u.uebung);
    kasten.querySelector('[data-summe]').textContent = summenText(u, letzte, L.abweichungen(letzte, u.saetze));
    const lage = kasten.querySelector('[data-fertig]'), fertig = istFertig(u);
    // Der Haken zeichnet sich nur im Moment des Fertigwerdens. Bleibt die Übung fertig, bleibt er unberührt.
    if (!fertig || !lage.classList.contains('fertig')) {
      lage.innerHTML = fertigText(u);
      lage.classList.toggle('zeichnen', fertig);
    }
    lage.classList.toggle('fertig', fertig);
    $('#t-fortschritt').innerHTML = fortschrittText(training());
  } else return;
  vonHand();
  sichereBald();
});
let kgVorher = null; // Gewicht des Satzes, bevor das Tippen begann
// Hinweis und Übernehmen kommen erst nach dem Tippen, sonst stören sie bei jeder Ziffer.
document.addEventListener('change', ({ target: feld }) => {
  if (feld.dataset.feld !== 'kg') return;
  const t = training(), u = eintragVon(feld), kasten = feld.closest('.ex'), { satz } = feld.dataset;
  if (!feld.classList.contains('falsch')) {
    const folgende = L.uebernimmGewicht(u.saetze, +satz, kgVorher);
    for (const s of folgende) document.getElementById(`${s.id}-kg`).value = komma(s.kg);
    if (folgende.length) sichereBald();
    kgVorher = u.saetze[satz].kg;
  }
  zeigeVergleich(t, u, kasten);
});
// Weiter führt zu den nächsten Wiederholungen. Fehlt im Satz das Gewicht, kommt es zuerst. RPE ist freiwillig und wird angetippt.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.dataset?.feld) return;
  e.preventDefault();
  const felder = [...document.querySelectorAll('.inhalt:not([hidden]) .saetze input')];
  const danach = felder.slice(felder.indexOf(e.target) + 1), ohneGewicht = e.target.dataset.feld === 'wdh' && !danach[0].value.trim();
  (ohneGewicht ? danach[0] : danach.find((f) => f.dataset.feld === 'wdh'))?.focus();
});
document.addEventListener('focusin', ({ target }) => {
  if (target.dataset?.feld || target.id === 'g-wert') target.select();
  if (target.dataset?.feld === 'kg') kgVorher = eintragVon(target).saetze[target.dataset.satz].kg;
});

document.addEventListener('submit', async (e) => {
  if (e.target.method === 'dialog') return; // schließt nur das Fenster
  e.preventDefault();
  if (e.target.id === 'anmeldung') {
    $('#formfehler').textContent = '';
    return mitStand(e.target.querySelector('button'), 'Meldet an …', async () => {
      const { error } = await db.auth.signInWithPassword({ email: $('#a-mail').value.trim(), password: $('#a-passwort').value });
      if (error) $('#formfehler').textContent = error.code === 'invalid_credentials' ? 'E-Mail oder Passwort stimmt nicht.' : `Anmelden hat nicht geklappt: ${error.message}`;
      else await starte();
    });
  }
  if (e.target.id === 'feedbackform') return speichereFeedback(e.submitter);
  if (e.target.id === 'gewichtform') return speichereGewicht(e.submitter);
  if (e.target.id === 'passwortform') return aenderePasswort(e.submitter);
  const wert = (name) => $(`#z-${name}`), id = ort.formular.id, vorher = merke({ ansicht: ort.formular.von ?? 'zyklen' });
  const ergebnis = L.speichereZyklus(stand, id, {
    name: wert('name').value.trim(), beschreibung: wert('beschreibung').value.trim(), beginn: wert('beginn').value, wochen: +wert('wochen').value, proWoche: +wert('proWoche').value,
    deload: wert('deload').checked, deloadSaetze: +wert('deloadSaetze').value, deloadGewicht: +wert('deloadGewicht').value,
  });
  if (ergebnis.fehler) { $('#formfehler').textContent = ergebnis.fehler; return; }
  const z = ergebnis.zyklus;
  ort = { ansicht: 'zyklus', zyklus: z.id, woche: id && ort.zyklus === id && ort.woche != null ? ort.woche : id ? L.aktuelleWoche(z) : L.ersteWoche(z) };
  zeichne(true);
  hinweis(`Zyklus gespeichert${ergebnis.verschoben ? ', spätere Zyklen verschoben' : ''}`, vorher);
});

// --- Tippen, Halten und Ziehen
const HALTBAR = '.ex .titel, .zyklus .zeile';
let halten = null, ziehen = null, klickSperre = false;
document.addEventListener('pointerdown', (e) => {
  const knopf = e.target.closest(HALTBAR);
  if (!knopf || e.button || ziehen) return;
  clearTimeout(halten?.zeit);
  halten = { x: e.clientX, y: e.clientY, zeit: setTimeout(() => {
    const { y } = halten;
    halten = null;
    navigator.vibrate?.(15);
    if (knopf.closest('.zyklus')) { klickSperre = true; ort.menue = knopf.dataset.id; zeichne(); } else beginneZiehen(knopf.closest('.ex'), y);
  }, 400) };
});
function beginneZiehen(kasten, y) {
  const liste = $('#uebungen');
  if (liste.children.length < 2) return;
  document.activeElement?.blur();
  klickSperre = true;
  liste.classList.add('sortieren'); // klappt alle zu
  kasten.classList.add('gezogen');
  ziehen = { kasten, liste, y };
  scrollBy(0, kasten.getBoundingClientRect().top + 30 - y);
  ordne();
  ziehen.takt = setInterval(() => {
    const schritt = ziehen.y < 90 ? -8 : ziehen.y > innerHeight - 90 ? 8 : 0;
    if (schritt) { scrollBy(0, schritt); ordne(); }
  }, 16);
}
function ordne() {
  const { kasten, liste, y } = ziehen;
  const mitte = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
  kasten.style.transform = '';
  while (kasten.previousElementSibling && y < mitte(kasten.previousElementSibling)) liste.insertBefore(kasten, kasten.previousElementSibling);
  while (kasten.nextElementSibling && y > mitte(kasten.nextElementSibling)) liste.insertBefore(kasten.nextElementSibling, kasten);
  kasten.style.transform = `translateY(${y - 30 - kasten.getBoundingClientRect().top}px)`;
}
function lasseLos(uebernehmen) {
  clearTimeout(halten?.zeit);
  halten = null;
  if (klickSperre) setTimeout(() => (klickSperre = false), 80);
  if (!ziehen) return;
  const { kasten, liste, takt } = ziehen, folge = [...liste.children].map((el) => el.dataset.id), t = training();
  clearInterval(takt);
  ziehen = null;
  if (uebernehmen && folge.some((id, i) => id !== t.uebungen[i].id)) {
    vonHand();
    t.uebungen.sort((a, b) => folge.indexOf(a.id) - folge.indexOf(b.id));
  }
  zeichne();
  zeigeUebung(kasten.dataset.id);
}
document.addEventListener('pointermove', (e) => {
  if (halten && Math.hypot(e.clientX - halten.x, e.clientY - halten.y) > 9) { clearTimeout(halten.zeit); halten = null; }
  if (ziehen) { ziehen.y = e.clientY; ordne(); }
});
document.addEventListener('pointerup', () => lasseLos(true));
document.addEventListener('pointercancel', () => lasseLos(false));
document.addEventListener('touchmove', (e) => { if (ziehen && e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', (e) => { if (e.target.closest(HALTBAR)) e.preventDefault(); });
document.addEventListener('click', (e) => {
  if (klickSperre) { klickSperre = false; e.preventDefault(); return; }
  const knopf = e.target.closest('[data-tu]');
  if (knopf && !knopf.disabled) AKTIONEN[knopf.dataset.tu](knopf.dataset, knopf);
});

// --- Passwort
async function aenderePasswort(knopf) {
  const melde = (text) => { if (ort.ansicht === 'passwort') $('#formfehler').textContent = text; };
  const alt = $('#p-alt').value, neu = $('#p-neu').value;
  if (neu !== $('#p-nochmal').value) return melde('Die beiden neuen Passwörter sind nicht gleich.');
  if (neu === alt) return melde('Das neue Passwort ist dasselbe wie das bisherige.');
  melde('');
  return mitStand(knopf, 'Ändert …', async () => {
    // Erst neu anmelden: Das prüft das bisherige Passwort, und Supabase verlangt je nach Einstellung eine frische Anmeldung.
    const { data: { session } } = await db.auth.getSession();
    const { error: falsch } = await db.auth.signInWithPassword({ email: session.user.email, password: alt });
    if (falsch) return melde(falsch.code === 'invalid_credentials' ? 'Das bisherige Passwort stimmt nicht.' : `Ändern hat nicht geklappt: ${fehlerText(falsch.message)}`);
    const { error } = await db.auth.updateUser({ password: neu, current_password: alt });
    if (error) return melde(error.code === 'weak_password' ? 'Das neue Passwort ist zu einfach. Nimm ein längeres.' : `Ändern hat nicht geklappt: ${fehlerText(error.message)}`);
    ort = { ansicht: 'zyklen' };
    zeichne(true);
    hinweis('Passwort geändert');
  });
}

// --- Start, Wiederkommen, Verlassen
// Danach meldet sich vielleicht jemand anderes an: Von der vorigen Person bleibt nichts stehen.
function zeigeAnmeldung(text = '') {
  stand = waage = rueckgaengig = einheit = null;
  try { localStorage.removeItem(EINHEIT); } catch { /* nur Bequemlichkeit */ }
  suche = gruppe = $('#f-text').value = $('#f-offen').innerHTML = '';
  $('#feedback').close();
  $('#hinweis').hidden = true;
  ort = { ansicht: 'anmelden' };
  zeichne(true);
  $('#fehler').hidden = true;
  $('#formfehler').textContent = text;
}
const gemerkterOrt = () => { try { return JSON.parse(localStorage.getItem(ORT)) ?? { ansicht: 'zyklen' }; } catch { return { ansicht: 'zyklen' }; } };
async function starte() {
  if (ort.ansicht !== 'anmelden') $('#app').innerHTML = platzhalter(gemerkterOrt().ansicht); // beim Anmelden zeigt der Knopf den Stand
  try {
    const { data: { session } } = await db.auth.getSession();
    if (!session) return zeigeAnmeldung();
    const { data: athlet, error } = await db.rpc('mein_athlet');
    if (error) throw error;
    if (athlet == null) {
      await db.auth.signOut({ scope: 'local' });
      return zeigeAnmeldung('Dieses Konto hat keinen Zugriff auf die Trainingsdaten.');
    }
    stand = await speicher.lade();
    zuletztGeladen = Date.now();
    ort = gemerkterOrt();
    pruefeOrt();
    zeichne(true);
    $('#app main').classList.add('da');
  } catch (fehler) {
    const text = fehlerText(fehler.message);
    $('#app').innerHTML = seite('<h1>Kraft</h1>', `<div class="leer"><h2>Die Daten sind gerade nicht erreichbar</h2><p class="s">${text === 'Keine Verbindung' ? 'Keine Verbindung. Prüf dein Internet und versuch es noch einmal.' : h(text)}</p></div><button class="haupt breit" data-tu="neuLaden">Noch einmal versuchen</button>`);
  }
}
AKTIONEN.neuLaden = () => starte();

// Nach einer Pause neu laden, damit Änderungen vom Rechner oder vom Coach ankommen
async function ladeNeu() {
  if (!stand || offen() || Date.now() - zuletztGeladen < 60000 || ['formular', 'passwort'].includes(ort.ansicht) || ziehen || $('#frage').open) return;
  const vorher = JSON.stringify(stand);
  try {
    const neu = await new Speicher(db).lade();
    if (!stand || JSON.stringify(stand) !== vorher || speicher.lauf || $('#frage').open) return; // inzwischen wurde etwas eingegeben
    zuletztGeladen = Date.now();
    if (JSON.stringify(neu) === vorher) return;
    speicher.uebernimm(neu);
    stand = neu;
    pruefeOrt();
    zeichne();
  } catch { /* der alte Stand bleibt, beim nächsten Mal wieder */ }
}
// Die Anmeldung ist abgelaufen. Ist noch etwas offen, bleibt es mit der roten Meldung stehen.
db.auth.onAuthStateChange((ereignis) => {
  if (ereignis === 'SIGNED_OUT' && stand && !offen()) zeigeAnmeldung('Bitte melde dich neu an.');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return sichere();
  // Über Nacht offen geblieben: Heute ist jetzt ein anderer Tag.
  if (stand && ort.ansicht === 'gewicht' && !waage.getippt && waage.geoeffnet !== L.heute()) oeffneGewicht();
  ladeNeu();
});
addEventListener('online', sichere);
addEventListener('beforeunload', (e) => { if (offen()) e.preventDefault(); });

starte();
