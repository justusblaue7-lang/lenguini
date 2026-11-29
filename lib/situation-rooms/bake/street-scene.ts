import * as THREE from "three";
import { trackMat } from "../engine/kit";
import { canvasTex, rng, HAND } from "../engine/textures";
import { STREET } from "../engine/rooms/street";
import type { LightId } from "../store";
import type { BakeScene } from "./bake";
import { Facade, brickTex, plasterTex, signTex, settle, tiled, flat, windowGlass } from "./street-kit";

/**
 * Der Boulevard vor dem Atrium (A – Der ideale Job), nur zum Backen: Gehweg mit Granitplatten und
 * Mosaikstreifen, Parkstreifen, rote Radwege, Fahrspuren, Rasengleis der Straßenbahn; gegenüber
 * eine Zeile Gründerzeithäuser – Stuck, Erker, Balkone, Mansarddächer mit Gauben – mit Bäckerei,
 * Café, Apotheke, Buchhandlung, Späti, Blumenladen, Fahrradladen und Coworking im Erdgeschoss.
 * Durch die Querstraße sieht man tiefer in die Stadt; dahinter Kirchturm, Kräne, Fernsehturm.
 */
export function streetScene(): BakeScene {
  const root = new THREE.Group();
  const Y = STREET.y;
  const r = rng(31);
  const lit: THREE.MeshLambertMaterial[] = [];

  // ---- Boden ------------------------------------------------------------------------------
  const X0 = STREET.facadeX - 6;
  const X1 = -7.2;
  const Z0 = -90;
  const Z1 = 90;
  const k = 70; // px je m
  const groundTex = canvasTex(
    Math.round((X1 - X0) * k),
    Math.round((Z1 - Z0) * k),
    (g, w, h) => {
      const X = (x: number) => (x - X0) * (w / (X1 - X0));
      const Z = (z: number) => (z - Z0) * (h / (Z1 - Z0));
      const K = w / (X1 - X0);
      const band = (xa: number, xb: number, col: string) => {
        g.fillStyle = col;
        g.fillRect(X(Math.min(xa, xb)), 0, Math.abs(X(xb) - X(xa)), h);
      };
      const S = STREET;
      // Asphalt
      band(S.curbNear, S.curbFar, "#77736d");
      for (let i = 0; i < 26000; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${r() * 0.06})`;
        g.fillRect(X(S.curbFar) + r() * (X(S.curbNear) - X(S.curbFar)), r() * h, 2, 2);
      }
      // Gehwege: Granitplatten in der Mitte, Mosaik (Kleinpflaster) an den Rändern
      for (const [a, b] of [
        [S.curbNear, X1],
        [X0, S.curbFar],
      ]) {
        band(a, b, "#a7a199");
        const mid0 = a + (b - a) * 0.3;
        const mid1 = a + (b - a) * 0.72;
        band(mid0, mid1, "#c2bdb4");
        g.strokeStyle = "rgba(70,64,58,0.55)";
        g.lineWidth = 2;
        for (let z = Z0; z < Z1; z += 1.5) {
          g.beginPath();
          g.moveTo(X(Math.min(mid0, mid1)), Z(z));
          g.lineTo(X(Math.max(mid0, mid1)), Z(z));
          g.stroke();
        }
        g.beginPath();
        g.moveTo(X((mid0 + mid1) / 2), 0);
        g.lineTo(X((mid0 + mid1) / 2), h);
        g.stroke();
        // Mosaik
        for (const [ma, mb] of [
          [Math.min(a, b), Math.min(mid0, mid1)],
          [Math.max(mid0, mid1), Math.max(a, b)],
        ])
          for (let i = 0; i < (mb - ma) * (Z1 - Z0) * 40; i++) {
            const v = 120 + r() * 60;
            g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
            g.fillRect(X(ma) + r() * (X(mb) - X(ma)), r() * h, 0.07 * K, 0.07 * K);
          }
        // Bordstein
        g.fillStyle = "#d4cfc5";
        g.fillRect(X(a) - (a < b ? 0 : 0.3 * K), 0, 0.3 * K, h);
      }
      // Radwege rot
      band(S.curbNear, S.curbNear - 2.3, "#a7a199");
      band(S.bikeNear[0], S.bikeNear[1], "#a5553f");
      band(S.bikeFar[0], S.bikeFar[1], "#a5553f");
      // Parkstreifen (Pflaster)
      band(S.curbNear, S.bikeNear[0], "#8d8880");
      band(S.bikeFar[1], S.curbFar, "#8d8880");
      // Rasengleis
      band(S.tram[0], S.tram[1], "#7f9a5e");
      for (let i = 0; i < 40000; i++) {
        g.fillStyle = `rgba(${60 + r() * 40},${100 + r() * 50},${40 + r() * 30},0.35)`;
        g.fillRect(X(S.tram[0]) + r() * (X(S.tram[1]) - X(S.tram[0])), r() * h, 3, 3);
      }
      g.fillStyle = "#cfc9be";
      g.fillRect(X(S.tram[0]) - 0.25 * K, 0, 0.25 * K, h);
      g.fillRect(X(S.tram[1]), 0, 0.25 * K, h);
      // Schienen
      g.fillStyle = "#4e4b47";
      for (const c of S.rails) for (const o of [-0.72, 0.72]) g.fillRect(X(c + o) - 0.04 * K, 0, 0.08 * K, h);
      // Markierungen
      g.fillStyle = "rgba(244,240,232,0.85)";
      for (const x of [S.bikeNear[1], S.bikeFar[0]]) g.fillRect(X(x) - 0.06 * K, 0, 0.12 * K, h);
      // Fahrradsymbole
      g.font = `700 ${1.2 * K}px sans-serif`;
      for (const xx of [(S.bikeNear[0] + S.bikeNear[1]) / 2, (S.bikeFar[0] + S.bikeFar[1]) / 2])
        for (let z = Z0 + 8; z < Z1; z += 24) {
          g.save();
          g.translate(X(xx), Z(z));
          g.rotate(-Math.PI / 2);
          g.fillText("🚲", -0.6 * K, 0.4 * K);
          g.restore();
        }
      // Zebrastreifen an der Querstraße
      for (let i = 0; i < 9; i++) g.fillRect(X(S.curbFar) + i * 1.0 * K, Z(STREET.side[0] - 3), 0.5 * K, 3 * K);
      // Querstraße (Asphalt bis zur Fassade)
      g.fillStyle = "#77736d";
      g.fillRect(X(X0), Z(STREET.side[0]), X(S.curbFar) - X(X0), Z(STREET.side[1]) - Z(STREET.side[0]));
      // Baumscheiben auf den Gehwegen
      g.fillStyle = "#5c4c3d";
      for (const [x, z] of STREET.treesNear.concat(STREET.treesFar)) g.fillRect(X(x) - 0.75 * K, Z(z) - 0.75 * K, 1.5 * K, 1.5 * K);
      // Kreide vor dem Café
      g.font = `700 ${0.5 * K}px ${HAND}`;
      g.fillStyle = "rgba(250,246,238,0.8)";
      g.fillText("☺", X(-35.6), Z(-6));
    },
    { wrap: false, aniso: 16 },
  );
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: groundTex })));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((X0 + X1) / 2, Y, (Z0 + Z1) / 2);
  root.add(ground);
  // Bordsteinkanten als Stufe
  for (const x of [STREET.curbNear, STREET.curbFar]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, Z1 - Z0), flat("#d4cfc5"));
    c.position.set(x + (x === STREET.curbNear ? 0.15 : -0.15), Y + 0.0, 0);
    root.add(c);
  }

  // ---- Gründerzeitzeile gegenüber (x = facadeX, Blick nach −x) -----------------------------
  const plasters = ["#e8dcc6", "#d9c19a", "#c9d3cf", "#e3c9b4", "#d5cdbf", "#e9e0cd", "#c8b79c", "#dfd3bb"].map((c, i) => tiled(plasterTex({ base: c, seed: 10 + i })));
  const stucco = flat("#f1ebe0");
  const sandstone = flat("#d8ccb4");
  const winFrame = flat("#f4f0e8");
  const darkFrame = flat("#2f3b37");
  const glassA = windowGlass("#56636a", "#ffcf96");
  const glassB = windowGlass("#7a888e", "#ffdcaa");
  const shopGlass = windowGlass("#3f494d", "#ffd39a");
  lit.push(glassA, shopGlass);
  const roofSlate = flat("#5d5f63");
  const roofTile = flat("#9b5b45");
  const iron = flat("#2b2725");
  const brick = tiled(brickTex({ base: "#9a4a33", mortar: "#cbbfae", seed: 21 }));
  const shops = [
    { t: "BÄCKEREI", s: "Brot · Brötchen · Kuchen", bg: "#f3e6cc", fg: "#7a3c2c", font: "serif" as const, awn: "#b5533a" },
    { t: "Café Kranich", s: "Frühstück den ganzen Tag", bg: "#1f3a33", fg: "#e9d8b4", font: "hand" as const, awn: "#2f5d4f" },
    { t: "APOTHEKE", s: "", bg: "#ffffff", fg: "#c8372d", font: "sans" as const, awn: "" },
    { t: "Buchhandlung", s: "Bücher · Karten · Lesungen", bg: "#2b3a55", fg: "#f2e6c9", font: "serif" as const, awn: "#2b3a55" },
    { t: "SPÄTI", s: "Getränke · Snacks · Zeitungen", bg: "#e7c85a", fg: "#1C120C", font: "sans" as const, awn: "" },
    { t: "Blumen Lindner", s: "", bg: "#f6efe2", fg: "#5b7a47", font: "hand" as const, awn: "#5b7a47" },
    { t: "FAHRRÄDER", s: "Verkauf · Reparatur", bg: "#2f5d7a", fg: "#f6efe2", font: "sans" as const, awn: "" },
    { t: "Werk 12 · Coworking", s: "Tagesplätze frei", bg: "#f2ede4", fg: "#F26A21", font: "sans" as const, awn: "" },
    { t: "Bio-Markt", s: "regional & frisch", bg: "#6f8f55", fg: "#ffffff", font: "sans" as const, awn: "#6f8f55" },
  ];
  const f = new Facade({ origin: [STREET.facadeX, Y, 90], u: [0, 0, -1], n: [1, 0, 0] });
  // Häuser entlang u (z = 90 − u); Lücke für die Querstraße
  const side0 = 90 - STREET.side[1];
  const side1 = 90 - STREET.side[0];
  let u = 0;
  let shopI = 0;
  let houseI = 0;
  while (u < 180) {
    if (u >= side0 - 0.1 && u < side1) {
      u = side1;
      continue;
    }
    const w = Math.min(14 + Math.floor(r() * 4) * 2.5, (u < side0 ? side0 : 180) - u);
    if (w < 6) {
      u += w;
      continue;
    }
    const floors = 5;
    const fh = 3.6;
    const gh = 4.4;
    const H = gh + (floors - 1) * fh;
    const pm = plasters[houseI % plasters.length];
    const isBrick = houseI % 6 === 4;
    const wall = isBrick ? brick : pm;
    f.body(wall, u, u + w, H, 14, [[u + 1.0, u + w - 1.0, 0.0, 3.6, 0.6]], flat("#3a3431"));
    // Sockel/Erdgeschoss-Gesims, Stockwerksgesimse, Traufgesims
    f.box(sandstone, u, gh - 0.35, w, 0.35, 0, 0.22);
    for (let fl = 1; fl < floors; fl++) f.box(stucco, u, gh + fl * fh - 0.18, w, 0.18, 0, 0.12);
    f.box(stucco, u - 0.1, H - 0.1, w + 0.2, 0.5, 0, 0.55);
    // Fenster je Geschoss
    const nWin = Math.max(3, Math.round(w / 2.6));
    const pitch = w / nWin;
    const erker = !isBrick && w > 15 && r() < 0.6 ? Math.floor(nWin / 2) : -1;
    for (let fl = 1; fl < floors; fl++) {
      const v = gh + (fl - 1) * fh + 0.85;
      for (let i = 0; i < nWin; i++) {
        const wu = u + i * pitch + pitch / 2 - 0.65;
        if (i === erker) continue;
        const glass = r() < 0.35 ? glassB : glassA;
        f.box(glass, wu, v, 1.3, 2.1, 0.0, 0.02);
        // Kastenfenster: Rahmen, Kämpfer, Mittelpfosten
        f.box(winFrame, wu - 0.05, v - 0.05, 1.4, 0.1, 0.0, 0.08);
        f.box(winFrame, wu - 0.05, v + 2.05, 1.4, 0.1, 0.0, 0.08);
        f.box(winFrame, wu - 0.05, v, 0.1, 2.1, 0.0, 0.08);
        f.box(winFrame, wu + 1.25, v, 0.1, 2.1, 0.0, 0.08);
        f.box(winFrame, wu + 0.6, v, 0.07, 2.1, 0.02, 0.05);
        f.box(winFrame, wu, v + 1.45, 1.3, 0.07, 0.02, 0.05);
        // Gardine bei manchen
        if (r() < 0.35) f.box(flat("#f2eee6"), wu + 0.05, v + 0.9, 0.5, 1.1, 0.025, 0.01);
        // Stuck: Verdachung, Faschen, Brüstung
        if (!isBrick) {
          f.box(stucco, wu - 0.22, v + 2.15, 1.74, 0.16, 0.0, 0.2);
          if (fl === 1 || fl === 2) {
            // Dreiecksgiebel als flache Pyramide
            const ped = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.45, 4, 1), stucco);
            ped.position.set(...f.pos(wu + 0.65, v + 2.55, 0.08));
            ped.rotation.y = Math.PI / 4;
            ped.scale.set(1, 1, 0.16);
            f.g.add(ped);
          }
          f.box(stucco, wu - 0.15, v - 0.6, 1.6, 0.5, 0.0, 0.06);
          for (const s of [-0.18, 1.33]) f.box(stucco, wu + s, v - 0.1, 0.15, 2.25, 0.0, 0.07);
        }
        f.box(sandstone, wu - 0.1, v - 0.14, 1.5, 0.08, 0.0, 0.18);
        // Balkone (Mittelachsen, 2. und 3. OG)
        if (!isBrick && (fl === 2 || fl === 3) && (i === 1 || i === nWin - 2) && w > 12) {
          f.box(sandstone, wu - 0.6, v - 0.2, 2.5, 0.16, 0.0, 1.1);
          for (let b = 0; b <= 10; b++) f.rod(iron, [wu - 0.55 + b * 0.24, v - 0.04, 1.05], [wu - 0.55 + b * 0.24, v + 0.95, 1.05], 0.012);
          f.rod(iron, [wu - 0.6, v + 0.95, 1.05], [wu + 1.9, v + 0.95, 1.05], 0.025);
          if (r() < 0.7) {
            for (let p = 0; p < 3; p++) {
              const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 + r() * 0.15, 1), flat(p % 2 ? "#6f8f55" : "#5b7a47"));
              leaf.position.set(...f.pos(wu - 0.3 + p * 0.9, v + 0.35, 0.7));
              f.g.add(leaf);
              f.box(flat("#b5533a"), wu - 0.5 + p * 0.9, v - 0.04, 0.4, 0.25, 0.5, 0.3);
            }
            if (r() < 0.5) f.box(flat(r() < 0.5 ? "#F26A21" : "#3A6EA5"), wu - 0.4, v + 0.5, 1.6, 0.45, 1.02, 0.02);
          }
        }
      }
    }
    // Erker über drei Geschosse
    if (erker >= 0) {
      const eu = u + erker * pitch + pitch / 2 - 1.4;
      const v0 = gh + 0.3;
      const eh = fh * 3 - 0.2;
      f.box(pm, eu, v0, 2.8, eh, 0, 0.9);
      f.box(stucco, eu - 0.1, v0 - 0.25, 3.0, 0.3, 0, 1.0);
      f.box(stucco, eu - 0.1, v0 + eh, 3.0, 0.3, 0, 1.0);
      for (let fl = 0; fl < 3; fl++) {
        const v = v0 + fl * fh + 0.55;
        f.box(glassA, eu + 0.35, v, 2.1, 2.0, 0.9, 0.02);
        f.box(winFrame, eu + 0.3, v - 0.05, 2.2, 0.1, 0.9, 0.06);
        f.box(winFrame, eu + 0.3, v + 2.0, 2.2, 0.1, 0.9, 0.06);
        for (const s of [0.3, 1.03, 1.76, 2.43]) f.box(winFrame, eu + s, v, 0.07, 2.05, 0.9, 0.06);
      }
      // Kuppelhaube des Erkers
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), roofSlate);
      cap.position.set(...f.pos(eu + 1.4, v0 + eh + 0.3, 0.45));
      cap.scale.set(1, 0.9, 0.55);
      f.g.add(cap);
    }
    // Mansarddach mit Gauben, Schornsteine
    const roofM = houseI % 3 === 1 ? roofTile : roofSlate;
    const mans = new THREE.Mesh(new THREE.BoxGeometry(4.0, w, 2.0), roofM);
    mans.position.set(...f.pos(u + w / 2, H + 1.6, -1.0));
    mans.rotation.set(0, 0, 0);
    // Mansardfläche: geneigte Platte
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, 3.6), roofM);
    slab.position.set(...f.pos(u + w / 2, H + 1.55, -1.2));
    slab.rotation.y = Math.atan2(-f.f.u[2], f.f.u[0]);
    slab.rotateX(-1.15);
    f.g.add(slab);
    f.box(roofM, u, H + 3.0, w, 0.2, -12, 10.6);
    void mans;
    for (let i = 0; i < nWin; i += 2) {
      const du = u + i * pitch + pitch / 2 - 0.55;
      f.box(stucco, du - 0.1, H + 0.55, 1.3, 1.9, -1.6, 1.2);
      f.box(glassA, du + 0.1, H + 0.75, 0.9, 1.3, -0.39, 0.02);
      const pr = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.6, 4), roofM);
      pr.position.set(...f.pos(du + 0.55, H + 2.75, -1.0));
      pr.rotation.y = Math.PI / 4;
      pr.scale.set(1, 1, 0.9);
      f.g.add(pr);
    }
    for (const cu of [u + 2, u + w - 3]) f.box(brick, cu, H + 2.4, 0.8, 2.6, -4, 0.6);
    if (r() < 0.4) f.rod(flat("#55605b"), [u + w * 0.6, H + 3.2, -5], [u + w * 0.6, H + 5.2, -5], 0.03);
    // Erdgeschoss: Laden mit Schaufenster, Tür, Schild, Markise
    const sp = shops[shopI % shops.length];
    shopI++;
    f.box(darkFrame, u + 0.9, 0, w - 1.8, 0.45, 0, 0.12);
    const doorU = u + w - 2.6;
    f.box(shopGlass, u + 1.1, 0.45, doorU - u - 1.3, 2.75, -0.55, 0.02);
    for (let x = u + 1.0; x < doorU; x += 2.2) f.box(darkFrame, x, 0.45, 0.08, 2.75, -0.58, 0.1);
    f.box(darkFrame, u + 1.0, 3.18, w - 2.0, 0.1, -0.58, 0.1);
    f.box(flat("#3a2f28"), doorU + 0.1, 0, 1.3, 2.7, -0.55, 0.05);
    f.box(shopGlass, doorU + 0.25, 1.0, 1.0, 1.4, -0.48, 0.02);
    f.plane(trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: signTex(sp.t, { bg: sp.bg, fg: sp.fg, font: sp.font, sub: sp.s || undefined, w: 2048, h: 360 }) })), u + 1.2, 3.35, w - 2.4, 0.75, 0.04);
    if (sp.awn) {
      const aw = trackMat(
        new THREE.MeshLambertMaterial({
          color: "#ffffff",
          map: canvasTex(
            512,
            64,
            (g, cw, ch) => {
              for (let i = 0; i < 14; i++) {
                g.fillStyle = i % 2 ? "#efe6d6" : sp.awn;
                g.fillRect((i * cw) / 14, 0, cw / 14 + 1, ch);
              }
            },
            { wrap: false },
          ),
          side: THREE.DoubleSide,
        }),
      );
      const awn = f.box(aw, u + 1.2, 3.1, doorU - u - 1.4, 0.05, 0, 1.6);
      awn.rotation.x = 0;
      awn.rotateX(0.32);
    }
    // Apotheke: rotes A als Ausleger
    if (sp.t === "APOTHEKE") {
      f.box(flat("#c8372d"), u + 1.0, 3.6, 0.9, 1.0, 0.1, 0.12);
      f.box(flat("#ffffff"), u + 1.25, 3.8, 0.4, 0.6, 0.23, 0.01);
    }
    // Hausnummer-Leuchte, Klingelschild, Fallrohr
    f.box(flat("#2f3b37"), u + w - 0.2, 0, 0.12, H, 0.12, 0.12);
    u += w;
    houseI++;
  }
  root.add(settle(f.g));

  // ---- Querstraße: zurückgesetzte Häuser, Kirchturm --------------------------------------------
  const far = new THREE.Group();
  const addBox = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y + h / 2, z);
    b.rotation.y = ry;
    far.add(b);
    return b;
  };
  // Seitenstraße: Häuserfronten links und rechts bis in die Tiefe
  for (const zz of [STREET.side[0] - 7, STREET.side[1] + 7])
    for (let x = STREET.facadeX - 4; x > STREET.facadeX - 160; x -= 16) {
      const h = 18 + r() * 5;
      addBox(plasters[Math.floor(r() * plasters.length)], x - 8, Y, zz, 15.5, h, 14);
      for (let fl = 0; fl < 5; fl++)
        for (let i = 0; i < 5; i++) addBox(glassA, x - 14.5 + i * 3, Y + 1.2 + fl * 3.6, zz + (zz < 0 ? 7.02 : -7.02), 1.2, 2.0, 0.04);
      addBox(roofSlate, x - 8, Y + h, zz, 15.5, 2.5, 12);
    }
  addBox(flat("#77736d"), STREET.facadeX - 80, Y - 0.01, (STREET.side[0] + STREET.side[1]) / 2, 160, 0.01, STREET.side[1] - STREET.side[0]);
  // Kirchturm am Ende der Querstraße
  addBox(brick, STREET.facadeX - 175, Y, (STREET.side[0] + STREET.side[1]) / 2, 10, 46, 10);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(7.2, 30, 4), flat("#6f8a7f"));
  spire.position.set(STREET.facadeX - 175, Y + 61, (STREET.side[0] + STREET.side[1]) / 2);
  spire.rotation.y = Math.PI / 4;
  far.add(spire);
  // Dachlandschaft dahinter
  for (let i = 0; i < 90; i++) {
    const x = STREET.facadeX - 30 - r() * 420;
    const z = -320 + r() * 640;
    if (z > STREET.side[0] - 15 && z < STREET.side[1] + 15 && x > STREET.facadeX - 170) continue;
    const h = 17 + r() * 8;
    addBox(plasters[i % plasters.length], x, Y, z, 14 + r() * 10, h, 12 + r() * 6, r() * 0.2);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(11, 5, 4), r() < 0.5 ? roofSlate : roofTile);
    roof.position.set(x, Y + h + 2.5, z);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 0.6);
    far.add(roof);
  }
  // Kräne, Fernsehturm, Hochhäuser am Horizont
  for (const [cx, cz, ry] of [
    [-150, -110, 0.4],
    [-260, 160, -0.8],
  ]) {
    for (let i = 0; i < 20; i++) addBox(flat("#e7c85a"), cx, Y + i * 3.2, cz, 2, 3.2, 2);
    addBox(flat("#e7c85a"), cx + 16 * Math.cos(ry), Y + 64, cz - 16 * Math.sin(ry), 56, 1.6, 1.6, ry);
    addBox(flat("#3b3f40"), cx - 10 * Math.cos(ry), Y + 62, cz + 10 * Math.sin(ry), 6, 3, 3, ry);
  }
  const tv = { x: -820, z: -300 };
  addBox(flat("#c9c4bb"), tv.x, Y, tv.z, 14, 250, 14);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(16, 28, 18), flat("#9ea3a6"));
  ball.position.set(tv.x, Y + 215, tv.z);
  far.add(ball);
  addBox(flat("#d9d3c8"), tv.x, Y + 230, tv.z, 3, 80, 3);
  for (let i = 0; i < 22; i++) {
    const a = Math.PI * (0.65 + r() * 0.7);
    const d = 500 + r() * 800;
    const h = 40 + r() * 110;
    addBox([plasters[i % 8], flat("#a8b3b7"), flat("#8d989c")][i % 3], Math.cos(a) * d, Y, Math.sin(a) * d, 20 + r() * 20, h, 20 + r() * 20, r());
  }
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), flat("#99948b"));
  outer.rotation.x = -Math.PI / 2;
  outer.position.set(0, Y - 0.3, 0);
  far.add(outer);
  // Café-Tische und Litfaßsäule auf dem Gehweg gegenüber (niedrig, gebacken)
  for (let i = 0; i < 4; i++) {
    const z = -14 + i * 2.2;
    addBox(flat("#2b2725"), STREET.facadeX + 2.2, Y, z, 0.06, 0.74, 0.06);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.03, 20), flat("#e9e1d3"));
    top.position.set(STREET.facadeX + 2.2, Y + 0.74, z);
    far.add(top);
    for (const s of [-0.5, 0.5]) addBox(flat("#5b7a47"), STREET.facadeX + 2.2 + s, Y, z, 0.4, 0.45, 0.4);
  }
  const lit2 = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 3.2, 24), trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: litfass() })));
  lit2.position.set(STREET.curbFar - 1.4, Y + 1.6, 26);
  lit2.userData.keep = true;
  far.add(lit2);
  const capL = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.5, 24), flat("#2f3b37"));
  capL.position.set(STREET.curbFar - 1.4, Y + 3.45, 26);
  far.add(capL);
  root.add(settle(far, 3.6));

  const setMood = (id: LightId) => {
    const night = id === "nacht";
    const dusk = id === "abend";
    for (const m of lit) m.emissiveIntensity = night ? 0.9 : dusk ? 0.25 : 0;
    glassB.emissiveIntensity = night ? 0.3 : 0;
  };
  return {
    group: root,
    setMood,
    shadow: { center: [-24, Y, 0], half: 70, size: 8192, bias: -0.0001, normalBias: 0.06 },
    inkFade: [30, 360, 0.35],
  };
}

function litfass() {
  return canvasTex(
    1024,
    1024,
    (g, w, h) => {
      const r = rng(4);
      g.fillStyle = "#e9e1d3";
      g.fillRect(0, 0, w, h);
      const cols = ["#F26A21", "#3A6EA5", "#e7c85a", "#2f5d4f", "#d9553e", "#1C120C"];
      for (let i = 0; i < 8; i++) {
        const x = (i % 4) * (w / 4) + 10;
        const y = Math.floor(i / 4) * (h / 2) + 20;
        g.fillStyle = cols[i % cols.length];
        g.fillRect(x, y, w / 4 - 20, h / 2 - 40);
        g.fillStyle = "rgba(255,255,255,0.85)";
        g.font = `800 ${40 + r() * 30}px sans-serif`;
        g.fillText(["KONZERT", "THEATER", "MARKT", "KINO", "LESUNG", "FLOHMARKT", "JAZZ", "OPEN AIR"][i], x + 16, y + 90);
      }
    },
    { wrap: false },
  );
}
