-- Feedback: Was El Marc beim Benutzen der Kraft-App auffällt. Claude macht daraus später Tickets.
-- Einmal im SQL Editor von Supabase ausführen, nach tabellen.sql. Geht etwas schief, wird nichts angelegt.

begin;

create table public.kraft_feedback (
  id         bigint generated always as identity primary key,
  athlet_id  bigint not null default 1 references public.athleten (id),
  angelegt   timestamptz not null default now(),
  ort        text not null,                   -- Seite der App, z. B. Training UK, Woche 1
  text       text not null check (text <> ''),
  status     text not null default 'offen' check (status in ('offen', 'erledigt')),
  ticket     integer                          -- Nummer des Tickets auf GitHub, sobald es eins gibt
);

alter table public.kraft_feedback enable row level security;
revoke all on public.kraft_feedback from anon, authenticated, service_role;
-- Die App: lesen und neue Punkte anlegen. Claude: zusätzlich den Status ändern. Löschen darf niemand von beiden.
grant select, insert on public.kraft_feedback to authenticated;
grant select, insert, update on public.kraft_feedback to service_role;

create policy eigene on public.kraft_feedback for all to authenticated
  using (athlet_id = (select public.mein_athlet())) with check (athlet_id = (select public.mein_athlet()));

commit;

-- Kontrolle: Hier dürfen nur gewicht, gewicht_woche, kraft_feedback, kraft_saetze, kraft_trainings, kraft_uebungen, kraft_zyklen und uebungen stehen.
select table_name as fuer_die_app_erreichbar, string_agg(distinct privilege_type, ', ') as rechte
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
group by table_name order by table_name;
