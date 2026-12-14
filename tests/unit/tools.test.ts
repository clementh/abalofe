// Outils « Pointeur » et « Main » du module Comprendre : ce que fait un glissé selon l'outil, le nombre de doigts et
// la vue ; raccourcis V et H ; barre d'espace ; préférence mémorisée. Logique pure, sans DOM.
import { describe, expect, it } from 'vitest';
import { dragAction, pickTolerance, spaceGrabs, toolForKey } from '../../src/render/tools';
import { parseTool } from '../../src/ui/storage';

describe('outil actif', () => {
  it('Pointeur : glisser d’un doigt ou à la souris ne déplace pas la vue', () => {
    for (const is3d of [false, true]) {
      expect(dragAction('pointer', { fingers: 1, shift: false, is3d })).toBe('none');
      expect(dragAction('pointer', { fingers: 1, shift: true, is3d })).toBe('none');
    }
  });

  it('Main : glisser déplace le schéma et fait tourner la caméra en 3D ; Maj + glisser déplace la 3D', () => {
    expect(dragAction('hand', { fingers: 1, shift: false, is3d: false })).toBe('pan');
    expect(dragAction('hand', { fingers: 1, shift: true, is3d: false })).toBe('pan');
    expect(dragAction('hand', { fingers: 1, shift: false, is3d: true })).toBe('orbit');
    expect(dragAction('hand', { fingers: 1, shift: true, is3d: true })).toBe('pan');
  });

  it('deux doigts : en Pointeur, ils font ce que fait la Main ; en Main, ils déplacent la vue', () => {
    expect(dragAction('pointer', { fingers: 2, shift: false, is3d: false })).toBe('pan');
    expect(dragAction('pointer', { fingers: 2, shift: false, is3d: true })).toBe('orbit');
    expect(dragAction('hand', { fingers: 2, shift: false, is3d: false })).toBe('pan');
    expect(dragAction('hand', { fingers: 2, shift: false, is3d: true })).toBe('pan');
  });

  it('raccourcis : V pour le Pointeur, H pour la Main, en minuscule comme en majuscule', () => {
    expect(toolForKey('v')).toBe('pointer');
    expect(toolForKey('V')).toBe('pointer');
    expect(toolForKey('h')).toBe('hand');
    expect(toolForKey('H')).toBe('hand');
    for (const k of ['c', 'f', ' ', 'Enter', 'ArrowLeft']) expect(toolForKey(k)).toBeNull();
  });

  it('barre d’espace : Main temporaire, sauf dans un champ de saisie, ou sur un bouton quand la souris est ailleurs', () => {
    expect(spaceGrabs('other', false)).toBe(true);
    expect(spaceGrabs('other', true)).toBe(true);
    expect(spaceGrabs('control', true)).toBe(true);
    expect(spaceGrabs('control', false)).toBe(false);
    expect(spaceGrabs('text', true)).toBe(false);
    expect(spaceGrabs('text', false)).toBe(false);
  });

  it('au doigt, la zone de clic autour des éléments fins est plus large qu’à la souris', () => {
    expect(pickTolerance('mouse')).toBeGreaterThanOrEqual(6);
    expect(pickTolerance('touch')).toBeGreaterThan(pickTolerance('mouse'));
    expect(pickTolerance('pen')).toBe(pickTolerance('mouse'));
  });
});

describe('outil mémorisé', () => {
  it('par défaut, ou si la valeur est abîmée : le Pointeur', () => {
    for (const v of [undefined, null, '', 'gomme', 3, {}]) expect(parseTool(v)).toBe('pointer');
  });

  it('relit l’outil choisi', () => {
    expect(parseTool('hand')).toBe('hand');
    expect(parseTool('pointer')).toBe('pointer');
  });
});
