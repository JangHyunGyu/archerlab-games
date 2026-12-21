'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

test('PixiBoard tweens direct props via plain state object and kills tweens before destroying sprites', async () => {
  const srcPath = path.resolve(__dirname, '../../jewelria/assets/js/pixi-board.js');
  const src = fs.readFileSync(srcPath, 'utf8');

  assert.match(src, /_killTweensForTarget\s*\(/, 'PixiBoard defines _killTweensForTarget');
  assert.match(src, /timeline\._pixiTarget\s*=\s*target/, 'timeline records target reference');
  assert.match(src, /timeline\.to\(directState,\s*\{/, 'direct props tween plain state object');
  assert.match(src, /if\s*\(target\.destroyed\s*\|\|\s*!target\.position\)/, 'onUpdate guards destroyed position');

  const clearIdx = src.indexOf('clear() {');
  const killAllIdx = src.indexOf('this._killGsapTweens();', clearIdx);
  const loopIdx = src.indexOf('for (const entry of this.sprites.values())', clearIdx);
  assert.ok(killAllIdx > clearIdx && killAllIdx < loopIdx, 'clear() kills GSAP tweens before destroying sprites');

  const oldDestroyIdx = src.indexOf('oldSprite.destroy({ children: true });');
  assert.ok(src.slice(Math.max(0, oldDestroyIdx - 120), oldDestroyIdx).includes('_killTweensForTarget(oldSprite)'));
  const entryDestroyIdx = src.indexOf('entry.sprite.destroy({ children: true });');
  assert.ok(src.slice(Math.max(0, entryDestroyIdx - 120), entryDestroyIdx).includes('_killTweensForTarget(entry.sprite)'));

  const mod = await import(pathToFileURL(srcPath).href);
  const PixiBoard = mod.PixiBoard;
  const createdTimelines = [];
  const prevWindow = global.window;
  global.window = {
    matchMedia: () => ({ matches: false }),
    gsap: {
      killTweensOf() {},
      timeline(opts) {
        const tl = {
          killed: false,
          calls: [],
          opts,
          to(obj, vars) { this.calls.push({ obj, vars }); return this; },
          kill() { this.killed = true; if (opts.onInterrupt) opts.onInterrupt(); },
        };
        createdTimelines.push(tl);
        return tl;
      },
    },
  };
  try {
    const board = Object.create(PixiBoard.prototype);
    board.gsapTweens = new Set();
    board.tweens = new Set();
    let positionWrites = 0;
    const sprite = {
      destroyed: false,
      _position: { y: 10 },
      get position() { return this._position; },
      get y() { return this._position.y; },
      set y(v) { positionWrites += 1; this._position.y = v; },
      scale: { x: 1, set() {} },
    };

    const tl = board._tween(sprite, { y: 120 }, 300);
    assert.ok(tl);
    assert.equal(tl._pixiTarget, sprite);
    assert.equal(tl.calls.length, 1);
    assert.notEqual(tl.calls[0].obj, sprite, 'GSAP must not mutate Pixi sprite directly');

    sprite.destroyed = true;
    sprite._position = null;
    tl.calls[0].vars.onUpdate();
    assert.equal(tl.killed, true, 'destroyed sprite kills tween in onUpdate without throwing');
    assert.equal(positionWrites, 0);

    const sprite2 = { destroyed: false, position: { y: 0 }, y: 0, scale: { x: 1, set() {} } };
    const tl2 = board._tween(sprite2, { y: 50 }, 300);
    board._killTweensForTarget(sprite2);
    assert.equal(tl2.killed, true, '_killTweensForTarget kills active timeline');
    assert.equal(board.gsapTweens.size, 0);
  } finally {
    global.window = prevWindow;
  }
});
