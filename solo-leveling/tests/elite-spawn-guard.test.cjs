"use strict";
// error_logs 7119: 구형 Constants.js 캐시 등으로 ENEMY_TYPES[typeKey]가 누락된 정예 스폰 시
// Enemy.spawn 내 typeData.size 참조 TypeError 방지
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const emSrc = fs.readFileSync(path.join(root, "js", "managers", "EnemyManager.js"), "utf8");
const enemySrc = fs.readFileSync(path.join(root, "js", "entities", "Enemy.js"), "utf8");
const swSrc = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const gameSceneSrc = fs.readFileSync(path.join(root, "js", "scenes", "GameScene.js"), "utf8");

assert.match(emSrc, /from '\.\.\/utils\/Constants\.js\?v=20261202-elite-v1&resp=20261210-v1';/);
assert.match(enemySrc, /from '\.\.\/utils\/Constants\.js\?v=20261202-elite-v1&resp=20261210-v1';/);
assert.match(gameSceneSrc, /EnemyManager\.js\?v=20261009-orient-v1&fastload=20261120-v2&elite=20261202-v1/);
assert.match(gameSceneSrc, /Enemy\.js\?v=20261120-fastload-v2&elite=20261202-v1/);
assert.match(swSrc, /20261210-responsive-v1/);

// 1) Enemy.prototype.spawn(undefined typeData) 방어 검증
const spawnMatch = enemySrc.match(/\r?\n    spawn\(typeKey, typeData, difficultyMult, x, y, statProfile = null\) \{\r?\n([\s\S]*?\r?\n        this\._typeSize = typeData\.size;)/);
assert.ok(spawnMatch, "Enemy.js spawn() prefix not found");
{
  let active = true, visible = true;
  const self = {
    body: { enable: true },
    setActive(v) { active = v; },
    setVisible(v) { visible = v; },
    setPosition() {},
    setScale() {},
    setRotation() {},
  };
  const Enemy = { prototype: { update() {}, die() {} } };
  const ENEMY_MOTION_CONFIG = {};
  const DEFAULT_ENEMY_MOTION = {};
  const fn = new Function("self", "Enemy", "ENEMY_MOTION_CONFIG", "DEFAULT_ENEMY_MOTION", "typeKey", "typeData", "difficultyMult", "x", "y", "statProfile",
    `${spawnMatch[1].replace(/\bthis\./g, "self.")}\nreturn true;`
  );
  const res = fn(self, Enemy, ENEMY_MOTION_CONFIG, DEFAULT_ENEMY_MOTION, "ironKnight", undefined, 1, 0, 0, null);
  assert.equal(res, false, "spawn with undefined typeData must return false safely");
  assert.equal(active, false);
  assert.equal(visible, false);
  assert.equal(self.body.enable, false);
}

// 2) EnemyManager._spawnElite 누락된 ENEMY_TYPES 키 필터링 및 빈 테이블 무해 종료 검증
const eliteMatch = emSrc.match(/\r?\n    _spawnElite\(minutes\) \{\r?\n([\s\S]*?)\r?\n        \/\/ Track label/);
assert.ok(eliteMatch, "EnemyManager.js _spawnElite() not found");
function runSpawnElite(enemyTypes, minute) {
  let spawnedType = null;
  const manager = {
    difficultyMultiplier: 1,
    _activeEnemiesDirtyFrame: 0,
    scene: {
      _lowQuality: true,
      add: { text: () => ({ setOrigin: () => ({ setDepth: () => ({ setScrollFactor: () => ({}) }) }) }) },
    },
    _getSpawnPosition: () => ({ x: 10, y: 20 }),
    _getInactiveEnemy: () => ({
      setScale() {},
      setTint() {},
      spawn(k, data) {
        assert.ok(data && typeof data === "object", "typeData passed to spawn must exist");
        spawnedType = k;
        return true;
      },
    }),
    _getEnemyStatProfile: () => ({}),
    _shouldEnableEliteGlow: () => false,
  };
  const body = eliteMatch[1].replace(/\bthis\./g, "manager.");
  const fn = new Function("manager", "ENEMY_TYPES", "Phaser", "SpriteFactory", "minutes", body);
  fn(
    manager,
    enemyTypes,
    { Utils: { Array: { GetRandom: arr => arr[arr.length - 1] } } },
    { ensureEnemyTexture() {} },
    minute
  );
  return spawnedType;
}
assert.equal(runSpawnElite({}, 10), null, "empty ENEMY_TYPES returns safely without throwing");
assert.equal(runSpawnElite({ goblin: { name: "고블린", size: 32 }, steelFangLycan: { name: "라이칸", size: 38 } }, 10), "steelFangLycan", "filters missing high-tier elite types to valid ENEMY_TYPES keys");

console.log("solo-leveling elite spawn guard verified");
