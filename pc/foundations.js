import * as pc from 'playcanvas';
import { normalizedStream } from './ranch-finish.js?v=20270101-23';

// El plano de apoyo conserva la cota del proyecto y el rumbo, sin cabeceo ni alabeo.
export function levelRotation(q) {
  const forward = q.transformVector(new pc.Vec3(0, 0, 1));
  const right = q.transformVector(pc.Vec3.RIGHT);
  const yaw = Math.hypot(forward.x, forward.z) > 1e-5
    ? Math.atan2(forward.x, forward.z) : Math.atan2(-right.z, right.x);
  return new pc.Quat().setFromEulerAngles(0, yaw * pc.math.RAD_TO_DEG, 0);
}

const profiles = new WeakMap();
function baseEdges(part) {
  const { mesh, local } = part;
  if (profiles.has(part)) return profiles.get(part);
  const positions = [], indices = [];
  const count = mesh.getPositions(positions);
  normalizedStream(mesh, 'POSITION', positions);
  if (!mesh.getIndices(indices)) for (let i = 0; i < count; i++) indices.push(i);
  const vertices = [];
  let low = Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const v = local.transformPoint(new pc.Vec3(positions[i], positions[i+1], positions[i+2]));
    low = Math.min(low, v.y);
    vertices.push(v);
  }
  // En las paredes se prolonga la arista inferior. Para una losa plana,
  // cancelar las aristas interiores que comparten dos triángulos.
  const edges = new Map(), slab = new Map();
  const key = v => [v.x, v.y, v.z].map(x => Math.round(x * 1000)).join(',');
  for (let i = 0; i < indices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = vertices[indices[i+j]], b = vertices[indices[i+(j+1)%3]], c = vertices[indices[i+(j+2)%3]];
      if (!a || !b || !c || Math.max(a.y,b.y) > Math.max(.035, low+.008) ||
          Math.abs(a.y-b.y) > .008 || Math.hypot(a.x-b.x,a.z-b.z) < .005) continue;
      const id = [key(a),key(b)].sort().join('|');
      if (c.y > Math.max(a.y,b.y) + .008) edges.set(id, [a,b]);
      else if (Math.abs(c.y-low) < .008 && Math.abs(a.y-low) < .008) {
        if (slab.has(id)) slab.delete(id);
        else slab.set(id, [a,b]);
      }
    }
  }
  for (const [id, edge] of slab) if (!edges.has(id)) edges.set(id, edge);
  const profile = { low, edges: [...edges.values()] };
  profiles.set(part, profile);
  return profile;
}

// Por lote se agrupan los tramos por acabado. Al editar un solo edificio
// se generan en coordenadas del objeto para que lo acompañen al moverlo.
// Plantas, macetas y piezas sueltas se apoyan, no llevan cimiento.
const loose = / flora$|^(terracota|suelto|roca arco|bloque arco|gris viejo|hoja)/i;
export function foundation(device, parts, transforms, heightAt, local = false) {
  const bases = parts.filter(p => p.material.opacity >= .95 && !loose.test(p.material.name) && !p.mesh.skin && !p.mesh.morph &&
    p.mesh.primitive[0]?.type === pc.PRIMITIVE_TRIANGLES);
  const bottom = bases.reduce((y, p) => Math.min(y, baseEdges(p).low), Infinity);
  const groups = new Map();
  const start = new pc.Vec3(), end = new pc.Vec3();
  for (const part of bases) {
    const {low, edges} = baseEdges(part);
    if (low > Math.max(.035, bottom+.015)) continue;
    const material = part.material;
    if (!groups.has(material)) groups.set(material, { pos: [], uv: [], idx: [] });
    const {pos, uv, idx} = groups.get(material);
    for (const transform of transforms) {
      const sy = Math.max(.001, transform.getScale().y);
      for (const [a,b] of edges) {
        transform.transformPoint(a,start);
        transform.transformPoint(b,end);
        const length = Math.hypot(end.x-start.x, end.z-start.z);
        const steps = Math.max(1,Math.ceil(length/.25));
        let previous = 0;
        for (let i=0; i<=steps; i++) {
          const t = i/steps;
          const x = pc.math.lerp(start.x,end.x,t), z = pc.math.lerp(start.z,end.z,t);
          const depth = pc.math.lerp(start.y,end.y,t) - heightAt(x,z);
          if (i && Math.max(previous,depth) > .001) {
            const base = pos.length/3;
            for (const [f,drop] of [[(i-1)/steps,previous],[t,depth]]) {
              const u = local ? a : start, v = local ? b : end;
              const px = pc.math.lerp(u.x,v.x,f), py = pc.math.lerp(u.y,v.y,f), pz = pc.math.lerp(u.z,v.z,f);
              const h = Math.max(0,drop)+.04;
              pos.push(px,py,pz, px,py-h/(local?sy:1),pz);
              uv.push(length*f,0,length*f,-h);
            }
            idx.push(base,base+1,base+2, base+2,base+1,base+3);
          }
          previous = depth;
        }
      }
    }
  }
  const instances = [];
  for (const [source, {pos,uv,idx}] of groups) {
    if (!idx.length) continue;
    const mesh = new pc.Mesh(device);
    const normals = pc.calculateNormals(pos,idx);
    mesh.setPositions(pos); mesh.setIndices(idx); mesh.setNormals(normals); mesh.setUvs(0,uv);
    if (source.normalMap) mesh.setVertexStream(pc.SEMANTIC_TANGENT, pc.calculateTangents(pos,normals,uv,idx), 4);
    mesh.update();
    const material = source.clone();
    material.cull = pc.CULLFACE_NONE;
    material.twoSidedLighting = true;
    material.update();
    instances.push(new pc.MeshInstance(mesh,material));
  }
  if (!instances.length) return null;
  const entity = new pc.Entity('Cimentación');
  entity.addComponent('render',{meshInstances:instances, castShadows:true, receiveShadows:true});
  const materials = instances.map(mi=>mi.material);
  entity.once('destroy',()=>materials.forEach(m=>m.destroy()));
  return entity;
}
