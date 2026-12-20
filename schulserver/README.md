# Lenguini Schulserver – Anleitung für die IT-Administration

Der Lenguini Schulserver stellt die sechs begehbaren Situation Rooms im Netz Ihrer Schule bereit. Lehrkräfte legen darin eigene Aufträge an, also Aufgaben an Gegenständen im Raum, Whiteboard, Modell und Material im Bücherregal. Sie teilen die Aufträge per Link, QR-Code oder Code. Lernende brauchen kein Konto und keine E-Mail-Adresse.

**Alle Daten bleiben auf diesem Server.** Lenguini erhält nichts. Es gibt keine Tracker und keine eingebundenen Dienste anderer Anbieter, also keine fremden Schriften, Karten, Videos oder Sprach-Clouds. Die Sprachausgabe nutzt nur Stimmen, die auf dem Gerät selbst laufen.

Weitere Unterlagen in diesem Ordner:

- [DATENSCHUTZ.md](DATENSCHUTZ.md) – für Schulleitung und Datenschutzbeauftragte: Daten, Fristen, TOM, Vorlage für das Verzeichnis von Verarbeitungstätigkeiten, Elterninformation
- [LEHRKRAEFTE.md](LEHRKRAEFTE.md) – Kurzanleitung für Lehrkräfte

---

## 1. Was Sie brauchen

| | |
|---|---|
| Server | Linux-Server oder -VM mit Docker Engine und Docker Compose (Plugin `docker compose`) |
| Leistung | 2 CPU-Kerne, 2 GB RAM, 10 GB Speicher plus Platz für Material (je Auftrag höchstens 150 MB). Zum Bauen des Images werden etwa 4 GB RAM benötigt. |
| Für Hausaufgaben | Ein Name im DNS, zum Beispiel `lenguini.meine-schule.de`. Er muss auf den Server zeigen, und die Ports 80 und 443 müssen aus dem Internet erreichbar sein. |
| Nur im Unterricht | Es reicht ein Rechner im Schulnetz, siehe Abschnitt 6. |
| Geräte der Lernenden und Lehrkräfte | Safari ab 16.4 (iPadOS, iOS oder macOS), Chrome und Edge ab 111 oder Firefox ab 128 |

**Wie viele gleichzeitig?** Gemessen auf einem Notebook (Apple M2) ohne Docker, 45 Sekunden ununterbrochenes Arbeiten, am Ende geben alle gleichzeitig ab:

| | 60 Personen | 200 Personen | 60 Personen, nur Sparkerne |
|---|---|---|---|
| Antwort speichern (95 %) | 14 ms | 11 ms | 25 ms |
| Abgeben, alle zugleich (95 %) | 0,16 s | 0,42 s | 0,67 s |
| Arbeitsspeicher, höchstens | 236 MB | 532 MB | 397 MB |

Auf einem Schulserver können die Werte anders ausfallen. Mehr als der Server bremst in der Regel das WLAN: Beim ersten Betreten lädt jedes Gerät etwa 6 bis 7 MB. Selbst messen lässt sich das mit `tests/schule/server/last.mjs`, aber **nur gegen einen frischen Testserver**, denn der Test legt Auftrag und Lernende an.

**Ältere Geräte:** Unter den iPads reicht zum Beispiel die 5. Generation (2017). Zu alt sind das iPad Air 2 und das iPad mini 4, weil sie bei iPadOS 15 stehen bleiben, und Rechner mit Windows 7 oder 8.1, weil Chrome dort bei Fassung 109 endet. Auf solchen Geräten steht unten auf der Seite ein Hinweis.

Die 3D-Räume werden auf den Geräten der Lernenden gezeichnet, nicht auf dem Server. Der Server liefert nur Dateien aus und speichert Abgaben. Er braucht deshalb wenig Leistung.

**Netz:** Ein Gerät lädt beim ersten Betreten eines Raums etwa 6–8 MB, danach kommt fast alles aus dem Browser-Cache. Eine Klasse mit 30 Geräten lädt zu Stundenbeginn also etwa 200 MB. Im Schul-WLAN ist das unproblematisch. Steht der Server außerhalb der Schule, sollte die Internetanbindung der Schule das in einer Minute schaffen.

---

## 2. Installation mit HTTPS (empfohlen)

So ist Lenguini im Unterricht und zu Hause erreichbar. Caddy holt und erneuert das Zertifikat von Let's Encrypt selbst.

```sh
# 1. Quellcode auf den Server holen (Archiv entpacken oder git clone) und in diesen Ordner wechseln
cd lenguini/schulserver

# 2. Domain eintragen
cp beispiel.env .env
nano .env                    # LENGUINI_DOMAIN=lenguini.meine-schule.de

# 3. Bauen und starten (das erste Bauen dauert einige Minuten)
docker compose up -d --build

# 4. Einrichtungscode ablesen
docker compose logs lenguini
```

