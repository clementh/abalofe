// Test de fumée navigateur : la page se charge sans erreur et chaque support / mode fonctionne.
import { expect, test } from '@playwright/test';

test('chargement, supports, modes et équipage sans erreur', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|Failed to load resource/.test(m.text()))
      errors.push(m.text());
  });
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Abalofe');
  await expect(page.locator('#hud')).toContainText('nd');

  const boats = page.locator('#boats button');
  await expect(boats).toHaveCount(5);
  for (let i = 0; i < 5; i++) {
    await boats.nth(i).click();
    await expect(boats.nth(i)).toHaveAttribute('aria-checked', 'true');
  }
  for (const mode of ['slalom', 'pres', 'parcours', 'libre']) {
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

test('mise en page mobile sans débordement horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
