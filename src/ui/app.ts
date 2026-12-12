// Contrôleur de l'application : état du jeu, commandes (souris, tactile, clavier) et boucle d'animation.
import { BOAT_IDS, BOATS, type BoatId, type CrewMember } from '../boats/boats';
import { advise } from '../game/advice';
import { capsizeTitle, explain, explainCapsize } from '../game/explain';
import { makeBuoys, MODE_IDS, MODES, HELM_PENALTY, score, type Buoy, type ModeId } from '../game/modes';
import { clamp, DEG, KN, newState, prepare, step, type Boat, type State } from '../physics/model';
import { drawPlan, planGeom, planToBoat } from '../render/plan';
import { readPalette, setupSurface, crewColor, type Palette, type Scene } from '../render/scene';
import { drawSea } from '../render/sea';
import { loadBest, loadPrefs, saveBest, savePrefs } from './storage';
import { moveCrew, trackpadGain } from './trackpad';

const DT = 1 / 60;
const TENDENCY_ROWS = [
  ['Barre', 'nHelm'],
  ['Gîte', 'nHeel'],
  ['Assiette', 'nTrim'],
  ['Total', null],
] as const;

/** Crée un élément ; les enfants texte passent par des nœuds texte (jamais interprétés comme HTML). */
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...children);
  return e;
}

function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Élément #${id} introuvable`);
  return e as T;
}

