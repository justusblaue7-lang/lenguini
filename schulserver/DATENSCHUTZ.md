# Datenschutz-Dokumentation – Lenguini Schulserver

Diese Unterlage beschreibt, welche Daten der Lenguini Schulserver verarbeitet, wie lange und wie sie geschützt sind. Sie unterstützt Schulleitung und Datenschutzbeauftragte bei der Dokumentation. Eine rechtliche Prüfung im Einzelfall ersetzt sie nicht. Die schulrechtlichen Datenschutzvorschriften sind je nach Land unterschiedlich.

Stand: Dezember 2026

---

## 1. Rollen

- **Verantwortlich** (Art. 4 Nr. 7 DSGVO) ist die Schule, die den Server betreibt.
- **Lenguini hat keinen Zugriff.** Der Server läuft vollständig bei der Schule. Lenguini erhält weder Konten noch Abgaben noch Nutzungsdaten.
- **Betrieb durch Dritte:** Betreibt der Schulträger oder ein IT-Dienstleister den Server für die Schule, ist dieser Auftragsverarbeiter. Dann ist ein Vertrag nach Art. 28 DSGVO nötig, wie bei anderer Schul-IT auch. Das gilt ebenso, wenn Lenguini den Server im Auftrag der Schule betreiben sollte.

## 2. Zweck und Rechtsgrundlage

**Zweck:** Lehrkräfte stellen Lernaufträge in begehbaren 3D-Räumen bereit. Lernende bearbeiten sie im Unterricht und als Hausaufgabe und geben sie ab. Die Lehrkraft gibt eine Rückmeldung.

**Rechtsgrundlage:** Art. 6 Abs. 1 lit. e, Abs. 3 DSGVO in Verbindung mit den Datenschutzvorschriften des jeweiligen Landesschulgesetzes, also Erfüllung des Bildungs- und Erziehungsauftrags.

**Cookies:** Sie dienen nur der Anmeldung und sind technisch erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG). Eine Einwilligung ist dafür nicht nötig.

Ob Ihr Land für digitale Lernwerkzeuge zusätzlich eine Freigabe, eine Anzeige beim Schulträger oder eine Einwilligung verlangt, klärt die Schule mit ihrer oder ihrem Datenschutzbeauftragten.

## 3. Welche Daten verarbeitet werden

### Lernende (ohne Konto)

| Daten | Zweck | Wer sieht sie |
|---|---|---|
| Selbst gewählter Name (Vorname oder Kürzel, höchstens 40 Zeichen) | Zuordnung der Abgaben | Lehrkraft des Auftrags |
| Entwürfe: Text, Whiteboard, Stand im Modell | Weiterarbeiten auf einem anderen Gerät | **nur die Lernenden selbst**. Die Lehrkraft sieht Entwürfe nicht. |
| Abgaben: Text, Whiteboard als Bild, kurze Zusammenfassung des Modellstands (höchstens 40 Zeilen) | Bewertung und Rückmeldung | Lehrkraft des Auftrags |
| Status je Aufgabe (offen, abgegeben, überarbeiten, bestanden), Rückmeldungen, Zeitpunkte | Unterricht, Löschfristen | Lernende selbst, Lehrkraft des Auftrags |
| Geräte-Schlüssel und Weiterarbeiten-Code, beide nur als SHA-256-Hash | Anmeldung ohne Konto | niemand, nicht umkehrbar |

### Lehrkräfte

| Daten | Zweck |
|---|---|
| Anzeigename, Benutzername, Rolle (Lehrkraft oder Verwaltung) | Konto; der Anzeigename erscheint bei den Lernenden |
| Passwort, nur als scrypt-Hash | Anmeldung |
| Sitzungen, Einladungen und Passwort-Links, nur als Hash, mit Ablaufzeit | Anmeldung, Kontoverwaltung |
| Aufträge (Titel, Klasse oder Kurs, Aufgaben, Einstellungen) und hochgeladenes Material (PDF) | Unterricht |

### Schule

Name der Schule und Kontakt für Datenschutzfragen. Beides ist öffentlich und erscheint in den Datenschutzhinweisen.

### Technisch

- **IP-Adressen:** Sie dienen nur dem Schutz vor dem Ausprobieren von Codes und Passwörtern. Sie liegen ausschließlich im Arbeitsspeicher, als Hash mit einem bei jedem Start neuen Zufallswert, und werden nach spätestens 20 Minuten verworfen.
- **Protokolle:** Zugriffsprotokolle schreibt weder der Lenguini-Dienst noch der mitgelieferte Caddy.

