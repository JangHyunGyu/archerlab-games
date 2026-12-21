'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

async function loadWorker() {
  return import(pathToFileURL(path.resolve(__dirname, '../../game-api-worker.js')).href);
}

test('initDB does not cache a Promise across calls (failed first attempt never poisons retry)', async () => {
  const { initDB } = await loadWorker();
  let batchCalls = 0;
  let shouldFail = true;
  const db = {
    prepare(sql) {
      return {
        bind() { return this; },
        async all() { return { results: [{ name: 'state_json' }, { name: 'player_key' }] }; },
        async run() { return { success: true }; },
        sql,
      };
    },
    async batch() {
      batchCalls += 1;
      if (shouldFail) throw new Error('simulated cross-request cancel');
      return [];
    },
  };

  await assert.rejects(() => initDB(db), /simulated cross-request cancel/);
  assert.equal(batchCalls, 1);

  shouldFail = false;
  await initDB(db);
  assert.equal(batchCalls, 2);

  await initDB(db);
  assert.equal(batchCalls, 2, 'completed initialization skips repeated DDL');
});

test('initDB runs concurrent cold calls independently without sharing a cross-request Promise', async () => {
  const { initDB } = await loadWorker();
  let active = 0;
  let maxActive = 0;
  const db = {
    prepare(sql) {
      return {
        bind() { return this; },
        async all() { return { results: [{ name: 'state_json' }, { name: 'player_key' }] }; },
        async run() { return { success: true }; },
        sql,
      };
    },
    async batch() {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 15));
      active -= 1;
      return [];
    },
  };

  await Promise.all([initDB(db), initDB(db)]);
  assert.equal(maxActive, 2, 'concurrent cold calls execute in their own request contexts');
});
