-- Krafttraining: fünf Tabellen für die Kraft-App.
-- Einmal im SQL Editor von Supabase ausführen. Geht etwas schief, wird nichts angelegt.
-- Vorher: Registrierung abschalten und genau ein Konto anlegen (Authentication, Users).

begin;

-- 1. Dein Konto mit dem Athleten 1 verbinden. Nur dieses Konto sieht später die Krafttabellen.
do $$
begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'Es muss genau ein Konto geben, gefunden: %. Prüf Authentication, Users.',
      (select count(*) from auth.users);
  end if;
end $$;

alter table public.athleten add column nutzer_id uuid unique references auth.users (id) on delete set null;
update public.athleten set nutzer_id = (select id from auth.users) where id = 1;

-- Sagt, welcher Athlet angemeldet ist. Fremde Konten bekommen nichts zurück.
create function public.mein_athlet() returns bigint
language sql stable security definer set search_path = ''
as $$ select id from public.athleten where nutzer_id = (select auth.uid()) $$;
revoke all on function public.mein_athlet() from public, anon, authenticated, service_role;
grant execute on function public.mein_athlet() to authenticated;

-- 2. Zyklen: getrennt von den Laufzyklen in der Tabelle zyklen
create table public.kraft_zyklen (
  id              uuid primary key default gen_random_uuid(),
  athlet_id       bigint not null default 1 references public.athleten (id),
  name            text not null check (name <> ''),
  beginn          date not null,               -- erster Tag, mit Deload der erste Tag von Woche 0
  wochen          smallint not null check (wochen between 1 and 30),            -- ohne Deload
  pro_woche       smallint not null check (pro_woche between 1 and 14),         -- geplante Trainings
  deload          boolean not null default false,                               -- Woche 0 ist ein Deload
  deload_saetze   smallint not null default 50 check (deload_saetze between 10 and 100),    -- in %
  deload_gewicht  smallint not null default 90 check (deload_gewicht between 10 and 100),   -- in %
  archiviert      boolean not null default false
);

-- 3. Trainings: eine Zeile je Trainingstag
create table public.kraft_trainings (
  id           uuid primary key default gen_random_uuid(),
  zyklus_id    uuid not null references public.kraft_zyklen (id) on delete cascade,
  woche        smallint not null check (woche between 0 and 30),   -- 0 ist der Deload
  name         text not null check (name <> ''),
  datum        date,
  erledigt     boolean not null default false,
  automatisch  boolean not null default false,  -- Deload, den die App berechnet hat und den niemand geändert hat
  bemerkung    text
);
create index on public.kraft_trainings (zyklus_id);

-- 4. Übungsliste, in der App erweiterbar
create table public.uebungen (
  id            uuid primary key default gen_random_uuid(),
  athlet_id     bigint not null default 1 references public.athleten (id),
  name          text not null check (name <> ''),
  muskelgruppe  text not null check (muskelgruppe in ('Brust', 'Rücken', 'Beine', 'Schultern', 'Arme', 'Rumpf')),
  eigene        boolean not null default false,  -- in der App angelegt
  unique (athlet_id, name)
);

-- 5. Übungen in einem Training
create table public.kraft_uebungen (
  id           uuid primary key default gen_random_uuid(),
  training_id  uuid not null references public.kraft_trainings (id) on delete cascade,
  uebung_id    uuid not null references public.uebungen (id),
  reihenfolge  smallint not null,
  benchmark    boolean not null default false,  -- Vorwoche je Satz zeigen statt nur die Summe
  bemerkung    text
);
create index on public.kraft_uebungen (training_id);

-- 6. Sätze. Ohne Wiederholungen ist ein Satz geplant, aber noch nicht gemacht.
create table public.kraft_saetze (
  id              uuid primary key default gen_random_uuid(),
  kraft_uebung_id uuid not null references public.kraft_uebungen (id) on delete cascade,
  nummer          smallint not null,
  wiederholungen  smallint check (wiederholungen >= 0),   -- bei Plank und Seitstütz Sekunden
  gewicht_kg      numeric(6,2) check (gewicht_kg >= 0),   -- 0 heißt ohne Zusatzgewicht
  rpe             numeric(3,1) check (rpe between 1 and 10)
);
create index on public.kraft_saetze (kraft_uebung_id);

