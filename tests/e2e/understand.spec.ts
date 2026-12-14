// Accueil à deux modules et module « Comprendre » : schémas cliquables, fiches, noms masqués, familles, vues,
// bateau partagé avec « Mettre en application », téléphone.
import { expect, test, type Page } from '@playwright/test';

/** Clique sur un point du schéma qui appartient vraiment à l'élément (pas à un élément dessiné par-dessus). */
async function clickSchemaElement(page: Page, id: string): Promise<void> {
  const point = await page.evaluate((elementId) => {
    const g = document.querySelector(`#diagram .el[data-id="${elementId}"]`);
    if (!g) return null;
    for (const shape of g.querySelectorAll<SVGGeometryElement>('.shape')) {
      const len = shape.getTotalLength();
      for (let i = 0; i <= 40; i++) {
        const p = shape.getPointAtLength((len * i) / 40);
        const m = shape.getScreenCTM();
        if (!m) continue;
        const x = p.x * m.a + p.y * m.c + m.e;
        const y = p.x * m.b + p.y * m.d + m.f;
        const hit = document.elementFromPoint(x, y);
        if (hit && g.contains(hit)) return { x, y };
      }
    }
    return null;
  }, id);
  if (!point) throw new Error(`aucun point cliquable pour ${id}`);
  await page.mouse.click(point.x, point.y);
}

async function openUnderstand(page: Page): Promise<void> {
  await page.goto('/');
  await page.locator('#tile-understand').click();
  await expect(page.locator('#understand')).toBeVisible();
  await expect(page.locator('#diagram .el').first()).toBeAttached();
}

test('accueil : deux tuiles ; Comprendre ouvre le schéma, Accueil y ramène', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#home .tile')).toHaveCount(2);
  await expect(page.locator('#tile-play')).toContainText('Mettre en application');
  await expect(page.locator('#tile-understand')).toContainText('Comprendre');
  await expect(page.locator('main.game')).toBeHidden();

  await page.locator('#tile-understand').click();
  await expect(page.locator('#understand')).toBeVisible();
  await expect(page.locator('#home')).toBeHidden();
  expect(await page.locator('#diagram .el').count()).toBeGreaterThan(25);
  await expect(page.locator('#understand')).toContainText('à valider par un moniteur');

  await page.locator('#home-button').click();
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#understand')).toBeHidden();
  await expect(page.locator('#tile-understand')).toContainText('Dernier ouvert');
  expect(errors).toEqual([]);
});

test('cliquer un nom de la légende ouvre la bonne fiche et met l’élément en surbrillance', async ({ page }) => {
  await openUnderstand(page);
  const name = page.locator('#legend button.name[data-id="sprit"]');
  await expect(name).toContainText('Livarde');
  await name.click();
  await expect(page.locator('#sheet-name')).toHaveText('Livarde');
  await expect(page.locator('#sheet')).toContainText('Mâture (espars)');
  await expect(page.locator('#sheet')).toContainText('à valider par un moniteur');
  await expect(name).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#diagram .el[data-id="sprit"]')).toHaveClass(/\bsel\b/);
  await expect(page.locator('#diagram .el.sel')).toHaveCount(1);

  // un réglage est qualifié de statique ou de dynamique
  await page.locator('#legend button.name[data-id="sprit-snotter"]').click();
  await expect(page.locator('#sheet-name')).toHaveText('Étarqueur de livarde');
  await expect(page.locator('#sheet .setting-type')).toHaveText('Réglage statique');
  await page.locator('#legend button.name[data-id="mainsheet"]').click();
  await expect(page.locator('#sheet .setting-type')).toHaveText('Réglage dynamique');
  await expect(page.locator('#legend button.name[data-id="sprit"]')).toHaveAttribute('aria-pressed', 'false');
});

