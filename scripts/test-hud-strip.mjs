// Usage: npm run test:hud-strip
import assert from 'node:assert/strict';
import { hudMode, stripSession } from '../renderer/src/web/leveling/hud-strip.ts';

assert.equal(hudMode('MapRavine', false), 'map');
assert.equal(hudMode('mapravine', true), 'map', 'mapa vale mesmo com a campanha aberta');
assert.equal(hudMode('g2_1', false), 'campaign');
assert.equal(hudMode('g2_town', false), 'campaign', 'cidade da campanha mostra o passo');
assert.equal(hudMode('hideoutfelled', false), 'rest', 'esconderijo');
assert.equal(hudMode('g2_town', true), 'rest', 'campanha terminada');
assert.equal(hudMode(null, false), 'rest');

const m = (at, secs) => ({ mapId: 'x', level: 79, at, secs, deaths: 0 });
assert.deepEqual(stripSession([], null), { maps: 0, avgSecs: 0 }, 'sem mapas não divide por zero');
assert.deepEqual(stripSession([], 5), { maps: 1, avgSecs: 0 }, 'primeiro mapa ainda aberto');
assert.deepEqual(stripSession([m(1, 100), m(2, 200)], null), { maps: 2, avgSecs: 150 });
assert.deepEqual(stripSession([m(1, 100), m(2, 200), m(3, 10)], 3), { maps: 3, avgSecs: 150 }, 'voltar pelo portal não conta duas vezes nem puxa a média');
console.log('ok (faixa do HUD)');
