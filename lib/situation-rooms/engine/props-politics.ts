import { canvasTex, rng, textBlock, SANS } from "./textures";
import { fillRoom } from "../room-i18n";

/**
 * Raum B – Politik-Bankett im Rathaus von Lengione: drei Parteien im Stadtparlament.
 * Lenguini-Partei (A, orange, Tiger-Emblem – Lenguini selbst), Leopard-Partei (B, dunkelgrün),
 * Löwen-Partei (C, violett). Wahlplakate und Tischfahnen; der Stadtplan steht in lengione-map.ts.
 */
type T = (de: string, en: string) => string;
export type Animal = "tiger" | "leopard" | "lion";

export interface Party {
  animal: Animal;
  list: "A" | "B" | "C";
  color: string;
  /** zweite Farbe (Emblem, Akzente) */
  accent: string;
  name: string;
  slogan: string;
  project: string;
}

export function parties(t: T): Party[] {
  return [
    {
      animal: "tiger",
      list: "A",
      color: "#E8611C",
      accent: "#1C120C",
      name: t("Lenguini-Partei", "Lenguini Party"),
      slogan: t("Eine Halle für jedes Wetter.", "A hall for every kind of weather."),
      project: t("Neue Tennishalle am Fluss", "New indoor tennis centre by the river"),
    },
    {
      animal: "leopard",
      list: "B",
      color: "#2F6B55",
      accent: "#E3B24F",
      name: t("Leopard-Partei", "Leopard Party"),
      slogan: t("Kunstrasen: trainieren an 365 Tagen.", "Artificial turf: training 365 days a year."),
      project: t("Kunstrasenplatz für alle Vereine", "Artificial turf pitch for every club"),
    },
    {
      animal: "lion",
      list: "C",
      color: "#5E3B8C",
      accent: "#E9B45A",
      name: t("Löwen-Partei", "Lion Party"),
      slogan: t("Sport im Park – offen für alle.", "Sport in the park – open to everyone."),
      project: t("Sportpark mit freien Anlagen", "Sports park with free facilities"),
    },
  ];
}

