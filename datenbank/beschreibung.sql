-- Beschreibung: Ein Zyklus bekommt neben dem Namen eine freiwillige Beschreibung.
-- Einmal im SQL Editor von Supabase ausführen, nach tabellen.sql. Vorhandene Zyklen bleiben unverändert.

alter table public.kraft_zyklen add column beschreibung text;

-- Kontrolle: Hier muss genau eine Zeile stehen: beschreibung, text.
select column_name as spalte, data_type as art
from information_schema.columns
where table_schema = 'public' and table_name = 'kraft_zyklen' and column_name = 'beschreibung';
