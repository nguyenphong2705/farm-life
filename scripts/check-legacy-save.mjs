import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Synthetic fixture: no browser storage or account data is read or written.
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { normalizeGame } = await vite.ssrLoadModule('/src/state.ts');
  const legacy = {
    money: 12345, xp: 987, level: 12, inventory: { carrot: 15, milk: 3 },
    plots: [{ id: 41, x: 3, y: 7, unlocked: true, crop: 'corn', plantedAt: 1234, watered: true }],
    structures: [{ id: 'coop', x: 8, y: 4, unlocked: true, level: 3, timer: 7, rotation: 1 }],
    decorations: [{ id: 9, x: 6, y: 2, kind: 'fence', rotation: 1 }],
    workers: ['plant'],
  };
  const loaded = normalizeGame(JSON.parse(JSON.stringify(legacy)));
  for (const key of ['money', 'xp', 'level', 'inventory', 'plots', 'decorations']) {
    assert.deepEqual(loaded[key], legacy[key], `legacy ${key}`);
  }
  assert.deepEqual(loaded.structures.find(item => item.id === 'coop'), legacy.structures[0]);
  assert.ok(loaded.workers.includes('farm'));
  const roundTrip = normalizeGame(JSON.parse(JSON.stringify(loaded)));
  for (const key of ['money', 'xp', 'level', 'inventory', 'plots', 'structures', 'decorations']) {
    assert.deepEqual(roundTrip[key], loaded[key], `round-trip ${key}`);
  }
  console.log('Synthetic legacy save and round-trip checks passed.');
} finally {
  await vite.close();
}
