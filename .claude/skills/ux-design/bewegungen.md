# Bewegungen: die zehn Bausteine

Zehn Bewegungen, die ohne Auftrag selten entstehen. Je Baustein steht hier, was er dem Nutzer sagt, wann er passt und wie er gebaut wird. Ob er überhaupt kommt, entscheiden der Vorrang und die Regel zur Häufigkeit in [SKILL.md](SKILL.md).

Wähl einen Baustein nur, wenn du seinen Satz unter „Sagt“ für die Ansicht brauchst. Zwei Bausteine an derselben Stelle sind einer zu viel.

Gemeinsame Werte: `ease-out`, unter 300 Millisekunden, nur `transform`, `opacity` und `clip-path` animieren. Abweichungen stehen am Baustein.

Bei `prefers-reduced-motion: reduce` entfallen Wachsen, Gleiten, Kippen und Schwappen. Farbe, Haken, Text und Überblenden bleiben, damit die Rückmeldung ankommt.

## 1. Schalter gibt nach (Toggle squash)
**Sagt:** „Ich habe deinen Finger gespürt.“
- **Passt:** Schalter für an und aus. Als Grundsatz für jeden Knopf gilt Regel 21.
- **Passt nicht:** Eingabefelder und Kästchen zum Abhaken.
- **Bau:** Beim Drücken wird der Knopf im Schalter etwa ein Viertel breiter, beim Loslassen gleitet er hinüber und zieht sich zusammen. Normale Knöpfe schrumpfen beim Drücken auf 97 Prozent, 100 Millisekunden.
- **Achtung:** Die Trefferfläche schrumpft mit, ein Tipp an den Rand löst dann nicht aus. Eine unsichtbare Fläche gleicht das aus.

```css
button { position: relative; transition: transform .1s ease-out; }
button:active { transform: scale(.97); }
button:active::after { content: ""; position: absolute; inset: -4%; }
```

## 2. Halten zum Bestätigen (Hold to confirm)
**Sagt:** „Das hier ist ernst, und noch kannst du loslassen.“
- **Passt:** endgültige Aktionen, die jemand häufiger ausführt und bei denen eine Rückfrage nur noch weggetippt würde.
- **Passt nicht:** wo schon eine Rückfrage steht (eins von beiden), oder wo Halten bereits etwas anderes auslöst, etwa Ziehen.
- **Bau:** Eine Füllung läuft gleichmäßig (`linear`) in 1,5 Sekunden durch den Knopf. Loslassen bricht ab, die Füllung läuft in 200 Millisekunden zurück. Auf dem Knopf steht „Zum Löschen halten“. Wer nicht halten kann, braucht einen zweiten Weg, zum Beispiel ein einfacher Tipp öffnet die Rückfrage. Es muss auch mit der Tastatur gehen.

## 3. Magnetischer Knopf (Magnetic button)
**Sagt:** „Hierher.“
- **Passt:** der eine Hauptknopf einer Werbeseite, bedient mit der Maus.
- **Passt nicht:** Werkzeuge, Formulare, alles auf dem Handy. Ein Finger schwebt nicht, die Bewegung wäre nie zu sehen.
- **Bau:** Nur in `@media (hover: hover) and (pointer: fine)`. Der Knopf folgt dem Zeiger um höchstens 8 Pixel und federt beim Verlassen zurück. Die anklickbare Fläche bleibt stehen.

## 4. Markierung gleitet (Tab pill glide)
**Sagt:** „Du bist von dort nach hier gewechselt.“
- **Passt:** zwei bis fünf Reiter oder Filter, die gleichzeitig sichtbar sind.
- **Passt nicht:** Leisten, die selbst scrollen, und Reiter, die mehrmals je Sitzung gewechselt werden.
- **Bau:** Eine einzige Fläche liegt hinter allen Reitern und wandert mit `transform` zum gewählten, 200 Millisekunden. Der Inhalt wechselt sofort und wartet nicht auf sie.

## 5. Platzhalter übergibt an Inhalt (Skeleton handoff)
**Sagt:** „Gleich steht hier genau das.“
- **Passt:** Laden, das über eine Sekunde dauern kann und dessen Aufbau vorher feststeht.
- **Passt nicht:** Speichern (Baustein 6) und Inhalte, deren Form man vorher nicht kennt.
- **Bau:** Graue Flächen haben dieselbe Höhe und Lage wie der spätere Inhalt. Was schon feststeht, etwa Kopf und Überschriften, steht sofort echt da. Der Inhalt blendet in 200 Millisekunden an derselben Stelle ein.
- **Prüfung:** Miss die Lage des Elements darunter vor und nach dem Laden. Sie ist gleich.

