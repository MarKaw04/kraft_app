// Übersetzt zwischen dem Stand der App und den fünf Tabellen und speichert, was sich geändert hat.

// Reihenfolge zählt: Eine Zeile braucht zuerst die Zeile, auf die sie verweist.
const TABELLEN = ['uebungen', 'kraft_zyklen', 'kraft_trainings', 'kraft_uebungen', 'kraft_saetze'];
const SEITE = 1000; // mehr Zeilen gibt Supabase je Abruf nicht heraus

export function alsZeilen(stand) {
  const zeilen = Object.fromEntries(TABELLEN.map((t) => [t, []]));
  for (const u of stand.uebungen)
    zeilen.uebungen.push({ id: u.id, name: u.name, muskelgruppe: u.gruppe, eigene: u.eigene });
  for (const z of stand.zyklen)
    zeilen.kraft_zyklen.push({
      id: z.id, name: z.name, beschreibung: z.beschreibung || null, beginn: z.beginn, wochen: z.wochen, pro_woche: z.proWoche, deload: z.deload,
      deload_saetze: z.deloadSaetze, deload_gewicht: z.deloadGewicht, archiviert: z.archiviert,
    });
  for (const t of stand.trainings) {
    zeilen.kraft_trainings.push({
      id: t.id, zyklus_id: t.zyklus, woche: t.woche, name: t.name.trim() || 'Training', datum: t.datum || null,
      erledigt: t.erledigt, automatisch: t.automatisch, bemerkung: t.bemerkung || null,
    });
    t.uebungen.forEach((u, i) => {
      zeilen.kraft_uebungen.push({
        id: u.id, training_id: t.id, uebung_id: u.uebung, reihenfolge: i + 1, benchmark: u.benchmark,
        bemerkung: u.bemerkung || null,
      });
      u.saetze.forEach((s, j) =>
        zeilen.kraft_saetze.push({
          id: s.id, kraft_uebung_id: u.id, nummer: j + 1, wiederholungen: s.wdh, gewicht_kg: s.kg, rpe: s.rpe,
        }));
    });
  }
  return zeilen;
}

export function ausZeilen(zeilen) {
  const gruppiert = (tabelle, spalte, folge) => {
    const gruppen = {};
    for (const z of [...zeilen[tabelle]].sort((a, b) => a[folge] - b[folge])) (gruppen[z[spalte]] ??= []).push(z);
    return gruppen;
  };
  const saetze = gruppiert('kraft_saetze', 'kraft_uebung_id', 'nummer');
  const uebungen = gruppiert('kraft_uebungen', 'training_id', 'reihenfolge');
  return {
    uebungen: zeilen.uebungen.map((u) => ({ id: u.id, name: u.name, gruppe: u.muskelgruppe, eigene: u.eigene })),
    zyklen: zeilen.kraft_zyklen.map((z) => ({
      id: z.id, name: z.name, beschreibung: z.beschreibung ?? '', beginn: z.beginn, wochen: z.wochen, proWoche: z.pro_woche, deload: z.deload,
      deloadSaetze: z.deload_saetze, deloadGewicht: z.deload_gewicht, archiviert: z.archiviert,
    })),
    trainings: zeilen.kraft_trainings.map((t) => ({
      id: t.id, zyklus: t.zyklus_id, woche: t.woche, name: t.name, datum: t.datum ?? '', erledigt: t.erledigt,
      automatisch: t.automatisch, bemerkung: t.bemerkung ?? '',
      uebungen: (uebungen[t.id] ?? []).map((u) => ({
        id: u.id, uebung: u.uebung_id, benchmark: u.benchmark, bemerkung: u.bemerkung ?? '',
        saetze: (saetze[u.id] ?? []).map((s) => ({ id: s.id, wdh: s.wiederholungen, kg: s.gewicht_kg, rpe: s.rpe })),
      })),
    })),
  };
}

const nachId = (zeilen) => new Map(zeilen.map((z) => [z.id, JSON.stringify(z)]));

export class Speicher {
  // melde(zustand, text): 'gespeichert', 'speichert' oder 'fehler'
  constructor(datenbank, melde = () => {}) {
    this.db = datenbank;
    this.melde = melde;
    this.bekannt = null; // je Tabelle: id -> Zeile, wie sie in der Datenbank steht
    this.lauf = null;
  }

  async lade() {
    const zeilen = {};
    await Promise.all(TABELLEN.map(async (tabelle) => {
      zeilen[tabelle] = [];
      for (let von = 0; ; von += SEITE) {
        const { data, error } = await this.db.from(tabelle).select('*').order('id').range(von, von + SEITE - 1);
        if (error) throw error;
        zeilen[tabelle].push(...data);
        if (data.length < SEITE) break;
      }
    }));
    const stand = ausZeilen(zeilen);
    this.uebernimm(stand);
    return stand;
  }

  // Merkt sich, dass dieser Stand so in der Datenbank steht.
  uebernimm(stand) {
    this.bekannt = Object.fromEntries(Object.entries(alsZeilen(stand)).map(([t, z]) => [t, nachId(z)]));
  }

  aenderungen(stand) {
    const liste = [];
    const zeilen = alsZeilen(stand);
    // Erst löschen, von oben nach unten: Was darunter hängt, löscht die Datenbank mit.
    for (const tabelle of TABELLEN) {
      const neu = new Set(zeilen[tabelle].map((z) => z.id));
      const weg = [...this.bekannt[tabelle].keys()].filter((id) => !neu.has(id));
      if (weg.length) liste.push({ tabelle, weg });
    }
    for (const tabelle of TABELLEN) {
      const geaendert = zeilen[tabelle].filter((z) => this.bekannt[tabelle].get(z.id) !== JSON.stringify(z));
      if (geaendert.length) liste.push({ tabelle, geaendert });
    }
    return liste;
  }

  // Speichert alles Offene. Läuft schon ein Speichern, folgt danach ein weiterer Durchgang.
  sichere(holeStand) {
    this.lauf ??= this.#durchgaenge(holeStand).finally(() => (this.lauf = null));
    return this.lauf;
  }

  async #durchgaenge(holeStand) {
    try {
      for (let offen; (offen = this.aenderungen(holeStand())).length; ) {
        this.melde('speichert');
        for (const { tabelle, weg, geaendert } of offen) {
          if (weg)
            for (let i = 0; i < weg.length; i += 100) {
              const teil = weg.slice(i, i + 100);
              const { error } = await this.db.from(tabelle).delete().in('id', teil);
              if (error) throw error;
              teil.forEach((id) => this.bekannt[tabelle].delete(id));
            }
          else {
            const { error } = await this.db.from(tabelle).upsert(geaendert);
            if (error) throw error;
            geaendert.forEach((z) => this.bekannt[tabelle].set(z.id, JSON.stringify(z)));
          }
        }
      }
      this.melde('gespeichert');
      return true;
    } catch (fehler) {
      this.melde('fehler', fehler.message);
      return false;
    }
  }
}
