const assert = require('assert');
const { prescribe, DAYS } = require('./logic.js');
const base = { week: 1, type: 'c', repLow: 8, repHigh: 12, inc: 10, sets: 4, priority: true, recovery: 'good', back: 'fine' };
const h = (w, r, rir, extra) => [Object.assign({ sets: [{ w, r, rir }, { w, r, rir }], rir: 3 }, extra)];
const go = o => prescribe(Object.assign({}, base, o));
assert.strictEqual(go({ history: [] }).weight, null);
assert.strictEqual(go({ history: h(100, 12, 3) }).weight, 110);            // topped range
assert.strictEqual(go({ history: h(100, 10, 3) }).weight, 100);            // add reps first
assert.strictEqual(go({ history: h(100, 6, 1) }).weight, 90);              // too heavy
assert.strictEqual(go({ history: h(100, 12, 3), recovery: 'sore' }).weight, 100);
assert.strictEqual(go({ history: h(100, 12, 3), recovery: 'rough' }).weight, 90);
assert.strictEqual(go({ history: h(100, 12, 3), back: 'tight' }).weight, 90);
assert.strictEqual(go({ history: h(100, 12, 3), back: 'pain' }).stop, true);
assert.strictEqual(go({ history: h(100, 12, 3), week: 6 }).weight, 90);
assert.strictEqual(go({ history: h(100, 10, 3), week: 3 }).sets, 5);       // extra leg set
assert.strictEqual(go({ history: h(100, 10, 3), week: 3, back: 'tight' }).sets, 4);
// a lighter bad day does not reset progress
assert.strictEqual(go({ history: h(100, 12, 3).concat(h(90, 10, 4, { reduced: true })) }).weight, 110);
assert.strictEqual(DAYS.map(d => d.dow).join(), '1,2,4,5,6');
// holds and increases use the weight actually lifted, even off the step grid
assert.strictEqual(go({ history: h(135, 10, 3) }).weight, 135);
assert.strictEqual(go({ history: h(135, 12, 3) }).weight, 145);
assert.strictEqual(go({ history: h(135, 10, 3), recovery: 'rough' }).weight, 125);
assert.strictEqual(go({ history: h(100, 10, 3), inc: 15 }).weight, 100);
// overload shows up as reps, weight or sets
let p = go({ history: h(100, 9, 3) });
assert.deepStrictEqual([p.weight, p.goal, p.adds], [100, 10, ['+1 rep']]);
p = go({ history: h(100, 12, 3) });
assert.deepStrictEqual([p.weight, p.goal, p.adds], [110, 8, ['+10 weight']]);
p = go({ history: h(100, 9, 3), week: 3 });
assert.deepStrictEqual(p.adds, ['+1 rep', '+1 set']);
assert.deepStrictEqual(go({ history: h(100, 9, 3), recovery: 'rough' }).adds, []);
console.log('all progression tests passed');
