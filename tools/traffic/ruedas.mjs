// node tools/traffic/ruedas.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (name, context, next) => next(name === 'playcanvas'
  ? new URL('../../pc/vendor/playcanvas.min.mjs', import.meta.url).href : name, context) });
const pc = await import('playcanvas');
const { vehicleWheels, groundVehicle } = await import('../../pc/vehicle-ground.js');

const car = new pc.GraphNode('vehicle');
const chassis = new pc.GraphNode('body');
car.addChild(chassis);
chassis.setLocalScale(2, 2, 2);
let index = 0;
for (const x of [-.7, .7]) for (const z of [-.4, .4]) {
  const radius = x < 0 ? .36 : .235;
  const wheel = new pc.GraphNode('wheel-nz-' + radius + '-' + index++);
  wheel.setLocalPosition(x, radius, z);
  wheel.setLocalScale(.2, .2, .2);
  chassis.addChild(wheel);
}
const wheels = vehicleWheels(car, 'tractor');
assert.equal(wheels.length, 4);
for (const height of [() => 2, (x, z) => .2*x - .1*z, (x, z) => .1*x*z]) {
  for (const yaw of [0, 35, 90, 180, 0]) {
    car.setPosition(0, 10, 0);
    car.setEulerAngles(0, yaw, 0);
    groundVehicle(car, wheels, height);
    for (const { node, origin } of wheels) {
      const contact = node.getPosition().clone().addScaled(car.up, -2 * origin.y);
      assert.ok(Math.abs(contact.y - height(contact.x, contact.z)) < .0001);
    }
    if (!height.length) assert.ok(Math.abs(car.getPosition().y - 2) < .0001);
  }
}
