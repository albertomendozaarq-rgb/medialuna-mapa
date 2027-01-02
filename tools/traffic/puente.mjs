// node tools/traffic/puente.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (name, context, next) => next(name === 'playcanvas'
  ? new URL('../../pc/vendor/playcanvas.min.mjs', import.meta.url).href : name, context) });
const pc = await import('playcanvas');
const { createBridgeFloor } = await import('../../pc/bridge-floor.js');

let visible = true;
const floor = createBridgeFloor(() => visible);
const bridge = { id: 'puente-1', layer: 'agua' };
const matrix = new pc.Mat4().setTRS(new pc.Vec3(40, 10, -30),
  new pc.Quat().setFromEulerAngles(4, 53, -7), new pc.Vec3(3, 1.2, 1.5));
floor.set(bridge, matrix);
for (const direction of [-1, 1]) {
  for (const [distance, height] of [[0, .467], [.75, .4508], [2, .3543]]) {
    const p = matrix.transformPoint(new pc.Vec3(direction * distance, height, .65));
    assert.ok(Math.abs(floor.at(p.x, p.z, 0) - p.y) < .001);
    assert.equal(floor.at(p.x, p.z, 20), 20);
  }
}
for (const point of [new pc.Vec3(0, .46, 1.3), new pc.Vec3(2.1, .35, 0)]) {
  const p = matrix.transformPoint(point);
  assert.equal(floor.at(p.x, p.z, -2), -2);
}
visible = false;
assert.equal(floor.at(40, -30, 0), 0);
visible = true;
floor.set(bridge, new pc.Mat4());
assert.equal(floor.at(40, -30, 0), 0);
assert.equal(floor.at(0, 0, -2), .467);
floor.remove(bridge.id);
assert.equal(floor.at(0, 0, -2), -2);