Haben Sie von Lenguini ein fertiges Image erhalten (Datei `lenguini-schulserver.tar`), laden Sie es mit `docker load -i lenguini-schulserver.tar` und starten anschließend mit `docker compose up -d`, also ohne `--build`.

Prüfen Sie danach:

- `docker compose ps` zeigt für `lenguini` den Status **healthy**.
- `https://lenguini.meine-schule.de` öffnet die Startseite mit dem Feld für den Code.

### Im Schulnetz dieselbe Adresse verwenden

Links und QR-Codes zeigen immer auf `https://<LENGUINI_DOMAIN>`. Geräte im Schulnetz müssen diesen Namen also ebenfalls erreichen. Dafür gibt es zwei Wege:

- Der Router beherrscht NAT-Loopback (Hairpin NAT).
- Ein interner DNS-Eintrag zeigt auf die interne Adresse des Servers (Split-DNS).

---

## 3. Ersteinrichtung

1. Öffnen Sie `https://<Ihre Domain>/lehrkraft`.
2. Geben Sie den **Einrichtungscode** aus dem Protokoll ein (`docker compose logs lenguini`). Er steht auch in der Datei `/daten/einrichtung.json`:
   ```sh
   docker compose exec lenguini cat /daten/einrichtung.json
   ```
3. Tragen Sie ein:
   - den Namen der Schule,
   - den **Kontakt für Datenschutzfragen**. Er erscheint in den Datenschutzhinweisen unter `/datenschutz`.
4. Legen Sie das erste Konto an. Es ist das Konto der **Verwaltung**: Es lädt das Kollegium ein, stellt Passwort-Links aus und pflegt die Angaben der Schule. Abgaben fremder Aufträge sieht auch die Verwaltung nicht.

Die Einrichtung ist nur einmal möglich. Danach ist der Code wirkungslos.

## 4. Kollegium einladen

Die Verwaltung erzeugt unter **Einstellungen → Kollegium** einen Einladungslink. Er ist sieben Tage und einmal gültig. Die Lehrkraft legt damit selbst Namen, Benutzernamen und Passwort fest. Geben Sie den Link auf einem sicheren Weg weiter, etwa über den dienstlichen Messenger und nicht in einem öffentlichen Kanal.

Wird ein Konto entfernt, werden **alle Aufträge und Abgaben dieser Lehrkraft gelöscht**. Das ist für das Ende eines Schuljahres oder für den Weggang einer Lehrkraft gedacht.

## 5. Passwort vergessen

- **Eine Lehrkraft:** Die Verwaltung klickt unter **Einstellungen → Kollegium** auf **Passwort-Link**. Der Link ist drei Tage und einmal gültig. Die Aufträge bleiben erhalten, und alte Anmeldungen werden beendet.
- **Die Verwaltung selbst:** Rufen Sie auf dem Server auf:
  ```sh
  docker compose exec lenguini node scripts/schule.mjs passwort <benutzername>
  ```
  Der Befehl gibt einen Link aus. Er ist drei Tage und einmal gültig.

---

## 6. Nur im Schulnetz, ohne HTTPS

Wenn Lenguini nur im Unterricht laufen soll, genügt ein Rechner im Schulnetz:

```sh
docker build -t lenguini-schulserver .          # im Hauptordner des Quellcodes
docker run -d --name lenguini --restart unless-stopped \
  -p 80:3000 -v lenguini-daten:/daten \
  -e LENGUINI_ADRESSE=http://lenguini.schule.local \
  lenguini-schulserver
```

`LENGUINI_ADRESSE` ist die Adresse, die Links und QR-Codes enthalten sollen. Ohne diese Angabe nehmen Links und QR-Codes die Adresse, unter der die Lehrkraft die Seite gerade geöffnet hat.

Einschränkungen dieser Betriebsart:

- **Keine Hausaufgaben von zu Hause.** Die Seite „Teilen“ weist Lehrkräfte darauf hin.
- **Unverschlüsselt im WLAN.** Ohne HTTPS gehen Anmeldungen und Abgaben unverschlüsselt durchs WLAN. Verwenden Sie diese Betriebsart nur in einem geschützten Schulnetz, nicht in einem offenen Gäste-WLAN.

## 7. Eigener Reverse Proxy (nginx, Apache, Traefik)

Wenn Sie schon einen Reverse Proxy betreiben, starten Sie nur den Dienst `lenguini` und leiten Sie auf Port 3000 weiter. Drei Dinge sind wichtig:

