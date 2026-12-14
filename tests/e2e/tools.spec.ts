// Outils « Pointeur » et « Main » du module Comprendre (schémas et vue 3D), et mousquetons des trapèzes : outil par
// défaut, glisser selon l'outil, câbles fins faciles à viser, survol et infobulle, raccourcis V et H, barre d'espace,
// préférence mémorisée, téléphone.
import { expect, test, type Page } from '@playwright/test';

const hullD = (page: Page) => page.locator('#diagram .el[data-id="hull"] .shape').first().getAttribute('d');
const stage = (page: Page) => page.locator('#view3d-stage');
const num = async (page: Page, attr: string) => Number(await stage(page).getAttribute(attr));

async function openUnderstand(page: Page, boat?: string): Promise<void> {
  await page.goto('/');
  await page.locator('#tile-understand').click();
  await expect(page.locator('#understand')).toBeVisible();
  if (boat) await page.locator('#boats button', { hasText: boat }).click();
  await expect(page.locator('#diagram .el').first()).toBeAttached();
}

async function open3d(page: Page, boat: string): Promise<void> {
  await openUnderstand(page, boat);
  await page.locator('#views button[data-view="3d"]').click();
  await expect(stage(page)).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
  await expect(stage(page)).not.toHaveAttribute('data-moving', 'true');
}

/** Point de l'écran sur un tracé de l'élément (fraction t de sa longueur), en coordonnées de la page. */
async function pointOn(page: Page, id: string, t: number, shape = 0): Promise<{ x: number; y: number }> {
  const p = await page.evaluate(
    ([elementId, frac, k]) => {
      const s = document.querySelectorAll<SVGGeometryElement>(`#diagram .el[data-id="${elementId}"] .shape`)[k];
      if (!s) return null;
      const q = s.getPointAtLength(s.getTotalLength() * frac);
      const m = s.getScreenCTM();
      if (!m) return null;
      return { x: q.x * m.a + q.y * m.c + m.e, y: q.x * m.b + q.y * m.d + m.f };
    },
    [id, t, shape] as const,
  );
  if (!p) throw new Error(`${id} : pas de tracé`);
  return p;
}

async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
  await page.mouse.up();
}

/** Point de la vue 3D où un clic désigne l'élément (crochet de test de la vue 3D). */
async function hitPoint(page: Page, id: string): Promise<{ x: number; y: number }> {
  const p = await page.evaluate((elementId) => {
    const s = document.getElementById('view3d-stage') as
      (HTMLElement & { abalofeHitPoint?: (id: string) => { x: number; y: number } | null }) | null;
    return s?.abalofeHitPoint?.(elementId) ?? null;
  }, id);
  if (!p) throw new Error(`${id} : aucun point cliquable`);
  return p;
}

test('outil par défaut : Pointeur, avec icône et libellé ; viseur au-dessus du dessin', async ({ page }) => {
  await openUnderstand(page);
  const pointer = page.locator('#tool-pointer');
  const hand = page.locator('#tool-hand');
  await expect(pointer).toHaveText('Pointeur');
  await expect(hand).toHaveText('Main');
  await expect(pointer.locator('svg')).toBeVisible();
  await expect(hand.locator('svg')).toBeVisible();
  await expect(pointer).toHaveAttribute('aria-pressed', 'true');
  await expect(hand).toHaveAttribute('aria-pressed', 'false');
  await expect(pointer).toHaveAttribute('title', /\(V\)/);
  await expect(hand).toHaveAttribute('title', /\(H, ou maintenir Espace\)/);
  const cursor = await page.locator('#diagram').evaluate((e) => getComputedStyle(e).cursor);
  expect(cursor).toBe('crosshair');
  await hand.click();
  await expect(hand).toHaveAttribute('aria-pressed', 'true');
  await expect(pointer).toHaveAttribute('aria-pressed', 'false');
  expect(await page.locator('#diagram').evaluate((e) => getComputedStyle(e).cursor)).toBe('grab');
  // au clavier
  await pointer.focus();
  await page.keyboard.press('Enter');
  await expect(pointer).toHaveAttribute('aria-pressed', 'true');
});

