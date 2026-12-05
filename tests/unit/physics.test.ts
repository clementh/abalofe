// Le modèle doit respecter les règles enseignées en voile ; on teste des tendances, pas des valeurs exactes.
import { describe, expect, it } from 'vitest';
import { BOAT_IDS } from '../../src/boats/boats';
import { DEG, forces, KN, newState, prepare, step, wrap } from '../../src/physics/model';
import { hiker, run } from '../helpers/sailors';

describe('symétrie bâbord / tribord', () => {
  it.each(BOAT_IDS)('%s : les deux amures donnent des résultats miroirs', (id) => {
    const a = run(id, { psi: 70, secs: 8, delta: 0.05 });
    const b = run(id, { psi: -70, secs: 8, delta: -0.05 });
    expect(a.st.phi + b.st.phi).toBeCloseTo(0, 6);
    expect(a.st.psi + b.st.psi).toBeCloseTo(0, 6);
    expect(a.st.v - b.st.v).toBeCloseTo(0, 6);
  });
});

describe('gîte', () => {
  it.each(BOAT_IDS)('%s : le vent fait gîter sous le vent, le rappel s’y oppose', (id) => {
    const b = prepare(id);
    const st = newState(-60); // tribord amure : sous le vent = bâbord
    st.v = 2;
    const centre = forces(st, b, b.equipage, { tws: 12 * KN }, 0);
    expect(centre.Mheel).toBeLessThan(0);
    const auVent = b.equipage.map((c) => ({ ...c, y: b.lim.yRappel }));
    const f2 = forces(st, b, auVent, { tws: 12 * KN }, 0);
    expect(f2.Mheel + f2.Mcrew).toBeGreaterThan(centre.Mheel + centre.Mcrew);
  });

  it('gîte sous le vent = lofe, gîte au vent = abat', () => {
    const b = prepare('optimist');
    const st = newState(-90); // vent de tribord : lofer = tourner dans le sens horaire
    st.v = 2;
    st.phi = -15 * DEG;
    const lee = forces(st, b, b.equipage, { tws: 8 * KN }, 0);
    expect(lee.nGite + lee.nAssiette).toBeGreaterThan(0);
    st.phi = 15 * DEG;
    const wind = forces(st, b, b.equipage, { tws: 8 * KN }, 0);
    expect(wind.nGite + wind.nAssiette).toBeLessThan(0);
  });

  it('sans rappel par vent fort, un ILCA gîte fortement ou dessale', () => {
    const r = run('ilca', { psi: 90, tws: 20, secs: 30 });
    expect(r.st.chavire !== null || Math.abs(r.st.phi) > 20 * DEG).toBe(true);
  });
});

describe('assiette', () => {
  it.each(BOAT_IDS)('%s : poids devant = lofe, poids derrière = abat', (id) => {
    const b = prepare(id);
    const st = newState(-60);
    st.v = 2;
    const av = forces(
      st,
      b,
      b.equipage.map((c) => ({ ...c, x: b.lim.xMax })),
      { tws: 10 * KN },
      0,
    );
    const ar = forces(
      st,
      b,
      b.equipage.map((c) => ({ ...c, x: b.lim.xMin })),
      { tws: 10 * KN },
      0,
    );
    expect(av.nAssiette).toBeGreaterThan(0);
    expect(ar.nAssiette).toBeLessThan(0);
  });

  it('Hobie 16 : le poids devant au portant dans la brise fait enfourner, le poids derrière non', () => {
    const b = prepare('hobie16');
    const st = newState(160);
    st.v = b.vRefKn * KN * 1.6;
    const av = forces(
      st,
      b,
      b.equipage.map((c) => ({ ...c, x: b.lim.xMax })),
      { tws: 18 * KN },
      0,
    );
    const ar = forces(
      st,
      b,
      b.equipage.map((c) => ({ ...c, x: b.lim.xMin })),
      { tws: 18 * KN },
      0,
    );
    expect(av.risque).toBeGreaterThan(ar.risque);
    expect(ar.risque).toBeLessThan(0.3);
  });
});

describe('vitesse', () => {
  it.each(BOAT_IDS)('%s : vitesse plausible au travers par 10 nœuds avec un bon rappel', (id) => {
    const r = run(id, { psi: 90, tws: 10, secs: 40, ctrl: hiker(), holdCourse: true });
    const kn = r.st.v / KN;
    expect(r.st.chavire).toBeNull();
    expect(kn).toBeGreaterThan(0.7 * r.b.vRefKn);
    expect(kn).toBeLessThan(1.3 * r.b.vRefKn);
  });
});

describe('robustesse', () => {
  it('aucune valeur non finie sur 200 situations aléatoires', () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 200; k++) {
      const id = BOAT_IDS[k % BOAT_IDS.length]!;
      const b = prepare(id);
      const crew = b.equipage.map((m) => ({
        ...m,
        x: b.lim.xMin + rnd() * (b.lim.xMax - b.lim.xMin),
        y: (rnd() * 2 - 1) * b.lim.yMax,
      }));
      const st = newState(rnd() * 360 - 180);
      st.v = rnd() * 5;
      for (let i = 0; i < 300; i++) step(st, b, crew, { tws: (2 + rnd() * 25) * KN }, rnd() - 0.5, 1 / 60);
      for (const v of [st.x, st.y, st.psi, st.v, st.phi, st.r]) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('wrap ramène les angles dans ]-π, π]', () => {
    for (const a of [0, Math.PI, -Math.PI, 3 * Math.PI, -7, 100]) {
      const w = wrap(a);
      expect(w).toBeGreaterThan(-Math.PI - 1e-9);
      expect(w).toBeLessThanOrEqual(Math.PI + 1e-9);
      expect(Math.cos(w)).toBeCloseTo(Math.cos(a), 9);
    }
  });
});
