# Arbeitszeit

Web-App zur Arbeitszeiterfassung (Tischlerei, KV Holzgewerbe). Eine einzige Seite (`index.html`), läuft im Handy-Browser und als installierte App.

**Datenschutz:** Alle Einträge bleiben nur auf dem jeweiligen Handy (Browser-Speicher). Es wird nichts an einen Server geschickt. Firmenname und Auftragsliste sind nicht in der App, sondern werden von jedem selbst eingetragen oder per Datei importiert.

## Installieren
- **iPhone (Safari):** Link öffnen → Teilen → „Zum Home-Bildschirm“.
- **Samsung/Android (Chrome):** Link öffnen → Menü ⋮ → „App installieren“ / „Zum Startbildschirm“.
- **Wichtig:** Erst installieren, dann eintragen. Browser-Tab und installierte App haben getrennte Speicher.

## Stoppuhr
- In der Tagesansicht von heute oben: **Mach. Raum / Handwerkst. / Montage** antippen startet die Uhr, danach Auftrag wählen (oder später eintragen).
- **Wechseln** schreibt die bisherige Zeit als Position und startet die neue. **Pause** wird je nach Uhrzeit bei Vormittag/Mittag/Nachmittag addiert. **Stopp** in der Pause = Ende beim Pausenbeginn.
- Uhr vergessen? Beim nächsten Öffnen fragt die App, wann du aufgehört hast.
- **Android:** App-Symbol lange drücken → „Mach. Raum“, „Handwerkst.“, „Montage“, „Stopp“ (erscheint erst eine Weile nach dem Update; App dafür **nicht** neu installieren – sonst sind die Einträge weg).
- **iPhone:** kein Schnellstart vom Home-Bildschirm möglich (Apple lässt Web-Apps das nicht zu) – App öffnen, Stoppuhr ist ganz oben.

## Auftragsliste-Datei
Eine Zeile pro Auftrag: `Nummer;Name`. Optional ganz oben Firmenzeilen, damit sich jeder mit einem Import alles einrichtet:

```
#Firma;FIRMENNAME
#Zusatz;TISCHLEREI GMBH
#km1;firmenname
#km2;Gruppenname
101;Kunde A
102;Kunde B
```
(Zeilen `#Gruppe` und `#Slogan` aus älteren Listen stören nicht, werden aber nicht mehr angezeigt.)

## Änderungen machen und hochladen
1. `index.html` ändern (am besten mit Claude Code: „Ändere in der Arbeitszeit-App …“).
2. In `index.html` die Zeile `const APP_VERSION='…'` auf das heutige Datum setzen.
3. Testen: im Ordner `tests` → `npx playwright test` (alle Tests müssen „passed“ sein).
4. Hochladen:
   ```
   git add -A
   git commit -m "Kurze Beschreibung"
   git push
   ```
5. Nach 1–2 Minuten ist die neue Version online. Die Handys holen sie beim nächsten Öffnen mit Internet automatisch (unter Optionen → „Nach Update suchen“ auch sofort).

**Nie ändern:** den Speicherschlüssel `arbeitszeit2026` und das Datenformat – sonst sind die Einträge auf den Handys nicht mehr sichtbar.

## Tests
`tests/` enthält Playwright-Tests (Rechnung, Oberfläche auf iPhone/Samsung hoch und quer, PDF-Arbeitskarte, Offline-Start).
```
cd tests
npm install
npx playwright install chromium webkit
npx playwright test
```
