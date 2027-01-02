import * as pc from 'playcanvas';

const frontLight = /head.?light|faro|front.?light/i;
const rearLight = /tail.?light|brake.?light|calavera|pilotos/i;

// El estado base de cada instancia es estacionado. No modificar las micas
// compartidas con la vista previa ni crear focos sin un recorrido activo.
export function parkLights(entity) {
  const materials = new Map();
  for (const render of entity.findComponents('render')) for (const instance of render.meshInstances) {
    const source = instance.material, name = source.name || '';
    if (!frontLight.test(name) && !rearLight.test(name) && !/^Stop$/i.test(name)) continue;
    if (!materials.has(source)) {
      const off = source.clone();
      off.emissiveIntensity = 0;
      off.update();
      materials.set(source, off);
    }
    instance.material = materials.get(source);
  }
  entity.once('destroy', () => {
    for (const material of materials.values()) material.destroy();
  });
}

export function createVehicleLights(entity, heading) {
  const frame = new pc.Entity('Luces del vehículo', entity._app);
  entity.addChild(frame);
  frame.setLocalEulerAngles(0, -heading, 0);
  const inverse = frame.getWorldTransform().clone().invert();
  const min = new pc.Vec3(Infinity, Infinity, Infinity);
  const max = new pc.Vec3(-Infinity, -Infinity, -Infinity);
  const point = new pc.Vec3();
  for (const render of entity.findComponents('render')) {
    for (const instance of render.meshInstances) {
      const local = new pc.Mat4().mul2(inverse, instance.node.getWorldTransform());
      const box = instance.mesh.aabb, a = box.getMin(), b = box.getMax();
      for (const x of [a.x,b.x]) for (const y of [a.y,b.y]) for (const z of [a.z,b.z]) {
        local.transformPoint(point.set(x,y,z),point);
        min.min(point);
        max.max(point);
      }
    }
  }
  if (!Number.isFinite(min.x)) { frame.destroy(); return null; }
  const width = max.x - min.x, length = max.z - min.z;
  const center = (min.x + max.x)/2;
  const y = pc.math.lerp(min.y,max.y,.51);
  const materials = [], integrated = [];
  // Newer cars have the lens geometry as a separately named material. Use
  // those real lenses as emitters instead of adding floating light markers.
  const lensPositions = new Map();
  let hasRear = false;
  for (const render of entity.findComponents('render')) for (const instance of render.meshInstances) {
    const name = instance.material.name || '';
    const stopOnly = /^Stop$/i.test(name);
    const rear = stopOnly || rearLight.test(name);
    if (!rear && !frontLight.test(name)) continue;
    // Mesh positions can be quantized integers. The render AABB already
    // accounts for decoding, unlike the raw vertex buffer.
    if (rear && !stopOnly) hasRear = true;
    if (!rear) {
      const transform = new pc.Mat4().mul2(inverse, instance.node.getWorldTransform());
      const box = new pc.BoundingBox();
      box.setFromTransformedAabb(instance.mesh.aabb, transform);
      const a = box.getMin(), b = box.getMax();
      for (const side of [-1, 1]) {
        if (side < 0 ? a.x >= center : b.x <= center) continue;
        // A single primitive can include both lenses and a connecting LED strip.
        const x = a.x < center && b.x > center
          ? center + .76 * ((side < 0 ? a.x : b.x) - center) : box.center.x;
        lensPositions.set(side, new pc.Vec3(x, box.center.y, b.z));
      }
    }
    const original=instance.material, lens=original.clone();
    lens.emissive=rear ? new pc.Color(1,.025,.016) : new pc.Color(1,.91,.73);
    lens.emissiveIntensity=0;lens.update();instance.material=lens;
    integrated.push({instance,original,lens,rear,stopOnly});
  }
  for (const rear of [false,true]) {
    const material = new pc.StandardMaterial();
    material.emissive = rear ? new pc.Color(1,.025,.016) : new pc.Color(1,.95,.84);
    material.emissiveIntensity = rear ? 2 : 8;
    material.diffuse = new pc.Color(.15,.12,.10);
    material.update();
    materials.push(material);
    for (const side of [-1,1]) {
      const anchor = entity.findByName(`luz-${rear ? 'trasera' : 'delantera'}-${side < 0 ? 'izq' : 'der'}`);
      const integratedLamp = rear ? hasRear : lensPositions.has(side);
      const position = (!rear && lensPositions.get(side)) || (anchor ? inverse.transformPoint(anchor.getPosition()) :
        new pc.Vec3(center+side*width*.33,y,rear ? min.z-length*.006 : max.z+length*.006));
      if (!integratedLamp) {
        const lamp = new pc.Entity(rear ? 'Calavera' : 'Faro', entity._app);
        frame.addChild(lamp);
        lamp.setLocalPosition(position);
        if (anchor) lamp.setLocalScale(width*(rear ? .122 : .142),width*(rear ? .064 : .081),width*.006);
        else lamp.setLocalScale(width*.095,width*.058,width*.034);
        lamp.addComponent('render',{type:anchor ? 'box' : 'sphere',material,castShadows:false});
      }
      if (rear) continue;
      // PlayCanvas spots point down (-Y). Pitch toward the nose (+Z).
      const beam = new pc.Entity('Haz frontal', entity._app);
      frame.addChild(beam);
      beam.setLocalPosition(position.x, position.y, max.z + .025);
      beam.setLocalEulerAngles(-77, side * 5, 0);
      beam.addComponent('light', {
        type: 'spot', color: new pc.Color(1, .95, .84), intensity: 9, range: 18,
        innerConeAngle: 11, outerConeAngle: 24, castShadows: false,
        falloffMode: pc.LIGHTFALLOFF_LINEAR,
      });
    }
  }
  frame.enabled=false;
  return {
    update(braking, engineOff = false) {
      frame.enabled = !engineOff;
      // Mantener la luz de posición y sumar el stop en las dos calaveras.
      const tail = engineOff ? 0 : braking ? 5 : .12;
      for (const { lens, rear, stopOnly } of integrated) {
        const intensity = engineOff ? 0 : stopOnly ? (braking ? 6 : 0) : rear ? tail : 8;
        if (lens.emissiveIntensity === intensity) continue;
        lens.emissiveIntensity = intensity;
        lens.update();
      }
      // Modelos importados sin micas independientes.
      if (materials[1].emissiveIntensity !== tail) {
        materials[1].emissiveIntensity = tail;
        materials[1].update();
      }
    },
    destroy() {
      frame.destroy();
      for(const {instance,original,lens} of integrated){instance.material=original;lens.destroy();}
      for (const material of materials) material.destroy();
    },
  };
}
