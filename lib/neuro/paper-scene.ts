import { drawGrain } from "./draw";
import type { SceneFactory } from "./scene";

/**
 * Leere Papier-Bühne (#EFE0CC mit weichem Lichtfleck und feinem Korn) für gepinnte
 * Szenen, deren Bild aus DOM-Elementen besteht (StrategyScroll): PinnedStage
 * verlangt eine Szene, hier ist es nur der Hintergrund – gleicher Ton und gleiches
 * Korn wie die Stunden-Szene, damit beide nahtlos aneinander anschließen.
 */
export const createPaperScene: SceneFactory = (canvas, ctx) => {
  let w = 1;
  let h = 1;
  let dpr = 1;
  return {
    resize(nw, nh, ndpr) {
      w = nw;
      h = nh;
      dpr = ndpr;
    },
    draw(_p, _time, frame) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#EFE0CC";
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h * 0.46);
      ctx.scale(h > w * 1.05 ? 1 : 1.7, 1);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, h * 0.46);
      g.addColorStop(0, "#F9F0E3");
      g.addColorStop(1, "#EFE0CC");
      ctx.fillStyle = g;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      ctx.restore();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawGrain(ctx, canvas.width, canvas.height, 0.4, frame, "soft-light");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },
  };
};
