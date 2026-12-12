// Version « fichier unique » : abalofe.html s'ouvre hors ligne, sans serveur ni réseau, et le jeu fonctionne.
// Le fichier est produit par `npm run build:fichier` (lancé par `npm run test:e2e`).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';

const FICHIER = resolve('dist-fichier/abalofe.html');

test('abalofe.html ne référence aucune ressource externe', () => {
  expect(existsSync(FICHIER), 'lancer npm run build:fichier').toBe(true);
  const html = readFileSync(FICHIER, 'utf8');
  expect(html).not.toMatch(/<script[^>]+src=/);
  expect(html).not.toMatch(/<link[^>]+href="https?:/);
  expect(html).not.toMatch(/url\(\s*['"]?https?:/);
  expect(html).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
});

test('abalofe.html fonctionne hors ligne, ouvert directement depuis le disque', async ({ page, context }) => {
  const externes: string[] = [];
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    externes.push(url);
    return route.abort('internetdisconnected');
  });
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') erreurs.push(m.text());
  });

  await page.goto(pathToFileURL(FICHIER).href);
  await expect(page.locator('h1')).toHaveText('Abalofe');
  await expect(page.locator('#hud')).toContainText('nd');
  await expect(page.locator('#boats button')).toHaveCount(5);

  // le jeu réagit : changement de support, trackpad, position conseillée
  await page.locator('#boats button').nth(2).click();
  const barreur = page.locator('#crewCtl button[data-i="0"]');
  await expect(barreur).toHaveAttribute('data-x', /.+/);
  const x0 = Number(await barreur.getAttribute('data-x'));
  const box = await page.locator('#sea').boundingBox();
  if (!box) throw new Error('plan d’eau absent');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 60, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Number(await barreur.getAttribute('data-x'))).toBeGreaterThan(x0 + 0.05);
  await page.locator('#conseil').click();
  await expect(page.locator('#adviceTxt')).toContainText('Position conseillée');

  // les polices embarquées se chargent sans réseau (le navigateur ne les charge qu'à la demande : on force le chargement)
  const polices = await page.evaluate(async () => {
    const titres = await document.fonts.load('700 16px "Barlow Semi Condensed"');
    const texte = await document.fonts.load('400 16px Barlow');
    return [titres[0]?.status, texte[0]?.status];
  });
  expect(polices).toEqual(['loaded', 'loaded']);

  expect(externes).toEqual([]);
  expect(erreurs).toEqual([]);
});

test('ouvert dans un lecteur sans JavaScript (aperçu iOS), le fichier explique comment l’ouvrir', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(pathToFileURL(FICHIER).href);
  const message = page.locator('#sans-js');
  await expect(message).toBeVisible();
  await expect(message).toContainText('navigateur');
  // le jeu, inutilisable sans script, n'est pas affiché à moitié
  await expect(page.locator('main.game')).toBeHidden();
  await expect(page.locator('.ctl')).toBeHidden();
  await context.close();
});

test('avec JavaScript, le message d’aperçu n’apparaît pas', async ({ page }) => {
  await page.goto(pathToFileURL(FICHIER).href);
  await expect(page.locator('h1')).toHaveText('Abalofe');
  await expect(page.locator('#sans-js')).toHaveCount(0);
});