### Nicht erhoben

E-Mail-Adressen, Nachnamen, Klassenlisten, Geburtsdaten, Fotos, Standort, Geräte-Kennungen, Nutzungsstatistiken. Es gibt keine Tracker und keine Werbung. Es gibt kein Profiling und keine automatisierten Entscheidungen: Bewertet wird ausschließlich durch die Lehrkraft.

### Im Browser der Lernenden

- **Speicher im Browser:** Der Raum speichert Fortschritt, Whiteboards, Markierungen und Wortkarten im Browser (localStorage), getrennt je Person und Auftrag. „Abmelden“ löscht diese Daten vom Gerät.
- **Sprachausgabe:** Sie nutzt nur Stimmen auf dem Gerät. Es werden keine Texte an Sprachdienste geschickt.
- **Rechenmodelle:** Modelle wie der Berufskompass rechnen nur im Browser.

## 4. Empfänger und Datenfluss

```
Gerät der Lernenden / Lehrkraft  ──HTTPS──▶  Schulserver (Caddy ▶ Lenguini-Dienst ▶ /daten)
```

- **Keine Empfänger außerhalb der Schule.** Es gibt keine Übermittlung in Drittländer.
- **Alles kommt vom Schulserver:** Schriften, Bilder, 3D-Modelle und Programmcode. Eine Content-Security-Policy verhindert, dass Seiten Inhalte von anderen Servern laden. Automatische Tests prüfen bei jeder neuen Fassung, dass keine Anfrage an fremde Server geht.
- **Innerhalb der Schule:**
  - **Lehrkraft:** Abgaben sieht nur die Lehrkraft, der der Auftrag gehört.
  - **Verwaltungskonto:** Es verwaltet Konten, sieht aber keine fremden Aufträge oder Abgaben.
  - **IT-Administration:** Sie hat technisch Zugriff auf den Datenordner.

## 5. Speicherdauer und Löschung

| Was | Wann gelöscht |
|---|---|
| Daten einer lernenden Person im Auftrag | Automatisch, wenn sie eine von der Lehrkraft gewählte Zeit lang (30, 90, 180 oder 365 Tage; Standard 90) nichts bearbeitet und keine neue Rückmeldung bekommen hat. Der Server prüft stündlich. |
| Alle Abgaben eines Auftrags | Automatisch, wenn im ganzen Auftrag so lange nichts passiert ist |
| Auf Wunsch | Sofort: <br>• Lernende über „Meine Daten löschen“<br>• Lehrkraft für einzelne Personen, alle Abgaben oder den ganzen Auftrag |
| Konto einer Lehrkraft | Bis die Verwaltung es entfernt. Dabei werden alle Aufträge, Materialien und Abgaben dieser Lehrkraft sofort gelöscht. |
| Anmeldung von Lehrkräften | 12 Stunden nach der letzten Aktivität. Mit „angemeldet bleiben“ 30 Tage. |
| Anmeldung von Lernenden (Cookie) | 180 Tage. Auf geteilten Geräten nur bis zum Schließen des Browsers. |
| Einladungen / Passwort-Links | 7 Tage bzw. 3 Tage, einmal verwendbar |
| Zähler gegen das Ausprobieren | Im Arbeitsspeicher, spätestens nach 20 Minuten |
| Datensicherungen | Nach dem Sicherungskonzept der Schule. **Empfehlung: höchstens 30 Tage aufbewahren und verschlüsselt ablegen.** Sonst überdauern gelöschte Daten in der Sicherung. |

Die gewählte Frist sehen die Lernenden schon beim Beitreten.

## 6. Rechte der Betroffenen – so werden sie umgesetzt

| Recht | Umsetzung |
|---|---|
| Information (Art. 13) | Datenschutzhinweise unter `/datenschutz` mit Name und Datenschutz-Kontakt der Schule. Ein Hinweis beim Beitreten nennt Speicherort und Frist. |
| Auskunft (Art. 15) | Lernende sehen ihre Arbeit und alle Rückmeldungen im Auftrag. Die Lehrkraft kann über **Abgaben → Alles drucken** eine Kopie erstellen und als PDF speichern. |
| Berichtigung (Art. 16) | Abgaben lassen sich nach „Überarbeiten“ neu abgeben. Bei einem falsch eingegebenen Namen löscht die Lehrkraft die Person; sie tritt danach neu bei. |
| Löschung (Art. 17) | „Meine Daten löschen“ durch die Lernenden, Löschen durch die Lehrkraft, automatische Fristen (Abschnitt 5) |
| Widerspruch (Art. 21) | Wer nicht teilnehmen soll, löscht seine Daten oder tritt nicht bei. Die Lehrkraft stellt eine gleichwertige Aufgabe ohne Lenguini. |

