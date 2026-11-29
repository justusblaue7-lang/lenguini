import * as THREE from "three";
import { trackMat, LAYER_SOFT } from "../engine/kit";
import { canvasTex, rng } from "../engine/textures";
import { LAKE } from "../engine/rooms/outside";
import type { LightId } from "../store";
import type { BakeScene } from "./bake";
import { settle, flat } from "./street-kit";

/**
 * See und Gegenufer vor dem Salon (B – Politische Verhandlung), nur zum Backen: Wasser mit
 * Kräuselwellen, die hohe Fontäne, Segelboote, ein Raddampfer; am anderen Ufer eine Kaimauer mit
 * Platanen, ein Städtchen am Hang mit Kirchturm, Villen mit Zypressen, eine Burg auf dem Vorsprung,
 * Weinberge, Wälder und dahinter Berge mit Schnee. Der Garten bis zur Promenade bleibt im Raum echt.
 */
export function lakeScene(): BakeScene {
  const root = new THREE.Group();
  const x0 = 7.3;
  const GY = LAKE.gy;
  const WY = GY - 0.6;
  const XS = x0 + LAKE.shore;
  const XF = x0 + LAKE.far;
  const r = rng(52);
  const lit: THREE.MeshLambertMaterial[] = [];
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0, sc?: [number, number, number]) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    if (sc) mesh.scale.set(...sc);
    root.add(mesh);
    return mesh;
  };

  // ---- Wasser -------------------------------------------------------------------------------
  const ripple = canvasTex(
    1024,
    1024,
    (g, w, h) => {
      g.fillStyle = "#7d9fb1";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        const x = r() * w;
        const y = r() * h;
        const l = 10 + r() * 40;
        g.strokeStyle = r() < 0.55 ? `rgba(235,244,248,${0.12 + r() * 0.25})` : `rgba(40,70,90,${0.08 + r() * 0.12})`;
        g.lineWidth = 1 + r() * 1.5;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + l / 2, y - 2, x + l, y);
        g.stroke();
      }
    },
    { repeat: [60, 280] },
  );
  ripple.rotation = Math.PI / 2;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(XF - XS + 40, 5600), trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: ripple })));
  water.rotation.x = -Math.PI / 2;
  water.position.set((XS + XF) / 2, WY, 0);
  water.userData.noShadow = false;
  root.add(water);
  // See jenseits des Gegenufers (seitlich bis zum Horizont)
  const outerWater = new THREE.Mesh(new THREE.PlaneGeometry(6000, 9000), flat("#86a5b4"));
  outerWater.rotation.x = -Math.PI / 2;
  outerWater.position.set(XS + 3000, WY - 0.1, 0);
  root.add(outerWater);

  const white = flat("#f4f1ea");
  const cream = flat("#efe6d6");
  const dark = flat("#3b3634");
  const red = flat("#b5533a");

  // ---- Fontäne --------------------------------------------------------------------------------
  const jetX = x0 + 560;
  const jetZ = -160;
  // Wasserstrahl: schlanke, leicht geneigte Säule, oben eine Sprühwolke – weich, ohne Tuschelinie
  const jetM = trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffffff").multiplyScalar(1.05) }));
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.6, 135, 16, 1, true), jetM);
  jet.position.set(jetX, WY + 67, jetZ);
  jet.rotation.z = 0.04;
  jet.layers.set(LAYER_SOFT);
  root.add(jet);
  const mistM = trackMat(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.2, depthWrite: false }));
  for (let k = 0; k < 6; k++) {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + k * 1.2, 2), mistM);
    p.position.set(jetX - 2 + k * 2.4, WY + 134 - k * 7, jetZ + k * 3.0);
    p.scale.set(1.2, 0.9, 1.1);
    p.layers.set(LAYER_SOFT);
    root.add(p);
  }
  const spray = new THREE.Mesh(new THREE.SphereGeometry(10, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mistM);
  spray.position.set(jetX, WY, jetZ);
  spray.scale.set(1, 0.5, 1);
  spray.layers.set(LAYER_SOFT);
  root.add(spray);

  // ---- Segelboote -----------------------------------------------------------------------------
  const sailMats = [cream, cream, white, flat("#e7a67a"), flat("#c9614a"), cream];
  const boat = (x: number, z: number, s: number, ry: number) => {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.1 * s, 0.5 * s, 7 * s, 8, 1), white);
    hull.rotation.z = Math.PI / 2;
    hull.scale.set(1, 1, 0.45);
    hull.position.y = 0.2 * s;
    g.add(hull);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4 * s, 0.6 * s, 1.3 * s), cream);
    cab.position.set(-0.4 * s, 0.9 * s, 0);
    g.add(cab);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 10 * s, 6), dark);
    mast.position.set(0.6 * s, 5.4 * s, 0);
    g.add(mast);
    const main = new THREE.Shape();
    main.moveTo(0, 0);
    main.lineTo(0, 9 * s);
    main.lineTo(-3.6 * s, 0.2 * s);
    main.closePath();
    const sm = sailMats[Math.floor(r() * sailMats.length)];
    const ms = new THREE.Mesh(new THREE.ShapeGeometry(main), trackMat(new THREE.MeshLambertMaterial({ color: (sm as THREE.MeshLambertMaterial).color, side: THREE.DoubleSide })));
    ms.position.set(0.5 * s, 1.0 * s, 0);
    ms.rotation.y = (r() - 0.5) * 0.5;
    g.add(ms);
    const jib = new THREE.Shape();
    jib.moveTo(0, 0);
    jib.lineTo(0, 8 * s);
    jib.lineTo(2.6 * s, 0);
    jib.closePath();
    const js = new THREE.Mesh(new THREE.ShapeGeometry(jib), ms.material);
    js.position.set(0.7 * s, 1.0 * s, 0);
    js.rotation.y = (r() - 0.5) * 0.4;
    g.add(js);
    g.position.set(x, WY, z);
    g.rotation.y = ry;
    root.add(g);
  };
  for (let k = 0; k < 16; k++) {
    const x = x0 + 180 + r() * 760;
    const z = (r() - 0.5) * 1300;
    if (Math.hypot(x - jetX, z - jetZ) < 40) continue;
    boat(x, z, 1.2 + r() * 1.1, r() * 6);
  }

  // ---- Raddampfer ----------------------------------------------------------------------------
  {
    const g = new THREE.Group();
    const L = 58;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(L, 3.2, 9), white);
    hull.position.y = 0.6;
    g.add(hull);
    const band = new THREE.Mesh(new THREE.BoxGeometry(L + 0.1, 0.5, 9.1), red);
    band.position.y = 0.6;
    g.add(band);
    for (const [y, l, h] of [
      [2.2, L * 0.78, 2.6],
      [4.8, L * 0.5, 2.2],
    ]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(l, h, 8.2), white);
      deck.position.y = y + h / 2;
      g.add(deck);
      const win = new THREE.Mesh(new THREE.BoxGeometry(l + 0.05, h * 0.42, 8.25), trackMat(new THREE.MeshLambertMaterial({ color: "#3e484c", emissive: new THREE.Color("#ffd39a"), emissiveIntensity: 0 })));
      lit.push(win.material as THREE.MeshLambertMaterial);
      win.position.y = y + h * 0.55;
      g.add(win);
    }
    for (const x of [-4, 4]) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 6, 14), flat("#e3c27a"));
      f.position.set(x, 9.5, 0);
      g.add(f);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1, 14), dark);
      top.position.set(x, 12.6, 0);
      g.add(top);
    }
    for (const s of [-1, 1]) {
      const pb = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 2.2, 20, 1, false, 0, Math.PI), white);
      pb.rotation.x = Math.PI / 2;
      pb.position.set(2, 1.4, s * 5.4);
      g.add(pb);
    }
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), trackMat(new THREE.MeshLambertMaterial({ color: "#c8372d", side: THREE.DoubleSide })));
    flag.position.set(-L / 2 + 1.5, 6.5, 0);
    g.add(flag);
    g.position.set(x0 + 470, WY, 260);
    g.rotation.y = Math.PI / 2 + 0.25;
    root.add(g);
  }

  // ---- Gegenufer --------------------------------------------------------------------------------
  const far = new THREE.Group();
  const groundAt = (x: number) => GY + Math.max(0, x - XF) * 0.22;
  // Kaimauer und Uferweg
  const quay = new THREE.Mesh(new THREE.BoxGeometry(14, 3.0, 5600), flat("#d8ccb4"));
  quay.position.set(XF + 7, WY + 1.2, 0);
  far.add(quay);
  // Hang (Wiesen) als geneigte Fläche
  const slopeGeo = new THREE.PlaneGeometry(900, 5600);
  slopeGeo.rotateX(-Math.PI / 2);
  slopeGeo.rotateZ(Math.atan(0.22));
  const slope = new THREE.Mesh(slopeGeo, trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: vineTex() })));
  slope.position.set(XF + 14 + 450, GY + 1.6 + 450 * 0.22, 0);
  slope.userData.keep = true;
  far.add(slope);
  // Städtchen am Hang (z −320 … 420)
  const walls = ["#f4efe4", "#ecd9b4", "#e9c9b4", "#f2e6c8", "#e4ddd0", "#d9c3a0"].map((c) => {
    const m = trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", map: townFacade(c), emissive: new THREE.Color("#ffffff"), emissiveMap: townFacade(c, true), emissiveIntensity: 0 }));
    lit.push(m);
    return m;
  });
  const roofs = [flat("#a9553f"), flat("#9b4a36"), flat("#6c6662"), flat("#b8654a")];
  const house = (x: number, z: number, w: number, d: number, h: number, ry: number) => {
    const y = groundAt(x);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h + 4, d), walls[Math.floor(r() * walls.length)]);
    b.position.set(x, y - 2 + (h + 4) / 2, z);
    b.rotation.y = ry;
    far.add(b);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) * 0.55, 3.5 + r() * 2, 4), roofs[Math.floor(r() * roofs.length)]);
    roof.position.set(x, y + h + 1.7, z);
    roof.rotation.y = ry + Math.PI / 4;
    roof.scale.set(w / Math.hypot(w, d) * 1.41, 1, d / Math.hypot(w, d) * 1.41);
    far.add(roof);
  };
  for (let row = 0; row < 7; row++) {
    const x = XF + 22 + row * 24 + (r() - 0.5) * 6;
    const span = 380 - row * 40;
    for (let z = -span * 0.85; z < span; z += 15 + r() * 8) {
      if (r() < 0.12) continue;
      house(x + (r() - 0.5) * 6, z + 60, 10 + r() * 7, 9 + r() * 5, 8 + r() * 8 + (row === 0 ? 4 : 0), (r() - 0.5) * 0.25);
    }
  }
  // Kirche mit hohem Turm
  {
    const cx = XF + 75;
    const cz = 90;
    const y = groundAt(cx);
    const nave = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 14), walls[0]);
    nave.position.set(cx + 10, y + 8, cz);
    far.add(nave);
    const nroof = new THREE.Mesh(new THREE.ConeGeometry(18, 8, 4), roofs[2]);
    nroof.position.set(cx + 10, y + 20, cz);
    nroof.rotation.y = Math.PI / 4;
    nroof.scale.set(1.2, 1, 0.55);
    far.add(nroof);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(8, 42, 8), white);
    tower.position.set(cx - 6, y + 21, cz);
    far.add(tower);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(5.8, 22, 8), flat("#6f8a7f"));
    spire.position.set(cx - 6, y + 53, cz);
    far.add(spire);
    const clock = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.3, 16), flat("#e3c27a"));
    clock.rotation.z = Math.PI / 2;
    clock.position.set(cx - 10.1, y + 34, cz);
    far.add(clock);
  }
  // Burg auf dem Vorsprung (z ≈ −640)
  {
    const bx = XF + 40;
    const bz = -640;
    const rock = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), flat("#9c947f"));
    rock.position.set(bx, GY - 6, bz);
    rock.scale.set(70, 34, 90);
    far.add(rock);
    const y = GY + 26;
    const stone = flat("#cfc4ae");
    const wall = new THREE.Mesh(new THREE.BoxGeometry(46, 12, 60), stone);
    wall.position.set(bx + 6, y + 6, bz);
    far.add(wall);
    for (const [dx, dz, h] of [
      [-17, -30, 22],
      [-17, 30, 20],
      [29, -30, 18],
      [29, 30, 18],
      [8, 0, 34],
    ]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.6, h, 16), stone);
      t.position.set(bx + dx, y + h / 2, bz + dz);
      far.add(t);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(6.4, 9, 16), flat("#6c6662"));
      cap.position.set(bx + dx, y + h + 4.5, bz + dz);
      far.add(cap);
    }
  }
  // Villen mit Zypressen und Gärten entlang des Ufers
  const cypress = flat("#3f5d36");
  for (let k = 0; k < 50; k++) {
    let z = -2600 + k * 104 + (r() - 0.5) * 40;
    if (z > -380 && z < 470) z += z < 45 ? -480 : 480;
    if (Math.abs(z + 640) < 120) continue;
    const x = XF + 26 + r() * 40;
    house(x, z, 14 + r() * 6, 12 + r() * 4, 9 + r() * 4, (r() - 0.5) * 0.3);
    for (let c = 0; c < 4; c++) {
      const cy = new THREE.Mesh(new THREE.ConeGeometry(1.6, 13 + r() * 5, 8), cypress);
      cy.position.set(x - 12 + r() * 8, groundAt(x) + 7, z - 12 + c * 8);
      far.add(cy);
    }
  }
  // Platanen am Kai, Wälder am Hang
  const leafA = flat("#6f8f55");
  const leafB = flat("#5b7a47");
  const forest = flat("#4f6e3f");
  for (let z = -2700; z < 2700; z += 18) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(5 + r() * 2, 1), r() < 0.5 ? leafA : leafB);
    m.position.set(XF + 11, WY + 9 + r() * 2, z);
    far.add(m);
  }
  for (let k = 0; k < 1800; k++) {
    const x = XF + 200 + r() * 650;
    const z = -2800 + r() * 5600;
    if (x < XF + 260 && z > -380 && z < 470) continue;
    const s = 7 + r() * 9;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), r() < 0.7 ? forest : leafB);
    m.position.set(x, groundAt(x) + s * 0.6, z);
    far.add(m);
  }
  // Bergkette mit Schnee (Höhenfeld: zackiger Grat, Fels, Schneefelder ab ~70 % Höhe)
  {
    const nx = 40;
    const nz = 420;
    const xa = XF + 1300;
    const xb = XF + 2100;
    const za = -3400;
    const zb = 3400;
    const ridge = (z: number) =>
      620 + 200 * Math.sin(z / 520 + 1.3) + 130 * Math.sin(z / 210 + 0.4) + 60 * Math.sin(z / 83 + 2.1) + 26 * Math.sin(z / 31);
    const geo = new THREE.BufferGeometry();
    const pos: number[] = [];
    const col: number[] = [];
    const rock = new THREE.Color("#8d99a2");
    const rockD = new THREE.Color("#76838c");
    const snowC = new THREE.Color("#f4f6f4");
    const green = new THREE.Color("#7d8f6c");
    for (let i = 0; i <= nx; i++)
      for (let k = 0; k <= nz; k++) {
        const u = i / nx;
        const z = za + ((zb - za) * k) / nz;
        const R = ridge(z);
        // Profil: steil ansteigend, Grat bei u ≈ 0,75
        const prof = Math.sin(Math.min(1, u / 0.75) * Math.PI * 0.5) * (u > 0.75 ? 1 - (u - 0.75) * 1.6 : 1);
        const n = Math.sin(z * 0.06 + u * 9) * 14 + Math.sin(z * 0.019 - u * 5) * 26;
        const y = GY + 40 + Math.max(0, R * prof + n * prof);
        pos.push(xa + (xb - xa) * u, y, z);
        const hRel = (y - GY - 40) / (R + 1);
        const c = hRel > 0.8 + Math.sin(z * 0.013) * 0.05 + Math.sin(z * 0.047 + u * 6) * 0.03 ? snowC : hRel < 0.22 ? green : rock.clone().lerp(rockD, 0.5 + 0.5 * Math.sin(z * 0.009 + u * 3));
        col.push(c.r, c.g, c.b);
      }
    const idx: number[] = [];
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        const a = i * (nz + 1) + k;
        const b = a + nz + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mtn = new THREE.Mesh(geo, trackMat(new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, flatShading: true })));
    mtn.userData.keep = true;
    far.add(mtn);
  }
  // Laternen am Kai (nachts Lichtpunkte)
  const lampM = trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe2b0").multiplyScalar(0.6) }));
  for (let z = -2600; z < 2600; z += 22) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), lampM);
    l.position.set(XF + 4, WY + 6, z);
    far.add(l);
  }
  root.add(settle(far, 12));

  const setMood = (id: LightId) => {
    const night = id === "nacht";
    const dusk = id === "abend";
    for (const m of lit) m.emissiveIntensity = night ? 0.9 : dusk ? 0.2 : 0;
    lampM.color.set("#ffe2b0").multiplyScalar(night ? 2.4 : dusk ? 1.3 : 0.6);
  };
  void add;
  return {
    group: root,
    setMood,
    shadow: { center: [x0 + 700, GY, 0], half: 1100, size: 8192, bias: -0.0001, normalBias: 0.6 },
    inkFade: [60, 900, 0.3],
    fog: { near: 700, far: 6500 },
    far: 4800,
  };
}