test('cliquer un élément du schéma (ou son étiquette) ouvre sa fiche', async ({ page }) => {
  await openUnderstand(page);
  await page.locator('#boats button', { hasText: 'ILCA' }).click();
  await clickSchemaElement(page, 'boom');
  await expect(page.locator('#sheet-name')).toHaveText('Bôme');
  await expect(page.locator('#diagram .el[data-id="boom"]')).toHaveClass(/\bsel\b/);
  await expect(page.locator('#legend button.name[data-id="boom"]')).toHaveAttribute('aria-pressed', 'true');

  await clickSchemaElement(page, 'deck');
  await expect(page.locator('#sheet-name')).toHaveText('Pont');

  // l'étiquette du schéma est cliquable aussi
  await page.locator('#diagram .lab[data-id="mast"]').click();
  await expect(page.locator('#sheet-name')).toHaveText('Mât');
  await expect(page.locator('#sheet')).toContainText('deux parties');

  // au clavier : Tab jusqu'à l'élément, Entrée
  await page.locator('#diagram .el[data-id="rudder"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#sheet-name')).toHaveText('Safran');
});

test('« Masquer les noms » remplace tous les noms par des numéros ; « Voir le nom » révèle la réponse', async ({
  page,
}) => {
  await openUnderstand(page);
  const names = await page.locator('#legend button.name').allTextContents();
  expect(names.length).toBeGreaterThan(25);
  await page.locator('#hide-names').check();

  for (const t of await page.locator('#diagram .lab text').allTextContents()) expect(t).toMatch(/^\d+$/);
  for (const t of await page.locator('#legend button.name').allTextContents()) expect(t.trim()).toMatch(/^\d+$/);
  const labels = await page.locator('#diagram .el').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  for (const l of labels) expect(l).toMatch(/^Élément \d+/);

  await page.locator('#legend button.name[data-id="sprit"]').click();
  await expect(page.locator('#sheet-name')).toHaveCount(0);
  await expect(page.locator('#sheet')).not.toContainText('Livarde');
  const reveal = page.locator('#reveal-name');
  await expect(reveal).toHaveText('Voir le nom');
  await reveal.click();
  await expect(page.locator('#sheet-name')).toHaveText('Livarde');

  // un autre élément : le nom est de nouveau caché
  await clickSchemaElement(page, 'boom');
  await expect(page.locator('#reveal-name')).toBeVisible();
  await page.locator('#hide-names').uncheck();
  await expect(page.locator('#sheet-name')).toHaveText('Bôme');
  await expect(page.locator('#legend button.name[data-id="sprit"]')).toContainText('Livarde');
});

test('les cases de famille n’affichent que les familles choisies', async ({ page }) => {
  await openUnderstand(page);
  const running = page.locator('#legend input[data-family="running"]');
  await expect(running).toBeChecked();
  await running.uncheck();
  for (const g of await page.locator('#diagram .el[data-family="running"]').all()) await expect(g).toBeHidden();
  await expect(page.locator('#legend button.name[data-id="mainsheet"]')).toBeHidden();
  await expect(page.locator('#diagram .el[data-family="spars"]').first()).toBeVisible();
  await running.check();
  await expect(page.locator('#legend button.name[data-id="mainsheet"]')).toBeVisible();

  // famille vide : une phrase l'explique, sans case à cocher
  await expect(page.locator('#legend input[data-family="standing"]')).toHaveCount(0);
  await expect(page.locator('#legend')).toContainText('Pas de gréement dormant');
});

test('à la première ouverture, l’accastillage est masqué ; le choix des familles est mémorisé', async ({ page }) => {
  await openUnderstand(page);
  const fittings = page.locator('#legend input[data-family="fittings"]');
  await expect(fittings).not.toBeChecked();
  for (const f of ['hull', 'spars', 'running', 'sails'])
    await expect(page.locator(`#legend input[data-family="${f}"]`)).toBeChecked();
  for (const g of await page.locator('#diagram .el[data-family="fittings"]').all()) await expect(g).toBeHidden();
  await expect(page.locator('#legend button.name[data-id="blocks"]')).toBeHidden();
  await expect(page.locator('#diagram .lab[data-id="blocks"]')).toBeHidden();

  await fittings.check();
  await expect(page.locator('#diagram .el[data-id="blocks"]')).toBeVisible();
  await page.locator('#legend input[data-family="sails"]').uncheck();
  await page.reload();
  await expect(page.locator('#understand')).toBeVisible();
  await expect(page.locator('#legend input[data-family="fittings"]')).toBeChecked();
  await expect(page.locator('#legend input[data-family="sails"]')).not.toBeChecked();
  await expect(page.locator('#diagram .el[data-id="mainsail"]')).toBeHidden();
});

