import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
globalThis.FileReader=class{async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}};
const iron=new T.MeshStandardMaterial({name:'Hierro forjado',color:0x323942,roughness:.6,metalness:.75});
const brass=new T.MeshStandardMaterial({name:'Metal latón antiguo',color:0x9d8154,roughness:.45,metalness:.8});
const wood=new T.MeshStandardMaterial({name:'Madera envejecida',color:0x87633c,roughness:.94});
const glass=new T.MeshPhysicalMaterial({name:'Cristal ahumado',color:0xe5d4a7,roughness:.09,metalness:0,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
const bulb=new T.MeshStandardMaterial({name:'Bombilla cálida',color:0xffe5ad,emissive:0xd79345,emissiveIntensity:.45,roughness:.22});
const box=(x,y,z)=>new T.BoxGeometry(x,y,z),cyl=(a,b,h,n=18)=>new T.CylinderGeometry(a,b,h,n);
function add(root,geometry,material,x,y,z=0,rot=0){const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.rotation.y=rot;root.add(mesh);return mesh;}
function lantern(root,cx,cy,size){
 const sides=6,r=size*.48,h=size*.82;
 add(root,cyl(r*.65,r*.79,size*.13,sides),iron,cx,cy-h*.5);
 add(root,cyl(r*.85,r*.66,h,sides),glass,cx,cy);
 add(root,new T.SphereGeometry(size*.16,14,10),bulb,cx,cy-size*.05);
 add(root,cyl(r*.19,r*.98,size*.25,sides),iron,cx,cy+h*.5+size*.10);
 add(root,new T.SphereGeometry(size*.075,12,8),brass,cx,cy+h*.5+size*.25);
 for(let i=0;i<sides;i++){
  const a=i*Math.PI*2/sides;const top=r*.84,bottom=r*.65;
  const start=new T.Vector3(cx+Math.cos(a)*bottom,cy-h*.5,Math.sin(a)*bottom),end=new T.Vector3(cx+Math.cos(a)*top,cy+h*.5,Math.sin(a)*top);
  const d=end.clone().sub(start),mesh=new T.Mesh(cyl(size*.025,size*.035,d.length(),9),iron);mesh.position.copy(start.clone().lerp(end,.5));mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());root.add(mesh);
 }
}
const file='world/medialuna/catalog.json',catalog=JSON.parse(await readFile(file,'utf8'));
for(const type of ['farol','luzSendero','luzCalida','luzPoste']){
 const entry=catalog.procedural[type];if(!entry)continue;const root=new T.Group();root.name='variant-0';const height=entry.heightM;
 if(type==='luzPoste'){
  add(root,cyl(.09,.13,height*.88),wood,0,height*.44);
  add(root,box(.85,.12,.12),wood,.4,height*.86);
  const brace=add(root,box(.62,.055,.08),iron,.28,height*.78);brace.rotation.z=.72;
  lantern(root,.77,height*.87,.38);
 }else{
  const size=type==='luzSendero'?.21:type==='farol'?.32:.4;
  add(root,cyl(height*.031,height*.066,height*.12),iron,0,height*.06);
  add(root,cyl(height*.017,height*.026,height*.69),iron,0,height*.405);
  add(root,cyl(height*.033,height*.035,height*.045),brass,0,height*.745);
  lantern(root,0,height-size*.67,size);
 }
 root.updateMatrixWorld();const bounds=new T.Box3().setFromObject(root);root.scale.setScalar(height/bounds.max.y);
 const scene=new T.Scene();scene.add(root);const bytes=Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true}));
 await writeFile('world/medialuna/'+entry.file,bytes);entry.bytes=bytes.length;entry.sha256=createHash('sha256').update(bytes).digest('hex');
}
await writeFile(file,JSON.stringify(catalog,null,1)+'\n');
