// Instruments incrustés dans la vue principale : vue arrière (gîte) et vue de côté (assiette exagérée).
import { clamp, DEG } from '../physics/model';
import type { Scene } from './scene';
import { BUOY_COL, crewColor } from './scene';
import type { Rect } from './view';

const FONT = 'Barlow, sans-serif';
const TITLE_FONT = '"Barlow Semi Condensed", sans-serif';

/** Fond de panneau semi-opaque, coins arrondis ; le contenu est découpé à l'intérieur. */
function panel(ctx: CanvasRenderingContext2D, r: Rect, s: Scene): void {
  ctx.translate(r.x, r.y);
  ctx.beginPath();
  ctx.roundRect(0, 0, r.w, r.h, 10);
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = s.css.panel;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.clip();
}

function title(ctx: CanvasRenderingContext2D, s: Scene, txt: string): void {
  ctx.fillStyle = s.css.muted;
  ctx.font = `500 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(txt, 8, 15);
}

function verdict(ctx: CanvasRenderingContext2D, s: Scene, r: Rect, headline: string, detail: string): void {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = s.css.ink;
  ctx.font = `700 17px ${TITLE_FONT}`;
  ctx.fillText(headline, 8, r.h - 7);
  if (detail) {
    const w = ctx.measureText(headline).width;
    ctx.font = `500 12px ${FONT}`;
    ctx.fillStyle = s.css.muted;
    ctx.fillText(detail, 14 + w, r.h - 7);
  }
}

/** Vue arrière : tribord à droite ; la gîte fait tourner le bateau. */
export function drawBackView(ctx: CanvasRenderingContext2D, r: Rect, s: Scene): void {
  const { b, st, f, css } = s;
  ctx.save();
  panel(ctx, r, s);
  const wl = r.h - 36;
  const span = b.B + 2 * b.lim.yMax * 0.6;
  // l'échelle privilégie la largeur (équipage lisible) ; le haut du mât peut sortir du cadre
  const sc = Math.min((r.w - 16) / span, (wl - 30) / 0.8);
  ctx.fillStyle = css.sea;
  ctx.fillRect(0, wl, r.w, r.h - wl - 24);
  ctx.save();
  ctx.translate(r.w / 2, wl);
  // un catamaran qui vole pivote autour de sa coque sous le vent
  const piv = b.type === 'catamaran' && Math.abs(st.phi) > 2 * DEG ? Math.sign(st.phi) * (b.B / 2 - 0.2) * sc : 0;
  ctx.translate(piv, 0);
  ctx.rotate(st.phi);
  ctx.translate(-piv, 0);
  ctx.fillStyle = css.panel;
  ctx.strokeStyle = css.ink;
  ctx.lineWidth = 1.5;
  if (b.type === 'catamaran') {
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sx * (b.B / 2 - 0.2) * sc, -0.1 * sc, 0.2 * sc, 0.22 * sc, 0, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo((-b.B / 2) * sc, -0.3 * sc);
    ctx.lineTo((b.B / 2) * sc, -0.3 * sc);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo((-b.B / 2) * sc, -0.3 * sc);
    ctx.lineTo((b.B / 2) * sc, -0.3 * sc);
    ctx.lineTo(b.B * 0.3 * sc, 0.12 * sc);
    ctx.lineTo(-b.B * 0.3 * sc, 0.12 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -0.3 * sc);
  ctx.lineTo(0, -(b.hCE * 1.7) * sc);
  ctx.stroke();
  s.crew.forEach((c, i) => {
    const cy = Math.abs(c.y) > b.lim.ySeated ? -0.55 * sc : -0.6 * sc;
    if (Math.abs(c.y) > b.lim.yHiking + 0.01) {
      ctx.strokeStyle = css.muted;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -b.hCE * 1.5 * sc);
      ctx.lineTo(c.y * sc, cy);
      ctx.stroke();
    }
    ctx.fillStyle = crewColor(i);
    ctx.strokeStyle = '#0b2a33';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(c.y * sc, cy, Math.max(4, 0.2 * sc), 0, 7);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
  title(ctx, s, 'Vue arrière');
  const heel = Math.abs(st.phi / DEG);
  const leeward = -f.sgn * st.phi > 0;
  verdict(ctx, s, r, `Gîte ${heel.toFixed(0)}°`, heel < 2 ? 'à plat' : leeward ? 'sous le vent' : 'au vent');
  ctx.restore();
}

/** Vue de côté : avant à droite, assiette exagérée ; risque d'enfournement pour les catamarans. */
export function drawSideView(ctx: CanvasRenderingContext2D, r: Rect, s: Scene): void {
  const { b, f, css } = s;
  ctx.save();
  panel(ctx, r, s);
  const wl = r.h - 36;
  const sc = (r.w - 24) / (b.L * 1.1);
  const th = clamp((f.xr / b.L) * 3, -0.14, 0.14);
  ctx.fillStyle = css.sea;
  ctx.fillRect(0, wl, r.w, r.h - wl - 24);
  ctx.save();
  ctx.translate(r.w / 2, wl);
  ctx.rotate(th);
  ctx.fillStyle = css.panel;
  ctx.strokeStyle = css.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo((-b.L / 2) * sc, -0.35 * sc);
  ctx.lineTo((b.L / 2) * sc, -0.35 * sc);
  ctx.lineTo((b.L / 2) * sc * 0.9, 0.05 * sc);
  ctx.lineTo((-b.L / 2) * sc, 0.12 * sc);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  s.crew.forEach((c, i) => {
    ctx.fillStyle = crewColor(i);
    ctx.strokeStyle = '#0b2a33';
    ctx.beginPath();
    ctx.arc(c.x * sc, -0.6 * sc, Math.max(4, 0.2 * sc), 0, 7);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
  title(ctx, s, 'Vue de côté (exagérée)');
  if (b.type === 'catamaran') {
    const rk = clamp(f.risk, 0, 1);
    ctx.fillStyle = css.line;
    ctx.fillRect(8, 22, r.w - 16, 5);
    ctx.fillStyle = rk > 0.7 ? css.luff : BUOY_COL;
    ctx.fillRect(8, 22, (r.w - 16) * rk, 5);
    ctx.fillStyle = css.muted;
    ctx.font = `500 11px ${FONT}`;
    ctx.fillText("risque d'enfournement", 8, 40);
  }
  const dx = f.xo - f.xr;
  verdict(
    ctx,
    s,
    r,
    Math.abs(dx) < 0.025 * b.L ? 'Assiette juste' : dx > 0 ? 'Avance le poids' : 'Recule le poids',
    '',
  );
  ctx.restore();
}
