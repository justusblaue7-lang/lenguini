/**
 * Die Hirn-Silhouette der Seite (Seitenansicht, Stirn links) in einer 640×470-viewBox – geteilt
 * vom Neuroplastizitäts-Modell in „Lenguini's Brain“ (app/page.tsx) und der Gehirn-Ansicht von
 * Neurolini (components/neurolini/BrainStage.tsx), damit überall dasselbe Gehirn zu sehen ist.
 */

export type Pt = readonly [number, number];
type Seg = readonly [number, number, number, number, number, number];

const OUTLINE_START: Pt = [104, 226];
const OUTLINE: Seg[] = [
  [106, 178, 146, 134, 206, 112],
  [270, 88, 350, 90, 416, 122],
  [478, 152, 528, 198, 538, 244],
  [544, 274, 530, 296, 502, 306],
  [488, 312, 476, 316, 466, 322],
  [446, 338, 418, 352, 388, 358],
  [352, 364, 312, 356, 284, 340],
  [264, 328, 250, 314, 246, 300],
  [243, 288, 249, 279, 260, 275],
  [242, 268, 202, 262, 168, 258],
  [134, 254, 102, 250, 104, 226],
];

const toD = (start: Pt, segs: Seg[], close: boolean) =>
  `M${start[0]} ${start[1]} ${segs.map((s) => `C${s[0]} ${s[1]}, ${s[2]} ${s[3]}, ${s[4]} ${s[5]}`).join(" ")}${close ? " Z" : ""}`;

/** Großhirn. */
export const BRAIN_OUTLINE_D = toD(OUTLINE_START, OUTLINE, true);

export const CEREBELLUM_D = "M466 322 C498 310, 532 318, 546 340 C560 364, 540 390, 508 396 C474 402, 446 390, 436 370 C428 352, 444 330, 466 322 Z";

export const BRAINSTEM_D = "M388 358 C392 382, 400 406, 412 424 C418 434, 432 432, 434 420 C438 398, 434 370, 428 350";

/** Hippocampus: medial im Schläfenlappen, in der Seitenansicht eigentlich verdeckt. */
export const HIPPOCAMPUS_D = "M306 322 C320 306, 350 304, 366 316 C378 326, 376 342, 362 346 C348 350, 336 342, 338 332";

/** Sylvische Furche (trennt Stirn- und Schläfenlappen) und Zentralfurche. */
export const SYLVIAN_D = "M258 276 C296 274, 344 270, 388 268 C412 267, 432 269, 444 274";
export const CENTRAL_D = "M350 102 C340 146, 326 200, 316 252";

/** Ein paar Windungen für die Oberfläche. */
export const GYRI_D = [
  "M214 122 C244 110, 278 108, 306 116",
  "M154 178 C188 162, 226 158, 256 170",
  "M150 214 C186 202, 222 200, 250 212",
  "M190 136 C222 126, 258 124, 286 134",
  "M388 120 C418 138, 444 164, 456 194",
  "M410 176 C438 190, 458 210, 468 234",
  "M426 146 C456 166, 476 192, 484 222",
  "M462 212 C486 228, 502 248, 504 270",
  "M300 306 C336 298, 378 298, 408 308",
  "M320 340 C352 332, 388 332, 414 340",
  "M294 330 C330 322, 372 322, 400 332",
];

/** Kleinhirn-Blättchen. */
export const FOLIA_D = ["M460 322 C488 314, 516 318, 534 330", "M452 340 C484 330, 516 336, 536 352", "M446 358 C480 348, 512 354, 534 370", "M450 376 C480 370, 508 374, 526 386"];

function cubic(a: Pt, c1: Pt, c2: Pt, b: Pt, t: number): Pt {
  const m = 1 - t;
  return [m * m * m * a[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * b[0], m * m * m * a[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * b[1]];
}

/** Großhirn als Polygon – für Punkt-im-Umriss-Tests. */
export const OUTLINE_POLYGON: Pt[] = (() => {
  const pts: Pt[] = [];
  let cur = OUTLINE_START;
  for (const s of OUTLINE) {
    const end: Pt = [s[4], s[5]];
    for (let i = 0; i < 24; i++) pts.push(cubic(cur, [s[0], s[1]], [s[2], s[3]], end, i / 24));
    cur = end;
  }
  return pts;
})();

export function insideBrain(x: number, y: number): boolean {
  let c = false;
  const poly = OUTLINE_POLYGON;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
