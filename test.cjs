// Run with Node.js. No package installation or browser is needed.
const assert = require('node:assert/strict');
require('./track.js');
require('./share.js');
const {build} = globalThis.CoasterTrack;
const {encode, decode} = globalThis.RideLink;

function check(points) {
  const code = encode(points);
  assert.match(code, /^1[A-Za-z0-9_-]+$/);
  const line = decode(code);
  assert.ok(line.length >= 2 && line.length <= 400);
  const ride = build(line);
  const guest = build(decode(code));
  assert.ok(ride.duration > 0 && ride.length > 0);
  let inverted = false;
  for (let i = 0; i <= 120; i++) {
    const d = ride.length * i / 120;
    const frame = ride.sample(d);
    assert.deepEqual(frame, guest.sample(d));
    assert.ok(frame.speed > 0 && frame.p.every(Number.isFinite));
    for (const v of [frame.f, frame.r, frame.u]) {
      assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-6);
    }
    if (frame.u[1] < -.6) inverted = true;
  }
  assert.equal(decode(code.slice(0, -1)), null);
  assert.equal(decode(code.slice(0, -1) + (code.endsWith('0') ? '1' : '0')), null);
  return {ride, inverted};
}

const reverse = check([{x:1,y:.3}, {x:.67,y:.8}, {x:0,y:.4}]).ride;
assert.ok(reverse.sample(0).x > reverse.sample(reverse.length).x);
check([{x:.3,y:1}, {x:.3,y:0}]);
const loop = [{x:0,y:.9}, {x:.34,y:.9}];
for (let i = 0; i <= 100; i++) {
  const a = i * Math.PI / 50;
  loop.push({x:.34 + .13*Math.sin(a) + i*.001, y:.5 + .4*Math.cos(a)});
}
loop.push({x:.6,y:.9}, {x:1,y:.5});
assert.ok(check(loop).inverted);
check(Array.from({length:1200}, (_, i) => ({x:i/1199, y:(i%2 ? .25 : .75)})));
for (const value of ['', null, '1!abcdefghijk', '1'.repeat(10000)]) {
  assert.equal(decode(value), null);
}
console.log('Passed: reverse, vertical, loop, long stroke, sharing and invalid links.');
