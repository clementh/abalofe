// Version « fichier unique » : abalofe.html s'ouvre hors ligne, sans serveur ni réseau, et le jeu fonctionne.
// Le fichier est produit par `npm run build:single` (lancé par `npm run test:e2e`).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';

const SINGLE_FILE = resolve('dist-single/abalofe.html');

test('abalofe.html ne référence aucune ressource externe', () => {
  expect(existsSync(SINGLE_FILE), 'lancer npm run build:single').toBe(true);
  const html = readFileSync(SINGLE_FILE, 'utf8');
  expect(html).not.toMatch(/<script[^>]+src=/);
  expect(html).not.toMatch(/<link[^>]+href="https?:/);
  expect(html).not.toMatch(/url\(\s*['"]?https?:/);
  expect(html).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
});

test('abalofe.html fonctionne hors ligne, ouvert directement depuis le disque', async ({ page, context }) => {
  const external: string[] = [];
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    external.push(url);
    return route.abort('internetdisconnected');
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  await page.goto(pathToFileURL(SINGLE_FILE).href);
  await expect(page.locator('h1')).toHaveText('Abalofe');
  await expect(page.locator('#hud')).toContainText('nd');
  await expect(page.locator('#boats button')).toHaveCount(5);

  // le jeu réagit : changement de support, trackpad, position conseillée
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

  // les polices embarquées se chargent sans réseau (le navigateur ne les charge qu'à la demande : on force le chargement)
  const fonts = await page.evaluate(async () => {
    const headingFonts = await document.fonts.load('700 16px "Barlow Semi Condensed"');
    const text = await document.fonts.load('400 16px Barlow');
    return [headingFonts[0]?.status, text[0]?.status];
  });
  expect(fonts).toEqual(['loaded', 'loaded']);

  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('ouvert dans un lecteur sans JavaScript (aperçu iOS), le fichier explique comment l’ouvrir', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(pathToFileURL(SINGLE_FILE).href);
  const message = page.locator('#no-js');
  await expect(message).toBeVisible();
  await expect(message).toContainText('navigateur');
  // le jeu, inutilisable sans script, n'est pas affiché à moitié
  await expect(page.locator('main.game')).toBeHidden();
  await expect(page.locator('.ctl')).toBeHidden();
  await context.close();
});

test('avec JavaScript, le message d’aperçu n’apparaît pas', async ({ page }) => {
  await page.goto(pathToFileURL(SINGLE_FILE).href);
  await expect(page.locator('h1')).toHaveText('Abalofe');
  await expect(page.locator('#no-js')).toHaveCount(0);
});