1. **`LENGUINI_PROXY=1`** setzen, bei zwei Proxys hintereinander `2`. Nur dann sieht der Server die echten Geräteadressen. Sonst teilen sich alle Geräte die Adresse des Proxys, und die Schutzgrenzen gegen das Ausprobieren von Codes und Passwörtern gelten für die ganze Schule gemeinsam.
2. Der Proxy übergibt `Host`, `X-Forwarded-For` und `X-Forwarded-Proto`. Das ist für sichere Cookies und den Schutz vor fremden Seiten nötig.
3. **Uploads bis 25 MB zulassen.** Material ist bis 20 MB je Datei erlaubt. Bei nginx liegt die Grenze standardmäßig bei nur 1 MB.

Beispiel für nginx:

```nginx
server {
    listen 443 ssl;
    server_name lenguini.meine-schule.de;
    # ssl_certificate …; ssl_certificate_key …;
    client_max_body_size 25m;
    access_log off;                      # keine IP-Adressen in Protokollen
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 8. Ohne Docker (Node.js 24)

```sh
npm ci
npm run build:schule
LENGUINI_DATEN=/var/lib/lenguini LENGUINI_ADRESSE=https://lenguini.meine-schule.de \
LENGUINI_PROXY=1 LENGUINI_HOST=127.0.0.1 PORT=3000 npm run start:schule
```

Beispiel für einen systemd-Dienst (`/etc/systemd/system/lenguini.service`), Quellcode in `/opt/lenguini`, eigener Benutzer `lenguini`:

```ini
[Unit]
Description=Lenguini Schulserver
After=network.target

[Service]
User=lenguini
WorkingDirectory=/opt/lenguini
Environment=PORT=3000 LENGUINI_HOST=127.0.0.1 LENGUINI_DATEN=/var/lib/lenguini
Environment=LENGUINI_ADRESSE=https://lenguini.meine-schule.de LENGUINI_PROXY=1
ExecStart=/usr/bin/node scripts/schule.mjs start
Restart=always

[Install]
WantedBy=multi-user.target
```

Der Passwort-Befehl lautet hier `LENGUINI_DATEN=/var/lib/lenguini node scripts/schule.mjs passwort <benutzername>`.

---

## 9. Datensicherung und Wiederherstellung

Alles liegt im Volume `lenguini_daten`, bei Docker im Container unter `/daten`. Dort liegen Konten, Aufträge, Material und Abgaben als Dateien. Für eine Sicherung halten Sie den Dienst kurz an, damit sie in sich stimmig ist. Das dauert nur Sekunden.

```sh
docker compose stop lenguini
docker run --rm -v lenguini_daten:/daten:ro -v "$PWD":/sicherung debian:bookworm-slim \
  tar czf /sicherung/lenguini-$(date +%F).tar.gz -C /daten .
docker compose start lenguini
```

**Wiederherstellen:**

```sh
docker compose stop lenguini
docker run --rm -v lenguini_daten:/daten -v "$PWD":/sicherung debian:bookworm-slim \
  sh -c 'rm -rf /daten/* && tar xzf /sicherung/lenguini-JJJJ-MM-TT.tar.gz -C /daten && chown -R 1000:1000 /daten'
docker compose start lenguini
```

Sicherungen enthalten personenbezogene Daten von Lernenden. Bewahren Sie sie deshalb **verschlüsselt** auf und **nicht länger als 30 Tage**, sonst wirken die Löschfristen nicht. Mehr dazu in [DATENSCHUTZ.md](DATENSCHUTZ.md).

## 10. Aktualisieren

1. Machen Sie zuerst eine Sicherung (Abschnitt 9).
2. Holen Sie den neuen Quellcode (`git pull` oder neues Archiv entpacken).
3. Bauen und starten Sie neu:
   ```sh
   docker compose up -d --build
   ```

Die Daten im Volume bleiben erhalten. Lernende und Lehrkräfte bleiben angemeldet.

## 11. Einstellungen (Umgebungsvariablen)

| Variable | Standard | Bedeutung |
|---|---|---|
| `LENGUINI_ADRESSE` | – | Feste Adresse für Links, QR-Codes, Aushänge und Einladungen, z. B. `https://lenguini.meine-schule.de`. Die Compose-Datei setzt sie aus `LENGUINI_DOMAIN`. |
| `LENGUINI_PROXY` | `0` | Zahl der vertrauenswürdigen Reverse Proxys vor dem Server (0–5) |
| `LENGUINI_DATEN` | `/daten` (Docker) | Ordner für alle Daten |
| `LENGUINI_EINRICHTUNGSCODE` | zufällig | Fester Code für die Ersteinrichtung |
| `PORT` | `3000` | Port des Servers |
| `LENGUINI_HOST` | `0.0.0.0` | Adresse, an die der Server bindet (nur ohne Docker) |

