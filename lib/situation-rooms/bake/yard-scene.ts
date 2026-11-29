import * as THREE from "three";
import { trackMat } from "../engine/kit";
import { canvasTex, rng, HAND, SANS } from "../engine/textures";
import { YARD } from "../engine/rooms/yard";
import type { LightId } from "../store";
import type { BakeScene } from "./bake";
import { Facade, brickTex, plasterTex, signTex, cobbleTex, settle, tiled, flat, windowGlass } from "./street-kit";

/**
 * Der Fabrikhof (nur zum Backen): drei Backsteinbauten um ein Kopfsteinpflaster – West: alte
 * Schraubenfabrik mit Kaffeerösterei, Durchfahrt zur Straße und Siebdruckerei; Nord: Speicher mit
 * Laderampe, Fahrradwerkstatt, Feuertreppe und Wandbild; Süd: Repair-Café mit Efeu und
 * Dachterrasse. Dahinter Schornstein, Wasserturm, Kran, Fernsehturm, ferne Hochhäuser.
 */
export function yardScene(): BakeScene {
  const root = new THREE.Group();
  const Y = YARD.y;
  const r = rng(23);

  // Materialien
  const brickRed = tiled(brickTex({ base: "#9a4a33", mortar: "#cbbfae", seed: 3 }));
  const brickYellow = tiled(brickTex({ base: "#c9a46a", mortar: "#d9cfbf", seed: 7 }));
  const brickDark = tiled(brickTex({ base: "#7a3c2c", mortar: "#b3a594", seed: 9 }));
  const plaster = tiled(plasterTex({ base: "#e4dccd", seed: 4 }));
  const plasterOchre = tiled(plasterTex({ base: "#d9b77e", seed: 6 }));
  const steel = flat("#2f3b37");
  const steelGrey = flat("#6d7471");
  const concrete = flat("#b8b2a8");
  const sandstone = flat("#d8ccb4");
  const dark = flat("#26221f");
  const wood = flat("#8a6a46");
  const glassA = windowGlass("#4f5b60", "#ffc88a");
  const glassB = windowGlass("#6b7a80", "#ffd6a0");
  const glassShop = windowGlass("#3d4446", "#ffcf96");
  const lit: THREE.MeshLambertMaterial[] = [glassA, glassShop];

  // ---- Boden: Kopfsteinpflaster mit Rinne, Gullys, Kreide, Ölflecken --------------------------
  const ex: [number, number, number, number] = [YARD.x0 - 2, YARD.z0 - 2, YARD.x1 + 0.5, YARD.z1 + 2];
  const groundTex = cobbleTex(ex, {
    pxPerM: 200,
    seed: 13,
    extra: (g, X, Z, k) => {
      // Granitrinne vor den Fassaden und längs der Mitte
      g.fillStyle = "#9c968c";
      g.fillRect(X(YARD.x0), 0, 0.5 * k, g.canvas.height);
      g.fillRect(0, Z(YARD.z0), g.canvas.width, 0.5 * k);
      g.fillRect(0, Z(YARD.z1) - 0.5 * k, g.canvas.width, 0.5 * k);
      g.fillStyle = "#8b857b";
      g.fillRect(X(-21.2), 0, 0.35 * k, g.canvas.height);
      // Betonvorplatz vor dem Tor
      g.fillStyle = "#b9b4aa";
      g.fillRect(X(-9.6), Z(-3.4), X(-6.5) - X(-9.6), Z(2.2) - Z(-3.4));
      g.strokeStyle = "rgba(60,55,50,0.4)";
      g.lineWidth = 3;
      for (let z = -3.4; z <= 2.2; z += 1.12) {
        g.beginPath();
        g.moveTo(X(-9.6), Z(z));
        g.lineTo(X(-6.5), Z(z));
        g.stroke();
      }
      // Gullys
      for (const [x, z] of [
        [-21.05, -6],
        [-21.05, 8],
        [-12, -19],
      ]) {
        g.fillStyle = "#3a3836";
        g.fillRect(X(x) - 0.25 * k, Z(z) - 0.25 * k, 0.5 * k, 0.5 * k);
        g.strokeStyle = "#1f1d1b";
        g.lineWidth = 4;
        for (let i = 1; i < 6; i++) {
          g.beginPath();
          g.moveTo(X(x) - 0.25 * k, Z(z) - 0.25 * k + (i * 0.5 * k) / 6);
          g.lineTo(X(x) + 0.25 * k, Z(z) - 0.25 * k + (i * 0.5 * k) / 6);
          g.stroke();
        }
      }
      // Baumscheibe um die Kastanie
      g.fillStyle = "#5b4a3a";
      g.beginPath();
      g.arc(X(-20.5), Z(2.5), 1.4 * k, 0, Math.PI * 2);
      g.fill();
      // Ölflecken, Pfützenränder
      for (let i = 0; i < 9; i++) {
        g.fillStyle = `rgba(25,22,20,${0.08 + r() * 0.1})`;
        g.beginPath();
        g.ellipse(X(-30 + r() * 20), Z(-18 + r() * 8), (0.3 + r() * 0.7) * k, (0.2 + r() * 0.5) * k, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      // Himmel-und-Hölle mit Kreide
      g.strokeStyle = "rgba(250,246,238,0.85)";
      g.lineWidth = 0.035 * k;
      const hx = X(-13.5);
      const hz = Z(4.5);
      const s = 0.55 * k;
      const cells: [number, number][] = [
        [0, 0],
        [0, 1],
        [-0.5, 2],
        [0.5, 2],
        [0, 3],
        [-0.5, 4],
        [0.5, 4],
        [0, 5],
      ];
      g.font = `700 ${0.3 * k}px ${HAND}`;
      g.fillStyle = "rgba(250,246,238,0.85)";
      cells.forEach(([cx, cz], i) => {
        g.strokeRect(hx + cx * s - s / 2, hz - cz * s - s, s, s);
        g.fillText(String(i + 1), hx + cx * s - s * 0.15, hz - cz * s - s * 0.3);
      });
      g.beginPath();
      g.arc(hx, hz - 6 * s, s * 0.6, Math.PI, 0);
      g.stroke();
      // Kreidepfeil zum Tor: „Ideenwerkstatt →“
      g.font = `700 ${0.42 * k}px ${HAND}`;
      g.fillStyle = "rgba(246,161,96,0.9)";
      g.save();
      g.translate(X(-11.6), Z(-0.8));
      g.rotate(Math.PI / 2);
      g.fillText("Ideenwerkstatt →", 0, 0);
      g.restore();
      // Parkmarkierung für Lastenräder
      g.strokeStyle = "rgba(240,236,226,0.7)";
      g.lineWidth = 0.08 * k;
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.moveTo(X(-15 + i * 1.2), Z(-14));
        g.lineTo(X(-15 + i * 1.2), Z(-11.8));
        g.stroke();
      }
    },
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(ex[2] - ex[0], ex[3] - ex[1]), trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: groundTex })));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((ex[0] + ex[2]) / 2, Y, (ex[1] + ex[3]) / 2);
  ground.userData.noShadow = false;
  root.add(ground);

  const lanternBulb = trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe2b0").multiplyScalar(0.9) }));

  // ---- West: Schraubenfabrik (x = −34, Blick nach −x) ---------------------------------------
  {
    const f = new Facade({ origin: [YARD.x0, Y, YARD.z1], u: [0, 0, -1], n: [1, 0, 0] });
    const Wd = YARD.z1 - YARD.z0;
    const Hh = 17;
    // Körper (12 m tief) mit Gesims; Öffnungen: Durchfahrt (durchgehend), Siebdruck-Tor
    f.body(brickRed, -1, Wd + 1, Hh, 12, [
      [16.7, 21.0, 0, 4.4, 14],
      [23.8, 28.4, 0, 2.2, 4],
    ], flat("#3a3431"));
    for (const v of [4.4, 8.6, 12.8]) f.box(brickYellow, -1, v, Wd + 2, 0.32, 0, 0.12);
    f.box(sandstone, -1.2, Hh - 0.1, Wd + 2.4, 0.45, -0.1, 0.42);
    f.box(brickRed, -1, Hh + 0.35, Wd + 2, 0.9, -0.2, 0.2);
    // Obergeschosse: Fabrikfenster
    for (const v of [5.0, 9.2, 13.4])
      for (let u = 1.2; u < Wd - 2; u += 3.6) {
        if (u > 13.8 && u < 18.6 && v === 5.0) continue;
        f.steelWindow({ frame: steel, glass: r() < 0.3 ? glassB : glassA, sill: sandstone, lintel: brickYellow }, u, v, 2.4, 2.9, 4, 5);
      }
    // Erdgeschoss: Rösterei (u 2..9), Durchfahrt (u 17..21), Siebdruck (u 24..30), Hauseingang
    f.box(dark, 1.6, 0, 7.6, 3.6, 0.02, 0.12);
    f.steelWindow({ frame: steel, glass: glassShop }, 1.9, 0.5, 4.2, 2.9, 3, 2);
    f.steelWindow({ frame: steel, glass: glassShop }, 6.4, 0, 1.2, 2.6, 1, 2);
    f.steelWindow({ frame: steel, glass: glassShop }, 7.8, 0.5, 1.2, 2.9, 1, 2);
    f.plane(trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: signTex("KAFFEERÖSTEREI KRANICH", { bg: "#1f3a33", fg: "#e9d8b4", font: "serif", sub: "seit 2019 · frisch geröstet", frame: "#c9a46a" }) })), 1.8, 3.7, 7.2, 1.0, 0.16);
    // Markise
    const aw = f.box(trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: canvasTex(512, 64, (g, w, h) => {
      for (let i = 0; i < 16; i++) {
        g.fillStyle = i % 2 ? "#e9e1d3" : "#2f5d4f";
        g.fillRect((i * w) / 16, 0, w / 16 + 1, h);
      }
    }, { wrap: false }) })), 1.6, 3.3, 7.6, 0.06, 0.2, 1.4);
    aw.rotation.z = 0.0;
    // Kaffeesäcke + Bank vor der Rösterei
    for (let k = 0; k < 3; k++) f.box(flat("#c9ad84"), 2.2 + k * 0.7, 0, 0.6, 0.45, 0.3, 0.45);
    f.box(wood, 5.0, 0.45, 1.8, 0.06, 0.3, 0.45);
    f.box(steel, 5.1, 0, 0.06, 0.45, 0.35, 0.35);
    f.box(steel, 6.64, 0, 0.06, 0.45, 0.35, 0.35);
    // Durchfahrt: Tunnel zur Straße (Pflaster, Lampe), Licht am Ende
    f.box(flat("#5d5750"), 16.7, -0.02, 4.3, 0.03, -12, 12);
    f.box(sandstone, 16.3, 4.25, 5.0, 0.55, 0.0, 0.2);
    f.box(lanternBulb, 18.6, 4.2, 0.3, 0.08, -6, 0.3);
    f.box(flat("#2a2725"), 16.7, 4.3, 4.3, 0.1, -12, 12);
    // Straße hinter der Durchfahrt (hell), gegenüberliegende Fassade
    f.box(flat("#d9d3c8"), 12, -0.01, 13, 0.01, -26, 14);
    f.box(plasterOchre, 10, 0, 17, 14, -30, 2);
    for (let u = 12; u < 26; u += 2.2) f.box(glassA, u, 5.0, 1.2, 1.7, -27.95, 0.02);
    f.box(flat("#c7c2b8"), 17.2, 0, 1.4, 1.6, -22, 0.9);
    // Siebdruck mit halboffenem Rolltor
    f.box(steelGrey, 23.6, 2.2, 5.0, 1.6, 0.0, 0.08);
    // drinnen: Drucktisch, Poster an der Rückwand
    for (let k = 0; k < 5; k++)
      f.plane(trackMat(new THREE.MeshLambertMaterial({ color: ["#F26A21", "#3A6EA5", "#e7c85a", "#f6efe2", "#d9553e"][k] })), 24.1 + k * 0.85, 0.9, 0.6, 0.85, -3.98);
    f.box(flat("#8d8f8c"), 24.6, 0, 2.6, 0.9, -2.6, 1.2);
    f.box(flat("#e9e1d3"), 24.8, 0.9, 1.0, 0.02, -2.4, 0.7);
    f.plane(trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: signTex("SIEBDRUCK", { bg: "#f2ebdd", fg: "#d9553e", font: "sans", sub: "Poster · Shirts · Taschen", w: 1600, h: 420 }) })), 24.0, 3.9, 4.2, 1.1, 0.1);
    // Hauseingang mit Briefkästen
    f.box(wood, 31.2, 0, 1.3, 2.6, 0.0, 0.08);
    f.box(sandstone, 31.0, 2.6, 1.7, 0.3, 0.0, 0.15);
    f.box(steelGrey, 32.8, 1.0, 0.7, 0.6, 0.0, 0.12);
    // Fallrohre
    for (const u of [0.6, 15.6, 22.6, 34.4]) f.box(steelGrey, u, 0, 0.12, Hh, 0.12, 0.12);
    // Wandleuchten
    for (const u of [5.2, 18.8, 26.0]) {
      f.box(steel, u - 0.05, 3.35, 0.1, 0.1, 0, 0.45);
      f.box(lanternBulb, u - 0.12, 3.2, 0.24, 0.06, 0.3, 0.24);
    }
    // Dachaufbauten
    for (const u of [4, 12, 28]) f.box(brickDark, u, Hh + 0.6, 1.2, 2.4, -3, 1.2);
    root.add(settle(f.g));
  }

  // ---- Nord: Speicher mit Laderampe (z = −20, Blick nach −z) --------------------------------
  {
    const f = new Facade({ origin: [YARD.x0, Y, YARD.z0], u: [1, 0, 0], n: [0, 0, 1] });
    const Wd = YARD.x1 - YARD.x0 - 0.3;
    const Hh = 20.5;
    f.body(brickYellow, -1, Wd + 0.3, Hh, 14, [[9.0, 13.4, 1.15, 4.75, 5]], flat("#3a3431"));
    for (const v of [4.6, 8.6, 12.6, 16.6]) f.box(brickRed, -1, v - 0.2, Wd + 1.3, 0.28, 0, 0.08);
    f.box(brickRed, -1, Hh - 0.4, Wd + 1.3, 0.6, 0, 0.25);
    // Laderampe mit Stahlkante und zwei Rolltoren
    f.box(concrete, 2, 0, 14, 1.15, 0, 2.6);
    f.box(steel, 2, 1.05, 14, 0.1, 2.55, 0.08);
    for (let k = 0; k < 5; k++) f.box(steel, 13.8, 0.2 * k, 1.6, 0.06, 2.6 + k * 0.28, 0.28);
    f.box(steelGrey, 3.0, 1.15, 4.2, 3.6, 0, 0.06);
    for (let k = 0; k < 14; k++) f.box(steel, 3.0, 1.3 + k * 0.25, 4.2, 0.03, 0.06, 0.02);
    // offenes Tor: Fahrradwerkstatt, Räder an der Decke, Werkbank
    f.box(flat("#6d6660"), 9.0, 1.15, 4.4, 0.02, -5, 5);
    for (let k = 0; k < 4; k++) {
      const u = 9.6 + k * 1.0;
      const col = flat(["#2f5d7a", "#c65220", "#d9d2c3", "#3b3f40"][k]);
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 6, 28), flat("#1f1d1c"));
        w.position.set(...f.pos(u, 3.4, -1.2 + s * 0.5));
        w.rotation.y = Math.PI / 2;
        f.g.add(w);
      }
      f.box(col, u - 0.02, 3.2, 0.04, 0.05, -1.7, 1.0);
      f.cyl(steelGrey, u, 3.75, -1.2, 0.01, 1.0);
    }
    f.box(wood, 9.4, 1.15, 3.6, 0.9, -4.6, 0.7);
    f.box(flat("#d9b58a"), 9.2, 2.3, 4.0, 1.2, -4.95, 0.04);
    f.plane(trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: signTex("FAHRRADWERKSTATT", { bg: "#2f5d7a", fg: "#f6efe2", font: "sans", sub: "Reparatur · Lastenräder · Ersatzteile", w: 2048, h: 380 }) })), 3.0, 5.0, 10.4, 1.15, 0.08);
    // Feuertreppe (Zickzack) am rechten Teil
    const ux = 17.5;
    for (let fl = 0; fl < 4; fl++) {
      const v = 4.6 + fl * 4;
      f.box(steel, ux, v, 3.6, 0.08, 0, 1.3);
      f.rod(steel, [ux, v + 1.0, 1.3], [ux + 3.6, v + 1.0, 1.3], 0.02);
      for (let k = 0; k <= 6; k++) f.rod(steel, [ux + k * 0.6, v, 1.3], [ux + k * 0.6, v + 1.0, 1.3], 0.012);
      const goRight = fl % 2 === 0;
      f.rod(steel, [goRight ? ux + 0.2 : ux + 3.4, v - 4 + 0.1, 0.9], [goRight ? ux + 3.4 : ux + 0.2, v, 0.9], 0.05);
    }
    // Fenster
    for (const v of [5.2, 9.2, 13.2, 17.2])
      for (let u = 1.5; u < Wd - 1.5; u += 3.2) {
        if (u > 3.5 && u < 13 && v === 5.2) continue;
        if (v >= 9.2 && u < 9) continue;
        f.steelWindow({ frame: steel, glass: r() < 0.4 ? glassB : glassA, sill: sandstone, lintel: brickRed }, u, v, 1.8, 2.5, 3, 4);
      }
    // Wandbild links oben: Glühbirne als Pflanze, „Ideen wachsen im Hof“
    const mural = canvasTex(
      1600,
      2000,
      (g, w, h) => {
        g.fillStyle = "#2f5d4f";
        g.fillRect(0, 0, w, h);
        const cols = ["#F26A21", "#e7c85a", "#f6efe2", "#3A6EA5", "#d9553e"];
        const rr = rng(5);
        for (let i = 0; i < 14; i++) {
          g.fillStyle = cols[i % cols.length];
          g.globalAlpha = 0.85;
          g.beginPath();
          g.arc(rr() * w, rr() * h, 80 + rr() * 260, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
        // Glühbirne
        g.fillStyle = "#f6efe2";
        g.beginPath();
        g.arc(w / 2, h * 0.38, w * 0.26, 0, Math.PI * 2);
        g.fill();
        g.fillRect(w / 2 - w * 0.12, h * 0.52, w * 0.24, h * 0.14);
        g.fillStyle = "#1C120C";
        for (let i = 0; i < 3; i++) g.fillRect(w / 2 - w * 0.13, h * 0.6 + i * h * 0.035, w * 0.26, h * 0.015);
        // Blätter aus der Birne
        g.fillStyle = "#7bb37b";
        for (const [a, s] of [
          [-0.6, 1],
          [0.5, -1],
          [-0.1, 1],
        ]) {
          g.save();
          g.translate(w / 2, h * 0.38);
          g.rotate(a);
          g.beginPath();
          g.ellipse(s * w * 0.08, -w * 0.08, w * 0.07, w * 0.16, s * 0.6, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
        g.font = `700 ${w * 0.09}px ${SANS}`;
        g.fillStyle = "#f6efe2";
        g.textAlign = "center";
        g.fillText("IDEEN WACHSEN", w / 2, h * 0.82);
        g.fillText("IM HOF", w / 2, h * 0.92);
      },
      { wrap: false, aniso: 16 },
    );
    f.plane(trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: mural })), 0.6, 8.6, 7.6, 9.5, 0.03);
    // Lastenkran-Ausleger oben (alter Speicher)
    f.box(steel, 11.2, Hh - 2.2, 0.25, 0.25, 0, 1.6);
    f.box(steel, 11.2, Hh - 3.2, 0.25, 1.0, 1.35, 0.25);
    f.box(wood, 10.4, 16.6, 1.8, 2.6, 0.0, 0.1);
    for (const u of [0.3, 16.4, 25.2]) f.box(steelGrey, u, 0, 0.12, Hh, 0.12, 0.12);
    for (const u of [7.2, 15.2]) {
      f.box(steel, u - 0.05, 4.7, 0.1, 0.1, 0, 0.45);
      f.box(lanternBulb, u - 0.12, 4.55, 0.24, 0.06, 0.3, 0.24);
    }
    // Dach: Aufzugshaus, Antennen
    f.box(brickYellow, 3, Hh, 4, 3, -5, 3);
    f.cyl(steelGrey, 20, Hh, -4, 0.04, 4);
    root.add(settle(f.g));
  }

  // ---- Süd: Repair-Café (z = 16, Blick nach +z) ---------------------------------------------
  {
    const f = new Facade({ origin: [YARD.x1 - 0.3, Y, YARD.z1], u: [-1, 0, 0], n: [0, 0, -1] });
    const Wd = YARD.x1 - 0.3 - YARD.x0;
    const Hh = 8.8;
    f.box(plaster, -0.5, 0, Wd + 1, Hh, -10, 10);
    f.box(brickRed, -0.5, 0, Wd + 1, 0.8, 0.0, 0.06);
    f.box(sandstone, -0.6, Hh - 0.2, Wd + 1.2, 0.35, 0, 0.3);
    // Dachterrasse mit Geländer und Kübeln
    f.box(flat("#9b948a"), -0.5, Hh + 0.15, Wd + 1, 0.15, -10, 10);
    for (let u = 0; u < Wd; u += 0.9) f.rod(steel, [u, Hh + 0.3, -0.2], [u, Hh + 1.35, -0.2], 0.015);
    f.rod(steel, [0, Hh + 1.35, -0.2], [Wd, Hh + 1.35, -0.2], 0.025);
    for (let k = 0; k < 7; k++) {
      const u = 1.5 + k * 3.2;
      f.box(wood, u, Hh + 0.3, 0.7, 0.5, -1.2, 0.6);
      const leaf = flat(k % 2 ? "#6f8f55" : "#5b7a47");
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), leaf);
      m.position.set(...f.pos(u + 0.35, Hh + 1.2, -0.9));
      f.g.add(m);
    }
    // Pergola mit Sonnensegel
    for (const u of [8, 14]) f.cyl(steel, u, Hh + 0.3, -3, 0.05, 2.4);
    f.box(flat("#efe6d6"), 7.6, Hh + 2.7, 6.8, 0.04, -3.6, 3.2);
    // Erdgeschoss: Café mit großen Fenstern, Werkstatttür
    for (let u = 1.0; u < 14; u += 2.6) f.steelWindow({ frame: steel, glass: glassShop }, u, 0.9, 2.1, 2.2, 2, 2);
    f.box(wood, 15.0, 0, 1.4, 2.6, 0.0, 0.1);
    f.plane(trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: signTex("Repair-Café", { bg: "#f6efe2", fg: "#2f5d4f", font: "hand", sub: "Do 17–21 Uhr · Wir reparieren zusammen", w: 1800, h: 420, frame: "#2f5d4f" }) })), 2.0, 3.25, 8.4, 1.4, 0.12);
    for (let u = 1.5; u < Wd - 1; u += 2.8) f.steelWindow({ frame: flat("#e9e1d3"), glass: r() < 0.5 ? glassA : glassB, sill: sandstone }, u, 5.2, 1.4, 2.0, 2, 3);
    // Efeu an der rechten Hälfte
    const ivy = flat("#4f6e3f");
    const ivy2 = flat("#5f8150");
    for (let k = 0; k < 220; k++) {
      const u = 17 + r() * 8.5;
      const v = r() * (Hh - 0.5) * (0.5 + 0.5 * r());
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3 + r() * 0.3, 1), k % 2 ? ivy : ivy2);
      m.position.set(...f.pos(u, v, 0.15));
      m.scale.set(1, 1, 0.35);
      f.g.add(m);
    }
    // Tische vor dem Café (flach genug zum Backen)
    for (let k = 0; k < 3; k++) {
      const u = 2.5 + k * 3.8;
      f.cyl(steel, u, 0, 1.0, 0.03, 0.72);
      f.cyl(flat("#e9e1d3"), u, 0.72, 1.0, 0.35, 0.03, 24);
    }
    root.add(settle(f.g));
  }

  // ---- Ferne: Schornstein, Wasserturm, Kran, Fernsehturm, Hochhäuser, Dächer -----------------
  const far = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    far.add(mesh);
    return mesh;
  };
  // Schornstein der alten Fabrik
  add(new THREE.CylinderGeometry(1.5, 2.6, 46, 24), brickRed, -52, Y + 23, -30);
  for (const v of [30, 38, 44]) add(new THREE.CylinderGeometry(1.75, 1.75, 0.5, 24), brickDark, -52, Y + v, -30);
  // Wasserturm
  for (const [dx, dz] of [
    [-3, -3],
    [3, -3],
    [-3, 3],
    [3, 3],
  ])
    add(new THREE.BoxGeometry(0.6, 26, 0.6), brickYellow, -62 + dx, Y + 13, 28 + dz);
  add(new THREE.CylinderGeometry(6.5, 6.5, 8, 28), brickRed, -62, Y + 30, 28);
  add(new THREE.ConeGeometry(7.2, 4, 28), flat("#55605b"), -62, Y + 36, 28);
  // Sägezahndächer der Nachbarhallen
  for (let k = 0; k < 6; k++) {
    const x = -44 - k * 5;
    add(new THREE.BoxGeometry(5, 8, 30), brickYellow, x, Y + 4, 34);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.2, 30), flat("#8d8f8c"));
    tooth.position.set(x + 0.4, Y + 9.2, 34);
    tooth.rotation.z = 0.45;
    far.add(tooth);
  }
  // Baukran
  const cx = -120;
  const cz = -70;
  for (let k = 0; k < 18; k++) add(new THREE.BoxGeometry(2, 3.2, 2), flat("#e7c85a"), cx, Y + 1.6 + k * 3.2, cz);
  add(new THREE.BoxGeometry(60, 1.6, 1.6), flat("#e7c85a"), cx + 18, Y + 59, cz, 0.6);
  add(new THREE.BoxGeometry(6, 3, 3), flat("#3b3f40"), cx - 10, Y + 57, cz + 6, 0.6);
  // Fernsehturm in der Ferne
  add(new THREE.CylinderGeometry(4, 9, 250, 24), flat("#c9c4bb"), -760, Y + 125, 260);
  add(new THREE.SphereGeometry(16, 28, 18), flat("#9ea3a6"), -760, Y + 215, 260);
  add(new THREE.CylinderGeometry(1.4, 2.2, 80, 12), flat("#d9d3c8"), -760, Y + 270, 260);
  // Hochhäuser am Horizont und Dachlandschaft
  for (let k = 0; k < 26; k++) {
    const a = Math.PI * (0.62 + r() * 0.78);
    const d = 380 + r() * 700;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const h = 30 + r() * (d > 700 ? 120 : 60);
    const w = 18 + r() * 22;
    add(new THREE.BoxGeometry(w, h, w * (0.7 + r() * 0.6)), [plaster, plasterOchre, brickYellow, flat("#a8b3b7")][k % 4], x, Y + h / 2, z, r() * 1.5);
  }
  for (let k = 0; k < 60; k++) {
    const a = Math.PI * (0.55 + r() * 0.9);
    const d = 70 + r() * 260;
    const x = Math.cos(a) * d - 20;
    const z = Math.sin(a) * d;
    if (x > -40 && Math.abs(z) < 40) continue;
    const h = 12 + r() * 10;
    add(new THREE.BoxGeometry(14 + r() * 10, h, 10 + r() * 8), [brickRed, plaster, brickYellow, plasterOchre][k % 4], x, Y + h / 2, z, r() * 0.4);
    if (r() < 0.6) {
      const roof = add(new THREE.ConeGeometry(11, 5, 4), flat(r() < 0.5 ? "#8b4a36" : "#5e5a55"), x, Y + h + 2.5, z, Math.PI / 4);
      roof.scale.set(1, 1, 0.7);
    }
  }
  // Bäume in der Ferne
  const treeM = flat("#6f8f55");
  for (let k = 0; k < 40; k++) {
    const a = Math.PI * (0.55 + r() * 0.9);
    const d = 60 + r() * 220;
    add(new THREE.IcosahedronGeometry(3 + r() * 3, 1), treeM, Math.cos(a) * d - 20, Y + 6 + r() * 3, Math.sin(a) * d);
  }
  // Boden außen herum
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), flat("#9a958c"));
  outer.rotation.x = -Math.PI / 2;
  outer.position.set(0, Y - 0.3, 0);
  far.add(outer);
  root.add(settle(far, 3.6));

  const setMood = (id: LightId) => {
    const night = id === "nacht";
    const dusk = id === "abend";
    for (const m of lit) m.emissiveIntensity = night ? 0.9 : dusk ? 0.25 : 0;
    glassB.emissiveIntensity = night ? 0.25 : 0;
    lanternBulb.color.set("#ffe2b0").multiplyScalar(night ? 2.2 : dusk ? 1.4 : 0.9);
  };
  return {
    group: root,
    setMood,
    shadow: { center: [-21, Y, -2], half: 46, size: 8192, bias: -0.0001, normalBias: 0.05 },
    inkFade: [30, 320, 0.35],
  };
}