test('Pointeur : glisser ne déplace pas le schéma ; un clic près d’un câble fin ouvre sa fiche', async ({ page }) => {
  await openUnderstand(page, 'RS Feva');
  await page.locator('#views button[data-view="side"]').click();
  const box = (await page.locator('#diagram').boundingBox())!;
  const before = await hullD(page);
  await drag(page, { x: box.x + 60, y: box.y + 80 }, 120, 70);
  await page.waitForTimeout(150);
  expect(await hullD(page)).toBe(before);
  await expect(page.locator('#sheet-name')).toHaveCount(0);

  // à 6 px à côté du hauban, au-dessus du foc : c'est le hauban qui est visé, pas la voile sous le pointeur
  const s = await pointOn(page, 'shrouds', 0.35);
  await page.mouse.click(s.x - 6, s.y);
  await expect(page.locator('#sheet-name')).toHaveText('Haubans');
  // sur le hauban lui-même, à mi-hauteur
  await page.mouse.click(s.x, s.y);
  await expect(page.locator('#sheet-name')).toHaveText('Haubans');

  // une écoute, au milieu de son tracé
  const m = await pointOn(page, 'mainsheet', 0.25);
  await page.mouse.click(m.x, m.y);
  await expect(page.locator('#sheet-name')).toHaveText('Écoute de grand-voile');
});

test('Pointeur : le survol entoure l’élément visé et donne son nom, sauf en « Masquer les noms »', async ({ page }) => {
  await openUnderstand(page, 'RS Feva');
  await page.locator('#views button[data-view="side"]').click();
  const s = await pointOn(page, 'shrouds', 0.35);
  await page.mouse.move(s.x - 4, s.y);
  const tip = page.locator('#hover-tip');
  await expect(tip).toBeVisible();
  await expect(tip).toHaveText('Haubans');
  await expect(page.locator('#diagram')).toHaveAttribute('data-hover', 'shrouds');
  await expect(page.locator('#diagram .el[data-id="shrouds"]')).toHaveClass(/\bhover\b/);
  await expect(page.locator('#diagram .hover-halo > *').first()).toBeAttached();
  // l'infobulle est à côté du curseur
  const tb = (await tip.boundingBox())!;
  expect(Math.abs(tb.x - (s.x - 4))).toBeLessThan(260);
  expect(Math.abs(tb.y - s.y)).toBeLessThan(60);

  // hors du dessin : plus rien
  await page.mouse.move(5, 5);
  await expect(tip).toBeHidden();
  await expect(page.locator('#diagram .el.hover')).toHaveCount(0);

  // « Masquer les noms » : contour, mais pas d'infobulle
  await page.locator('#hide-names').check();
  await page.mouse.move(s.x - 4, s.y);
  await expect(page.locator('#diagram')).toHaveAttribute('data-hover', 'shrouds');
  await page.waitForTimeout(150);
  await expect(tip).toBeHidden();
  await page.locator('#hide-names').uncheck();

  // Main : ni contour, ni infobulle
  await page.keyboard.press('h');
  await page.mouse.move(s.x - 3, s.y + 1);
  await page.waitForTimeout(150);
  await expect(tip).toBeHidden();
  await expect(page.locator('#diagram .el.hover')).toHaveCount(0);
});

test('Main : glisser déplace le schéma sans ouvrir de fiche ; un clic sans glisser ouvre la fiche', async ({
  page,
}) => {
  await openUnderstand(page, 'RS Feva');
  await page.locator('#tool-hand').click();
  const box = (await page.locator('#diagram').boundingBox())!;
  const before = await hullD(page);
  await drag(page, { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 }, 90, 60);
  await expect.poll(() => hullD(page)).not.toBe(before);
  await expect(page.locator('#sheet-name')).toHaveCount(0);
  const m = await pointOn(page, 'mast', 0.5);
  await page.mouse.click(m.x, m.y);
  await expect(page.locator('#sheet-name')).toHaveText('Mât');
});

