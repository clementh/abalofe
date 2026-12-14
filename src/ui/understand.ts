// Module « Comprendre » : schéma du bateau (vue de dessus ou de côté) ou vue 3D, légende par famille, fiche de
// l'élément choisi, case « Masquer les noms » pour se tester, bouton « Schéma seul », zoom au doigt, à la molette ou
// aux boutons. Outils Pointeur (viser et sélectionner, nom de l'élément visé à côté du curseur) et Main (déplacer la
// vue), au choix mémorisé ; touches V et H, barre d'espace maintenue pour passer en Main le temps d'un glissé.
// La vue 3D (three.js) n'est chargée qu'à sa première ouverture : le jeu et les schémas ne la chargent pas.
// On n'en importe ici que des types (effacés à la compilation).
import { ANATOMY } from '../anatomy/anatomy';
import { FAMILIES, FAMILY_IDS } from '../anatomy/families';
import { maskName } from '../anatomy/mask';
import type { AnatomyElement, FamilyId, ViewId } from '../anatomy/types';
import { BOATS, type BoatId } from '../boats/boats';
import type { PresetId } from '../render/3d/camera';
import type { View3d } from '../render/3d/view3d';
import { createDiagram } from '../render/diagram';
import { spaceGrabs, toolForKey, type ToolId } from '../render/tools';
import { el, h } from './dom';
import { loadTool, loadUnderstandPrefs, saveTool, saveUnderstandPrefs, type DiagramView } from './storage';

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
  setView(v: DiagramView): void;
  setActive(active: boolean): void;
}

/**
 * onViewRequest : le module demande lui-même un changement de vue (retour aux schémas quand la 3D est impossible) ;
 * la coquille met alors à jour le choix de vue et l'appelle en retour par setView.
 */
