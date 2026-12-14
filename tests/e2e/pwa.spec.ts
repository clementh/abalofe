// Mode PWA : le site s'installe sur l'écran d'accueil (iPad, iPhone, Android) et fonctionne hors ligne après une
// première visite en ligne, vue 3D comprise.
import { expect, test } from '@playwright/test';

interface Manifest {
  name: string;
  short_name: string;
  lang: string;
  display: string;
  start_url: string;
  icons: { src: string; sizes: string; type: string; purpose?: string }[];
}

test('manifeste d’application valide, avec les icônes requises', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  if (!href) throw new Error('lien vers le manifeste absent');
  const res = await request.get(new URL(href, page.url()).href);
  expect(res.ok()).toBe(true);
  const m = (await res.json()) as Manifest;
  expect(m.name).toContain('Abalofe');
  expect(m.short_name).toBe('Abalofe');
  expect(m.lang).toBe('fr');
  expect(m.display).toBe('standalone');
  const sizes = m.icons.map((i) => i.sizes);
  expect(sizes).toContain('192x192');
  expect(sizes).toContain('512x512');
  expect(m.icons.some((i) => i.purpose?.includes('maskable'))).toBe(true);
  for (const icon of m.icons) {
    const r = await request.get(new URL(icon.src, res.url()).href);
    expect(r.ok(), icon.src).toBe(true);
  }
});

test('balises pour l’écran d’accueil d’iPad et d’iPhone', async ({ page, request }) => {
  await page.goto('/');
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  if (!apple) throw new Error('icône apple-touch-icon absente');
  expect((await request.get(new URL(apple, page.url()).href)).ok()).toBe(true);
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Abalofe');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', /^#/);
});

test('après une première visite, le jeu se recharge et fonctionne hors ligne', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#appliquer');
  // le service worker s'installe et met tout le jeu en cache
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('h1')).toHaveText('Abalofe');
  await expect(page.locator('#boats button')).toHaveCount(5);
  await expect(page.locator('#hud')).toContainText('nd');
  const fonts = await page.evaluate(async () => {
    const headingFonts = await document.fonts.load('700 16px "Barlow Semi Condensed"');
    return headingFonts[0]?.status;
  });
  expect(fonts).toBe('loaded');

  // l'accueil et le module Comprendre fonctionnent aussi hors ligne
  await page.locator('#home-button').click();
  await expect(page.locator('#home .tile')).toHaveCount(2);
  await page.locator('#tile-understand').click();
  await expect(page.locator('#understand')).toBeVisible();
  expect(await page.locator('#diagram .el').count()).toBeGreaterThan(25);
  await page.locator('#legend button.name[data-id="mast"]').click();
  await expect(page.locator('#sheet-name')).toHaveText('Mât');
  await page.locator('#views button[data-view="side"]').click();
  await expect(page.locator('#diagram')).toHaveAttribute('aria-label', /de côté/);
  await page.goto('/#comprendre');
  await expect(page.locator('#understand')).toBeVisible();

  // la vue 3D, chargée à la demande, est elle aussi dans le cache : elle s'ouvre hors ligne
  await page.locator('#views button[data-view="3d"]').click();
  await expect(page.locator('#view3d-stage')).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
  await expect(page.locator('#view3d-msg')).toBeHidden();
  await page.locator('#legend button.name[data-id="boom"]').click();
  await expect(page.locator('#sheet-name')).toHaveText('Bôme');
  await page.locator('#view3d button[data-preset="top"]').click();
  await expect(page.locator('#view3d-stage')).toHaveAttribute('data-preset', 'top');
  await context.setOffline(false);
  expect(errors).toEqual([]);
});
