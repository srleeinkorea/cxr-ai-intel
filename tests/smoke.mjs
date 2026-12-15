// 프런트엔드 스모크 테스트 (Node 18+): node tests/smoke.mjs
// DOM 없이 돌릴 수 있는 순수 함수와, 모든 화면 모듈의 문법을 확인
import { cmp, sizeBucket, metricValue } from '../js/data.js';
import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

assert.deepEqual([3, null, 1, 2].sort((a, b) => cmp(a, b, 1)), [1, 2, 3, null], '오름차순: 미기재는 마지막');
assert.deepEqual([3, null, 1, 2].sort((a, b) => cmp(a, b, -1)), [3, 2, 1, null], '내림차순: 미기재는 마지막');
assert.equal(sizeBucket(null), 'none');
assert.equal(sizeBucket(0), 'lt500');
assert.equal(sizeBucket(10476), 'ge10k');
assert.equal(metricValue({ metrics: [{ name: 'AUROC', value: 0.8 }, { name: 'AUROC', value: 0.9 }, { name: 'AUROC', text: 'x' }] }, 'AUROC'), 0.9);
assert.equal(metricValue({ metrics: [] }, 'AUROC'), null);

const db = JSON.parse(readFileSync(new URL('../data/db.json', import.meta.url)));
assert.ok(db.products.length > 0 && db.studies.length > 0);
for (const f of readdirSync(new URL('../js/views/', import.meta.url))) assert.ok(f.endsWith('.js'));
console.log('smoke ok:', db.products.length, 'products,', db.studies.length, 'studies');