/** Emblem: flacher Tierkopf in einem Kreis (Radius r). */
export function emblem(g: CanvasRenderingContext2D, a: Animal, cx: number, cy: number, r: number, ring = "#ffffff") {
  g.save();
  g.fillStyle = ring;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  const f = r * 0.62;
  const face = a === "tiger" ? "#F08A3C" : a === "leopard" ? "#E3B24F" : "#E9B45A";
  if (a === "lion") {
    // Mähne
    g.fillStyle = "#A9541C";
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      g.beginPath();
      g.ellipse(cx + Math.cos(ang) * f * 0.98, cy + Math.sin(ang) * f * 0.98 + f * 0.04, f * 0.36, f * 0.22, ang, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Ohren
  g.fillStyle = face;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(cx + s * f * 0.72, cy - f * 0.7, f * 0.3, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#1C120C";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(cx + s * f * 0.72, cy - f * 0.7, f * 0.15, 0, Math.PI * 2);
    g.fill();
  }
  // Gesicht
  g.fillStyle = face;
  g.beginPath();
  g.ellipse(cx, cy + f * 0.05, f * 0.95, f * 0.88, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#1C120C";
  g.fillStyle = "#1C120C";
  g.lineCap = "round";
  if (a === "tiger") {
    g.lineWidth = f * 0.09;
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(cx + s * f * 0.95, cy - f * 0.05 + k * f * 0.22);
        g.quadraticCurveTo(cx + s * f * 0.68, cy - f * 0.02 + k * f * 0.2, cx + s * f * (0.5 + k * 0.05), cy + f * (0.06 + k * 0.2));
        g.stroke();
      }
    }
    for (let k = -1; k <= 1; k++) {
      g.beginPath();
      g.moveTo(cx + k * f * 0.2, cy - f * 0.78);
      g.lineTo(cx + k * f * 0.14, cy - f * (0.5 - Math.abs(k) * 0.08));
      g.stroke();
    }
  } else if (a === "leopard") {
    const r0 = rng(5);
    g.lineWidth = f * 0.05;
    for (let i = 0; i < 11; i++) {
      const ang = r0() * Math.PI * 2;
      const d = f * (0.55 + r0() * 0.3);
      const x = cx + Math.cos(ang) * d * 0.95;
      const y = cy + Math.sin(ang) * d * 0.8 - f * 0.08;
      if (y > cy + f * 0.15 && Math.abs(x - cx) < f * 0.45) continue;
      g.beginPath();
      g.arc(x, y, f * 0.07, 0.4, Math.PI * 2 - 0.4);
      g.stroke();
    }
  }
  // Schnauze
  g.fillStyle = "#FFF6EA";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(cx + s * f * 0.2, cy + f * 0.36, f * 0.26, f * 0.2, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Augen, Nase
  g.fillStyle = "#1C120C";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(cx + s * f * 0.36, cy - f * 0.08, f * 0.08, f * 0.11, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.moveTo(cx - f * 0.15, cy + f * 0.15);
  g.lineTo(cx + f * 0.15, cy + f * 0.15);
  g.lineTo(cx, cy + f * 0.3);
  g.closePath();
  g.fill();
  g.restore();
}

/** Zeichnung des Projekts im hellen Feld des Plakats. */
function projectArt(g: CanvasRenderingContext2D, a: Animal, x: number, y: number, w: number, h: number, p: Party) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const ground = y + h * 0.8;
  // Himmel
  const sky = g.createLinearGradient(0, y, 0, ground);
  sky.addColorStop(0, "#F7EBD6");
  sky.addColorStop(1, "#FBF6EA");
  g.fillStyle = sky;
  g.fillRect(x, y, w, h);
  g.fillStyle = "#E4D3B4";
  g.fillRect(x, ground, w, h - (ground - y));
  g.lineJoin = "round";
  g.lineCap = "round";
  const ink = "#1C120C";
  if (a === "tiger") {
    // Tennishalle: Tonnendach mit Rippen, davor der Platz
    const hx = x + w * 0.5;
    const hw = w * 0.72;
    const hh = h * 0.5;
    g.fillStyle = "#ffffff";
    g.strokeStyle = ink;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(hx - hw / 2, ground - h * 0.12);
    g.lineTo(hx - hw / 2, ground - hh * 0.55);
    g.quadraticCurveTo(hx, ground - hh * 1.45, hx + hw / 2, ground - hh * 0.55);
    g.lineTo(hx + hw / 2, ground - h * 0.12);
    g.closePath();
    g.fill();
    g.stroke();
    g.lineWidth = 3;
    for (let i = 1; i < 7; i++) {
      const u = -hw / 2 + (hw / 7) * i;
      const top = ground - hh * 0.55 - (hh * 0.9) * (1 - (u / (hw / 2)) ** 2) * 0.62;
      g.beginPath();
      g.moveTo(hx + u, ground - h * 0.12);
      g.lineTo(hx + u, top);
      g.stroke();
    }
    g.fillStyle = p.color;
    g.fillRect(hx - w * 0.07, ground - h * 0.3, w * 0.14, h * 0.18);
    // Platz
    g.fillStyle = "#C8643A";
    g.beginPath();
    g.moveTo(x + w * 0.08, ground + h * 0.18);
    g.lineTo(x + w * 0.92, ground + h * 0.18);
    g.lineTo(x + w * 0.8, ground - h * 0.08);
    g.lineTo(x + w * 0.2, ground - h * 0.08);
    g.closePath();
    g.fill();
    g.strokeStyle = "#ffffff";
    g.lineWidth = 4;
    g.stroke();
    g.beginPath();
    g.moveTo(x + w * 0.14, ground + h * 0.05);
    g.lineTo(x + w * 0.86, ground + h * 0.05);
    g.stroke();
    // Ball
    g.fillStyle = "#D7E34A";
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x + w * 0.83, y + h * 0.2, h * 0.07, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = "#ffffff";
    g.beginPath();
    g.arc(x + w * 0.83 - h * 0.08, y + h * 0.2, h * 0.07, -0.9, 0.9);
    g.stroke();
  } else if (a === "leopard") {
    // Kunstrasenplatz von oben, leicht geneigt
    const px = x + w * 0.08;
    const py = y + h * 0.12;
    const pw = w * 0.84;
    const ph = h * 0.72;
    for (let i = 0; i < 10; i++) {
      g.fillStyle = i % 2 ? "#4E9A5E" : "#5BAA69";
      g.fillRect(px + (pw / 10) * i, py, pw / 10 + 1, ph);
    }
    g.strokeStyle = "#ffffff";
    g.lineWidth = 6;
    g.strokeRect(px + 12, py + 12, pw - 24, ph - 24);
    g.beginPath();
    g.moveTo(px + pw / 2, py + 12);
    g.lineTo(px + pw / 2, py + ph - 12);
    g.stroke();
    g.beginPath();
    g.arc(px + pw / 2, py + ph / 2, ph * 0.18, 0, Math.PI * 2);
    g.stroke();
    for (const s of [0, 1]) {
      const bx = s ? px + pw - 12 - pw * 0.14 : px + 12;
      g.strokeRect(bx, py + ph * 0.25, pw * 0.14, ph * 0.5);
      g.fillStyle = "#ffffff";
      g.fillRect(s ? px + pw - 12 : px + 4, py + ph * 0.42, 8, ph * 0.16);
    }
    // Flutlichtmasten
    g.strokeStyle = ink;
    g.lineWidth = 5;
    for (const [mx, my] of [
      [px - 4, py - 4],
      [px + pw + 4, py - 4],
    ]) {
      g.beginPath();
      g.moveTo(mx, my + ph * 0.2);
      g.lineTo(mx, y + 6);
      g.stroke();
      g.fillStyle = p.accent;
      g.fillRect(mx - 22, y + 4, 44, 18);
    }
  } else {
    // Sportpark: Bäume, Weg, Klimmzugstange, Basketballkorb, Bank
    g.strokeStyle = "#B99A6B";
    g.lineWidth = h * 0.09;
    g.beginPath();
    g.moveTo(x - 10, ground + h * 0.15);
    g.bezierCurveTo(x + w * 0.3, ground - h * 0.02, x + w * 0.6, ground + h * 0.16, x + w + 10, ground);
    g.stroke();
    const tree = (tx: number, s: number) => {
      g.fillStyle = "#6B4A2E";
      g.fillRect(tx - 6 * s, ground - h * 0.22 * s, 12 * s, h * 0.22 * s);
      g.fillStyle = "#5E8F57";
      g.strokeStyle = ink;
      g.lineWidth = 4;
      for (const [dx, dy, rr0] of [
        [0, -0.36, 0.13],
        [-0.07, -0.27, 0.1],
        [0.07, -0.27, 0.1],
      ]) {
        g.beginPath();
        g.arc(tx + dx * w * s, ground + dy * h * s, rr0 * h * s, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
    };
    tree(x + w * 0.1, 1.1);
    tree(x + w * 0.9, 1.25);
    tree(x + w * 0.66, 0.75);
    // Klimmzugstangen
    g.strokeStyle = ink;
    g.lineWidth = 7;
    for (const bx of [0.24, 0.36]) {
      g.beginPath();
      g.moveTo(x + w * bx, ground);
      g.lineTo(x + w * bx, ground - h * 0.34);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(x + w * 0.24, ground - h * 0.3);
    g.lineTo(x + w * 0.36, ground - h * 0.3);
    g.stroke();
    // Basketballkorb
    g.beginPath();
    g.moveTo(x + w * 0.52, ground);
    g.lineTo(x + w * 0.52, ground - h * 0.5);
    g.lineTo(x + w * 0.46, ground - h * 0.5);
    g.stroke();
    g.fillStyle = "#ffffff";
    g.fillRect(x + w * 0.4, ground - h * 0.62, w * 0.07, h * 0.16);
    g.strokeRect(x + w * 0.4, ground - h * 0.62, w * 0.07, h * 0.16);
    g.strokeStyle = p.accent;
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(x + w * 0.415, ground - h * 0.485, w * 0.03, h * 0.012, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#E07B2E";
    g.beginPath();
    g.arc(x + w * 0.58, ground - h * 0.05, h * 0.045, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/**
 * Wahlplakat (Hochformat) wie an der Laterne: Parteifarbe, Listenkästchen, große Parole, darunter
 * das Projekt, unten das weiße Parteiband und das kleine Impressum. Kein Bildchen, kein Emblem.
 */
export function partyPosterTex(p: Party, t: T) {
  return canvasTex(
    1000,
    1400,
    (g, w, h) => {
      g.fillStyle = p.color;
      g.fillRect(0, 0, w, h);
      // Offsetdruck: feines Raster, leichte Wolken
      const r = rng(p.list.charCodeAt(0));
      for (let i = 0; i < 5200; i++) {
        g.fillStyle = r() < 0.5 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.035)";
        g.fillRect(r() * w, r() * h, 2, 2);
      }
      // Faltkanten des gefalteten Plakats
      for (const y of [h * 0.5]) {
        g.fillStyle = "rgba(255,255,255,0.07)";
        g.fillRect(0, y - 1, w, 2);
        g.fillStyle = "rgba(0,0,0,0.06)";
        g.fillRect(0, y + 1, w, 2);
      }
      // Listenkästchen
      g.fillStyle = "#ffffff";
      g.fillRect(70, 70, 150, 150);
      g.fillStyle = p.color;
      g.font = `900 120px ${SANS}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(p.list, 145, 152);
      g.textAlign = "left";
      g.textBaseline = "alphabetic";
      g.fillStyle = "#ffffff";
      g.font = `700 36px ${SANS}`;
      g.fillText(t("Liste", "List").toUpperCase(), 250, 110);
      g.font = `600 34px ${SANS}`;
      g.fillStyle = "rgba(255,255,255,0.85)";
      g.fillText(t("Für Lengione", "For Lengione"), 250, 156);
      // Parole
      textBlock(g, p.slogan, 70, 400, w - 140, 128, `900 118px ${SANS}`, "#ffffff");
      // Projekt
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.fillRect(70, 960, 120, 8);
      g.font = `600 46px ${SANS}`;
      g.fillStyle = "#ffffff";
      g.fillText(p.project, 70, 1036, w - 140);
      // Parteiband
      g.fillStyle = "#ffffff";
      g.fillRect(0, 1140, w, 170);
      g.fillStyle = p.color;
      g.font = `900 72px ${SANS}`;
      g.fillText(p.name.toUpperCase(), 70, 1222, w - 140);
      g.font = `600 32px ${SANS}`;
      g.fillStyle = "#3a3330";
      g.fillText(t("Debatte heute Abend im Rathaus Lengione", "Debate tonight at Lengione town hall"), 72, 1278, w - 140);
      // Impressum
      g.font = `500 20px ${SANS}`;
      g.fillStyle = "rgba(255,255,255,0.75)";
      g.fillText(fillRoom(t("V.i.S.d.P.: {name}, Marktplatz 1, Lengione", "Promoted by {name}, Market Square 1, Lengione"), { name: p.name }), 70, 1368);
      void emblem;
      void projectArt;
    },
    { wrap: false },
  );
}

/** Tischfahne der Partei. */
export function partyFlagTex(p: Party) {
  return canvasTex(
    480,
    300,
    (g, w, h) => {
      g.fillStyle = p.color;
      g.fillRect(0, 0, w, h);
      emblem(g, p.animal, w / 2, h / 2, h * 0.36);
      g.fillStyle = "#ffffff";
      g.font = `800 44px ${SANS}`;
      g.textAlign = "left";
      g.fillText(p.list, 22, 56);
    },
    { wrap: false },
  );
}