/** Putzfassade mit Fenstern (3 m Raster) für die Häuser am Gegenufer; `lit`: nur erleuchtete Fenster. */
function townFacade(base: string, lit = false) {
  return canvasTex(
    512,
    512,
    (g, w, h) => {
      const r = rng(lit ? 61 : 60);
      g.fillStyle = lit ? "#000000" : base;
      g.fillRect(0, 0, w, h);
      const n = 4;
      const cw = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const on = r() < 0.4;
          if (lit && !on) continue;
          g.fillStyle = lit ? "rgba(255,206,140,0.95)" : "#4f5b60";
          g.fillRect(i * cw + cw * 0.3, j * cw + cw * 0.25, cw * 0.4, cw * 0.5);
          if (!lit) {
            g.fillStyle = "rgba(255,255,255,0.65)";
            g.fillRect(i * cw + cw * 0.27, j * cw + cw * 0.22, cw * 0.46, cw * 0.04);
            g.fillStyle = "#6f8a7f";
            g.fillRect(i * cw + cw * 0.18, j * cw + cw * 0.25, cw * 0.1, cw * 0.5);
            g.fillRect(i * cw + cw * 0.72, j * cw + cw * 0.25, cw * 0.1, cw * 0.5);
          }
        }
    },
    { repeat: [1, 1] },
  );
}

