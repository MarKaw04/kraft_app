# Kraft-App

Krafttraining auf dem Handy planen und festhalten: Zyklen mit Deload, Wochen, Trainings, Übungen und Sätze. Beim Eintragen stehen die Werte der Vorwoche daneben. Gespeichert wird direkt in einer eigenen Supabase-Datenbank.

## Einrichten

1. In Supabase die Registrierung abschalten und genau ein Konto anlegen.
2. [datenbank/tabellen.sql](datenbank/tabellen.sql) einmal im SQL Editor ausführen. Am Ende zeigt eine Tabelle, was die App erreichen darf: nur `kraft_saetze`, `kraft_trainings`, `kraft_uebungen`, `kraft_zyklen` und `uebungen`.
3. [datenbank/gewicht.sql](datenbank/gewicht.sql) einmal ausführen, damit die App auch das Gewicht eintragen darf. Danach stehen zusätzlich `gewicht` und `gewicht_woche` in der Tabelle.
4. [datenbank/feedback.sql](datenbank/feedback.sql) einmal ausführen, damit der Knopf „Feedback“ funktioniert. Danach steht zusätzlich `kraft_feedback` in der Tabelle.
5. Adresse und Publishable key stehen in [einstellungen.js](einstellungen.js). Beide dürfen bekannt sein. Ein Secret key gehört nie hierher.
6. Unter „Settings“, „Pages“ den Branch `main` veröffentlichen.
7. Die Seite auf dem Handy in Chrome öffnen, anmelden und über das Menü zum Startbildschirm hinzufügen.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `logik.js` | rechnet: Wochen, Kopieren, Deload, Vorwoche |
| `speicher.js` | lädt und speichert, jeweils nur das Geänderte |
| `gewicht.js` | rechnet Pfund in Kilogramm um, lädt und speichert das Gewicht |
| `app.js`, `stil.css` | Bildschirm und Bedienung |
| `datenbank/` | Tabellen und Zugriffsregeln |

## Gut zu wissen

- **Vorwoche:** Es gilt die letzte normale Woche, in der die Übung gemacht wurde. Der Deload zählt nicht. Das gleichnamige Training geht vor.
- **Deload:** Woche 0 wird aus dem Zyklus davor berechnet, bis jemand darin etwas ändert.
- **Ohne Verbindung:** Eine rote Meldung zeigt, dass etwas noch nicht gespeichert ist. Die Eingaben bleiben nur erhalten, solange die App offen ist.

## Testen

```shell
npm test
```

## Lizenzen

`bibliothek/` enthält supabase-js 2.120.0 (MIT), `schrift/` die Schrift Barlow (SIL Open Font License 1.1).
