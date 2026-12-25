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
| Entwürfe zu den Aufgaben: Text und Whiteboard | Weiterarbeiten auf einem anderen Gerät | **nur die Lernenden selbst**. Die Lehrkraft sieht nur, dass jemand an einer Aufgabe arbeitet. |
| Arbeitsstand im Raum: Modell, Markierungen und Notizen im Material, Wortkarten, freie Notizen am Whiteboard, Gestaltung des Raums | Weiterarbeiten auf einem anderen Gerät | **nur die Lernenden selbst** |
| Abgaben: Text, Whiteboard als Bild, bei Aufgaben mit Modell eine kurze Zusammenfassung des Modellstands (höchstens 40 Zeilen) | Bewertung und Rückmeldung | Lehrkraft des Auftrags |
| Status je Aufgabe (offen, in Arbeit, abgegeben, überarbeiten, bestanden), Rückmeldungen, Zeitpunkte | Unterricht, Löschfristen | Lernende selbst, Lehrkraft des Auftrags |
| Geräte-Schlüssel und Weiterarbeiten-Code, beide nur als SHA-256-Hash | Anmeldung ohne Konto | niemand, nicht umkehrbar |
| Geteilte Geräte: Zeitpunkt der letzten Nutzung | Die Anmeldung endet nach zwei Stunden ohne Nutzung. | wird nirgends angezeigt |
| Je Antwort, Whiteboard und Teil des Arbeitsstands: zufällige Kennzeichen der Browserfenster, dazu Prüfsumme und Zeitpunkt ihrer letzten Speicherungen (höchstens zwei je Fenster, höchstens zwölf Fenster) | Zwei Geräte oder Fenster überschreiben sich nicht gegenseitig. Der Server erkennt, ob eine Fassung die andere nur fortsetzt. | wird nirgends angezeigt |

Frühere Fassungen werden nicht aufbewahrt. Die Prüfsummen sind kurze Zeichenfolgen zum Vergleichen und enthalten selbst keinen Text. Die zufälligen Kennzeichen gelten nur innerhalb eines Auftrags. Sie enthalten keine Angaben über das Gerät, und zwei Aufträge lassen sich damit nicht derselben Person zuordnen.

**Eigene Bilder:** Lernende können am Whiteboard und bei der Gestaltung ihres Raums eigene Bilder einfügen. Der Browser zeichnet sie vorher neu und kleiner. Dabei gehen Metadaten wie der Aufnahmeort verloren. Das Whiteboard bittet darum, keine Fotos zu verwenden, auf denen Personen zu erkennen sind. Lehrkräfte sollten das ebenfalls ansprechen.

**Berufskompass** (Modell im Berufs-Atelier): Er zeigt Berufe, die zu selbst gewählten Interessen passen. Er rechnet im Browser, bewertet niemanden und löst keine Entscheidung aus. Die Auswahl liegt wie jeder Arbeitsstand als Entwurf auf dem Schulserver. Die Lehrkraft erhält Interessen und vorgeschlagene Berufe nur, wenn die lernende Person eine Aufgabe mit diesem Modell abgibt; darauf weist die Aufgabe vor dem Abgeben hin. Lehrkräfte können das Modell je Auftrag ausschalten.

### Lehrkräfte

| Daten | Zweck |
|---|---|
| Anzeigename, Benutzername, Rolle (Lehrkraft oder Verwaltung) | Konto; der Anzeigename erscheint bei den Lernenden |
| Passwort, nur als scrypt-Hash | Anmeldung |
| Sitzungen, Einladungen und Passwort-Links, nur als Hash, mit Ablaufzeit | Anmeldung, Kontoverwaltung |
| Aufträge (Titel, Klasse oder Kurs, Aufgaben, Einstellungen) mit Zeitpunkt und zufälligem Kennzeichen der letzten Speicherung | Unterricht; zwei Fenster überschreiben sich nicht gegenseitig |
| Hochgeladenes Material (PDF). Bilder werden vorher in PDF umgewandelt und verlieren dabei ihre Metadaten. PDF-Dateien bleiben unverändert, auch der Name in den Dokumenteigenschaften. | Unterricht |

### Schule

Name der Schule und Kontakt für Datenschutzfragen. Beides ist öffentlich und erscheint in den Datenschutzhinweisen.

### Technisch

- **IP-Adressen:** Sie dienen nur dem Schutz vor dem Ausprobieren von Codes und Passwörtern. Sie liegen ausschließlich im Arbeitsspeicher, als Hash mit einem bei jedem Start neuen Zufallswert, und werden nach spätestens 20 Minuten verworfen.
- **Protokolle:** Zugriffsprotokolle schreibt weder der Lenguini-Dienst noch der mitgelieferte Caddy.

