import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
};
const material = color => new T.MeshStandardMaterial({ color, roughness: .88 });
const stone = material('#94806a'), dark = material('#463f34'), glass = material('#63746f');
const specs = [
  ['casaAdobe','Casa de adobe con teja',9.2,7.4,3.05,1.3,'#ceb294','#9b533a',true],
  ['casaEncalada','Casa encalada con patio',8.3,6.8,3.2,0,'#e7deca','#bbb8ac',true],
  ['casaGaleria','Casa de rancho con galería',11.1,7.8,3.15,1.6,'#bea080','#7a4335',true],
  ['tallerRural','Taller rural de lámina',12,8.4,3.65,1.05,'#b1a898','#80908f',false],
];
const catalog = {};
const base = 'pc/ranch-buildings';
await mkdir(base, { recursive: true });
const exporter = new GLTFExporter();
for (const [id,name,w,d,h,rise,wallColor,roofColor,porch] of specs) {
  const body = new T.Group();
  body.name = 'variant-0';
  const wall = material(wallColor), roof = material(roofColor);
  function box(x,y,z,a,b,c,mat,name) {
    const mesh = new T.Mesh(new T.BoxGeometry(a,b,c), mat);
    mesh.position.set(x,y,z);
    mesh.name = name;
    body.add(mesh);
  }
  box(0,-.8,0,w+.15,1.6,d+.15,stone,'Cimiento');
  box(0,h/2,0,w,h,d,wall,'Muros');
  const front = d/2;
  if (rise) {
    const section = new T.Shape();
    section.moveTo(-w/2-.3,0); section.lineTo(w/2+.3,0); section.lineTo(0,rise); section.closePath();
    const roofMesh = new T.Mesh(new T.ExtrudeGeometry(section,{depth:d+.52,bevelEnabled:false}),roof);
    roofMesh.position.set(0,h,-d/2-.26);
    roofMesh.name = 'Cubierta';
    body.add(roofMesh);
  } else {
    box(0,h+.1,0,w+.32,.2,d+.32,roof,'Azotea');
    for (const z of [-front,front]) box(0,h+.25,z,w,.28,.13,wall,'Pretil');
  }
  box(-.32,1.03,front+.045,porch?.9:2.8,2.06,.09,dark,'Puerta');
  if (porch) {
    for (const x of [-w*.32,w*.32]) {
      box(x,1.45,front+.05,1.28,.95,.1,dark,'Marco');
      box(x,1.45,front+.11,1.04,.73,.035,glass,'Ventana');
      box(x,1.45,front+.14,.035,.75,.02,dark,'Parteluz');
    }
    box(0,.04,front+.55,w*.72,.22,1.2,stone,'Umbral');
    if (id !== 'casaAdobe') {
      box(0,2.5,front+.72,w*.73,.16,1.52,roof,'Alero');
      for (const x of [-w*.32,w*.32]) box(x,1.28,front+1.28,.13,2.43,.13,dark,'Poste');
    }
  }
  const scene = new T.Scene(); scene.add(body);
  const buffer = Buffer.from(await exporter.parseAsync(scene,{binary:true}));
  await writeFile(`${base}/${id}.glb`,buffer);
  catalog[id] = {name,category:'buildings',layer:'edificios-contexto',folder:'Arquitectura rural',heightM:h+rise,file:`../../${base}/${id}.glb`,
    variants:[{node:'variant-0'}],bytes:buffer.length,sha256:createHash('sha256').update(buffer).digest('hex')};
}
await writeFile(`${base}/catalog.json`,JSON.stringify(catalog,null,2)+'\n');
