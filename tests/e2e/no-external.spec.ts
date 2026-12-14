// Le jeu reste léger et hors ligne : aucune ressource n'est chargée depuis Internet (polices embarquées via
// @fontsource, aucun CDN). Le build normal (dist/) est servi par `vite preview` (voir playwright.config.ts).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const DIST = resolve('dist');

/** Fichiers texte du build (HTML, JS, CSS, manifeste), sous-dossiers compris. */
function builtTextFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return builtTextFiles(path);
    return ['.html', '.js', '.css', '.webmanifest'].includes(extname(entry.name)) ? [path] : [];
  });
}

test('le build ne référence aucune ressource externe', () => {
  expect(existsSync(DIST), 'lancer npm run build').toBe(true);
  const files = builtTextFiles(DIST);
  expect(files.some((f) => f.endsWith('index.html'))).toBe(true);
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    expect(text, file).not.toMatch(/<(script|link|img|iframe|source|video|audio)[^>]+(src|href)=["']?(https?:)?\/\//);
    expect(text, file).not.toMatch(/url\(\s*['"]?(https?:)?\/\//);
    expect(text, file).not.toMatch(/@import\s+(url\()?\s*['"]?(https?:)?\/\//);
    expect(text, file).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  }
});

test('chargement et partie sans aucune requête vers un autre hôte que le serveur local', async ({
  page,
  context,
  baseURL,
}) => {
  if (!baseURL) throw new Error('baseURL absente de playwright.config.ts');
  const local = new URL(baseURL).origin;
  const external: string[] = [];
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('data:') || url.startsWith('blob:') || new URL(url).origin === local) return route.continue();
    external.push(url);
    return route.abort('internetdisconnected');
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Abalofe');
  // accueil, puis le jeu
  await page.locator('#tile-play').click();
  await expect(page.locator('#hud')).toContainText('nd');
  await expect(page.locator('#boats button')).toHaveCount(5);
  // le service worker s'installe et précharge le jeu : ces requêtes doivent aussi rester locales
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  // une partie : changement de support, trackpad, position conseillée, vecteurs de forces, défi
  await page.locator('#boats button').nth(2).click();
  const helmsman = page.locator('#crewCtl button[data-i="0"]');
  await expect(helmsman).toHaveAttribute('data-x', /.+/);
  const x0 = Number(await helmsman.getAttribute('data-x'));
  const box = await page.locator('#sea').boundingBox();
  if (!box) throw new Error('plan d’eau absent');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 60, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Number(await helmsman.getAttribute('data-x'))).toBeGreaterThan(x0 + 0.05);
  await page.locator('#advice-toggle').click();
  await expect(page.locator('#adviceTxt')).toContainText('Position conseillée');
  await page.locator('#forces-toggle').click();
  await expect(page.locator('#forces-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.selectOption('#mode', 'slalom');
  await expect(page.locator('#hud')).toContainText('bouées');
  await page.waitForTimeout(500);

  // le module Comprendre : schémas, fiches, deux vues, noms masqués, puis la vue 3D
  await page.locator('#home-button').click();
  await page.locator('#tile-understand').click();
  await page.locator('#legend button.name[data-id="boom"]').click();
  await expect(page.locator('#sheet-name')).toHaveText('Bôme');
  await page.locator('#views button[data-view="side"]').click();
  await page.locator('#hide-names').check();
  await page.locator('#zoom-in').click();
  await page.waitForTimeout(300);

  // la vue 3D (three.js, chargée à la demande) : aucune ressource externe non plus (pas de modèle ni de texture)
  await page.locator('#views button[data-view="3d"]').click();
  await expect(page.locator('#view3d-stage')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
  for (const p of ['stern', 'bow', 'abeam', 'top', 'helm'])
    await page.locator(`#view3d button[data-preset="${p}"]`).click();
  await page.locator('#boats button').nth(4).click();
  await expect(page.locator('#view3d-stage')).toHaveAttribute('data-boat', 'hobie16');
  await page.locator('#hide-names').uncheck();
  await page.locator('#schema-only').click();
  await page.waitForTimeout(500);

  // les polices embarquées se chargent depuis le serveur local (le navigateur ne les charge qu'à la demande :
  // on force le chargement)
  const fonts = await page.evaluate(async () => {
    const headingFonts = await document.fonts.load('700 16px "Barlow Semi Condensed"');
    const text = await document.fonts.load('400 16px Barlow');
    return [headingFonts[0]?.status, text[0]?.status];
  });
  expect(fonts).toEqual(['loaded', 'loaded']);

  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});
