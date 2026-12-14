// Module « Comprendre » : schéma du bateau (vue de dessus ou de côté), légende par famille, fiche de l'élément choisi,
// case « Masquer les noms » pour se tester, bouton « Schéma seul », zoom au doigt, à la molette ou aux boutons.
import { ANATOMY } from '../anatomy/anatomy';
import { FAMILIES, FAMILY_IDS } from '../anatomy/families';
import { maskName } from '../anatomy/mask';
import type { AnatomyElement, FamilyId, ViewId } from '../anatomy/types';
import { BOATS, type BoatId } from '../boats/boats';
import { createDiagram } from '../render/diagram';
import { el, h } from './dom';
import { loadUnderstandPrefs, saveUnderstandPrefs } from './storage';

/** « Sur l'Optimist », « Sur le RS Feva »… */
const ON_BOAT: Record<BoatId, string> = {
  optimist: 'Sur l’Optimist',
  feva: 'Sur le RS Feva',
  ilca: 'Sur l’ILCA',
  hobie14: 'Sur le Hobie Cat 14',
  hobie16: 'Sur le Hobie Cat 16',
};

export interface UnderstandController {
  setBoat(id: BoatId): void;
  setView(v: ViewId): void;
  setActive(active: boolean): void;
}

export function startUnderstand(initialBoat: BoatId, initialView: ViewId): UnderstandController {
  const ui = {
    svg: document.getElementById('diagram') as unknown as SVGSVGElement,
    legend: el('legend'),
    sheet: el('sheet'),
    hideNames: el<HTMLInputElement>('hide-names'),
    schemaOnly: el<HTMLButtonElement>('schema-only'),
    zoomIn: el<HTMLButtonElement>('zoom-in'),
    zoomOut: el<HTMLButtonElement>('zoom-out'),
    zoomReset: el<HTMLButtonElement>('zoom-reset'),
  };
  let boat: BoatId = initialBoat;
  let view: ViewId = initialView;
  let selected: string | null = null;
  let masked = false;
  let revealed = false;
  // familles masquées et « Schéma seul » : mémorisés sur l'appareil (accastillage masqué par défaut)
  const prefs = loadUnderstandPrefs();
  const hidden = new Set<FamilyId>(prefs.hiddenFamilies);
  let schemaOnly = prefs.schemaOnly;
  const savePrefs = () => saveUnderstandPrefs({ hiddenFamilies: [...hidden], schemaOnly });

  const diagram = createDiagram(ui.svg, (id) => select(id, false));
  const anatomy = () => ANATOMY[boat];
  const find = (id: string | null): AnatomyElement | undefined => anatomy().elements.find((e) => e.id === id);

  function syncDiagram(): void {
    diagram.set({
      anatomy: anatomy(),
      boatName: BOATS[boat].name,
      view,
      selected,
      hiddenFamilies: new Set(hidden),
      masked,
      schemaOnly,
    });
    ui.svg.dataset.zoom = diagram.zoom.toFixed(2).replace(/\.?0+$/, '');
  }

  // ---------- légende ----------
  function buildLegend(): void {
    const a = anatomy();
    const sections = FAMILY_IDS.map((f) => {
      const els = a.elements.filter((e) => e.family === f);
      const swatch = h('span', { class: 'swatch', 'aria-hidden': 'true' });
      if (!els.length) {
        return h(
          'section',
          { class: `fam fam-${f} empty` },
          h('p', { class: 'fam-head' }, swatch, FAMILIES[f].name),
          h('p', { class: 'fam-empty' }, a.emptyFamilies[f] ?? ''),
        );
      }
      const box = h('input', { type: 'checkbox', 'data-family': f });
      box.checked = !hidden.has(f);
      const list = h(
        'ul',
        { class: 'names' },
        ...els.map((e) => {
          const n = diagram.number(e.id);
          const btn = h(
            'button',
            { class: 'name', 'data-id': e.id, 'aria-pressed': String(e.id === selected) },
            h('span', { class: 'num', 'aria-hidden': 'true' }, String(n)),
          );
          if (masked) btn.setAttribute('aria-label', `Élément ${n}`);
          else btn.append(h('span', { class: 'nm' }, e.name));
          return h('li', {}, btn);
        }),
      );
      list.hidden = hidden.has(f);
      return h(
        'section',
        { class: `fam fam-${f}` },
        h('label', { class: 'fam-head' }, box, swatch, FAMILIES[f].name),
        list,
      );
    });
    ui.legend.replaceChildren(h('h3', {}, 'Légende'), ...sections);
    ui.legend.classList.toggle('masked', masked);
  }

  ui.legend.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button.name');
    if (btn?.dataset.id) select(btn.dataset.id, true);
  });
  ui.legend.addEventListener('change', (e) => {
    const box = e.target as HTMLInputElement;
    const f = box.dataset.family as FamilyId | undefined;
    if (!f) return;
    if (box.checked) hidden.delete(f);
    else hidden.add(f);
    const list = box.closest('section')?.querySelector('ul');
    if (list) list.hidden = !box.checked;
    savePrefs();
    syncDiagram();
  });

  // ---------- fiche ----------
  function renderSheet(): void {
    const e = find(selected);
    if (!e) {
      ui.sheet.replaceChildren(
        h('h3', {}, 'Fiche'),
        h('p', { class: 'muted' }, 'Touche un élément du schéma ou un nom de la légende pour ouvrir sa fiche.'),
      );
      return;
    }
    const hide = masked && !revealed;
    const txt = (t: string) => (hide ? maskName(t, e.name) : t);
    const fam = h(
      'p',
      { class: `sheet-family fam-${e.family}` },
      h('span', { class: 'swatch', 'aria-hidden': 'true' }),
      FAMILIES[e.family].name,
    );
    const title = hide
      ? h(
          'div',
          { class: 'sheet-hidden' },
          h('span', { class: 'num big', 'aria-hidden': 'true' }, String(diagram.number(e.id))),
          h('button', { id: 'reveal-name', class: 'reveal' }, 'Voir le nom'),
        )
      : h('h3', { id: 'sheet-name' }, e.name);
    const parts: Node[] = [fam, title, h('h4', {}, 'À quoi ça sert'), h('p', {}, txt(e.role))];
    if (e.setting) {
      const kind = e.setting.type === 'static' ? 'Réglage statique' : 'Réglage dynamique';
      const when = e.setting.type === 'static' ? '(à terre)' : '(en navigation)';
      parts.push(
        h('h4', {}, 'Comment on le règle'),
        h(
          'p',
          {},
          h('span', { class: `setting-type ${e.setting.type}` }, kind),
          ' ',
          h('span', { class: 'muted' }, when),
        ),
        h('p', {}, txt(e.setting.text)),
      );
    }
    if (e.specific) parts.push(h('h4', {}, ON_BOAT[boat]), h('p', {}, txt(e.specific)));
    if (e.toValidate) parts.push(h('p', { class: 'validate' }, 'Fiche à valider par un moniteur.'));
    ui.sheet.replaceChildren(...parts);
  }
  ui.sheet.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('#reveal-name')) {
      revealed = true;
      renderSheet();
      document.getElementById('sheet-name')?.focus();
    }
  });

  function select(id: string, fromLegend: boolean): void {
    if (!find(id)) return;
    selected = id;
    revealed = false;
    for (const b of ui.legend.querySelectorAll<HTMLButtonElement>('button.name'))
      b.setAttribute('aria-pressed', String(b.dataset.id === id));
    renderSheet();
    syncDiagram();
    // sur téléphone, la fiche est sous le schéma : on l'amène à l'écran si elle n'y est pas
    if (fromLegend) {
      const r = ui.sheet.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight - 80) ui.sheet.scrollIntoView({ block: 'start' });
    }
  }

  ui.hideNames.addEventListener('change', () => {
    masked = ui.hideNames.checked;
    revealed = false;
    buildLegend();
    renderSheet();
    syncDiagram();
  });

  const showSchemaOnly = () => ui.schemaOnly.setAttribute('aria-pressed', String(schemaOnly));
  showSchemaOnly();
  ui.schemaOnly.addEventListener('click', () => {
    schemaOnly = !schemaOnly;
    showSchemaOnly();
    savePrefs();
    syncDiagram();
  });

  // ---------- zoom et déplacement ----------
  const showZoom = () => {
    ui.svg.dataset.zoom = diagram.zoom.toFixed(2).replace(/\.?0+$/, '');
  };
  const zoom = (f: number, x?: number, y?: number) => {
    diagram.zoomBy(f, x, y);
    showZoom();
  };
  ui.zoomIn.addEventListener('click', () => zoom(1.5));
  ui.zoomOut.addEventListener('click', () => zoom(1 / 1.5));
  ui.zoomReset.addEventListener('click', () => {
    diagram.resetZoom();
    showZoom();
  });
  ui.svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const r = ui.svg.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    },
    { passive: false },
  );

  // un doigt (ou la souris) déplace, deux doigts pincent ; un vrai déplacement n'ouvre pas de fiche
  const pointers = new Map<number, { x: number; y: number }>();
  let travel = 0;
  let dragged = false;
  ui.svg.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      travel = 0;
      dragged = false;
    }
  });
  ui.svg.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const r = ui.svg.getBoundingClientRect();
    if (pointers.size >= 2) {
      const others = [...pointers.entries()].filter(([id]) => id !== e.pointerId);
      const q = others[0]?.[1];
      if (q) {
        const before = Math.hypot(p.x - q.x, p.y - q.y);
        const after = Math.hypot(e.clientX - q.x, e.clientY - q.y);
        if (before > 10) zoom(after / before, (e.clientX + q.x) / 2 - r.left, (e.clientY + q.y) / 2 - r.top);
        diagram.panBy((e.clientX - p.x) / 2, (e.clientY - p.y) / 2);
      }
      dragged = true;
    } else {
      travel += Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (travel > 6) {
        if (!dragged) ui.svg.setPointerCapture(e.pointerId);
        dragged = true;
        diagram.panBy(e.clientX - p.x, e.clientY - p.y);
      }
    }
    p.x = e.clientX;
    p.y = e.clientY;
  });
  const end = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
  };
  ui.svg.addEventListener('pointerup', end);
  ui.svg.addEventListener('pointercancel', end);
  // après un glissé, le clic qui suit ne sélectionne rien
  ui.svg.addEventListener(
    'click',
    (e) => {
      if (dragged) {
        e.stopImmediatePropagation();
        dragged = false;
      }
    },
    { capture: true },
  );

  function rebuild(): void {
    if (selected && !find(selected)) selected = null;
    revealed = false;
    syncDiagram();
    buildLegend();
    renderSheet();
  }
  rebuild();

  return {
    setBoat(id) {
      if (id === boat) return;
      boat = id;
      rebuild();
    },
    setView(v) {
      if (v === view) return;
      view = v;
      syncDiagram();
    },
    setActive(on) {
      if (on) syncDiagram();
    },
  };
}
