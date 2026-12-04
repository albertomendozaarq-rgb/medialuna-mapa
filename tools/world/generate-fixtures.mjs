import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
};
const stone = new T.MeshStandardMaterial({ color:0x8d8574, roughness:.94 });
const wood = new T.MeshStandardMaterial({ color:0x846043, roughness:.88 });
const black = new T.MeshStandardMaterial({ color:0x333b39, roughness:.55, metalness:.55 });
const iron = new T.MeshStandardMaterial({ color:0x5e6e69, roughness:.45, metalness:.6 });
const bulb = new T.MeshStandardMaterial({ color:0xffdf99, emissive:0xffb86c, emissiveIntensity:.5, roughness:.36 });
const box = (x,y,z) => new T.BoxGeometry(x,y,z);
const cyl = (a,b,h,n=14) => new T.CylinderGeometry(a,b,h,n);
function part(root, shape, material, x,y,z=0, rz=0) {
  const mesh = new T.Mesh(shape, material);
  mesh.position.set(x,y,z); mesh.rotation.z=rz; root.add(mesh);
}
const types = [
  ['posteMadera','Poste rural de madera',4.55,4.25,'spot',65,45,(r) => {
    part(r,cyl(.065,.105,4.45,8),wood,0,2.225);
    part(r,box(.75,.09,.1),wood,.31,4.31);
    part(r,box(.55,.045,.06),black,.28,4.16,0,.55);
    part(r,cyl(.13,.24,.09),black,.64,4.24);
    part(r,cyl(.173,.14,.07),bulb,.64,4.18);
  }],
  ['farolPlaza','Farol de plaza',3.15,2.92,'point',35,26,(r) => {
    part(r,cyl(.13,.21,.22),stone,0,.11);
    part(r,cyl(.04,.085,2.63),black,0,1.42);
    part(r,cyl(.18,.12,.31,6),bulb,0,2.85);
    part(r,cyl(.025,.24,.17,6),black,0,3.065);
    for(let i=0;i<6;i++){const a=i*Math.PI/3;part(r,box(.016,.31,.016),black,Math.cos(a)*.17,2.85,Math.sin(a)*.17);}
  }],
  ['posteVial','Poste vial de brazo',5.25,4.95,'spot',82,53,(r) => {
    part(r,cyl(.12,.19,.14),stone,0,.07);
    part(r,cyl(.055,.085,5.07),iron,0,2.60);
    part(r,box(1.36,.085,.085),iron,.65,5.15);
    part(r,box(.45,.14,.23),black,1.37,5.08);
    part(r,box(.36,.04,.17),bulb,1.37,4.99);
  }],
  ['balizaUrbana','Baliza urbana',.92,.75,'point',12,11,(r) => {
    part(r,box(.19,.06,.19),stone,0,.03);
    part(r,box(.115,.72,.115),black,0,.4);
    part(r,box(.12,.10,.12),bulb,0,.81);
    part(r,box(.17,.06,.17),black,0,.89);
  }],
];
const entries = {};
for(const [id,name,heightM,emitterHeight,kind,intensity,distance,design] of types) {
  const root=new T.Group();root.name='variant-0';design(root);
  const scene=new T.Scene();scene.add(root);
  const model=Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true}));
  await writeFile('pc/fixtures/'+id+'.glb',model);
  entries[id]={name,category:'lighting',heightM,emitterHeight,
    light:{kind,intensity,distance,color:'#ffe0a7',...(kind==='spot'?{angle:55,penumbra:.42}:{})},
    file:'../../pc/fixtures/'+id+'.glb',variants:[{node:'variant-0'}],bytes:model.length,
    sha256:createHash('sha256').update(model).digest('hex')};
}
await writeFile('pc/fixtures/catalog.json',JSON.stringify(entries,null,2)+'\n');
