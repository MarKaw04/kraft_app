// Gewicht: Die Waage zeigt englische Pfund, die Datenbank speichert Kilogramm.
const KG_JE_PFUND = 0.45359237;
const WOCHEN = 8;

export const inKg = (pfund) => Math.round(pfund * KG_JE_PFUND * 100) / 100;
export const inPfund = (kg) => Math.round((kg / KG_JE_PFUND) * 10) / 10;

async function hole(abfrage) {
  const { data, error } = await abfrage;
  if (error) throw error;
  return data;
}

// Der Wert eines Tages in Pfund oder null
export async function ladeTag(db, datum) {
  const [zeile] = await hole(db.from('gewicht').select('gewicht_kg').eq('datum', datum));
  return zeile ? inPfund(zeile.gewicht_kg) : null;
}

// Die letzten Wochen mit Werten, die neueste zuerst
export const ladeWochen = (db) =>
  hole(db.from('gewicht_woche').select('*').order('jahr', { ascending: false }).order('kw', { ascending: false }).limit(WOCHEN));

// Je Tag gibt es einen Wert, ein neuer ersetzt den alten.
export const speichere = (db, datum, pfund) =>
  hole(db.from('gewicht').upsert({ datum, gewicht_kg: inKg(pfund), quelle: 'Waage' }, { onConflict: 'athlet_id,datum' }));