test('raccourcis V et H ; Espace maintenu passe en Main le temps du glissé ; choix mémorisé', async ({ page }) => {
  await openUnderstand(page, 'RS Feva');
  const pointer = page.locator('#tool-pointer');
  const hand = page.locator('#tool-hand');
  await page.keyboard.press('h');
  await expect(hand).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('V');
  await expect(pointer).toHaveAttribute('aria-pressed', 'true');

  // Espace maintenu, souris sur le schéma : Main ; relâché : retour au Pointeur
  const box = (await page.locator('#diagram').boundingBox())!;
  const from = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 };
  await page.mouse.move(from.x, from.y);
  const before = await hullD(page);
  await page.keyboard.down('Space');
  await expect(hand).toHaveAttribute('aria-pressed', 'true');
  await drag(page, from, 80, 50);
  await expect.poll(() => hullD(page)).not.toBe(before);
  await page.keyboard.up('Space');
  await expect(pointer).toHaveAttribute('aria-pressed', 'true');
  const moved = await hullD(page);
  await drag(page, from, 80, 50);
  await page.waitForTimeout(150);
  expect(await hullD(page)).toBe(moved);
  // la page n'a pas défilé
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // le choix (pas la Main temporaire) est mémorisé
  await hand.click();
  await page.reload();
  await expect(page.locator('#understand')).toBeVisible();
  await expect(page.locator('#tool-hand')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('v');
  await page.reload();
  await expect(page.locator('#tool-pointer')).toHaveAttribute('aria-pressed', 'true');
});

test('Espace sur un bouton, souris hors du schéma : le bouton reste actionnable au clavier', async ({ page }) => {
  await openUnderstand(page);
  await page.mouse.move(2, 2);
  await page.locator('#schema-only').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#schema-only')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#tool-pointer')).toHaveAttribute('aria-pressed', 'true');
});