export function startApp(): void {
  const ui = {
    boats: el('boats'),
    mode: el<HTMLSelectElement>('mode'),
    tws: el<HTMLInputElement>('tws'),
    twsO: el('twsO'),
    rud: el<HTMLInputElement>('rud'),
    rudO: el('rudO'),
    lock: el('lock'),
    pause: el<HTMLButtonElement>('pause'),
    reset: el<HTMLButtonElement>('reset'),
    over: el('over'),
    overT: el('overT'),
    overP: el('overP'),
    overB: el<HTMLButtonElement>('overB'),
    crewCtl: el('crewCtl'),
    tend: el('tend'),
    msgT: el('msgT'),
    msgP: el('msgP'),
    hud: el('hud'),
    plan: el<HTMLCanvasElement>('plan'),
    sea: el<HTMLCanvasElement>('sea'),
    hint: el('hint'),
    advice: el<HTMLButtonElement>('advice-toggle'),
    forcesToggle: el<HTMLButtonElement>('forces-toggle'),
    adviceTxt: el('adviceTxt'),
  };
  const sea = setupSurface(ui.sea);
  const plan = setupSurface(ui.plan);
  const probe = document.createElement('i');
  probe.style.display = 'none';
  document.body.appendChild(probe);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- état ----------
  let boatId: BoatId = 'optimist';
  let modeId: ModeId = 'free';
  let tws = 10;
  let b: Boat = prepare(boatId);
  let st: State = newState();
  let crew: CrewMember[] = [];
  let sel = 0;
  let paused = false;
  let buoys: Buoy[] = [];
  let idx = 0;
  let trail: [number, number][] = [];
  let trailT = 0;
  let rudUse = 0;
  let done = false;
  let css: Palette = readPalette(probe);
  const masses = new Map<string, number>();
  const keys = new Set<string>();
  const best = loadBest();
  const prefs = loadPrefs();
  let ghosts: { x: number; y: number }[] | null = null;

  // ---------- contrôles ----------
  ui.boats.replaceChildren(
    ...BOAT_IDS.map((id) =>
      h('button', { role: 'radio', 'data-id': id, 'aria-checked': String(id === boatId) }, BOATS[id].name),
    ),
  );
  ui.boats.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button');
    if (!btn?.dataset.id) return;
    boatId = btn.dataset.id as BoatId;
    for (const x of ui.boats.children) x.setAttribute('aria-checked', String(x === btn));
    reset();
  });
  ui.mode.replaceChildren(...MODE_IDS.map((id) => h('option', { value: id }, MODES[id].name)));
  ui.mode.addEventListener('change', () => {
    modeId = ui.mode.value as ModeId;
    setWind(MODES[modeId].tws);
    reset();
  });
  ui.tws.addEventListener('input', () => setWind(Number(ui.tws.value)));
  ui.rud.addEventListener('input', () => setRudder(Number(ui.rud.value)));
  ui.pause.addEventListener('click', togglePause);
  ui.reset.addEventListener('click', reset);
  ui.overB.addEventListener('click', reset);
  ui.advice.addEventListener('click', toggleAdvice);
  ui.forcesToggle.addEventListener('click', toggleForceVectors);
  function toggleForceVectors(): void {
    prefs.forceVectors = !prefs.forceVectors;
    savePrefs(prefs);
    ui.forcesToggle.setAttribute('aria-pressed', String(prefs.forceVectors));
  }
  function toggleAdvice(): void {
    prefs.advice = !prefs.advice;
    savePrefs(prefs);
    showAdvice();
  }
  function showAdvice(): void {
    ui.advice.setAttribute('aria-pressed', String(prefs.advice));
    ui.adviceTxt.hidden = !prefs.advice;
    if (!prefs.advice) ghosts = null;
    msgT = 0;
  }

  function setWind(v: number): void {
    tws = v;
    ui.tws.value = String(v);
    ui.twsO.textContent = `${v} nd`;
  }
  function setRudder(v: number): void {
    const r = Math.round(v);
    ui.rud.value = String(r);
    ui.rudO.textContent = `${r}°`;
  }
  function togglePause(): void {
    paused = !paused;
    ui.pause.textContent = paused ? 'Reprendre' : 'Pause';
  }
  function selectCrew(i: number): void {
    sel = i;
    ui.crewCtl.querySelectorAll('button[data-i]').forEach((x, k) => x.setAttribute('aria-pressed', String(k === sel)));
  }

  function buildCrewCtl(): void {
    const rows = crew.map((c, i) => {
      const dot = h('span', { class: 'dot' });
      dot.style.background = crewColor(i);
      return h(
        'div',
        { class: 'row' },
        h('button', { 'data-i': String(i), 'aria-pressed': String(i === sel) }, dot, c.name),
        h('input', {
          type: 'range',
          min: '25',
          max: '100',
          step: '1',
          value: String(c.mass),
          'data-m': String(i),
          'aria-label': `Masse ${c.name}`,
        }),
        h('output', {}, `${c.mass} kg`),
      );
    });
    ui.crewCtl.replaceChildren(
      ...rows,
      h('div', { class: 'row' }, h('button', { id: 'center' }, 'Équipage au centre')),
    );
  }
  ui.crewCtl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button');
    if (!btn) return;
    if (btn.id === 'center') {
      crew.forEach((c, i) => {
        c.x = b.crew[i]?.x ?? 0;
        c.y = 0;
      });
      return;
    }
    if (btn.dataset.i !== undefined) selectCrew(Number(btn.dataset.i));
  });
  ui.crewCtl.addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement;
    if (input.dataset.m === undefined) return;
    const i = Number(input.dataset.m);
    const c = crew[i];
    if (!c) return;
    c.mass = Number(input.value);
    masses.set(boatId + i, c.mass);
    const out = input.nextElementSibling;
    if (out) out.textContent = `${c.mass} kg`;
  });

  function reset(): void {
    b = prepare(boatId);
    crew = b.crew.map((c, i) => ({ ...c, mass: masses.get(boatId + i) ?? c.mass }));
    sel = Math.min(sel, crew.length - 1);
    const m = MODES[modeId];
    st = newState(m.psi);
    st.v = b.vRefKn * KN * 0.6;
    buoys = makeBuoys(modeId, b.L);
    idx = 0;
    trail = [];
    trailT = 0;
    rudUse = 0;
    done = false;
    setRudder(0);
    const locked = m.helm === 'locked';
    ui.rud.disabled = locked;
    ui.lock.textContent = locked
      ? 'Safran bloqué : barre au poids !'
      : m.helm === 'penalised'
        ? 'Chaque degré de barre coûte du temps'
        : '';
    ui.over.hidden = true;
    if (paused) togglePause();
    buildCrewCtl();
    ghosts = null;
    step(st, b, crew, { tws: tws * KN }, 0, DT);
  }

  // ---------- clavier ----------
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (k === 'tab' && (target === document.body || target === ui.plan)) {
      e.preventDefault();
      selectCrew((sel + 1) % crew.length);
      return;
    }
    if (k === 'arrowleft' || k === 'arrowright' || k === 'arrowdown') e.preventDefault();
    if (k === 'p') togglePause();
    if (k === 'c') toggleAdvice();
    if (k === 'f') toggleForceVectors();
    if (k === 'r') reset();
    if (k === 'arrowdown') setRudder(0);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  function clampCrew(c: CrewMember): void {
    c.x = clamp(c.x, b.lim.xMin, b.lim.xMax);
    c.y = clamp(c.y, -b.lim.yMax, b.lim.yMax);
  }

  // ---------- glisser l'équipage sur le plan ----------
  let drag = -1;
  const pointerToBoat = (e: PointerEvent) => {
    const r = ui.plan.getBoundingClientRect();
    const g = planGeom(plan.W, plan.H, b);
    return { ...planToBoat(g, e.clientX - r.left, e.clientY - r.top), sc: g.sc };
  };
  ui.plan.addEventListener('pointerdown', (e) => {
    const p = pointerToBoat(e);
    let bestD = Infinity;
    crew.forEach((c, i) => {
      const d = Math.hypot(c.x - p.x, c.y - p.y) * p.sc;
      if (d < bestD) {
        bestD = d;
        drag = i;
      }
    });
    if (bestD > 40) {
      drag = -1;
      return;
    }
    selectCrew(drag);
    ui.plan.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  ui.plan.addEventListener('pointermove', (e) => {
    const c = crew[drag];
    if (!c) return;
    const p = pointerToBoat(e);
    c.x = p.x;
    c.y = p.y;
    clampCrew(c);
  });
  const endDrag = () => {
    drag = -1;
  };
  ui.plan.addEventListener('pointerup', endDrag);
  ui.plan.addEventListener('pointercancel', endDrag);

  // ---------- le plan d'eau sert de trackpad ----------
  // Un doigt (ou la souris) déplace l'équipier sélectionné ; un deuxième doigt déplace l'autre équipier.
  const pads = new Map<number, { crew: number; x: number; y: number }>();
  ui.sea.addEventListener('pointerdown', (e) => {
    if (done || st.capsized || e.button > 0) return;
    const used = new Set([...pads.values()].map((p) => p.crew));
    const ci = used.has(sel) ? crew.findIndex((_, i) => !used.has(i)) : sel;
    if (ci < 0) return;
    pads.set(e.pointerId, { crew: ci, x: e.clientX, y: e.clientY });
    ui.sea.setPointerCapture(e.pointerId);
    ui.hint.hidden = true;
    e.preventDefault();
  });
  ui.sea.addEventListener('pointermove', (e) => {
    const p = pads.get(e.pointerId);
    const c = p && crew[p.crew];
    if (!p || !c) return;
    const n = moveCrew(c, e.clientX - p.x, e.clientY - p.y, trackpadGain(sea.W, sea.H, b), b.lim);
    c.x = n.x;
    c.y = n.y;
    p.x = e.clientX;
    p.y = e.clientY;
  });
  const endPad = (e: PointerEvent) => pads.delete(e.pointerId);
  ui.sea.addEventListener('pointerup', endPad);
  ui.sea.addEventListener('pointercancel', endPad);

  // ---------- simulation ----------
  function tick(dt: number): void {
    const c = crew[sel];
    if (c) {
      const sp = 1.0 * dt;
      if (keys.has('z') || keys.has('w')) c.x += sp;
      if (keys.has('s')) c.x -= sp;
      if (keys.has('q') || keys.has('a')) c.y -= sp;
      if (keys.has('d')) c.y += sp;
      clampCrew(c);
    }
    const m = MODES[modeId];
    if (m.helm !== 'locked') {
      if (keys.has('arrowleft')) setRudder(clamp(Number(ui.rud.value) - 40 * dt, -30, 30));
      if (keys.has('arrowright')) setRudder(clamp(Number(ui.rud.value) + 40 * dt, -30, 30));
    }
    const delta = m.helm === 'locked' ? 0 : Number(ui.rud.value) * DEG;
    step(st, b, crew, { tws: tws * KN }, delta, dt);
    rudUse += Math.abs(delta / DEG) * dt;
    trailT += dt;
    if (trailT > 0.2) {
      trailT = 0;
      trail.push([st.x, st.y]);
      if (trail.length > 400) trail.shift();
    }
    const bu = buoys[idx];
    if (bu && Math.hypot(st.x - bu.x, st.y - bu.y) < bu.r) {
      idx++;
      if (idx === buoys.length) finish();
    }
    if (st.capsized && st.f) showOver(`${capsizeTitle(st, b)} !`, explainCapsize(st, st.f));
  }

  function finish(): void {
    done = true;
    const s = score(modeId, st.t, rudUse);
    const key = `${boatId}-${modeId}`;
    const prev = best[key];
    const rec = prev === undefined || s < prev;
    if (rec) {
      best[key] = s;
      saveBest(best);
    }
    const penalty =
      MODES[modeId].helm === 'penalised' ? ` (dont ${(rudUse * HELM_PENALTY).toFixed(1)} s de pénalité de barre)` : '';
    showOver(
      'Parcours terminé',
      `${b.name} : ${s.toFixed(1)} s${penalty}` +
        (rec ? '. Nouveau record !' : `. Record : ${(prev ?? s).toFixed(1)} s.`),
    );
  }
  function showOver(t: string, p: string): void {
    ui.overT.textContent = t;
    ui.overP.textContent = p;
    ui.over.hidden = false;
  }

  // ---------- affichage ----------
  ui.tend.innerHTML =
    TENDENCY_ROWS.map(([n]) => `<span>${n}</span><div class="bar"><i></i></div>`).join('') +
    '<div class="ax"><span>◀ abat</span><span>lofe ▶</span></div>';
  const bars = [...ui.tend.querySelectorAll<HTMLElement>('.bar i')];

  function drawTend(s: Scene): void {
    const f = s.f;
    TENDENCY_ROWS.forEach(([, k], i) => {
      const n = k ? f[k] : f.nHelm + f.nHeel + f.nTrim;
      const w = clamp((f.sgn * n) / 0.5, -1, 1) * 50;
      const bar = bars[i];
      if (!bar) return;
      bar.style.left = `${w >= 0 ? 50 : 50 + w}%`;
      bar.style.width = `${Math.abs(w)}%`;
      bar.style.background = w >= 0 ? 'var(--luff)' : 'var(--bear)';
    });
  }

  let msgT = 0;
  function updateText(s: Scene, dt: number): void {
    msgT -= dt;
    if (msgT > 0) return;
    msgT = 0.4;
    ui.crewCtl.querySelectorAll<HTMLElement>('button[data-i]').forEach((btn, i) => {
      const c = crew[i];
      if (!c) return;
      btn.dataset.x = c.x.toFixed(2);
      btn.dataset.y = c.y.toFixed(2);
    });
    if (prefs.advice) {
      const c = advise(st, b, crew, { tws: tws * KN });
      const strong = document.createElement('b');
      strong.textContent = 'Position conseillée : ';
      ui.adviceTxt.replaceChildren(strong, c.summary);
    }
    const ex = explain(st, s.f, b);
    if (ui.msgT.textContent !== ex.title) {
      ui.msgT.textContent = ex.title;
      ui.msgP.textContent = ex.text;
    }
    const items: [string, string][] = [
      [(st.v / KN).toFixed(1), 'nd'],
      [`${Math.abs(s.f.twa / DEG).toFixed(0)}°`, 'du vent réel'],
      [`${Math.abs(st.phi / DEG).toFixed(0)}°`, 'de gîte'],
    ];
    if (buoys.length)
      items.push([`${Math.min(idx, buoys.length)}/${buoys.length}`, 'bouées'], [`${st.t.toFixed(1)} s`, '']);
    if (MODES[modeId].helm === 'penalised') items.push([`${(rudUse * HELM_PENALTY).toFixed(1)} s`, 'pénalité barre']);
    ui.hud.replaceChildren(
      ...items.map(([v, l]) => {
        const span = document.createElement('span');
        const strong = document.createElement('b');
        strong.textContent = v;
        span.append(strong, l);
        return span;
      }),
    );
  }

  // ---------- boucle ----------
  let last = performance.now();
  let acc = 0;
  let clock = 0;
  let cssT = 1;
  function frame(now: number): void {
    const el = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) clock += el;
    if (!paused && !st.capsized && !done) {
      acc += el;
      while (acc >= DT) {
        tick(DT);
        acc -= DT;
      }
    } else acc = 0;
    cssT -= el;
    if (cssT <= 0) {
      css = readPalette(probe);
      cssT = 1;
    }
    if (prefs.advice) {
      const target = advise(st, b, crew, { tws: tws * KN }).positions;
      const k = Math.min(1, el * 6); // lissage : le fantôme glisse au lieu de sauter
      ghosts =
        ghosts && ghosts.length === target.length
          ? ghosts.map((g, i) => ({ x: g.x + (target[i]!.x - g.x) * k, y: g.y + (target[i]!.y - g.y) * k }))
          : target;
    }
    if (st.f) {
      const advice = prefs.advice ? ghosts : null;
      const scene: Scene = {
        b,
        st,
        f: st.f,
        crew,
        sel,
        css,
        buoys,
        idx,
        trail,
        tws,
        paused,
        clock,
        reduceMotion,
        advice,
        forceVectors: prefs.forceVectors,
      };
      drawSea(sea, scene);
      drawPlan(plan, scene);
      drawTend(scene);
      updateText(scene, el);
    }
    requestAnimationFrame(frame);
  }

  reset();
  showAdvice();
  ui.forcesToggle.setAttribute('aria-pressed', String(prefs.forceVectors));
  requestAnimationFrame(frame);
}