## 6. Knopf wird zur Anzeige (Button to progress)
**Sagt:** „Ich arbeite daran“, dann „Fertig“.
- **Passt:** jeder Knopf, dessen Ergebnis erst nach einer Antwort des Servers feststeht.
- **Passt nicht:** Einträge, die ohnehin im Hintergrund gespeichert werden.
- **Bau:** Der Knopf behält Größe und Platz und wechselt den Inhalt: „Speichert …“ mit Kreis, dann Haken und „Gespeichert“ für etwa 1,5 Sekunden, dann der alte Text. Einen Balken mit Prozent nur zeigen, wenn der Fortschritt wirklich gemessen wird. Bei einem Fehler kommt der alte Text sofort zurück, daneben steht die Lösung.

## 7. Menü wächst aus seinem Knopf (Origin-aware menu)
**Sagt:** „Das gehört zu dem, was du angetippt hast.“
- **Passt:** Menüs, Einstellungen und Auswahllisten, die an einem Knopf hängen.
- **Passt nicht:** Rückfragen und Fenster, die für sich stehen. Sie erscheinen in der Mitte.
- **Bau:** `transform-origin` liegt auf dem Knopf. Von 95 auf 100 Prozent und von durchsichtig zu sichtbar in 150 Millisekunden, Schließen in 100 oder sofort. Nur beim Öffnen abspielen, nicht bei jedem Neuzeichnen der Ansicht.

## 8. Suche klappt auf (Search expand)
**Sagt:** „Die Lupe ist jetzt ein Feld.“
- **Passt:** Kopfzeilen mit wenig Platz, in denen Suchen eine Nebensache ist.
- **Passt nicht:** Ansichten, in denen Suchen die Hauptsache ist. Dort steht das Feld immer offen.
- **Bau:** Das Feld wächst aus der Lupe, 200 Millisekunden. Der Cursor steht sofort darin, Tippen geht schon während der Bewegung. Zuklappen nur, wenn das Feld leer ist.

## 9. Neigen nach Tempo (Velocity tilt)
**Sagt:** „Das hat Gewicht, und du hältst es.“
- **Passt:** Karten, die man frei oder seitlich über den Bildschirm zieht.
- **Passt nicht:** Listen, die nur nach oben und unten sortiert werden. Dort zählt, dass die Zeile gerade und lesbar bleibt.
- **Bau:** Der Winkel folgt der seitlichen Geschwindigkeit, höchstens 8 Grad, und geht im Stillstand in 200 Millisekunden auf null zurück.

## 10. Herz füllt sich (Liquid heart)
**Sagt:** „Geschafft“ oder „Gemerkt“.
- **Passt:** Merken, Gefällt mir und seltene Erfolge, etwa eine abgeschlossene Aufgabe. Das Zeichen muss kein Herz sein.
- **Passt nicht:** alles, was mehrmals je Sitzung vorkommt.
- **Bau:** Die Farbe steigt mit einer Welle von unten in die Form, 400 bis 600 Millisekunden, einmal und nur beim Einschalten. Länger als 300 Millisekunden darf das sein, weil es selten vorkommt und nichts aufhält. Ausschalten geht ohne Bewegung.

## Herkunft

Die zehn Namen stammen von einem Standbild des Videos „10 Website-Animationen, die KI nur baut, wenn du fragst“ (Instagram, iam_thomaswuest), das El Marc ausgewählt hat. Auf dem Bild stehen nur die Namen. Beschreibung, Grenzen und Werte sind ergänzt, gestützt auf:
- https://emilkowal.ski/ui/7-practical-animation-tips (Drücken auf 97 Prozent, Herkunft von Menüs, unter 300 Millisekunden)
- https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md (Dauer je Element, Häufigkeit, Maus und Finger, weniger Bewegung)
- https://canvas.workday.com/v9/patterns/loading (Platzhalter ab etwa einer Sekunde)
- https://dev.to/tomj/why-holding-buttons-is-superior-to-confirmation-dialogs-in-ux-design-1fic (Halten statt Rückfrage, Erfahrungsbericht)
Die Werte zu 3, 8, 9 und 10 sind Erfahrungswerte ohne Quelle.
