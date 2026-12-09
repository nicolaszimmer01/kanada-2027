# Kanada 2027

Reise-App als Web-App (PWA) für zwei Personen, gedacht als Symbol am Home-Bildschirm des iPhones.
Die App wird über Cloudflare Pages ausgeliefert. Alle Reisedaten, Buchungen und Dateien liegen nur in einer
privaten Supabase-Datenbank hinter der Anmeldung. **In dieses Repository gehören keine persönlichen Daten.**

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

Eine Tabelle `items` mit `id`, `kind`, `data` (JSON), `deleted`, `updated_at`. Die App schreibt nur über die
Funktion `k27_patch(id, kind, patch, deleted)`: Der Patch wird flach in `data` gemischt, gleichzeitige Änderungen
an verschiedenen Feldern überschreiben sich nicht. Gelöscht wird weich (`deleted = true`).

| kind | Felder in `data` |
| --- | --- |
| `cfg` | `cfg_trip` (Reise: `title`, `d0`, `d1`, `depart`, `persons`, `homeTz`, `awayTz`, `jetlag`, `lists` …), `cfg_main` (`round`, `budget`, `tiles`, `hidden`, `settled`), `cfg_rate`, `cfg_weather` |
| `task` | `t`, `g` (Gruppe), `due`, `note`, `link`, `star`, `done`, `by`, `at`, `files` |
| `book` | `ty` (Flug, Hotel, Mietwagen, Parkplatz, Versicherung, Sonstiges), `t`, `start`, `end` (ISO mit Zeitzone), `legs` (`nr`, `f`, `to`, `dep`, `arr`), `place`, `addr`, `lat`, `lng`, `nr`, `price`, `cur` (`EUR`/`CAD`), `pay`, `who`, `pm`, `shared`, `vorOrt`, `storno`, `phone`, `ph` (Platzhalter), `notes`, `files` |
| `exp` | `amt`, `cur`, `rate` (Kurs beim Erfassen), `cat`, `who`, `pm`, `split` (`G`, `N`, `A`), `date`, `note`, `ccEur`, `bid` (Mietwagen), `files` |
| `pack` | `t`, `cat`, `for` (`N`, `A`, `B` = jede Person), `q`, `hb` (Handgepäck), `buy`, `cN`/`cA` (Runde des Häkchens) |
| `doc` | `t`, `p`, `st` (fehlt, beantragt, vorhanden), `exp`, `files` |
| `abl` | `tm`, `t`, `d`, `done` (Abflugtag) |
| `sos` | `t`, `v` (Nummer), `s` |
| `place`, `memo`, `shop` | Orte auf der Karte, Merkzettel, Einkaufsliste |

## Einträge von Claude: Import-Code

Claude bekommt keinen Zugang zur Datenbank. Neue Einträge schickt Claude als Code, den die App unter
„Mehr → Von Claude einfügen“ übernimmt:

```
K27:<base64url von {"v":1,"items":[{"id":"optional","kind":"book","data":{…}}]}>
```

Ohne `id` legt die App einen neuen Eintrag an, mit `id` wird der Eintrag ergänzt.

## Neue Version veröffentlichen

1. `VERSION` in `js/core.js` und in `sw.js` gleich erhöhen, sonst bleibt auf den iPhones die alte Version im Speicher.
2. Neue Dateien in `SHELL` in `sw.js` eintragen.
3. Auf `main` pushen. Cloudflare Pages baut automatisch (Build command `sh cloudflare-build.sh`, Ausgabe `dist`)
   und ist nach 1 bis 2 Minuten aktuell, die App zeigt dann „Neue Version laden“.

## Push-Erinnerungen

Der Job `Täglich` braucht das Repository-Secret `K27_PUSH_TOKEN`. Ohne Secret hält er nur die Datenbank wach.
Die Protokolle sind öffentlich: Der Job gibt nur Zahlen aus, nie Inhalte.