test('vue 3D : Pointeur ne fait pas tourner, Main fait tourner, Maj + glisser déplace ; câble fin cliquable', async ({
  page,
}) => {
  await open3d(page, 'Hobie Cat 16');
  await expect(stage(page)).toHaveAttribute('data-tool', 'pointer');
  const start = await stage(page).getAttribute('data-target');
  expect(await page.locator('#view3d canvas').evaluate((e) => getComputedStyle(e).cursor)).toBe('crosshair');
  // un coin d'eau, loin des noms flottants (recalculé : la page a pu défiler)
  const corner = async () => {
    const box = (await page.locator('#view3d canvas').boundingBox())!;
    return { x: box.x + 24, y: Math.min(box.y + box.height, page.viewportSize()!.height) - 30 };
  };
  const az = await num(page, 'data-azimuth');
  await drag(page, await corner(), 160, -60);
  await page.waitForTimeout(150);
  expect(await num(page, 'data-azimuth')).toBe(az);
  await expect(stage(page)).toHaveAttribute('data-preset', 'default');
  await expect(page.locator('#sheet-name')).toHaveCount(0);

  // câbles fins : hauban, écoute
  for (const [id, name] of [
    ['shrouds', 'Haubans'],
    ['mainsheet', 'Écoute de grand-voile'],
    ['trapeze', 'Trapèzes'],
  ] as const) {
    // la caméra a pu pivoter pour montrer l'élément choisi juste avant : on revient à la vue de départ
    await page.locator('#v3-recenter').click();
    await expect(stage(page)).toHaveAttribute('data-preset', 'default');
    await expect(stage(page)).not.toHaveAttribute('data-moving', 'true');
    const p = await hitPoint(page, id);
    await page.mouse.click(p.x, p.y);
    await expect(page.locator('#sheet-name')).toHaveText(name);
  }

  // survol : contour et nom
  await page.locator('#v3-recenter').click();
  await expect(stage(page)).not.toHaveAttribute('data-moving', 'true');
  const p = await hitPoint(page, 'shrouds');
  await page.mouse.move(p.x, p.y);
  await expect(stage(page)).toHaveAttribute('data-hover', 'shrouds');
  await expect(page.locator('#hover-tip')).toHaveText('Haubans');

  // Main : glisser fait tourner la caméra sans ouvrir de fiche
  await page.locator('#legend button.name[data-id="mast"]').click();
  await page.keyboard.press('h');
  await expect(stage(page)).toHaveAttribute('data-tool', 'hand');
  await expect(page.locator('#hover-tip')).toBeHidden();
  expect(await page.locator('#view3d canvas').evaluate((e) => getComputedStyle(e).cursor)).toBe('grab');
  await drag(page, await corner(), 160, -40);
  await expect.poll(() => num(page, 'data-azimuth')).not.toBeCloseTo(az, 0);
  await expect(page.locator('#sheet-name')).toHaveText('Mât');

  // Maj + glisser : le point regardé se déplace, l'orientation ne change pas
  const target = await stage(page).getAttribute('data-target');
  const az2 = await num(page, 'data-azimuth');
  await page.keyboard.down('Shift');
  await drag(page, await corner(), 60, -40);
  await page.keyboard.up('Shift');
  await expect.poll(() => stage(page).getAttribute('data-target')).not.toBe(target);
  expect(await num(page, 'data-azimuth')).toBeCloseTo(az2, 1);
  // Recentrer ramène le point regardé de départ
  await page.locator('#v3-recenter').click();
  await expect(stage(page)).toHaveAttribute('data-preset', 'default');
  await expect.poll(() => stage(page).getAttribute('data-target')).toBe(start);

  // Espace maintenu au-dessus de la 3D : Main
  await page.keyboard.press('v');
  const c = await corner();
  await page.mouse.move(c.x, c.y);
  await page.keyboard.down('Space');
  await expect(stage(page)).toHaveAttribute('data-tool', 'hand');
  await page.keyboard.up('Space');
  await expect(stage(page)).toHaveAttribute('data-tool', 'pointer');
});

test('trapèzes des Hobie Cat : un mousqueton au bout de chaque fil, aucun sur les haubans', async ({ page }) => {
  await openUnderstand(page, 'Hobie Cat 16');
  for (const view of ['side', 'top']) {
    await page.locator(`#views button[data-view="${view}"]`).click();
    await expect(page.locator('#diagram .el[data-id="trapeze"] .shape-clip')).toHaveCount(4);
    await expect(page.locator('#diagram .el[data-id="trapeze"]')).toHaveAttribute('data-clips', '4');
    await expect(page.locator('#diagram .el[data-id="shrouds"] .shape-clip')).toHaveCount(0);
    await expect(page.locator('#diagram .shape-clip')).toHaveCount(4);
    // assez grand pour être vu sans zoomer
    const b = (await page.locator('#diagram .el[data-id="trapeze"] .shape-clip').first().boundingBox())!;
    expect(Math.max(b.width, b.height)).toBeGreaterThanOrEqual(14);
  }
  // le mousqueton se clique comme le fil
  const clip = (await page.locator('#diagram .el[data-id="trapeze"] .shape-clip').first().boundingBox())!;
  await page.mouse.click(clip.x + clip.width / 2, clip.y + clip.height / 2);
  await expect(page.locator('#sheet-name')).toHaveText('Trapèzes');
  await expect(page.locator('#sheet')).toContainText('mousqueton');
  await expect(page.locator('#sheet')).toContainText('hauban fixé à une cadène');

  await page.locator('#boats button', { hasText: 'Hobie Cat 14' }).click();
  await expect(page.locator('#diagram .el[data-id="trapeze"] .shape-clip')).toHaveCount(2);
  await page.locator('#legend button.name[data-id="trapeze"]').click();
  await expect(page.locator('#sheet')).toContainText('mousqueton');

  // pas de mousqueton sur les dériveurs
  await page.locator('#boats button', { hasText: 'RS Feva' }).click();
  await expect(page.locator('#diagram .shape-clip')).toHaveCount(0);

  // en 3D
  await page.locator('#boats button', { hasText: 'Hobie Cat 16' }).click();
  await page.locator('#views button[data-view="3d"]').click();
  await expect(stage(page)).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
  await expect(stage(page)).toHaveAttribute('data-clips', 'trapeze:4');
  await page.locator('#boats button', { hasText: 'Hobie Cat 14' }).click();
  await expect(stage(page)).toHaveAttribute('data-clips', 'trapeze:2');
});