## 7. Technische und organisatorische Maßnahmen (Art. 32 DSGVO)

### Im Lenguini-Schulserver umgesetzt

**Vertraulichkeit**

- **Rollen und Zugriff:**
  - Lehrkräfte sehen nur eigene Aufträge.
  - Das Verwaltungskonto sieht keine fremden Abgaben.
  - Lernende sehen nur ihre eigene Arbeit.
  - Die Lehrkraft sieht nur Abgaben, keine Entwürfe.
- **Passwörter und Zugangsdaten:**
  - Passwörter haben mindestens 10 Zeichen und werden mit scrypt gehasht.
  - Sitzungen, Einladungen, Passwort-Links, Geräte-Schlüssel und Weiterarbeiten-Codes liegen nur als Hash vor.
  - Ein neues Passwort beendet alle bisherigen Sitzungen des Kontos.
- **Cookies:** `HttpOnly`, `SameSite=Strict`, bei HTTPS `Secure`. Es gibt keine Cookies für Statistik oder Werbung.
- **Schutzgrenzen gegen Ausprobieren:** Gezählt werden falsche Codes und Passwörter je Gerät und je Konto. Gefälschte Absenderadressen umgehen die Grenzen nicht.
- **Transportverschlüsselung:** HTTPS mit automatisch erneuertem Zertifikat und HSTS (Caddy).
- **Abschottung im Browser:**
  - Strenge Content-Security-Policy ohne fremde Quellen
  - Kein Einbetten in fremde Seiten
  - Keine Referrer
  - Für Suchmaschinen gesperrt
- **Daten auf dem Server:**
  - Dateirechte nur für den Dienst (0600/0700)
  - Der Container läuft ohne Root-Rechte und ohne Linux-Capabilities.

**Integrität**

- **Prüfung aller Eingaben:**
  - Strenge Prüfung: unbekannte Felder werden abgewiesen.
  - Größengrenzen für Texte, Whiteboards, Bilder und Material.
  - Material wird nur als PDF angenommen.
- **Schreiben und Pfade:**
  - Schreibende Anfragen werden nur von der eigenen Seite angenommen (Schutz vor CSRF).
  - Dateien werden atomar geschrieben.
  - Ausbrüche aus dem Datenordner über Dateipfade sind ausgeschlossen.

**Verfügbarkeit und Belastbarkeit**

- Automatischer Neustart und Gesundheitsprüfung des Dienstes
- Grenzen gegen Überlastung
- Datensicherung nach Anleitung (README, Abschnitt 9)

**Datenschutz durch Technikgestaltung und Voreinstellungen (Art. 25)**

- Keine E-Mail-Adressen und keine Konten für Lernende; Vornamen oder Kürzel genügen.
- Löschfrist standardmäßig 90 Tage
- Modus „Geteiltes Gerät“
- „Abmelden“ löscht die Daten vom Gerät.
- Keine Dienste Dritter

**Überprüfung**

Automatische Tests prüfen bei jeder neuen Fassung:

- Rechte, Schutz vor CSRF, Dateipfade, Drosselung, Cookies und Kopfzeilen
- Löschen und Löschfristen
- Ablauf im Browser, einschließlich: keine Anfragen an fremde Server, keine Verstöße gegen die Content-Security-Policy

### Aufgabe der Schule bzw. des Betreibers

- Server physisch und organisatorisch schützen: Zutritt, administrativer Zugang, Updates von Betriebssystem und Docker, Firewall (nur 80/443)
- **Datenträgerverschlüsselung.** Die Daten liegen auf der Platte unverschlüsselt.
- **Verschlüsselte Datensicherungen** mit kurzer Aufbewahrung
- Einladungs- und Passwort-Links nur auf sicherem Weg weitergeben
- Konten ausgeschiedener Lehrkräfte entfernen
- Lehrkräfte darauf hinweisen, Vornamen oder Kürzel statt vollständiger Namen zu verwenden und die Löschfrist passend zu wählen

