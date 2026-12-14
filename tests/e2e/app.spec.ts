// Test de fumée navigateur : la page se charge sans erreur et chaque support / mode fonctionne.
import { expect, test } from '@playwright/test';

test('chargement, supports, modes et équipage sans erreur', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|Failed to load resource/.test(m.text()))
      errors.push(m.text());
  });
  await page.goto('/#appliquer');
  await expect(page.locator('h1')).toHaveText('Abalofe');
  await expect(page.locator('#hud')).toContainText('nd');

  const boats = page.locator('#boats button');
  await expect(boats).toHaveCount(5);
  for (let i = 0; i < 5; i++) {
    await boats.nth(i).click();
    await expect(boats.nth(i)).toHaveAttribute('aria-checked', 'true');
  }
  for (const mode of ['slalom', 'upwind', 'course', 'free']) {
    await page.selectOption('#mode', mode);
    await page.waitForTimeout(200);
  }
  await page.selectOption('#mode', 'slalom');
  await expect(page.locator('#rud')).toBeDisabled();
  await expect(page.locator('#hud')).toContainText('bouées');

  // Hobie 16 : deux équipiers, on sélectionne l'équipier et on le déplace au clavier
  await boats.nth(4).click();
  await page.locator('#crewCtl button[data-i="1"]').click();
  await expect(page.locator('#crewCtl button[data-i="1"]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.down('q');
  await page.waitForTimeout(400);
  await page.keyboard.up('q');
  await expect(page.locator('#msgT')).not.toBeEmpty();
  expect(errors).toEqual([]);
});

test('le plan d’eau sert de trackpad pour déplacer l’équipier', async ({ page }) => {
  await page.goto('/#appliquer');
  const helmsman = page.locator('#crewCtl button[data-i="0"]');
  await expect(helmsman).toHaveAttribute('data-x', /.+/);
  const x0 = Number(await helmsman.getAttribute('data-x'));
  const y0 = Number(await helmsman.getAttribute('data-y'));
  const box = await page.locator('#sea').boundingBox();
  if (!box) throw new Error('plan d’eau absent');
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  // vers le haut : l'équipier avance
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy - 60, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Number(await helmsman.getAttribute('data-x'))).toBeGreaterThan(x0 + 0.05);
  // vers la droite : l'équipier passe à tribord
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Number(await helmsman.getAttribute('data-y'))).toBeGreaterThan(y0 + 0.05);
});

test('la position conseillée s’active et se désactive d’un bouton (ou de la touche C)', async ({ page }) => {
  await page.goto('/#appliquer');
  const button = page.locator('#advice-toggle');
  const adviceText = page.locator('#adviceTxt');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(adviceText).toBeHidden();
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(adviceText).toBeVisible();
  await expect(adviceText).toContainText('Position conseillée');
  // le choix est mémorisé
  await page.reload();
  await expect(page.locator('#advice-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('body').press('c');
  await expect(page.locator('#advice-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#adviceTxt')).toBeHidden();
});

test('mise en page mobile sans débordement horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  // le jeu, l'accueil et le module Comprendre
  for (const screen of ['#appliquer', '#accueil', '#comprendre']) {
    await page.goto(`/${screen}`);
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, screen).toBeLessThanOrEqual(0);
  }
});

test('les vecteurs de forces s’affichent d’un bouton (ou de la touche F) sur le plan du bateau', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#appliquer');
  const button = page.locator('#forces-toggle');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  // les forces de la voile sont dessinées en violet sur le plan : on compte ces pixels
  const purplePixels = () =>
    page.evaluate(() => {
      const cv = document.querySelector<HTMLCanvasElement>('#plan');
      const d = cv?.getContext('2d')?.getImageData(0, 0, cv.width, cv.height).data;
      let n = 0;
      if (d) for (let i = 0; i < d.length; i += 4) if (d[i] === 0xa8 && d[i + 1] === 0x55 && d[i + 2] === 0xf7) n++;
      return n;
    });
  expect(await purplePixels()).toBe(0);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(purplePixels).toBeGreaterThan(50);
  await page.reload();
  await expect(page.locator('#forces-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('body').press('f');
  await expect(page.locator('#forces-toggle')).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('sans JavaScript (aperçu, navigateur restreint), la page explique comment jouer', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/');
  const message = page.locator('#no-js');
  await expect(message).toBeVisible();
  await expect(message).toContainText('navigateur');
  // le jeu, inutilisable sans script, n'est pas affiché à moitié
  await expect(page.locator('main.game')).toBeHidden();
  await expect(page.locator('.ctl')).toBeHidden();
  await expect(page.locator('#home')).toBeHidden();
  await expect(page.locator('#understand')).toBeHidden();
  await context.close();
});

test('avec JavaScript, le message « sans JavaScript » n’apparaît pas', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Abalofe');
  await expect(page.locator('#no-js')).toHaveCount(0);
});