### Nicht erhoben

E-Mail-Adressen, Nachnamen, Klassenlisten, Geburtsdaten, Standort, Merkmale des Geräts oder Browsers, Nutzungsstatistiken. Es gibt keine Tracker und keine Werbung. Das Verhalten der Lernenden wird nicht ausgewertet, und es gibt keine automatisierten Entscheidungen: Bewertet wird ausschließlich durch die Lehrkraft.

### Im Browser der Lernenden

- **Speicher im Browser:** Die Arbeit liegt zusätzlich im Browser (localStorage), getrennt je Person und Auftrag. So geht bei einem Funkloch nichts verloren. „Abmelden“ löscht diese Daten sofort vom Gerät; ohne Abmelden gelten die Fristen in Abschnitt 5.
- **Geteilte Geräte:** Beim Beitreten wählen Lernende zwischen **Mein eigenes Gerät** und **Schulgerät oder geteilt**. Eine Vorauswahl gibt es nicht.
- **Sprachausgabe:** Sie nutzt nur Stimmen auf dem Gerät. Es werden keine Texte an Sprachdienste geschickt.
- **Sprachaufnahmen („Sprechen“ im Projektmodus):** Lernende können ihr Ergebnis einsprechen und sich anhören. Das Mikrofon startet erst nach einem Klick auf „Aufnehmen“ und nach der Freigabe im Browser. Die Aufnahmen bleiben im Browser (IndexedDB), getrennt je Person, Auftrag und Aufgabe, höchstens zehn je Aufgabe zu je höchstens fünf Minuten. Sie gehen weder an den Schulserver noch an die Lehrkraft, an Lenguini oder an Dritte. Lernende löschen sie einzeln selbst; „Abmelden“ und die Fristen in Abschnitt 5 löschen sie mit den übrigen Daten im Browser. Die Seite darf das Mikrofon nur für sich selbst nutzen (Permissions-Policy `microphone=(self)`), die Kamera gar nicht.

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
| Anmeldung von Lehrkräften | 4 Stunden nach der letzten Nutzung. Mit „Angemeldet bleiben“ 30 Tage. |
| Anmeldung von Lernenden (Cookie) | Auf eigenen Geräten 180 Tage. Auf geteilten Geräten beim Schließen des Browsers, spätestens 2 Stunden nach der letzten Nutzung. |
| Daten im Browser der Lernenden | Sofort mit „Abmelden“ oder „Meine Daten löschen“. Sonst, sobald auf dem Gerät wieder ein Auftrag geöffnet wird und die Frist abgelaufen ist: <br>• geteilte Geräte: mit dem Ende der Anmeldung. Arbeit, die noch nicht auf dem Schulserver liegt, bleibt bis zu 8 Tage, damit sie sich mit dem Weiterarbeiten-Code retten lässt.<br>• eigene Geräte: nach der für den Auftrag gewählten Zeit |
| Einladungen / Passwort-Links | 7 Tage bzw. 3 Tage, einmal verwendbar |
| Zähler gegen Ausprobieren und Überlastung | Nur im Arbeitsspeicher, spätestens nach 20 Minuten. Der Zähler für hochgeladene Dateien je Lehrkraft (ohne IP-Adresse) spätestens nach 65 Minuten. |
| Datensicherungen | Nach dem Sicherungskonzept der Schule. **Empfehlung: höchstens 30 Tage aufbewahren und verschlüsselt ablegen.** Sonst überdauern gelöschte Daten in der Sicherung. |

Die gewählte Frist sehen die Lernenden schon beim Beitreten. Eine Seite, die nur offen steht, verlängert keine Anmeldung: Anfragen, die sie ohne Eingabe von selbst stellt, zählen nicht als Nutzung.

## 6. Rechte der Betroffenen – so werden sie umgesetzt

| Recht | Umsetzung |
|---|---|
| Information (Art. 13) | Datenschutzhinweise unter `/datenschutz` mit Name und Datenschutz-Kontakt der Schule. Ein Hinweis beim Beitreten nennt Speicherort und Frist. |
| Auskunft (Art. 15) | Lernende sehen ihre gesamte Arbeit, auch die Entwürfe, und alle Rückmeldungen im Auftrag. Eine Kopie der Abgaben erstellt die Lehrkraft über **Abgaben → Alles drucken**; sie lässt sich als PDF speichern. Verlangt jemand auch eine Kopie der Entwürfe, kann die IT-Administration die Dateien dieser Person aus dem Datenordner bereitstellen (Ordner `abgaben`). |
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
  - Die Lehrkraft sieht nur Abgaben, keine Entwürfe und keinen Arbeitsstand.
