import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

globalThis.FileReader=class { async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();} };
function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
const material=new THREE.MeshStandardMaterial({name:'Hojas de agave · cera y fibras',vertexColors:true,roughness:.72,metalness:0,side:THREE.DoubleSide});
function leafGeometry(length,width,bend,random,blue){
  const positions=[],uv=[],colors=[],indices=[],long=18,across=4;
  const base=new THREE.Color(blue?'#62949a':'#819c85'),tip=new THREE.Color(blue?'#315b65':'#435e44'),edge=new THREE.Color('#b7c29d');
  for(let i=0;i<=long;i++){
    const t=i/long,spread=width*Math.pow(Math.sin(Math.PI*(.05+t*.95)),.7)*(1-.46*t);
    const along=length*(.12*t+bend*t*t),height=length*(.14+Math.sin(t*Math.PI*.66)*(.76-bend*.32));
    for(let j=0;j<=across;j++){
      const v=j/across*2-1, ridge=(1-Math.abs(v))*spread*.20, twist=t*t*.18;
      const serration= Math.abs(v)>.98 ? (i%2===0?spread*.05:-spread*.035)*(t>.08&&t<.93?1:0):0;
      positions.push(along+ridge, height+Math.abs(v)*spread*.10+twist*v, v*(spread+serration));uv.push(j/across,t);
      const c=base.clone().lerp(tip,t*.55).lerp(edge,Math.pow(Math.abs(v),14)*.42);
      c.multiplyScalar(.88+.14*random()+.12*Math.sin(t*33+v*8));colors.push(c.r,c.g,c.b);
      if(i<long&&j<across){const k=i*(across+1)+j;indices.push(k,k+across+1,k+1,k+1,k+across+1,k+across+2);}
    }
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
function variant(seed,blue,height){
  const random=rng(seed),group=new THREE.Group();
  for(let ring=0;ring<3;ring++){
    const count=[13,12,10][ring], geometries=[];const pivot=new THREE.Group();pivot.name=`wind-flex-${ring}`;group.add(pivot);
    for(let i=0;i<count;i++){
      const length=height*(1.02+ring*.10)*(.86+.22*random());const leaf=new THREE.Mesh(leafGeometry(length,length*(.095-ring*.015),.82-ring*.32,random,blue),material);
      leaf.rotation.y=(i/count)*Math.PI*2+ring*.39+random()*.18;leaf.updateMatrix();geometries.push(leaf.geometry.applyMatrix4(leaf.matrix));
    }
    const mesh=new THREE.Mesh(mergeGeometries(geometries),material);mesh.name=`hojas-${ring}`;pivot.add(mesh);
  }
  group.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(group),scale=height/(bounds.max.y-bounds.min.y);group.scale.setScalar(scale);group.position.y=-bounds.min.y*scale;return group;
}
const file='world/medialuna/catalog-rancho.json',catalog=JSON.parse(await readFile(file,'utf8'));
for(const type of ['maguey','maguey-azul']){
  const entry=catalog.procedural[type],root=new THREE.Scene();
  for(let i=0;i<entry.variants.length;i++){const v=variant(entry.variants[i].seed??(120+i),type.endsWith('azul'),entry.heightM);v.name=`variant-${i}`;root.add(v);}
  const buffer=Buffer.from(await new GLTFExporter().parseAsync(root,{binary:true}));
  const path=`procedural/rancho/${type}.glb`;await writeFile('world/medialuna/'+path,buffer);
  Object.assign(entry,{file:path,bytes:buffer.length,sha256:createHash('sha256').update(buffer).digest('hex'),note:'Hojas curvas, nervaduras y bordes serrados · flexión con el viento'});
}
await writeFile(file,JSON.stringify(catalog,null,2)+'\n');
