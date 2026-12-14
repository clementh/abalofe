// Coquille de l'application : accueil à deux modules, bouton Accueil, choix du bateau partagé, mémorisation du
// dernier module et du bateau. Adresse : #appliquer (le jeu), #comprendre, #accueil.
import { BOAT_IDS, BOATS, type BoatId } from '../boats/boats';
import { startApp } from './app';
import { el, h } from './dom';
import { loadNav, saveNav, type DiagramView, type ModuleId } from './storage';
import { startUnderstand } from './understand';

type Screen = ModuleId | 'home';

const HASH: Record<Screen, string> = { home: '#accueil', play: '#appliquer', understand: '#comprendre' };

const TAGLINE: Record<Screen, string> = {
  home: 'Apprendre la voile en jouant : comprendre son bateau, puis barrer avec son poids.',
  play: 'Apprendre à barrer avec son poids : déplace l’équipage, observe la gîte, l’assiette et la route.',
  understand: 'Chaque pièce du bateau : à quoi elle sert, comment on la règle.',
};

function screenFromHash(hash: string): Screen | null {
  const found = (Object.keys(HASH) as Screen[]).find((k) => HASH[k] === hash);
  return found ?? null;
}

export function startShell(): void {
  const nav = loadNav();
  const ui = {
    home: el('home'),
    game: document.querySelector<HTMLElement>('main.game'),
    rules: document.querySelector<HTMLElement>('section.rules'),
    understand: el('understand'),
    homeButton: el<HTMLButtonElement>('home-button'),
    tagline: el('tagline'),
    ctl: el('ctl'),
    boats: el('boats'),
    playCtl: el('play-ctl'),
    views: el('views'),
    tiles: [...document.querySelectorAll<HTMLButtonElement>('#home .tile')],
  };

  // ---------- bateau partagé ----------
  ui.boats.replaceChildren(
    ...BOAT_IDS.map((id) =>
      h('button', { role: 'radio', 'data-id': id, 'aria-checked': String(id === nav.boat) }, BOATS[id].name),
    ),
  );
  const game = startApp(nav.boat);
  const understand = startUnderstand(nav.boat, nav.view, (v) => setView(v));

  function setBoat(id: BoatId): void {
    nav.boat = id;
    for (const b of ui.boats.children) b.setAttribute('aria-checked', String((b as HTMLElement).dataset.id === id));
    game.setBoat(id);
    understand.setBoat(id);
    saveNav(nav);
  }
  ui.boats.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('button');
    if (btn?.dataset.id) setBoat(btn.dataset.id as BoatId);
  });

  // ---------- vue : schémas ou 3D ----------
  const VIEWS: [DiagramView, string][] = [
    ['top', 'Dessus'],
    ['side', 'Côté'],
    ['3d', '3D'],
  ];
  ui.views.replaceChildren(
    ...VIEWS.map(([v, label]) =>
      h('button', { role: 'radio', 'data-view': v, 'aria-checked': String(v === nav.view) }, label),
    ),
  );
  function setView(v: DiagramView): void {
    nav.view = v;
    for (const b of ui.views.children) b.setAttribute('aria-checked', String((b as HTMLElement).dataset.view === v));
    understand.setView(v);
    saveNav(nav);
  }
  ui.views.addEventListener('click', (e) => {
    const v = (e.target as HTMLElement).closest('button')?.dataset.view as DiagramView | undefined;
    if (v) setView(v);
  });

  // ---------- écrans ----------
  function show(screen: Screen): void {
    ui.home.hidden = screen !== 'home';
    if (ui.game) ui.game.hidden = screen !== 'play';
    if (ui.rules) ui.rules.hidden = screen !== 'play';
    ui.understand.hidden = screen !== 'understand';
    ui.ctl.hidden = screen === 'home';
    ui.playCtl.hidden = screen !== 'play';
    ui.views.hidden = screen !== 'understand';
    ui.tagline.textContent = TAGLINE[screen];
    ui.homeButton.setAttribute('aria-current', String(screen === 'home'));
    document.body.dataset.screen = screen;
    if (screen !== 'home') {
      nav.module = screen;
      saveNav(nav);
    }
    for (const t of ui.tiles) {
      const last = t.dataset.module === nav.module;
      t.classList.toggle('last', last);
      const badge = t.querySelector<HTMLElement>('.tile-last');
      if (badge) badge.hidden = !last;
    }
    game.setActive(screen === 'play');
    understand.setActive(screen === 'understand');
  }

  // l'écran change tout de suite ; l'adresse suit (le « hashchange » qui en découle réaffiche le même écran)
  function go(screen: Screen): void {
    show(screen);
    if (location.hash !== HASH[screen]) location.hash = HASH[screen];
  }

  ui.homeButton.addEventListener('click', () => go('home'));
  for (const t of ui.tiles) t.addEventListener('click', () => go(t.dataset.module as ModuleId));
  window.addEventListener('hashchange', () => show(screenFromHash(location.hash) ?? 'home'));

  // à l'ouverture : l'adresse, sinon le dernier module ouvert, sinon l'accueil
  const first = screenFromHash(location.hash) ?? nav.module ?? 'home';
  history.replaceState(null, '', HASH[first]);
  show(first);
}