insert into public.uebungen (muskelgruppe, name)
select g, unnest(n) from (values
  ('Brust',     array['Bankdrücken', 'Schrägbankdrücken', 'Kurzhantel-Bankdrücken', 'Brustpresse', 'Butterfly', 'Dips', 'Liegestütze']),
  ('Rücken',    array['Klimmzüge', 'Latzug', 'Rudern am Kabel', 'Langhantelrudern', 'Kurzhantelrudern', 'Kreuzheben', 'Rückenstrecker']),
  ('Beine',     array['Kniebeuge', 'Frontkniebeuge', 'Beinpresse', 'Rumänisches Kreuzheben', 'Bulgarische Kniebeuge', 'Ausfallschritte', 'Hip Thrust', 'Beinbeuger', 'Beinstrecker', 'Wadenheben stehend', 'Wadenheben sitzend', 'Adduktoren', 'Abduktoren']),
  ('Schultern', array['Schulterdrücken', 'Kurzhantel-Schulterdrücken', 'Seitheben', 'Reverse Butterfly', 'Face Pulls']),
  ('Arme',      array['Bizepscurls', 'Hammercurls', 'Trizepsdrücken am Kabel', 'French Press']),
  ('Rumpf',     array['Plank (Sekunden)', 'Seitstütz (Sekunden)', 'Crunches am Kabel', 'Beinheben', 'Pallof Press'])
) v (g, n);

-- 7. Zugriff
alter table public.kraft_zyklen    enable row level security;
alter table public.kraft_trainings enable row level security;
alter table public.uebungen        enable row level security;
alter table public.kraft_uebungen  enable row level security;
alter table public.kraft_saetze    enable row level security;
revoke all on public.kraft_zyklen, public.kraft_trainings, public.uebungen, public.kraft_uebungen, public.kraft_saetze
  from anon, authenticated, service_role;

-- Claude: lesen, eintragen, ändern, nicht löschen, wie bei den anderen Tabellen
grant select, insert, update on public.kraft_zyklen, public.kraft_trainings, public.uebungen,
  public.kraft_uebungen, public.kraft_saetze to service_role;
-- Die App nach der Anmeldung: auch löschen, aber nie Übungen aus der Liste
grant select, insert, update on public.uebungen to authenticated;
grant select, insert, update, delete on public.kraft_zyklen, public.kraft_trainings,
  public.kraft_uebungen, public.kraft_saetze to authenticated;

-- Zyklen und Übungsliste gehören dem Athleten. Alles darunter ist erreichbar, wenn es die Zeile darüber ist.
create policy eigene on public.kraft_zyklen for all to authenticated
  using (athlet_id = (select public.mein_athlet())) with check (athlet_id = (select public.mein_athlet()));
create policy eigene on public.uebungen for all to authenticated
  using (athlet_id = (select public.mein_athlet())) with check (athlet_id = (select public.mein_athlet()));
create policy eigene on public.kraft_trainings for all to authenticated
  using (zyklus_id in (select id from public.kraft_zyklen)) with check (zyklus_id in (select id from public.kraft_zyklen));
create policy eigene on public.kraft_uebungen for all to authenticated
  using (training_id in (select id from public.kraft_trainings))
  with check (training_id in (select id from public.kraft_trainings) and uebung_id in (select id from public.uebungen));
create policy eigene on public.kraft_saetze for all to authenticated
  using (kraft_uebung_id in (select id from public.kraft_uebungen))
  with check (kraft_uebung_id in (select id from public.kraft_uebungen));

commit;

-- Kontrolle: Hier dürfen nur kraft_saetze, kraft_trainings, kraft_uebungen, kraft_zyklen und uebungen stehen.
select table_name as fuer_die_app_erreichbar, string_agg(distinct privilege_type, ', ') as rechte
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
group by table_name order by table_name;
