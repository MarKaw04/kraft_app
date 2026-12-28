---
name: ux-design
description: Designregeln von El Marc für Bedienung, Formulare, Bewegung und Aussehen. Nutzen, wenn eine Ansicht, ein Knopf, ein Formular, ein Menü, eine Meldung, ein Diagramm oder eine Animation entworfen, geändert oder beurteilt wird, auch wenn es nur um Farbe, Schrift oder Abstände geht.
---

# UX-Design

Geh bei jeder Ansicht, die du baust oder änderst, alle 37 Regeln durch und entscheide je Regel: passt, verletzt oder trifft hier nicht zu. Fertig bist du, wenn zu jeder Regel eine Entscheidung steht. Beim Beurteilen meldest du nur die Verletzungen, mit Stelle und Vorschlag.

Die Regeln 1 bis 24 zu Bedienung und Bewegung stehen hier, die Regeln 25 bis 37 zum Aussehen in [aussehen.md](aussehen.md). Lies beide Dateien, bevor du eine Ansicht entwirfst, änderst oder beurteilst.

Entscheidungen von El Marc in den Tickets gehen vor. Widerspricht eine Regel einer solchen Entscheidung, melde es nur.

Sobald eine Bewegung entworfen, gebaut oder beurteilt wird, lies [bewegungen.md](bewegungen.md): zehn Bausteine mit Einsatz, Grenzen und Bauweise.

## Vorrang

Widersprechen sich Regeln, gilt diese Reihenfolge:

1. **Sicherheit und Tempo:** Eingaben gehen nie verloren, und jede Eingabe reagiert sofort. Keine Animation hält die nächste Eingabe auf.
2. **Häufigkeit:** Was oft benutzt wird, bewegt sich kaum oder gar nicht.
3. **Bewegung:** Erst danach zählen die Regeln zur Bewegung.
4. **Aussehen:** Die Regeln 25 bis 37 geben nach, wo sie das Bedienen erschweren.

## Knöpfe und Auswahl

### 1. Hauptknopf an fester Stelle
Der wichtigste Knopf liegt in jeder Ansicht am selben Platz. Der Daumen merkt sich Stellen sehr schnell.
- Seine Lage hängt nicht davon ab, wie lang der Inhalt ist.

### 2. Groß und nah (Fitts' Gesetz)
Große, nahe Ziele trifft man schneller als kleine, entfernte.
- Leg die wichtigste Aktion groß dorthin, wo Finger oder Blick gerade sind.

### 3. Gefährliches getrennt
Löschen und Entfernen stehen mit Abstand zu Speichern und Weiter und sehen anders aus.

### 4. Wenig Auswahl (Hicks Gesetz)
Jede weitere Möglichkeit macht die Entscheidung langsamer.
- Kürze Menüs auf das, was hier gebraucht wird. Seltenes kommt eine Ebene tiefer und bleibt auffindbar.

### 5. Gewähltes eindeutig zeigen
Was gewählt ist, trägt einen Haken und einen Rahmen. Farbe allein reicht nicht, denn nicht jeder unterscheidet Farben sicher.

### 6. Gesperrte Knöpfe erklären
Neben einem gesperrten Knopf steht, was noch fehlt, zum Beispiel „Wähl zuerst ein Datum“.

## Formulare und Meldungen

### 7. Beschriftung über dem Feld
Jedes Feld trägt seine Beschriftung sichtbar darüber. Text im leeren Feld verschwindet beim Tippen und dient höchstens als Beispiel.
- Ausnahme: ein einzelnes, vertrautes Suchfeld.

### 8. Fehler nennen die Lösung
Eine Fehlermeldung sagt, was zu tun ist: „Gib eine gültige E-Mail-Adresse ein“ statt „Ungültige Eingabe“.
- Technische Meldungen des Programms, etwa „Failed to fetch“, übersetzt du in Klartext.

### 9. Schnell antworten (Doherty-Schwelle)
Jede Eingabe zeigt in unter 400 Millisekunden eine sichtbare Reaktion, sonst wirkt die App kaputt.
- Zeig das Ergebnis sofort an und speichere im Hintergrund.
- Schlägt das Speichern fehl, sag es deutlich und behalte die Eingabe. Als gespeichert gilt nur, was wirklich gespeichert ist.

## Orientierung

### 10. Zurück an dieselbe Stelle
Wer zurückgeht, landet genau dort, wo er war, auch an derselben Stelle der Seite.

### 11. Fortschritt zeigen
Hat ein Ablauf mehrere Schritte, steht da, wie weit man ist, zum Beispiel „Schritt 2 von 3“.

### 12. Leere Ansichten leiten an
Eine leere Ansicht sagt, was als Nächstes zu tun ist, und bietet genau dafür den Hauptknopf an. „Keine Ergebnisse“ reicht nicht.

