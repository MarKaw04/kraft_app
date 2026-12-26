-- Gewicht: Die Kraft-App darf die vorhandene Tabelle gewicht lesen, eintragen und ändern, aber nicht löschen.
-- Einmal im SQL Editor von Supabase ausführen, nach tabellen.sql. Geht etwas schief, wird nichts geändert.

begin;

grant select, insert, update on public.gewicht to authenticated;
-- Die Ansicht rechnet mit den Rechten dessen, der sie öffnet. Deshalb gilt auch für sie die Regel darunter.
grant select on public.gewicht_woche to authenticated;

create policy eigene on public.gewicht for all to authenticated
  using (athlet_id = (select public.mein_athlet())) with check (athlet_id = (select public.mein_athlet()));

commit;

-- Kontrolle: Hier dürfen nur gewicht, gewicht_woche, kraft_saetze, kraft_trainings, kraft_uebungen, kraft_zyklen und uebungen stehen.
select table_name as fuer_die_app_erreichbar, string_agg(distinct privilege_type, ', ') as rechte
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
group by table_name order by table_name;