export function startUnderstand(
  initialBoat: BoatId,
  initialView: DiagramView,
  onViewRequest: (v: DiagramView) => void,
): UnderstandController {
  const ui = {
    svg: document.getElementById('diagram') as unknown as SVGSVGElement,
    legend: el('legend'),
    sheet: el('sheet'),
    hideNames: el<HTMLInputElement>('hide-names'),
    schemaOnly: el<HTMLButtonElement>('schema-only'),
    zoomIn: el<HTMLButtonElement>('zoom-in'),
    zoomOut: el<HTMLButtonElement>('zoom-out'),
    zoomReset: el<HTMLButtonElement>('zoom-reset'),
    diagramFig: el('diagram-fig'),
    view3d: el('view3d'),
    stage: el('view3d-stage'),
    loading: el('view3d-loading'),
    msg: el('view3d-msg'),
    msgText: el('view3d-msg-text'),
    back: el<HTMLButtonElement>('view3d-back'),
    presets: [...document.querySelectorAll<HTMLButtonElement>('#view3d button[data-preset]')],
    recenter: el<HTMLButtonElement>('v3-recenter'),
    zoomIn3d: el<HTMLButtonElement>('v3-zoom-in'),
    zoomOut3d: el<HTMLButtonElement>('v3-zoom-out'),
    noteDiagram: el('note-diagram'),
    note3d: el('note-3d'),
    tools: [...document.querySelectorAll<HTMLButtonElement>('#tools button[data-tool]')],
    tip: el('hover-tip'),
  };
  let boat: BoatId = initialBoat;
  let mode: DiagramView = initialView;
  /** dernière vue de schéma : le schéma la garde pendant qu'on regarde la 3D */
  let view: ViewId = initialView === '3d' ? 'top' : initialView;
  let active = false;
  let selected: string | null = null;
  let masked = false;
  let revealed = false;
  // familles masquées et « Schéma seul » : mémorisés sur l'appareil (accastillage masqué par défaut)
  const prefs = loadUnderstandPrefs();
  const hidden = new Set<FamilyId>(prefs.hiddenFamilies);
  let schemaOnly = prefs.schemaOnly;
  const savePrefs = () => saveUnderstandPrefs({ hiddenFamilies: [...hidden], schemaOnly });

  // ---------- outils Pointeur et Main ----------
  let chosenTool: ToolId = loadTool();
  let spaceHeld = false;
  let overView = false;
  const tool = (): ToolId => (spaceHeld ? 'hand' : chosenTool);

  // infobulle : nom de l'élément visé par le Pointeur, à côté du curseur (jamais en mode « Masquer les noms »)
  function showTip(id: string | null, x: number, y: number): void {
    const e = id && !masked && tool() === 'pointer' ? find(id) : undefined;
    if (!e) {
      ui.tip.hidden = true;
      return;
    }
    ui.tip.textContent = e.name;
    ui.tip.className = `hover-tip fam-${e.family}`;
    ui.tip.hidden = false;
    const w = ui.tip.offsetWidth;
    const left = x + 16 + w > window.innerWidth - 4 ? x - 12 - w : x + 16;
    ui.tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(y + 18)}px)`;
  }

  const diagram = createDiagram(ui.svg, { onSelect: (id) => select(id, false), onHover: showTip });
  const anatomy = () => ANATOMY[boat];
  const find = (id: string | null): AnatomyElement | undefined => anatomy().elements.find((e) => e.id === id);

  // ---------- vue 3D, chargée à la demande ----------
  let v3: View3d | null = null;
  let v3Loading = false;
  let v3Unavailable = false;

  function sync3d(): void {
    v3?.set({
      anatomy: anatomy(),
      boatName: BOATS[boat].name,
      selected,
      hiddenFamilies: new Set(hidden),
      masked,
      schemaOnly,
    });
  }

  function showNo3d(text: string): void {
    ui.msgText.textContent = text;
    ui.msg.hidden = false;
    ui.loading.hidden = true;
    ui.back.focus();
  }

  function ensure3d(): void {
    if (v3 || v3Loading || v3Unavailable) return;
    v3Loading = true;
    ui.loading.hidden = false;
    import('../render/3d/view3d')
      .then((m) => {
        try {
          v3 = m.createView3d(ui.stage, {
            onSelect: (id) => select(id, false),
            onPreset: (p) => showPreset(p),
            onHover: showTip,
          });
          v3.setTool(tool());
          v3.setActive(active && mode === '3d');
          sync3d();
        } catch (err) {
          if (!(err instanceof m.WebGLUnavailableError)) throw err;
          v3Unavailable = true;
          showNo3d(
            'Cet appareil ou ce navigateur ne sait pas afficher la vue 3D. Les schémas de dessus et de côté montrent les mêmes éléments et les mêmes fiches.',
          );
        }
      })
      .catch(() =>
        showNo3d('La vue 3D n’a pas pu être chargée. Réessaie avec du réseau, ou utilise les schémas en attendant.'),
      )
      .finally(() => {
        v3Loading = false;
        ui.loading.hidden = true;
      });
  }

  function showPreset(p: PresetId | null): void {
    for (const b of ui.presets) b.setAttribute('aria-pressed', String(b.dataset.preset === p));
  }
  for (const b of ui.presets)
    b.addEventListener('click', () => {
      const p = b.dataset.preset as PresetId | undefined;
      if (p) v3?.preset(p);
    });
  ui.recenter.addEventListener('click', () => v3?.preset('default'));
  ui.zoomIn3d.addEventListener('click', () => v3?.zoomBy(1 / 1.4));
  ui.zoomOut3d.addEventListener('click', () => v3?.zoomBy(1.4));
  ui.back.addEventListener('click', () => onViewRequest('top'));

  function showMode(): void {
    const is3d = mode === '3d';
    ui.diagramFig.hidden = is3d;
    ui.view3d.hidden = !is3d;
    ui.noteDiagram.hidden = is3d;
    ui.note3d.hidden = !is3d;
    if (!is3d) ui.msg.hidden = true;
    ui.tip.hidden = true;
    if (is3d && active) ensure3d();
    v3?.setActive(active && is3d);
  }

  function syncDiagram(): void {
    sync3d();
    diagram.set({
      anatomy: anatomy(),
      boatName: BOATS[boat].name,
      view,
      selected,
      hiddenFamilies: new Set(hidden),
      masked,
      schemaOnly,
    });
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
    ui.tip.hidden = true;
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

  // ---------- zoom (boutons ; molette, pincement et glisser sont gérés par chaque vue) ----------
  ui.zoomIn.addEventListener('click', () => diagram.zoomBy(1.5));
  ui.zoomOut.addEventListener('click', () => diagram.zoomBy(1 / 1.5));
  ui.zoomReset.addEventListener('click', () => diagram.resetZoom());

  // ---------- outils ----------
  function applyTool(): void {
    const t = tool();
    for (const b of ui.tools) b.setAttribute('aria-pressed', String(b.dataset.tool === t));
    diagram.setTool(t);
    v3?.setTool(t);
    if (t !== 'pointer') ui.tip.hidden = true;
  }
  function chooseTool(t: ToolId): void {
    chosenTool = t;
    saveTool(t);
    applyTool();
  }
  for (const b of ui.tools)
    b.addEventListener('click', () => {
      const t = b.dataset.tool;
      if (t === 'pointer' || t === 'hand') chooseTool(t);
    });
  for (const view of [ui.diagramFig, ui.stage]) {
    view.addEventListener('pointerenter', () => (overView = true));
    view.addEventListener('pointerleave', () => (overView = false));
  }

  /** Nature de l'élément qui a le focus : champ de saisie, commande (qu'Espace actionne) ou autre. */
  const focusKind = (t: EventTarget | null): 'text' | 'control' | 'other' => {
    if (!(t instanceof Element)) return 'other';
    if (t.closest('input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]'))
      return 'text';
    if (t.closest('button, a[href], input, summary, [role="button"], [role="radio"], [role="checkbox"]'))
      return 'control';
    return 'other';
  };
  const releaseSpace = () => {
    if (!spaceHeld) return;
    spaceHeld = false;
    applyTool();
  };
  window.addEventListener('keydown', (e) => {
    if (!active || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space' || e.key === ' ') {
      if (spaceHeld) {
        e.preventDefault();
        return;
      }
      if (e.repeat || !spaceGrabs(focusKind(e.target), overView)) return;
      e.preventDefault();
      spaceHeld = true;
      applyTool();
      return;
    }
    if (focusKind(e.target) === 'text') return;
    const t = toolForKey(e.key);
    if (t) {
      e.preventDefault();
      chooseTool(t);
    }
  });
  window.addEventListener('keyup', (e) => {
    if ((e.code === 'Space' || e.key === ' ') && spaceHeld) {
      e.preventDefault();
      releaseSpace();
    }
  });
  window.addEventListener('blur', releaseSpace);

  function rebuild(): void {
    if (selected && !find(selected)) selected = null;
    revealed = false;
    syncDiagram();
    buildLegend();
    renderSheet();
  }
  rebuild();
  applyTool();
  showMode();

  return {
    setBoat(id) {
      if (id === boat) return;
      boat = id;
      rebuild();
    },
    setView(v) {
      if (v === mode) return;
      mode = v;
      if (v !== '3d') view = v;
      showMode();
      syncDiagram();
    },
    setActive(on) {
      active = on;
      if (!on) releaseSpace();
      showMode();
      if (on) syncDiagram();
    },
  };
}