### 13. Fokus setzen
Ist alles laut, sticht nichts heraus.
- Je Ansicht gibt es eine Hauptsache. Bei einem Fenster oder einer Rückfrage tritt der Hintergrund zurück, zum Beispiel abgedunkelt.

### 14. Kurze Zeilen
Lange Zeilen verleiten zum Überfliegen, dabei gehen Einzelheiten verloren. Text hat höchstens 80 Zeichen je Zeile.

## Bewegung

### 15. Häufigkeit bestimmt die Bewegung
Je öfter etwas benutzt wird, desto weniger animiert es.
- Mehrmals je Sitzung benutzt: keine Animation oder höchstens etwa 100 Millisekunden.
- Selten benutzt: 200 bis 300 Millisekunden, Ausblenden kürzer als Einblenden.

### 16. Erfolg spürbar bestätigen
Das bloße Wort „Gespeichert“ übersieht man. Ein kurzer Puls oder ein Haken, der sich zeichnet, macht den Erfolg spürbar.
- Einmal je abgeschlossener Handlung, nicht bei jedem Feld.

### 17. Dasselbe Element wachsen lassen
Öffnet sich etwas, wächst das angetippte Element zur neuen Ansicht, statt gegen eine andere ausgetauscht zu werden. So verliert das Auge es nie.
- Menüs und Einstellungen wachsen aus dem Knopf, der sie öffnet (Baustein 7).

### 18. Symbole weich überblenden
Wechselt ein Symbol, etwa von Plus zu Haken, blende es mit leichter Unschärfe und Größenänderung über. Ein harter Wechsel wirkt wie ein Fehler, ein weicher wie eine Verwandlung.

### 19. Am Rand nachgeben
Zieht man über das Ende hinaus, gibt die Fläche mit wachsendem Widerstand nach und federt zurück. Ein harter Anschlag wirkt kaputt.
- Beim normalen Scrollen übernimmt das der Browser. Die Regel gilt für selbst gebaute Wisch- und Ziehflächen.

### 20. Mit Maske enthüllen
Soll etwas einen Auftritt haben, deck es mit einer wandernden Kante auf, statt es nur einzublenden.
- Höchstens einmal je Ansicht. Für alles Übrige reicht Einblenden.

### 21. Gedrücktes gibt nach
Jeder Knopf reagiert schon beim Drücken, nicht erst beim Ergebnis. So weiß der Finger, dass er getroffen hat (Baustein 1).

### 22. Der Knopf zeigt seinen Stand
Wartet ein Knopf auf den Server, steht auf ihm, was gerade passiert, und danach, dass es geklappt hat (Baustein 6). Nur blasser werden reicht nicht.

### 23. Platzhalter in der Form des Inhalts
Beim Laden steht der Aufbau der Ansicht schon da, und nichts verschiebt sich, wenn der Inhalt kommt (Baustein 5). Ein leerer Bildschirm wirkt wie ein Fehler, ein Sprung führt zu falschen Treffern.

### 24. Auswahl gleitet
Wechselt die Markierung zwischen wenigen sichtbaren Reitern, wandert sie vom alten zum neuen (Baustein 4). Bei häufigem Wechsel geht Regel 15 vor.

### Immer bei Bewegung
- Beachte `prefers-reduced-motion`: Wer am Gerät weniger Bewegung eingestellt hat, bekommt die Rückmeldung ohne Wachsen, Federn und Wischen.
- Nutze CSS und die Mittel des Browsers. Eine neue Bibliothek braucht ein Ja von El Marc.

## Herkunft

Die Regeln 25 bis 37 stammen aus „unslop“ von Damir Sokolovsky, Einzelheiten stehen in `aussehen.md`.

Die übrigen sind sinngemäß übersetzt aus zwei Videos, die El Marc ausgewählt hat:
- Regeln 2, 4, 9, 13 und 15 bis 20: https://www.instagram.com/reel/DgOXXIOtR2O/
- Regeln 1, 3, 5 bis 8, 10 bis 12 und 14: https://www.instagram.com/reel/DgWIRkYtR2T/
- Regeln 21 bis 24 und `bewegungen.md`: Namen aus einem dritten Video, Einzelheiten stehen dort.

Vorrang, Zahlenwerte, Ausnahmen und „Immer bei Bewegung“ sind ergänzt, gestützt auf:
- https://lawsofux.com/doherty-threshold/ und https://lawsofux.com/hicks-law/
- https://www.nngroup.com/articles/animation-duration/
- https://www.nngroup.com/articles/form-design-placeholders/
- https://www.w3.org/WAI/WCAG21/Understanding/use-of-color.html
- https://www.w3.org/WAI/WCAG21/Understanding/visual-presentation.html
- https://web.dev/articles/prefers-reduced-motion
