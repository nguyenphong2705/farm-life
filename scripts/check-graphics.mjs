import assert from 'node:assert/strict';
import { createServer } from 'vite';

const storage = new Map([['farm-graphics-preset', 'ultra']]);
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
globalThis.document = { hidden: false };
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const g = await vite.ssrLoadModule('/src/graphics/graphicsSettings.ts');
  assert.equal(g.getGraphicsChoice(), 'ultra');
  assert.equal(g.getEffectiveGraphicsPreset(), 'ultra');
  g.setGraphicsChoice('auto');
  assert.equal(storage.get('farm-graphics-preset'), 'auto');
  assert.equal(g.getEffectiveGraphicsPreset(), 'medium');
  for (let i = 0; i < 410; i++) g.sampleGraphicsFrame(1 / 20);
  assert.equal(g.getEffectiveGraphicsPreset(), 'performance');
  for (let i = 0; i < 1300; i++) g.sampleGraphicsFrame(1 / 60);
  assert.equal(g.getEffectiveGraphicsPreset(), 'medium');
  g.setGraphicsChoice('high');
  for (let i = 0; i < 1000; i++) g.sampleGraphicsFrame(1 / 20);
  assert.equal(g.getEffectiveGraphicsPreset(), 'high');
  assert.equal(storage.get('farm-graphics-preset'), 'high');
  console.log('Graphics persistence, manual mode and adaptive FPS checks passed.');
} finally { await vite.close(); }