## 12. Sicherheit – was eingebaut ist und was bei Ihnen liegt

**Eingebaut:**

- **Passwörter und Anmeldung:**
  - Passwörter werden mit scrypt gehasht. Anmeldungen, Einladungen und Codes liegen nur als Hash vor.
  - Cookies sind `HttpOnly`, `SameSite=Strict` und bei HTTPS `Secure`.
- **Schutzgrenzen gegen Ausprobieren:** Gezählt werden falsche Codes und Passwörter je Gerät und je Konto. Die Geräteadressen liegen nur gehasht im Arbeitsspeicher.
- **Schutz vor fremden Seiten:**
  - Schreibende Anfragen werden nur von der eigenen Seite angenommen.
  - Eine strenge Content-Security-Policy erlaubt keine fremden Quellen.
  - Die Seiten lassen sich nicht in fremde Seiten einbetten, und es werden keine Referrer gesendet.
- **Material:** Es werden nur PDF-Dateien angenommen; Bilder wandelt der Browser der Lehrkraft vorher in PDF um. Material ist nur über den Link des Auftrags erreichbar.
- **Daten im Container:**
  - Der Container läuft ohne Root-Rechte und ohne Linux-Capabilities.
  - Die Daten liegen mit Dateirechten nur für den Dienst (0600/0700).
- **Suchmaschinen:** Alle Seiten sind für Suchmaschinen gesperrt.

**Ihre Aufgabe:**

- Betriebssystem und Docker aktuell halten
- Nur die Ports 80 und 443 öffnen
- Zugang zum Server beschränken
- Datenträger verschlüsseln. Die Daten liegen auf der Platte unverschlüsselt.
- Sicherungen anlegen (Abschnitt 9)

## 13. Fehlersuche

| Problem | Ursache und Lösung |
|---|---|
| Kein Zertifikat, Caddy meldet Fehler | DNS-Eintrag zeigt nicht auf den Server, oder Port 80/443 ist nicht erreichbar: `docker compose logs caddy` |
| QR-Code zeigt eine interne Adresse | `LENGUINI_ADRESSE` fehlt. In der Compose-Datei wird sie aus `LENGUINI_DOMAIN` gesetzt. |
| Upload bricht ab | Ein Proxy begrenzt die Größe von Anfragen. Lassen Sie 25 MB zu (Abschnitt 7). |
| Viele Meldungen „Zu viele Versuche“ in einer Klasse | `LENGUINI_PROXY` fehlt hinter einem Proxy (Abschnitt 7) |
| Lernende sehen einen Hinweis statt des 3D-Raums | Das Gerät oder der Browser kann kein WebGL. Verwenden Sie einen aktuellen Browser (Chrome, Edge, Firefox oder Safari). Auf älteren Geräten lassen sich die Aufgaben auch ohne 3D-Raum bearbeiten: Knopf **Aufgaben ohne 3D öffnen** unter dem Bild des Raums. |
| „Dieser Browser ist zu alt für Lenguini“ | Aktualisieren Sie den Browser oder das Betriebssystem. Die nötigen Fassungen stehen in Abschnitt 1. |
| „Deine Lehrkraft hat die Abgabe geschlossen“ | Die Lehrkraft kann den Auftrag unter **Teilen → Nimmt Abgaben an** wieder öffnen. |
| Lernende müssen sich nach jeder Pause neu anmelden | Sie haben beim Beitreten **Schulgerät oder geteilt** gewählt. Dort endet die Anmeldung nach zwei Stunden ohne Nutzung. Mit dem Weiterarbeiten-Code geht es weiter. |
| Lernende werden auf dem eigenen Gerät sofort abgemeldet | Der Browser verwirft Cookies, zum Beispiel im privaten Fenster oder nach einer Vorgabe der Geräteverwaltung (MDM). Lassen Sie Cookies und Websitedaten für die Adresse des Schulservers zu. |
| Server startet nicht | `docker compose logs lenguini`. Ist der Datenordner für den Container-Benutzer (UID 1000) beschreibbar? |

**Protokolle:** Das Protokoll des Dienstes enthält nur Startmeldungen, den Einrichtungscode, die Zahl gelöschter Abgaben und Fehler, aber keine Namen oder Inhalte. Caddy schreibt in der mitgelieferten Konfiguration keine Zugriffsprotokolle.

## 14. Deinstallieren und alles löschen

```sh
docker compose down -v     # löscht Container UND Volumes – alle Konten, Aufträge und Abgaben
```

Löschen Sie danach auch die Sicherungen.