- **Passwörter und Zugangsdaten:**
  - Passwörter haben mindestens 10 Zeichen und werden mit scrypt gehasht.
  - Sitzungen, Einladungen, Passwort-Links, Geräte-Schlüssel und Weiterarbeiten-Codes liegen nur als Hash vor.
  - Ein neues Passwort beendet alle bisherigen Sitzungen des Kontos.
  - Vergessene Anmeldungen enden von selbst: bei Lehrkräften nach 4 Stunden, auf geteilten Geräten der Lernenden nach 2 Stunden ohne Nutzung.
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
  - Arbeiten zwei Geräte oder Fenster an derselben Sache, überschreibt keines die neuere Fassung des anderen. Setzt eine Fassung die andere nur fort, gilt die neuere. Sind es zwei verschiedene, entscheidet die Person.
  - Ausbrüche aus dem Datenordner über Dateipfade sind ausgeschlossen.

**Verfügbarkeit und Belastbarkeit**

- Automatischer Neustart und Gesundheitsprüfung des Dienstes
- Grenzen gegen Überlastung
- Datensicherung nach Anleitung (README, Abschnitt 9)

**Datenschutz durch Technikgestaltung und Voreinstellungen (Art. 25)**

- Keine E-Mail-Adressen und keine Konten für Lernende; Vornamen oder Kürzel genügen.
- Löschfrist standardmäßig 90 Tage
- Ausdrückliche Wahl zwischen eigenem und geteiltem Gerät beim Beitreten
- „Abmelden“ löscht die Daten vom Gerät. Wird es vergessen, räumt der Browser beim nächsten Öffnen eines Auftrags auf.
- Vor dem Abgeben einer Aufgabe mit Modell steht dort, was die Lehrkraft erhält.
- Keine Dienste Dritter

**Überprüfung**

Automatische Tests prüfen bei jeder neuen Fassung:

- Rechte, Schutz vor CSRF, Dateipfade, Drosselung, Cookies und Kopfzeilen
- Löschen und Löschfristen, auf dem Server und im Browser
- Gleichzeitiges Arbeiten auf mehreren Geräten und Arbeiten mit unterbrochener Verbindung: nichts geht verloren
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
| **Datenkategorien** | Lernende: selbst gewählter Name, Arbeitsergebnisse und Entwürfe (Text, Whiteboard, Modellstand, Markierungen, Wortkarten, Notizen, Raumgestaltung), Bearbeitungsstatus, Rückmeldungen, Zeitpunkte, gehashte Zugangsschlüssel. Lehrkräfte: Anzeigename, Benutzername, Passwort-Hash, Aufträge, Material. Besondere Kategorien nach Art. 9 werden nicht abgefragt. |
| **Empfänger** | Keine externen Empfänger. Intern: die jeweilige Lehrkraft; IT-Administration (technisch). [Ggf. Auftragsverarbeiter: Schulträger/IT-Dienstleister] |
| **Drittlandübermittlung** | Keine |
| **Löschfristen** | Siehe Abschnitt 5; gewählte Frist je Auftrag: [30/90/180/365 Tage] |
| **TOM** | Siehe Abschnitt 7 |

## 9. Datenschutz-Folgenabschätzung

Die Verarbeitung ist eng begrenzt:

- pseudonyme Namen
- keine Abfrage besonderer Kategorien von Daten
- keine Auswertung des Verhaltens und keine automatisierten Entscheidungen (zum Berufskompass siehe Abschnitt 3)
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
> - Zu Hause speichert der Browser die Arbeit zusätzlich auf dem Gerät, das Ihr Kind benutzt. „Abmelden“ löscht sie dort.
> - Ihr Kind kann sein Ergebnis einsprechen und sich anhören. Diese Aufnahmen bleiben auf dem Gerät und werden nicht an die Schule oder an andere übertragen.
> - Benötigt wird ein Gerät mit aktuellem Browser (Laptop, Tablet oder Smartphone).
>
> Die vollständigen Datenschutzhinweise finden Sie unter [Adresse]/datenschutz. Bei Fragen wenden Sie sich an [Lehrkraft] oder an unsere/n Datenschutzbeauftragte/n [Kontakt].

## 11. Rückmeldungen an Lenguini (Validierungsphase)

Lenguini erhält aus dem Schulserver keine Daten. Wenn Lehrkräfte Lenguini Rückmeldung geben, etwa in Gesprächen oder Fragebögen, dann bitte:

- ohne Namen oder Arbeiten von Lernenden,
- ohne Bildschirmfotos, auf denen Namen oder Abgaben zu sehen sind.
