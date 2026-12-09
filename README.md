# Reisen (vormals Kanada 2027)

Reise-App als Web-App (PWA), gedacht als Symbol am Home-Bildschirm des iPhones. Mehrere Reisen, jede mit eigenen
Aufgaben, Buchungen, Kosten, Packliste und Dateien. Die App wird bis zum Umzug zu Cloudflare Pages über GitHub Pages
ausgeliefert. Alle Reisedaten, Buchungen und Dateien liegen nur in einer privaten Supabase-Datenbank hinter der
Anmeldung. **In dieses Repository gehören keine persönlichen Daten.**

## Aufbau

| Teil | Wo |
| --- | --- |
| Oberfläche, ohne Build-Schritt (ES-Module) | `index.html`, `css/app.css`, `js/` |
| Einstellungen für den Browser (öffentlich) | `config.js` |
| Offline-Betrieb und Push | `sw.js` |
| Auslieferung über Cloudflare Pages: kopiert nur die App nach `dist/`, setzt Header | `cloudflare-build.sh`, `_headers` |
| Datenbank-Schema ohne Inhalte | `supabase/schema.sql` |
| Täglicher Job: Datenbank wach halten, Push-Erinnerungen | `.github/workflows/taeglich.yml`, `.github/push/push.mjs` |

Die privaten Startinhalte und Schlüssel stehen nur im Setup-Skript im Projektordner, nie hier.

## Datenmodell

Eine Tabelle `items` mit `scope`, `id`, `kind`, `data` (JSON), `deleted`, `updated_at`, Schlüssel `(scope, id)`.
`scope` ist `t:<Reise>` für die Einträge einer Reise (die erste Reise heißt `kanada27`) oder `u:<Konto>` für
persönliche Einträge. Die App schreibt nur über die Funktion `k27_put(scope, id, kind, patch, deleted)`: Der Patch
wird flach in `data` gemischt, gleichzeitige Änderungen an verschiedenen Feldern überschreiben sich nicht.
Gelöscht wird weich (`deleted = true`). Lesen darf ein Konto nur die Bereiche aus `k27_scopes()`.

Konten: `members` (Rolle `admin` = verwaltet Reisen, `guest` = Mitreisende), `trips`, `trip_members` (wer bei
welcher Reise dabei ist und welches Kürzel er dort hat). Die App holt das alles mit `k27_status()`.
Für ältere App-Versionen gibt es noch `k27_patch` und `k27_set_person`, beide wirken nur auf `kanada27`.

Dateien liegen im privaten Bucket `k27` unter `t/<Reise>/…` (Reise), `u/<Konto>/…` (persönlich),
`f/…` (Kanada-Reise aus Version 1) und `tmp/<Konto>/…` (kurzlebige Links).

| kind | Felder in `data` |
| --- | --- |
| `cfg` | `cfg_trip` (Reise: `title`, `d0`, `d1`, `depart`, `persons`, `homeTz`, `awayTz`, `awayLabel`, `cur`, `jetlag`, `lists` …), `cfg_main` (`round`, `budget`, `tiles`, `hidden`, `settled`), `cfg_rate`, `cfg_weather` |
| `task` | `t`, `g` (Gruppe), `due`, `note`, `link`, `star`, `done`, `by`, `at`, `files` |
| `book` | `ty` (Flug, Hotel, Mietwagen, Parkplatz, Versicherung, Sonstiges), `t`, `start`, `end` (ISO mit Zeitzone), `legs` (`nr`, `f`, `to`, `dep`, `arr`), `place`, `addr`, `lat`, `lng`, `nr`, `price`, `cur` (`EUR` oder Währung der Reise), `pay`, `who`, `pm`, `shared`, `vorOrt`, `storno`, `phone`, `ph` (Platzhalter), `notes`, `files` |
| `exp` | `amt`, `cur`, `rate` (Kurs beim Erfassen), `cat`, `who`, `pm`, `split` (`G`, `N`, `A`), `date`, `note`, `ccEur`, `bid` (Mietwagen), `files` |
| `pack` | `t`, `cat`, `for` (`N`, `A`, `B` = jede Person), `q`, `hb` (Handgepäck), `buy`, `cN`/`cA` (Runde des Häkchens) |
| `doc` | `t`, `p`, `st` (fehlt, beantragt, vorhanden), `exp`, `files` |
| `abl` | `tm`, `t`, `d`, `done` (Abflugtag) |
| `sos` | `t`, `v` (Nummer), `s` |
| `place`, `memo`, `shop` | Orte auf der Karte, Merkzettel, Einkaufsliste |

## Einträge von Claude: Import-Code

Claude bekommt keinen Zugang zur Datenbank. Neue Einträge schickt Claude als Code, den die App unter
„Reise → Von Claude einfügen“ übernimmt:

```
K27:<base64url von {"v":1,"trip":"optional","items":[{"id":"optional","kind":"book","data":{…}}]}>
```

Ohne `id` legt die App einen neuen Eintrag an, mit `id` wird der Eintrag ergänzt. Ohne `trip` landet alles in der
gerade geöffneten Reise.

## Neue Version veröffentlichen

1. `VERSION` in `js/core.js` und in `sw.js` gleich erhöhen, sonst bleibt auf den iPhones die alte Version im Speicher.
2. Neue Dateien in `SHELL` in `sw.js` eintragen.
3. Auf `main` pushen. GitHub Pages (später Cloudflare Pages: Build command `sh cloudflare-build.sh`, Ausgabe `dist`)
   ist nach 1 bis 2 Minuten aktuell, die App zeigt dann „Neue Version laden“.
4. Ändert sich die Datenbank, zuerst das neue `supabase/schema.sql` im SQL Editor ausführen, dann die App pushen.

Statusleiste auf dem iPhone: `index.html` setzt bewusst kein `apple-mobile-web-app-status-bar-style`. Mit
`black-translucent` legt iOS 27 eine eigene Unschärfe über die Kopfzeile. Der unsichtbare Streifen `.sbar` gibt iOS
die Farbe für die Statusleiste vor. iOS liest diese Einstellung nur beim Hinzufügen zum Home-Bildschirm.

## Push-Erinnerungen

Der Job `Täglich` läuft stündlich und braucht das Repository-Secret `K27_PUSH_TOKEN`. Ohne Secret hält er nur die
Datenbank wach. Pro Reise erinnert er einmal am Tag zwischen 8 und 22 Uhr (vor und nach der Reise Wiener Zeit, während der Reise
Ortszeit), und nur die Konten, die bei dieser Reise dabei sind. Die Protokolle sind öffentlich: Der Job gibt nur
Zahlen aus, nie Inhalte oder Namen.
