import * as pc from 'playcanvas';
import { normalizedStream } from './ranch-finish.js?v=20270101-23';

const sections = new Set([
  'cerca', 'cercaPalos', 'cercaAcero', 'postes-con-soga-3m', 'reja-forjada-3m',
  'barda-piedra-3m', 'murete-mixto-piedra-tabique', 'murete-tabique-3m',
  'muro-piedra-bajo-3m', 'pilar-piedra',
  'cerco-mecate-2m', 'cerco-mecate-curvo', 'bolardo-madera',
]);
export const followsSlope = type => sections.has(type);

const templates = new WeakMap();
function template(part) {
  if (templates.has(part)) return templates.get(part);
  const { mesh, local } = part;
  const xyz = [], uv = [], indices = [];
  const count = mesh.getPositions(xyz);
  normalizedStream(mesh, 'POSITION', xyz);
  if (mesh.vertexBuffer.format.elements.some(e => e.name === 'TEXCOORD0')) {
    mesh.getUvs(0, uv);
    normalizedStream(mesh, 'TEXCOORD0', uv);
  }
  if (!mesh.getIndices(indices)) for (let i=0; i<count; i++) indices.push(i);
  const vertices = [];
  for (let i=0; i<count; i++) {
    const v = local.transformPoint(new pc.Vec3(xyz[3*i], xyz[3*i+1], xyz[3*i+2]));
    // El mortero cierra los pequeños huecos entre piedras en el arranque.
    if (/mortero/i.test(part.name) && v.y < .05) v.y = 0;
    vertices.push(v);
    if (uv.length < 2*i+2) uv.push(v.x+v.z, v.y);
  }
  const data = { vertices, uv, indices };
  templates.set(part, data);
  return data;
}

// Cortar las caras en los límites y diagonales de la misma malla que dibuja
// el terreno. Una tabla larga cruza así las crestas y vaguadas sin atajos.
// Sólo cambia Y: todos los vértices de una vertical se desplazan por igual.
export function fenceMesh(device, part, matrices, terrain, local = false, manual = []) {
  const src = template(part);
  const pos = [], uv = [], idx = [];
  const { x0, z0, stepX, stepZ } = terrain.grid;
  const point = new pc.Vec3();
  for (const [index,matrix] of matrices.entries()) {
    const inverse = local ? matrix.clone().invert() : null;
    const start = pos.length/3, scaleY = matrix.getScale().y;
    const cuts = new Map();
    const coords = [[], [], []];
    function add(x,y,z,u,v) {
      const i = pos.length/3;
      const gx = (x-x0)/stepX, gz = (z-z0)/stepZ;
      coords[0].push(gx); coords[1].push(gz); coords[2].push(gx+gz);
      pos.push(x,y,z); uv.push(u,v);
      return i;
    }
    for (let i=0; i<src.vertices.length; i++) {
      const v = src.vertices[i];
      matrix.transformPoint(v,point);
      add(point.x, v.y*scaleY, point.z, src.uv[2*i], src.uv[2*i+1]);
    }
    function triangle(a,b,c) {
      for (let axis=0; axis<3; axis++) {
        const g = coords[axis];
        const x = g[a-start], y = g[b-start], z = g[c-start];
        const low = Math.min(x,y,z), high = Math.max(x,y,z);
        const plane = Math.floor(low+1e-6)+1;
        if (plane >= high-1e-6) continue;
        // Partir la arista más larga en la dirección del corte.
        let i=a, j=b, k=c;
        if (Math.abs(y-z) === high-low) { i=b; j=c; k=a; }
        else if (Math.abs(z-x) === high-low) { i=c; j=a; k=b; }
        const key = Math.min(i,j)+':'+Math.max(i,j)+':'+axis+':'+plane;
        let h = cuts.get(key);
        if (h === undefined) {
          const t = (plane-g[i-start])/(g[j-start]-g[i-start]);
          const mix = (array,n,d) => pc.math.lerp(array[n*i+d],array[n*j+d],t);
          h = add(mix(pos,3,0),mix(pos,3,1),mix(pos,3,2),mix(uv,2,0),mix(uv,2,1));
          cuts.set(key,h);
        }
        triangle(i,h,k); triangle(h,j,k);
        return;
      }
      idx.push(a,b,c);
    }
    for (let i=0; i<src.indices.length; i+=3) {
      triangle(start+src.indices[i],start+src.indices[i+1],start+src.indices[i+2]);
    }
    for (let i=start*3; i<pos.length; i+=3) {
      pos[i+1] += manual[index] ? matrix.data[13] : terrain.wheelHeightAt(pos[i],pos[i+2]);
      if (inverse) {
        inverse.transformPoint(point.set(pos[i],pos[i+1],pos[i+2]),point);
        pos[i]=point.x; pos[i+1]=point.y; pos[i+2]=point.z;
      }
    }
  }
  const result = new pc.Mesh(device);
  const normals = pc.calculateNormals(pos,idx);
  result.setPositions(pos); result.setIndices(idx); result.setNormals(normals); result.setUvs(0,uv);
  if (part.material.normalMap) result.setVertexStream(pc.SEMANTIC_TANGENT, pc.calculateTangents(pos,normals,uv,idx),4);
  result.update();
  return result;
}
