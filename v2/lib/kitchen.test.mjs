// Run: node --test v2/lib/kitchen.test.mjs
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { line, volume, grams, scaleYield } from './kitchen.js';

const data = JSON.parse(fs.readFileSync(new URL('../data/recipes.json', import.meta.url), 'utf8'));

test('volumes read the way a cook measures', () => {
  assert.equal(volume(48), '1 cup');
  assert.equal(volume(72), '1 1/2 cups');
  assert.equal(volume(16), '1/3 cup');
  assert.equal(volume(12), '1/4 cup');
  assert.equal(volume(6), '2 tbsp');
  assert.equal(volume(18), '6 tbsp');
  assert.equal(volume(30), '1/2 cup plus 2 tbsp');
  assert.equal(volume(3), '1 tbsp');
  assert.equal(volume(4), '1 tbsp plus 1 tsp');
  assert.equal(volume(4.5), '1 1/2 tbsp');
  assert.equal(volume(1.5), '1 1/2 tsp');
  assert.equal(volume(2 / 3), '2/3 tsp');
  assert.equal(volume(0.125), '1/8 tsp');
  assert.equal(volume(96), '2 cups');
  assert.equal(volume(192), '4 cups');
  assert.equal(volume(192, true), '1 quart');
});

test('gram weights round sensibly', () => {
  assert.equal(grams(3), '3 g');
  assert.equal(grams(138), '138 g');
  assert.equal(grams(454), '455 g');
  assert.equal(grams(1361), '1.36 kg');
});

test('yields scale but pan sizes do not', () => {
  assert.equal(scaleYield('36 rolls', 2), '72 rolls');
  assert.equal(scaleYield('6-8 servings', 2), '12 to 16 servings');
  assert.equal(scaleYield('About 2 1/2 dozen cookies', 2), 'About 5 dozen cookies');
  assert.equal(scaleYield('One 9-inch square pan or 12 muffins', 0.5), 'One 9-inch square pan or 6 muffins');
  assert.equal(scaleYield('One 8 by 12 inch pan', 2), 'One 8 by 12 inch pan');
});

test('cornbread restores whole egg and drippings, and can be cooked as written', () => {
  const r = data.recipes.find((x) => x.slug === 'corn-bread-southern-style');
  const items = r.kitchen.groups[0].items;
  const egg = items.find((i) => /egg/.test(i.item));
  assert.deepEqual(line(egg, 1), { amount: '1', grams: '50 g', name: 'large egg', restored: true, note: '1995 page: 2 egg whites' });
  assert.equal(line(egg, 3).name, 'large eggs');
  assert.equal(line(egg, 1, true).name, 'egg whites');
  const fat = items.find((i) => /drippings/.test(i.item));
  assert.equal(line(fat, 2).amount, '1/2 cup');
  assert.equal(line(fat, 1, true).name, 'vegetable oil');
});

test('every ingredient line in the book renders at every batch size', () => {
  for (const r of data.recipes) for (const g of r.kitchen.groups) for (const i of g.items) for (const m of [0.25, 0.75, 1, 2.5, 4]) {
    for (const asWritten of [false, true]) {
      const l = line(i, m, asWritten);
      assert.doesNotMatch(l.amount + l.grams + l.name, /NaN|undefined|Infinity|null/, `${r.title}: ${i.item}`);
    }
  }
});