test('« Schéma seul » masque étiquettes, traits et pastilles ; le dessin reste cliquable', async ({ page }) => {
  await openUnderstand(page);
  const only = page.locator('#schema-only');
  await expect(only).toHaveText('Schéma seul');
  await expect(only).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#diagram .lab[data-id="mast"]')).toBeVisible();
  await expect(page.locator('#diagram .lead').first()).toBeVisible();

  await only.click();
  await expect(only).toHaveAttribute('aria-pressed', 'true');
  for (const sel of ['#diagram .lab', '#diagram .lead', '#diagram .leader', '#diagram .anchor'])
    for (const n of await page.locator(sel).all()) await expect(n).toBeHidden();
  // les filtres de familles s'appliquent toujours
  await expect(page.locator('#diagram .el[data-id="blocks"]')).toBeHidden();
  await expect(page.locator('#diagram .el[data-id="mast"]')).toBeVisible();

  // le dessin ouvre la fiche
  await clickSchemaElement(page, 'boom');
  await expect(page.locator('#sheet-name')).toHaveText('Bôme');
  await expect(page.locator('#diagram .el[data-id="boom"]')).toHaveClass(/\bsel\b/);

  // avec « Masquer les noms », ni nom ni pastille sur le dessin ; la fiche garde le nom caché
  await page.locator('#hide-names').check();
  for (const n of await page.locator('#diagram .lab').all()) await expect(n).toBeHidden();
  await clickSchemaElement(page, 'sprit');
  await expect(page.locator('#sheet-name')).toHaveCount(0);
  await expect(page.locator('#reveal-name')).toBeVisible();
  await page.locator('#hide-names').uncheck();

  // préférence conservée au rechargement
  await page.reload();
  await expect(page.locator('#schema-only')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#diagram .lab[data-id="mast"]')).toBeHidden();

  // au clavier
  await page.locator('#schema-only').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#schema-only')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#diagram .lab[data-id="mast"]')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('#schema-only')).toHaveAttribute('aria-pressed', 'true');
});

test('vues Dessus et Côté ; un élément caché dans une vue est en pointillé', async ({ page }) => {
  await openUnderstand(page);
  const top = page.locator('#views button[data-view="top"]');
  const side = page.locator('#views button[data-view="side"]');
  await expect(top).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#diagram')).toHaveAttribute('aria-label', /de dessus/);
  await expect(page.locator('#diagram .el[data-id="centreboard"]')).toHaveClass(/view-hidden/);
  await side.click();
  await expect(side).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#diagram')).toHaveAttribute('aria-label', /de côté/);
  await expect(page.locator('#diagram .el[data-id="centreboard"]')).not.toHaveClass(/view-hidden/);
  // la sélection est conservée en changeant de vue
  await page.locator('#legend button.name[data-id="mast"]').click();
  await top.click();
  await expect(page.locator('#diagram .el[data-id="mast"]')).toHaveClass(/\bsel\b/);
});

test('zoom : molette, boutons + et −, recentrer', async ({ page }) => {
  await openUnderstand(page);
  const svg = page.locator('#diagram');
  await expect(svg).toHaveAttribute('data-zoom', '1');
  await page.locator('#zoom-in').click();
  await expect.poll(async () => Number(await svg.getAttribute('data-zoom'))).toBeGreaterThan(1.2);
  await page.locator('#zoom-reset').click();
  await expect(svg).toHaveAttribute('data-zoom', '1');
  const box = await svg.boundingBox();
  if (!box) throw new Error('schéma absent');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => Number(await svg.getAttribute('data-zoom'))).toBeGreaterThan(1.2);
  // avec la Main, glisser déplace le schéma sans ouvrir de fiche (le Pointeur, outil par défaut, ne déplace rien :
  // voir tools.spec.ts)
  await page.locator('#tool-hand').click();
  const before = await page.locator('#diagram .el[data-id="hull"] .shape').first().getAttribute('d');
  await page.mouse.move(box.x + 40, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 120, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(() => page.locator('#diagram .el[data-id="hull"] .shape').first().getAttribute('d'))
    .not.toBe(before);
  await expect(page.locator('#sheet-name')).toHaveCount(0);
  await page.locator('#zoom-out').click();
});

test('le bateau choisi est partagé entre les deux modules et mémorisé avec le dernier module', async ({ page }) => {
  await openUnderstand(page);
  await page.locator('#boats button', { hasText: 'Hobie Cat 16' }).click();
  await expect(page.locator('#legend')).toContainText('Trampoline');
  await expect(page.locator('#legend')).toContainText('Chariots de foc');

  await page.locator('#home-button').click();
  await page.locator('#tile-play').click();
  await expect(page.locator('main.game')).toBeVisible();
  await expect(page.locator('#boats button[aria-checked="true"]')).toHaveText('Hobie Cat 16');
  await expect(page.locator('#crewCtl button[data-i="1"]')).toBeVisible();

  await page.locator('#boats button', { hasText: 'ILCA' }).click();
  await page.locator('#home-button').click();
  await page.locator('#tile-understand').click();
  await expect(page.locator('#understand')).toBeVisible();
  await expect(page.locator('#legend')).toContainText('Traveller');
  await expect(page.locator('#legend')).not.toContainText('Trampoline');

  // à la réouverture : directement le dernier module, avec le même bateau
  await page.goto('/');
  await expect(page.locator('#understand')).toBeVisible();
  await expect(page.locator('#boats button[aria-checked="true"]')).toHaveText('ILCA / Laser');
});

test('sur téléphone : utilisable au doigt, cibles d’au moins 44 px, sans débordement', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/');
  await page.locator('#tile-understand').tap();
  await expect(page.locator('#understand')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // toutes les commandes visibles (boutons, cases à cocher et leurs libellés) font au moins 44 px
  const small = await page.evaluate(() => {
    const out: string[] = [];
    const targets = document.querySelectorAll<HTMLElement>(
      '.top button, #understand button, #understand label.check, #legend label.fam-head',
    );
    for (const t of targets) {
      const r = t.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.width < 44 || r.height < 44) out.push(`${t.id || t.className || t.tagName} ${r.width}×${r.height}`);
    }
    return out;
  });
  expect(small).toEqual([]);

  await page.locator('#legend button.name[data-id="mast"]').tap();
  await expect(page.locator('#sheet-name')).toHaveText('Mât');
  await expect(page.locator('#sheet')).toBeInViewport();
  await page.locator('#views button[data-view="side"]').tap();
  await expect(page.locator('#diagram')).toHaveAttribute('aria-label', /de côté/);
  await page.locator('#zoom-in').tap();
  await expect.poll(async () => Number(await page.locator('#diagram').getAttribute('data-zoom'))).toBeGreaterThan(1.2);
  await context.close();
});

test('dans Comprendre, le jeu est en pause et ses raccourcis clavier ne s’appliquent pas', async ({ page }) => {
  await openUnderstand(page);
  await page.locator('body').press('c');
  await page.locator('body').press('f');
  await page.locator('#home-button').click();
  await page.locator('#tile-play').click();
  await expect(page.locator('main.game')).toBeVisible();
  await expect(page.locator('#advice-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#forces-toggle')).toHaveAttribute('aria-pressed', 'false');
  // de retour dans le jeu, les raccourcis fonctionnent
  await page.locator('body').press('c');
  await expect(page.locator('#advice-toggle')).toHaveAttribute('aria-pressed', 'true');
});
