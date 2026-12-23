'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const repoRoot = path.resolve(root, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const htmlEn = fs.readFileSync(path.join(root, 'index-en.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
const sharedCss = fs.readFileSync(path.join(repoRoot, 'shared', 'start-screen-premium.css'), 'utf8');
const game = fs.readFileSync(path.join(root, 'js', 'game.js'), 'utf8');
const pixiRenderer = fs.readFileSync(path.join(root, 'js', 'pixi-renderer.js'), 'utf8');

assert.match(html, /style\.css\?v=20261223-fix-v1/);
assert.match(htmlEn, /style\.css\?v=20261223-fix-v1/);
assert.match(css, /\.icon-btn::before \{[^}]*flex:\s*0 0 24px/);
assert.match(game, /const SAVE_KEY = 'cat-tower\.save\.v1'/);
assert.match(game, /document\.addEventListener\('visibilitychange'/);
assert.match(game, /function resumeGame\(\)/);
assert.match(sharedCss, /var\(--ui-paper\)/);

for (const [label, doc] of [['index.html', html], ['index-en.html', htmlEn]]) {
  const pixiIdx = doc.indexOf('pixi-8.19.0.min.js');
  const baseIdx = doc.indexOf('shared/pixi-asset-base.js?v=20261009-asset-base-v1');
  const rendererIdx = doc.indexOf('js/pixi-renderer.js');
  const gameIdx = doc.indexOf('js/game.js');
  assert.ok(pixiIdx >= 0 && baseIdx > pixiIdx, `${label} must load pixi-asset-base after PixiJS`);
  assert.ok(rendererIdx > baseIdx && gameIdx > rendererIdx, `${label} must load pixi-renderer before game.js`);
}
assert.match(pixiRenderer, /autoStart:\s*false/);
assert.match(game, /initFieldRenderer/);

const paperPath = css.match(/--ui-paper:\s*url\(["']?([^"')]+)["']?\)/)?.[1];
assert.equal(paperPath, '../cat-tower/assets/ui/paper-texture.webp');
assert.ok(fs.existsSync(path.resolve(root, paperPath)), 'paper texture must resolve from the game stylesheet');
assert.ok(
  fs.existsSync(path.resolve(repoRoot, 'shared', paperPath)),
  'paper texture must also resolve when the custom property is consumed by shared CSS'
);

console.log('cat-tower static quality checks passed');
