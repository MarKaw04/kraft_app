-- Freunde und Familie: Was jemand in der App einträgt, gehört zu seinem eigenen Athletenprofil.
-- Einmal im SQL Editor von Supabase ausführen, nach tabellen.sql, gewicht.sql und feedback.sql.
-- Geht etwas schief, wird nichts geändert. Vorhandene Zeilen und die Zugriffsregeln bleiben, wie sie sind.

begin;

-- Angemeldet in der App: das Athletenprofil des Kontos. Ohne Anmeldung (Claude, SQL Editor): Athlet 1, wie bisher.
-- Ein Konto ohne Athletenprofil bekommt zwar auch die 1, darf aber wegen der Zugriffsregeln nichts speichern.
grant execute on function public.mein_athlet() to service_role;
alter table public.kraft_zyklen   alter column athlet_id set default coalesce(public.mein_athlet(), 1);
alter table public.uebungen       alter column athlet_id set default coalesce(public.mein_athlet(), 1);
alter table public.gewicht        alter column athlet_id set default coalesce(public.mein_athlet(), 1);
alter table public.kraft_feedback alter column athlet_id set default coalesce(public.mein_athlet(), 1);

commit;

-- Kontrolle: Hier müssen vier Zeilen stehen: gewicht, kraft_feedback, kraft_zyklen und uebungen.
select table_name as tabelle, column_default as standardwert
from information_schema.columns
where table_schema = 'public' and column_name = 'athlet_id' and column_default like '%mein_athlet%'
order by table_name;
