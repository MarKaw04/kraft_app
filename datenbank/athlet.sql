-- Athletenprofil anlegen und mit einem Konto verbinden: einmal je Person, nach freunde.sql.
-- Vorher in Supabase unter Authentication, Users das Konto mit einem Startpasswort anlegen.
-- Gibt es das Athletenprofil schon und nur das Konto ist neu, zum Beispiel nach einem vergessenen Passwort,
-- verbindet dieses SQL beide wieder. Geht etwas schief, wird nichts geändert.

do $$
declare
  -- Hier eintragen. null heißt: keine Angabe. Nur im SQL Editor ändern, nicht in dieser Datei speichern.
  konto_email   text     := 'name@example.com';
  athlet_name   text     := 'Vorname';
  geburt        date     := null;   -- zum Beispiel '1990-05-31'
  geschl        text     := null;   -- zum Beispiel 'weiblich'
  groesse       smallint := null;   -- in cm

  konto  uuid;
  athlet bigint;
begin
  select id into konto from auth.users where lower(email) = lower(trim(konto_email));
  if konto is null then
    raise exception 'Es gibt kein Konto mit der E-Mail %. Leg es zuerst unter Authentication, Users an.', konto_email;
  end if;
  if exists (select 1 from public.athleten where nutzer_id = konto) then
    raise exception 'Dieses Konto ist schon mit einem Athletenprofil verbunden. Es ist nichts zu tun.';
  end if;
  if exists (select 1 from public.athleten where lower(name) = lower(trim(athlet_name)) and nutzer_id is not null) then
    raise exception 'Das Athletenprofil % gehört schon zu einem anderen Konto. Nimm einen anderen Namen.', athlet_name;
  end if;

  select id into athlet from public.athleten where lower(name) = lower(trim(athlet_name));
  if athlet is null then
    insert into public.athleten (name) values (trim(athlet_name)) returning id into athlet;
  end if;
  update public.athleten set
    nutzer_id    = konto,
    geburtsdatum = coalesce(geburt, geburtsdatum),
    geschlecht   = coalesce(geschl, geschlecht),
    groesse_cm   = coalesce(groesse, groesse_cm)
  where id = athlet;

  -- Eine eigene Kopie der Standardübungen, ohne die selbst angelegten von Athlet 1
  if not exists (select 1 from public.uebungen where athlet_id = athlet) then
    insert into public.uebungen (athlet_id, name, muskelgruppe)
      select athlet, name, muskelgruppe from public.uebungen where athlet_id = 1 and not eigene;
  end if;
end $$;

-- Kontrolle: Jede Person steht hier einmal, mit ihrem Konto und ihren Übungen.
select a.id as athlet_id, a.name, k.email as konto,
  (select count(*) from public.uebungen u where u.athlet_id = a.id) as uebungen
from public.athleten a left join auth.users k on k.id = a.nutzer_id
order by a.id;
