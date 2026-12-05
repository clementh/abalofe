// Instruments : vue arrière (gîte) et vue de côté (assiette exagérée), risque d'enfournement pour les catas.
import { clamp, DEG } from '../physics/model';
import type { Scene, Surface } from './scene';
import { BUOY_COL, crewColor } from './scene';

const FONT = 'Barlow, sans-serif';
const TITLE_FONT = '"Barlow Semi Condensed", sans-serif';

export function drawInstruments(S: Surface, s: Scene): void {
  const { ctx, W, H } = S;
  if (!W) return;
  const { b, st, f, css } = s;
  ctx.clearRect(0, 0, W, H);
  const half = W / 2;
  const wl = H - 46;

  // --- vue arrière : tribord à droite, la gîte fait tourner le bateau ---
  const span = b.B + 2 * b.lim.yMax * 0.6;
  const sc = Math.min((half - 16) / span, (H - 50) / (b.hCE * 1.7 + 0.6));
  ctx.fillStyle = css.sea;
  ctx.fillRect(4, wl, half - 12, H - wl - 26);
  ctx.save();
  ctx.translate(half / 2, wl);
  // un cata qui vole pivote autour de sa coque sous le vent
  const piv = b.type === 'cata' && Math.abs(st.phi) > 2 * DEG ? Math.sign(st.phi) * (b.B / 2 - 0.2) * sc : 0;
  ctx.translate(piv, 0);
  ctx.rotate(st.phi);
  ctx.translate(-piv, 0);
  ctx.fillStyle = css.panel;
  ctx.strokeStyle = css.ink;
  ctx.lineWidth = 1.5;
  if (b.type === 'cata') {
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
    const out = Math.abs(c.y) > b.lim.yAssis;
    const cy = out ? -0.55 * sc : -0.6 * sc;
    if (Math.abs(c.y) > b.lim.yRappel + 0.01) {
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
  const heel = st.phi / DEG;
  const sousLeVent = -f.sgn * st.phi > 0;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = css.ink;
  ctx.font = `700 18px ${TITLE_FONT}`;
  ctx.fillText(`Gîte ${Math.abs(heel).toFixed(0)}°`, 6, H - 6);
  ctx.font = `500 13px ${FONT}`;
  ctx.fillStyle = css.muted;
  ctx.fillText(Math.abs(heel) < 2 ? 'à plat' : sousLeVent ? 'sous le vent' : 'au vent', 76, H - 6);
  ctx.fillText('Vue arrière', 6, 14);

  // --- vue de côté : avant à droite, assiette exagérée ---
  const s2 = (half - 20) / (b.L * 1.1);
  const x0 = half + half / 2;
  const th = clamp((f.xr / b.L) * 3, -0.14, 0.14);
  ctx.fillStyle = css.sea;
  ctx.fillRect(half + 6, wl, half - 10, H - wl - 26);
  ctx.save();
  ctx.translate(x0, wl);
  ctx.rotate(th);
  ctx.fillStyle = css.panel;
  ctx.strokeStyle = css.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo((-b.L / 2) * s2, -0.35 * s2);
  ctx.lineTo((b.L / 2) * s2, -0.35 * s2);
  ctx.lineTo((b.L / 2) * s2 * 0.9, 0.05 * s2);
  ctx.lineTo((-b.L / 2) * s2, 0.12 * s2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  s.crew.forEach((c, i) => {
    ctx.fillStyle = crewColor(i);
    ctx.strokeStyle = '#0b2a33';
    ctx.beginPath();
    ctx.arc(c.x * s2, -0.6 * s2, Math.max(4, 0.2 * s2), 0, 7);
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
  ctx.fillStyle = css.muted;
  ctx.font = `500 13px ${FONT}`;
  ctx.fillText('Vue de côté (exagérée)', half + 6, 14);
  const dx = f.xo - f.xr;
  const conseil = Math.abs(dx) < 0.025 * b.L ? 'assiette juste' : dx > 0 ? 'avance le poids' : 'recule le poids';
  ctx.fillStyle = css.ink;
  ctx.font = `700 18px ${TITLE_FONT}`;
  ctx.fillText(conseil, half + 6, H - 6);
  if (b.type === 'cata') {
    const rk = clamp(f.risque, 0, 1);
    ctx.fillStyle = css.line;
    ctx.fillRect(half + 6, 22, half - 12, 6);
    ctx.fillStyle = rk > 0.7 ? css.luff : BUOY_COL;
    ctx.fillRect(half + 6, 22, (half - 12) * rk, 6);
    ctx.fillStyle = css.muted;
    ctx.font = `500 12px ${FONT}`;
    ctx.fillText("risque d'enfournement", half + 6, 42);
  }
}
