// Gewicht: Die Waage zeigt Pfund oder Kilogramm, die Datenbank speichert immer Kilogramm.
// feld: Grenzen der Eingabe in logik.js, kg: so viel Kilogramm ist eine Einheit
export const EINHEITEN = {
  lb: { name: 'Pfund', feld: 'lb', kg: 0.45359237, beispiel: '185,4' },
  kg: { name: 'Kilogramm', feld: 'koerper', kg: 1, beispiel: '84,1' },
};
export const WOCHEN = 8;
const TAGE = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];

export const inKg = (wert, einheit) => Math.round(wert * EINHEITEN[einheit].kg * 100) / 100;
export const ausKg = (kg, einheit) => Math.round((kg / EINHEITEN[einheit].kg) * 10) / 10;

async function hole(abfrage) {
  const { data, error } = await abfrage;
  if (error) throw error;
  return data;
}

// Der Wert eines Tages in der Einheit der Waage oder null
export async function ladeTag(db, datum, einheit) {
  const [zeile] = await hole(db.from('gewicht').select('gewicht_kg').eq('datum', datum));
  return zeile ? ausKg(zeile.gewicht_kg, einheit) : null;
}

// Die Ansicht gewicht_woche liefert die Tage in Pfund und den Schnitt in Kilogramm.
export const tageIn = (woche, einheit) =>
  TAGE.map((tag) => (woche[tag] == null || einheit === 'lb' ? woche[tag] : ausKg(inKg(woche[tag], 'lb'), einheit)));

// Die letzten Wochen mit Werten, die neueste zuerst
export const ladeWochen = (db) =>
  hole(db.from('gewicht_woche').select('*').order('jahr', { ascending: false }).order('kw', { ascending: false }).limit(WOCHEN));

// Je Tag gibt es einen Wert, ein neuer ersetzt den alten.
export const speichere = (db, datum, wert, einheit) =>
  hole(db.from('gewicht').upsert({ datum, gewicht_kg: inKg(wert, einheit), quelle: 'Waage' }, { onConflict: 'athlet_id,datum' }));