/** Hang: Weinbergzeilen unten, Wiesen und Feldraine darüber. */
function vineTex() {
  return canvasTex(
    2048,
    4096,
    (g, w, h) => {
      const r = rng(9);
      g.fillStyle = "#93a473";
      g.fillRect(0, 0, w, h);
      // Parzellen
      for (let i = 0; i < 160; i++) {
        const x = r() * w * 0.75;
        const y = r() * h;
        const pw = 80 + r() * 260;
        const ph = 120 + r() * 300;
        g.fillStyle = ["#8a9c66", "#a3ad78", "#7f935f", "#b5b07c"][i % 4];
        g.fillRect(x, y, pw, ph);
        if (r() < 0.6) {
          g.strokeStyle = "rgba(70,90,45,0.55)";
          g.lineWidth = 3;
          for (let yy = y + 6; yy < y + ph; yy += 9) {
            g.beginPath();
            g.moveTo(x, yy);
            g.lineTo(x + pw, yy);
            g.stroke();
          }
        }
      }
      // Wege
      g.strokeStyle = "rgba(225,214,190,0.8)";
      g.lineWidth = 6;
      for (let i = 0; i < 12; i++) {
        g.beginPath();
        let x = r() * w * 0.4;
        let y = r() * h;
        g.moveTo(x, y);
        for (let k = 0; k < 8; k++) {
          x += 60 + r() * 120;
          y += (r() - 0.5) * 160;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    },
    { wrap: false, aniso: 16 },
  );
}
