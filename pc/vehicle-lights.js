import * as pc from 'playcanvas';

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
  const materials = [];
  for (const rear of [false,true]) {
    const material = new pc.StandardMaterial();
    material.emissive = rear ? new pc.Color(1,.025,.016) : new pc.Color(1,.91,.73);
    material.emissiveIntensity = rear ? 2 : 3;
    material.diffuse = new pc.Color(.15,.12,.10);
    material.update();
    materials.push(material);
    for (const side of [-1,1]) {
      const anchor = entity.findByName(`luz-${rear ? 'trasera' : 'delantera'}-${side < 0 ? 'izq' : 'der'}`);
      const lamp = new pc.Entity(rear ? 'Calavera' : 'Faro', entity._app);
      frame.addChild(lamp);
      const position = anchor ? inverse.transformPoint(anchor.getPosition()) :
        new pc.Vec3(center+side*width*.33,y,rear ? min.z-length*.006 : max.z+length*.006);
      lamp.setLocalPosition(position);
      if (anchor) lamp.setLocalScale(width*(rear ? .122 : .142),width*(rear ? .064 : .081),width*.006);
      else lamp.setLocalScale(width*.095,width*.058,width*.034);
      lamp.addComponent('render',{type:anchor ? 'box' : 'sphere',material,castShadows:false});
      if (rear) continue;
      const beam = new pc.Entity('Haz frontal', entity._app);
      frame.addChild(beam);
      beam.setLocalPosition(position);
      beam.setLocalEulerAngles(-79,side*5,0);
      beam.addComponent('light',{
        type:'spot', color:new pc.Color(1,.90,.73), intensity:4, range:22,
        innerConeAngle:13, outerConeAngle:28, castShadows:false,
        falloffMode:pc.LIGHTFALLOFF_INVERSESQUARED,
      });
    }
  }
  frame.enabled=false;
  return {
    set powered(value) { frame.enabled=value; },
    destroy() {
      frame.destroy();
      for (const material of materials) material.destroy();
    },
  };
}
