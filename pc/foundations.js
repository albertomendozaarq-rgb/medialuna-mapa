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
  const edges = new Map(), slab = new Map(), faces = [];
  const key = v => [v.x, v.y, v.z].map(x => Math.round(x * 1000)).join(',');
  for (let i = 0; i < indices.length; i += 3) {
    const a = vertices[indices[i]], b = vertices[indices[i+1]], c = vertices[indices[i+2]];
    if (a && b && c && Math.max(a.y,b.y,c.y)-Math.min(a.y,b.y,c.y) < .008) {
      const area = Math.abs((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)) / 2;
      if (area > .0001) faces.push({a,b,c,area});
    }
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
  const profile = { low, faces, edges: [...edges.values()] };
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

// Agrupar las caras horizontales por cota local. La losa puede estar por encima
// del origen del modelo. Conservar los triángulos evita cubrir patios y huecos.
export function floorProfile(parts) {
  const levels = new Map();
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const part of parts) {
    if (part.lod === 1 || part.mesh.skin || part.mesh.morph || loose.test(part.material.name) ||
        part.mesh.primitive[0]?.type !== pc.PRIMITIVE_TRIANGLES) continue;
    const {faces,edges,low} = baseEdges(part);
    if (low < .15) for (const edge of edges) for (const v of edge) {
      x0 = Math.min(x0,v.x); x1 = Math.max(x1,v.x);
      z0 = Math.min(z0,v.z); z1 = Math.max(z1,v.z);
    }
    for (const face of faces) {
      const y = face.a.y;
      if (y < -.15 || y > 1.25) continue;
      const key = Math.round(y*100);
      if (!levels.has(key)) levels.set(key, {y,area:0,faces:[]});
      const level = levels.get(key);
      level.area += face.area;
      level.faces.push(face);
    }
  }
  const area = Math.max(0,...[...levels.values()].map(l => l.area));
  const slab = [...levels.values()].filter(l => l.area >= Math.max(.5,area*.6)).sort((a,b)=>b.y-a.y)[0];
  if (!slab) {
    // Edificios sin losa modelada: usar la base de los muros, sin aleros.
    if (!(x1>x0 && z1>z0)) return null;
    return {y:0, contains:(x,z)=>x>=x0 && x<=x1 && z>=z0 && z<=z1};
  }
  x0 = z0 = Infinity; x1 = z1 = -Infinity;
  for (const {a,b,c} of slab.faces) {
    x0=Math.min(x0,a.x,b.x,c.x); x1=Math.max(x1,a.x,b.x,c.x);
    z0=Math.min(z0,a.z,b.z,c.z); z1=Math.max(z1,a.z,b.z,c.z);
  }
  function side(a,b,x,z) {
    return ((b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x))/Math.hypot(b.x-a.x,b.z-a.z);
  }
  return {y:slab.y, contains:(x,z)=>x>=x0 && x<=x1 && z>=z0 && z<=z1 && slab.faces.some(({a,b,c})=>{
    const u=side(a,b,x,z), v=side(b,c,x,z), w=side(c,a,x,z);
    // Cerrar sólo las juntas estrechas entre tablas.
    return Math.min(u,v,w)>=-.012 || Math.max(u,v,w)<=.012;
  })};
}
