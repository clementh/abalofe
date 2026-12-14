// Vue 3D du module « Comprendre » : ouverture pour les cinq bateaux, éléments et noms cliquables, vues prédéfinies,
// Recentrer, zoom, noms masqués, Schéma seul, familles, appareil sans 3D, téléphone ; three.js n'est chargé qu'à
// l'ouverture de la vue 3D.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const BOATS = [
  ['optimist', 'Optimist'],
  ['feva', 'RS Feva'],
  ['ilca', 'ILCA'],
  ['hobie14', 'Hobie Cat 14'],
  ['hobie16', 'Hobie Cat 16'],
] as const;

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

async function open3d(page: Page, boat = 'Optimist'): Promise<void> {
  await page.goto('/');
  await page.locator('#tile-understand').click();
  await page.locator('#boats button', { hasText: boat }).click();
  await page.locator('#views button[data-view="3d"]').click();
  await expect(page.locator('#view3d')).toBeVisible();
  await expect(page.locator('#view3d-stage')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
  await expect(page.locator('#view3d-stage')).not.toHaveAttribute('data-moving', 'true');
}

/** Point de l'écran où un clic désigne l'élément (crochet de test de la vue 3D, invisible à l'écran). */
async function hitPoint(page: Page, id: string): Promise<{ x: number; y: number } | null> {
  return page.evaluate((elementId) => {
    const stage = document.getElementById('view3d-stage') as
      (HTMLElement & { abalofeHitPoint?: (id: string) => { x: number; y: number } | null }) | null;
    return stage?.abalofeHitPoint?.(elementId) ?? null;
  }, id);
}

const stage = (page: Page) => page.locator('#view3d-stage');
const num = async (page: Page, attr: string) => Number(await stage(page).getAttribute(attr));

test('la vue 3D s’ouvre pour les cinq bateaux, sans erreur, avec leurs noms flottants', async ({ page }) => {
  const errors = watchErrors(page);
  await open3d(page);
  await expect(page.locator('#diagram-fig')).toBeHidden();
  await expect(page.locator('#views button[data-view="3d"]')).toHaveAttribute('aria-checked', 'true');
  for (const [id, label] of BOATS) {
    await page.locator('#boats button', { hasText: label }).click();
    await expect(stage(page)).toHaveAttribute('data-boat', id);
    await expect(stage(page)).toHaveAttribute('data-ready', 'true');
    await expect(page.locator('#view3d canvas')).toBeVisible();
    await expect.poll(() => num(page, 'data-labels')).toBeGreaterThan(8);
    expect(await page.locator('#view3d .lab3:not([hidden])').count()).toBeGreaterThan(8);
    await expect(page.locator('#view3d .v3-wind')).toHaveText('Vent');
  }
  expect(errors).toEqual([]);
});

test('cliquer un nom de la légende, un nom flottant ou une pièce du bateau ouvre la bonne fiche', async ({ page }) => {
  await open3d(page, 'ILCA');
  await page.locator('#legend button.name[data-id="boom"]').click();
  await expect(page.locator('#sheet-name')).toHaveText('Bôme');
  await expect(stage(page)).toHaveAttribute('data-selected', 'boom');
  await expect(page.locator('#view3d .lab3[data-id="boom"]')).toHaveClass(/\bsel\b/);
  await expect(page.locator('#legend button.name[data-id="boom"]')).toHaveAttribute('aria-pressed', 'true');

  // un nom flottant
  await expect(stage(page)).not.toHaveAttribute('data-moving', 'true');
  await page.locator('#view3d .lab3[data-id="mainsail"]').click();
  await expect(page.locator('#sheet-name')).toHaveText('Grand-voile');

  // la pièce elle-même, dessinée en 3D
  for (const [id, name] of [
    ['mast', 'Mât'],
    ['hull', 'Coque'],
    ['tiller-extension', 'Stick'],
  ] as const) {
    await expect(stage(page)).not.toHaveAttribute('data-moving', 'true');
    const p = await hitPoint(page, id);
    expect(p, id).not.toBeNull();
    await page.mouse.click(p!.x, p!.y);
    await expect(page.locator('#sheet-name')).toHaveText(name);
    await expect(stage(page)).toHaveAttribute('data-selected', id);
  }
  // la sélection est partagée avec les schémas
  await page.locator('#views button[data-view="side"]').click();
  await expect(page.locator('#diagram .el[data-id="tiller-extension"]')).toHaveClass(/\bsel\b/);
});

test('vues prédéfinies, glisser pour tourner, zoom et Recentrer', async ({ page }) => {
  await open3d(page, 'RS Feva');
  // par défaut : trois quarts arrière, au vent (bâbord), un peu au-dessus
  await expect(stage(page)).toHaveAttribute('data-preset', 'default');
  expect(await num(page, 'data-azimuth')).toBe(215);
  expect(await num(page, 'data-elevation')).toBe(20);
  const expected: [string, number, number][] = [
    ['stern', 180, 10],
    ['bow', 0, 10],
    ['abeam', 90, 6],
    ['top', 180, 89.5],
  ];
  for (const [preset, az, el] of expected) {
    await page.locator(`#view3d button[data-preset="${preset}"]`).click();
    await expect(stage(page)).toHaveAttribute('data-preset', preset);
    await expect.poll(() => num(page, 'data-azimuth'), { message: preset }).toBeCloseTo(az, 0);
    await expect.poll(() => num(page, 'data-elevation'), { message: preset }).toBeCloseTo(el, 0);
    await expect(page.locator(`#view3d button[data-preset="${preset}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
  // place du barreur : tout près, à hauteur d'yeux
  await page.locator('#view3d button[data-preset="helm"]').click();
  await expect(stage(page)).toHaveAttribute('data-preset', 'helm');
  await expect.poll(() => num(page, 'data-distance')).toBeLessThan(4);

  // avec la Main, glisser fait tourner la caméra et quitte la vue prédéfinie (le Pointeur, outil par défaut, ne fait
  // pas tourner : voir tools.spec.ts)
  await page.locator('#tool-hand').click();
  await page.locator('#view3d button[data-preset="stern"]').click();
  await expect(stage(page)).not.toHaveAttribute('data-moving', 'true');
  const box = await page.locator('#view3d canvas').boundingBox();
  if (!box) throw new Error('vue 3D absente');
  // vers la droite et vers le bas : la caméra tourne et monte (le bateau suit le doigt)
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.6, { steps: 10 });
  await page.mouse.up();
  await expect(stage(page)).toHaveAttribute('data-preset', '');
  expect(await num(page, 'data-azimuth')).not.toBeCloseTo(180, 0);
  expect(await num(page, 'data-elevation')).toBeGreaterThan(10);
  // glisser n'ouvre pas de fiche
  await expect(page.locator('#sheet-name')).toHaveCount(0);

  // zoom : boutons et molette
  const d0 = await num(page, 'data-distance');
  await page.locator('#v3-zoom-in').click();
  await expect.poll(() => num(page, 'data-distance')).toBeLessThan(d0 * 0.8);
  await page.locator('#v3-zoom-out').click();
  await page.locator('#v3-zoom-out').click();
  await expect.poll(() => num(page, 'data-distance')).toBeGreaterThan(d0 * 1.2);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const d1 = await num(page, 'data-distance');
  await page.mouse.wheel(0, -500);
  await expect.poll(() => num(page, 'data-distance')).toBeLessThan(d1);

  // Recentrer
  await page.locator('#v3-recenter').click();
  await expect(stage(page)).toHaveAttribute('data-preset', 'default');
  await expect.poll(() => num(page, 'data-azimuth')).toBeCloseTo(215, 0);
  await expect.poll(() => num(page, 'data-elevation')).toBeCloseTo(20, 0);
});

test('un élément caché par la coque ou la voile : la caméra pivote pour le montrer', async ({ page }) => {
  await open3d(page, 'ILCA');
  await page.locator('#view3d button[data-preset="abeam"]').click();
  await expect(stage(page)).not.toHaveAttribute('data-moving', 'true');
  await expect.poll(() => num(page, 'data-azimuth')).toBeCloseTo(90, 0);
  // vu de tribord, presque à hauteur de l'eau, la sangle de rappel (au fond du cockpit) est cachée par la coque :
  // son nom est estompé
  await expect(stage(page)).toHaveAttribute('data-occluded', /\bhiking-straps\b/);
  await expect(page.locator('#view3d .lab3[data-id="hiking-straps"]')).toHaveClass(/\bbehind\b/);
  await page.locator('#legend button.name[data-id="hiking-straps"]').click();
  await expect(page.locator('#sheet-name')).toHaveText('Sangles de rappel');
  await expect(stage(page)).toHaveAttribute('data-preset', '');
  await expect(stage(page)).not.toHaveAttribute('data-moving', 'true');
  expect(await num(page, 'data-elevation')).toBeGreaterThan(10);
  await expect(stage(page)).not.toHaveAttribute('data-occluded', /\bhiking-straps\b/);
  // un élément visible ne fait pas bouger la caméra
  const az = await num(page, 'data-azimuth');
  await page.locator('#legend button.name[data-id="mast"]').click();
  await page.waitForTimeout(300);
  expect(await num(page, 'data-azimuth')).toBe(az);
});

test('« Masquer les noms », « Schéma seul » et familles comme sur les schémas', async ({ page }) => {
  await open3d(page, 'Hobie Cat 16');
  // accastillage masqué par défaut
  await expect(page.locator('#legend input[data-family="fittings"]')).not.toBeChecked();
  await expect(page.locator('#view3d .lab3[data-id="blocks"]')).toBeHidden();
  expect(await hitPoint(page, 'blocks')).toBeNull();
  const shown = await num(page, 'data-shown');
  await page.locator('#legend input[data-family="fittings"]').check();
  await expect.poll(() => num(page, 'data-shown')).toBeGreaterThan(shown);
  await page.locator('#legend input[data-family="sails"]').uncheck();
  expect(await hitPoint(page, 'mainsail')).toBeNull();
  await expect(page.locator('#view3d .lab3[data-id="mainsail"]')).toBeHidden();
  await page.locator('#legend input[data-family="sails"]').check();

  // noms masqués : des numéros ; la fiche cache le nom
  await page.locator('#hide-names').check();
  await expect.poll(() => num(page, 'data-labels')).toBeGreaterThan(5);
  for (const t of await page.locator('#view3d .lab3:not([hidden])').allTextContents()) expect(t).toMatch(/^\d+$/);
  await page.locator('#view3d .lab3:not([hidden])').first().click();
  await expect(page.locator('#reveal-name')).toBeVisible();
  await expect(page.locator('#sheet-name')).toHaveCount(0);
  await page.locator('#hide-names').uncheck();

  // Schéma seul : ni noms, ni traits, ni numéros ; les pièces restent cliquables
  await page.locator('#schema-only').click();
  await expect(page.locator('#schema-only')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#view3d .lab3:not([hidden])')).toHaveCount(0);
  await expect(page.locator('#view3d .v3-leaders')).toBeHidden();
  const p = await hitPoint(page, 'trampoline');
  expect(p).not.toBeNull();
  await page.mouse.click(p!.x, p!.y);
  await expect(page.locator('#sheet-name')).toHaveText('Trampoline');
  await page.locator('#schema-only').click();
  await expect(page.locator('#view3d .lab3:not([hidden])').first()).toBeVisible();
});

test('sans 3D sur l’appareil : un message le dit et propose les schémas', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // simule un appareil sans WebGL
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (/webgl/i.test(type)) return null;
      return (original as (this: HTMLCanvasElement, t: string, ...r: unknown[]) => RenderingContext | null).call(
        this,
        type,
        ...rest,
      );
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const errors = watchErrors(page);
  await page.goto('/');
  await page.locator('#tile-understand').click();
  await page.locator('#views button[data-view="3d"]').click();
  const msg = page.locator('#view3d-msg');
  await expect(msg).toBeVisible();
  await expect(msg).toContainText('3D');
  await msg.getByRole('button', { name: 'Revenir aux schémas' }).click();
  await expect(page.locator('#diagram-fig')).toBeVisible();
  await expect(page.locator('#views button[data-view="top"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#diagram')).toHaveAttribute('aria-label', /de dessus/);
  expect(errors).toEqual([]);
});

test.describe('chargement à la demande', () => {
  test.use({ serviceWorkers: 'block' });

  test('le jeu et les schémas ne chargent pas three.js ; la vue 3D le charge', async ({ page }) => {
    // morceaux du build qui contiennent three.js
    const dist = resolve('dist/assets');
    const js = readdirSync(dist).filter((f) => f.endsWith('.js'));
    const threeChunks = js.filter((f) => readFileSync(join(dist, f), 'utf8').includes('WebGLRenderer'));
    expect(threeChunks.length).toBeGreaterThan(0);
    const entry = readFileSync(resolve('dist/index.html'), 'utf8');
    for (const f of threeChunks) expect(entry, f).not.toContain(f);

    const requested: string[] = [];
    page.on('request', (r) => requested.push(new URL(r.url()).pathname));
    const loadedThree = () => requested.filter((p) => threeChunks.some((f) => p.endsWith(f)));

    await page.goto('/');
    await page.locator('#tile-play').click();
    await expect(page.locator('#hud')).toContainText('nd');
    await page.locator('#boats button').nth(3).click();
    await page.waitForTimeout(400);
    await page.locator('#home-button').click();
    await page.locator('#tile-understand').click();
    await page.locator('#legend button.name[data-id="mast"]').click();
    await page.locator('#views button[data-view="side"]').click();
    await page.locator('#schema-only').click();
    await page.waitForTimeout(400);
    expect(loadedThree()).toEqual([]);

    await page.locator('#views button[data-view="3d"]').click();
    await expect(page.locator('#view3d-stage')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    expect(loadedThree().length).toBeGreaterThan(0);
  });
});

test('sur téléphone : la 3D au doigt, cibles d’au moins 44 px, sans débordement', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/');
  await page.locator('#tile-understand').tap();
  await page.locator('#views button[data-view="3d"]').tap();
  await expect(page.locator('#view3d-stage')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const small = await page.evaluate(() => {
    const out: string[] = [];
    for (const t of document.querySelectorAll<HTMLElement>('#understand button, #understand label.check')) {
      const r = t.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.width < 44 || r.height < 44) out.push(`${t.id || t.className || t.tagName} ${r.width}×${r.height}`);
    }
    return out;
  });
  expect(small).toEqual([]);
  await page.locator('#view3d button[data-preset="bow"]').tap();
  await expect(page.locator('#view3d-stage')).toHaveAttribute('data-preset', 'bow');
  await page.locator('#legend button.name[data-id="mast"]').tap();
  await expect(page.locator('#sheet-name')).toHaveText('Mât');
  await expect(page.locator('#sheet')).toBeInViewport();
  expect(errors).toEqual([]);
  await context.close();
});