## 8. Vorlage: Verzeichnis von Verarbeitungstätigkeiten (Art. 30 Abs. 1 DSGVO)

| | |
|---|---|
| **Bezeichnung** | Digitale Lernumgebung „Lenguini Situation Rooms“ (Schulserver) |
| **Verantwortlicher** | [Name und Anschrift der Schule, Schulleitung] |
| **Datenschutzbeauftragte/r** | [Name, Kontakt] |
| **Zwecke** | Bereitstellung von Lernaufträgen in virtuellen Räumen, Bearbeitung und Abgabe durch Lernende im Unterricht und als Hausaufgabe, Rückmeldung durch Lehrkräfte |
| **Rechtsgrundlage** | Art. 6 Abs. 1 lit. e, Abs. 3 DSGVO i. V. m. [Vorschrift des Landesschulgesetzes]; Cookies: § 25 Abs. 2 Nr. 2 TDDDG |
| **Betroffene** | Schülerinnen und Schüler; Lehrkräfte |
| **Datenkategorien** | Lernende: selbst gewählter Name, Arbeitsergebnisse (Text, Whiteboard, Modellstand), Bearbeitungsstatus, Rückmeldungen, Zeitpunkte, gehashte Zugangsschlüssel. Lehrkräfte: Anzeigename, Benutzername, Passwort-Hash, Aufträge, Material. Keine besonderen Kategorien nach Art. 9. |
| **Empfänger** | Keine externen Empfänger. Intern: die jeweilige Lehrkraft; IT-Administration (technisch). [Ggf. Auftragsverarbeiter: Schulträger/IT-Dienstleister] |
| **Drittlandübermittlung** | Keine |
| **Löschfristen** | Siehe Abschnitt 5; gewählte Frist je Auftrag: [30/90/180/365 Tage] |
| **TOM** | Siehe Abschnitt 7 |

## 9. Datenschutz-Folgenabschätzung

Die Verarbeitung ist eng begrenzt:

- pseudonyme Namen
- keine besonderen Kategorien von Daten
- kein Profiling
- keine systematische Überwachung
- keine Weitergabe
- kurze Fristen

Von den Kriterien der Leitlinien WP 248 ist in der Regel nur eines erfüllt: Minderjährige als schutzbedürftige Personen. Eine Folgenabschätzung ist meist erst ab zwei erfüllten Kriterien angezeigt. Die Schule dokumentiert diese Schwellwertprüfung und entscheidet mit ihrer oder ihrem Datenschutzbeauftragten. Maßgeblich ist zusätzlich die Liste der Aufsichtsbehörde ihres Landes.

## 10. Vorlage: Information für Eltern

> **Lenguini Situation Rooms im Fremdsprachenunterricht**
>
> Liebe Eltern,
>
> im Fach [Fach] arbeitet die Klasse [Klasse] ab [Datum] mit den „Lenguini Situation Rooms“: begehbare 3D-Räume, in denen die Lernenden Aufgaben in der Fremdsprache bearbeiten – im Unterricht und als Hausaufgabe.
>
> - Das Programm läuft auf dem Server unserer Schule. Es werden keine Daten an Lenguini oder andere Anbieter übermittelt, es gibt keine Werbung und kein Tracking.
> - Ihr Kind braucht kein Konto und keine E-Mail-Adresse. Es gibt nur einen Vornamen oder ein Kürzel ein.
> - Gespeichert werden die Arbeitsergebnisse, damit die Lehrkraft sie ansehen und eine Rückmeldung geben kann. Sie werden automatisch [Frist] Tage nach der letzten Aktivität gelöscht; Ihr Kind kann sie jederzeit selbst löschen.
> - Benötigt wird ein Gerät mit aktuellem Browser (Laptop, Tablet oder Smartphone).
>
> Die vollständigen Datenschutzhinweise finden Sie unter [Adresse]/datenschutz. Bei Fragen wenden Sie sich an [Lehrkraft] oder an unsere/n Datenschutzbeauftragte/n [Kontakt].

## 11. Rückmeldungen an Lenguini (Validierungsphase)

Lenguini erhält aus dem Schulserver keine Daten. Wenn Lehrkräfte Lenguini Rückmeldung geben, etwa in Gesprächen oder Fragebögen, dann bitte:

- ohne Namen oder Arbeiten von Lernenden,
- ohne Bildschirmfotos, auf denen Namen oder Abgaben zu sehen sind.