test.describe('sur téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  /** Glissé d'un ou deux doigts (événements tactiles réels). */
  async function touchDrag(page: Page, points: { x: number; y: number }[], dx: number, dy: number): Promise<void> {
    const cdp = await page.context().newCDPSession(page);
    const at = (k: number) => points.map((p, i) => ({ x: p.x + dx * k, y: p.y + dy * k, id: i }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    for (let k = 1; k <= 8; k++)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k / 8) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    await page.waitForTimeout(400);
  }

  test('Pointeur : un doigt touche sans déplacer, deux doigts déplacent ; Main : un doigt déplace', async ({
    page,
  }) => {
    await page.goto('/');
    await page.locator('#tile-understand').tap();
    await page.locator('#boats button', { hasText: 'RS Feva' }).tap();
    await page.locator('#views button[data-view="side"]').tap();
    // barre d'outils visible, cibles d'au moins 44 px
    for (const b of [page.locator('#tool-pointer'), page.locator('#tool-hand')]) {
      await expect(b).toBeVisible();
      const r = (await b.boundingBox())!;
      expect(r.width).toBeGreaterThanOrEqual(44);
      expect(r.height).toBeGreaterThanOrEqual(44);
    }
    await page.locator('#diagram').scrollIntoViewIfNeeded();
    const box = (await page.locator('#diagram').boundingBox())!;
    const c = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const before = await hullD(page);
    await touchDrag(page, [c], 70, 50);
    await page.waitForTimeout(150);
    expect(await hullD(page)).toBe(before);
    await expect(page.locator('#sheet-name')).toHaveCount(0);

    // deux doigts : la vue se déplace
    await touchDrag(
      page,
      [
        { x: c.x - 40, y: c.y },
        { x: c.x + 40, y: c.y },
      ],
      50,
      40,
    );
    await expect.poll(() => hullD(page)).not.toBe(before);
    await expect(page.locator('#sheet-name')).toHaveCount(0);

    // toucher un hauban à quelques pixels près (le doigt est moins précis que la souris), hors des étiquettes
    let s = await pointOn(page, 'shrouds', 0.3);
    for (const f of [0.3, 0.35, 0.4, 0.45]) {
      s = await pointOn(page, 'shrouds', f);
      const onLabel = await page.evaluate(
        ([x, y]) => !!document.elementFromPoint(x!, y!)?.closest('.lab'),
        [s.x - 11, s.y],
      );
      if (!onLabel) break;
    }
    await page.touchscreen.tap(s.x - 11, s.y);
    await expect(page.locator('#sheet-name')).toHaveText('Haubans');

    // Main : un doigt déplace
    await page.locator('#tool-hand').tap();
    await page.locator('#diagram').scrollIntoViewIfNeeded();
    const box2 = (await page.locator('#diagram').boundingBox())!;
    const moved = await hullD(page);
    await touchDrag(page, [{ x: box2.x + box2.width / 2, y: box2.y + box2.height / 2 }], -60, -40);
    await expect.poll(() => hullD(page)).not.toBe(moved);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
