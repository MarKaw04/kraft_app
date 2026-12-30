# Kraft-App

Krafttraining auf dem Handy planen und festhalten: Zyklen mit Deload, Wochen, Trainings, Übungen und Sätze. Beim Eintragen stehen die Werte der Vorwoche daneben. Gespeichert wird direkt in einer eigenen Supabase-Datenbank.

## Einrichten

1. In Supabase die Registrierung abschalten und genau ein Konto anlegen.
2. [datenbank/tabellen.sql](datenbank/tabellen.sql) einmal im SQL Editor ausführen. Am Ende zeigt eine Tabelle, was die App erreichen darf: nur `kraft_saetze`, `kraft_trainings`, `kraft_uebungen`, `kraft_zyklen` und `uebungen`.
3. [datenbank/gewicht.sql](datenbank/gewicht.sql) einmal ausführen, damit die App auch das Gewicht eintragen darf. Danach stehen zusätzlich `gewicht` und `gewicht_woche` in der Tabelle.
4. [datenbank/feedback.sql](datenbank/feedback.sql) einmal ausführen, damit der Knopf „Feedback“ funktioniert. Danach steht zusätzlich `kraft_feedback` in der Tabelle.
5. [datenbank/freunde.sql](datenbank/freunde.sql) einmal ausführen, damit auch andere Personen speichern können. Die Tabelle am Ende hat vier Zeilen.
6. [datenbank/beschreibung.sql](datenbank/beschreibung.sql) einmal ausführen, damit ein Zyklus eine Beschreibung haben kann. Die Tabelle am Ende hat eine Zeile.
7. Adresse und Publishable key stehen in [einstellungen.js](einstellungen.js). Beide dürfen bekannt sein. Ein Secret key gehört nie hierher.
8. Unter „Settings“, „Pages“ den Branch `main` veröffentlichen.
9. Die Seite auf dem Handy in Chrome öffnen, anmelden und über das Menü zum Startbildschirm hinzufügen.

## Weitere Personen

Ein Konto öffnet nur den Zugang. Alle Daten hängen am Athletenprofil in der Tabelle `athleten`, und jede Person sieht nur ihre eigenen. Die Registrierung bleibt abgeschaltet.

1. In Supabase unter „Authentication“, „Users“ mit „Add user“ ein Konto mit E-Mail und Startpasswort anlegen und „Auto Confirm User“ einschalten.
2. Den Inhalt von [datenbank/athlet.sql](datenbank/athlet.sql) in den SQL Editor kopieren, dort E-Mail und Name eintragen und ausführen. Echte Angaben gehören nicht in diese Datei, das Repository ist öffentlich.
3. Link und Startpasswort weitergeben. Nach der Anmeldung lässt sich das Passwort auf der Startseite der App ändern.

**Passwort vergessen:** Das Konto in Supabase löschen, mit neuem Startpasswort anlegen und `athlet.sql` mit demselben Namen noch einmal ausführen. Die Daten bleiben erhalten, weil sie am Athletenprofil hängen.

## Aufbau

| Datei | Aufgabe |
|---|---|
| `logik.js` | rechnet: Wochen, Kopieren, Deload, Vorwoche |
| `speicher.js` | lädt und speichert, jeweils nur das Geänderte |
| `gewicht.js` | rechnet Pfund und Kilogramm um, lädt und speichert das Gewicht |
| `app.js`, `stil.css` | Bildschirm und Bedienung |
| `datenbank/` | Tabellen und Zugriffsregeln |

## Gut zu wissen

- **Vorwoche:** Es gilt die letzte normale Woche, in der die Übung an diesem Trainingstag gemacht wurde, erkannt am Namen des Trainings. Andere Trainingstage und der Deload zählen nicht. Bei anderem Gewicht steht dort nur das Gewicht, dazu ein Hinweis. Die Bemerkung von damals steht unter der aktuellen.
- **Neues Gewicht:** Es gilt auch für die folgenden Sätze der Übung, die noch leer sind und das alte Gewicht haben.
- **Benchmark:** Es gilt die beste Leistung eines Zyklus vor dieser Woche: höchstes Gewicht, dann die meisten Wiederholungen. Nur als Benchmark markierte Übungen am gleichen Trainingstag zählen, der Deload nicht.
- **Deload:** Woche 0 wird aus dem Zyklus davor berechnet, bis jemand darin etwas ändert.
- **Ohne Verbindung:** Eine rote Meldung zeigt, dass etwas noch nicht gespeichert ist. Die Eingaben bleiben nur erhalten, solange die App offen ist.

## Testen

```shell
npm test
```

## Lizenzen

`bibliothek/` enthält supabase-js 2.120.0 (MIT), `schrift/` die Schrift Barlow (SIL Open Font License 1.1).
