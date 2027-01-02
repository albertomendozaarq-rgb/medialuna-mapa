import { finishVehicleSurface } from './vehicle-finish.js?v=20270101-8';
import * as pc from 'playcanvas';
import { finishFlora, isFloraMaterial } from './flora.js?v=20270101-2';
import { applyRelief, enhanceExistingTexture, stoneTexture, woodTexture } from './relief-textures.js?v=20261230-6';

const woodTypes = new Set(['ruedaCarreta', 'barril', 'cerca', 'cercaPalos', 'cerca-madera-rustica-3m', 'cerca-palos-rusticos-3m']);
const rocks = new Set(['piedraS','piedraM','piedraL']);
const projected = new WeakMap();

export function normalizedStream(mesh, semantic, values) {
  const element = mesh.vertexBuffer.format.elements.find(item => item.name === semantic);
  if (!element?.normalize) return;
  const limits = new Map([[pc.TYPE_INT8, 127], [pc.TYPE_UINT8, 255],
    [pc.TYPE_INT16, 32767], [pc.TYPE_UINT16, 65535]]);
  const maximum = limits.get(element.dataType);
  if (maximum) for (let i = 0; i < values.length; i++) values[i] = Math.max(-1, values[i] / maximum);
}

// Legacy rigid props may have only positions and normals. Give each mesh a
// reusable local UV projection while preserving the original geometry.
export function withSurfaceUV(mesh, device) {
  if (mesh.vertexBuffer.format.elements.some(element => element.name === 'TEXCOORD0')) return mesh;
  if (mesh.skin || mesh.morph) return null;
  if (projected.has(mesh)) return projected.get(mesh);
  const positions = [], normals = [], indices = [], colors = [];
  if (!mesh.getPositions(positions) || !mesh.getNormals(normals)) return null;
  normalizedStream(mesh, 'POSITION', positions);
  normalizedStream(mesh, 'NORMAL', normals);
  mesh.getIndices(indices);
  const uv = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    const nx = Math.abs(normals[i]), ny = Math.abs(normals[i + 1]), nz = Math.abs(normals[i + 2]);
    if (ny > nx && ny > nz) uv.push(x, z);
    else uv.push(nx > nz ? z : x, y);
  }
  const result = new pc.Mesh(device);
  result.setPositions(positions); result.setNormals(normals); result.setUvs(0, uv);
  if (mesh.vertexBuffer.format.elements.some(element => element.name === 'COLOR') && mesh.getColors(colors)) {
    normalizedStream(mesh, 'COLOR', colors);
    result.setColors(colors);
  }
  if (indices.length) result.setIndices(indices);
  result.update(pc.PRIMITIVE_TRIANGLES);
  projected.set(mesh, result);
  return result;
}

export async function finishRanchModel(root, type, device, textureFor, category) {
  const visited = new Set();
  for (const render of root.findComponents('render')) for (const instance of render.meshInstances) {
    const material = instance.material;
    if (isFloraMaterial(material)) {
      if (!visited.has(material)) finishFlora(material, type, device);
      visited.add(material);
      continue;
    }
    const name = material.name || '';
    const color = material.diffuse;
    const vehicle = category === 'vehicles';
    if (vehicle && !type.startsWith('mod:') && (visited.has(material) || finishVehicleSurface(material))) {
      visited.add(material);
      continue;
    }
    const animal = category === 'animals';
    const building = category === 'buildings' || /casa|taller|caballeriza|barda|arco|banos/i.test(type);
    const person = category === 'people' || category === 'life';
    const water = (category === 'water' || /estanque|bebedero|arroyo|pond/i.test(type)) && (material.opacity < .95 || /water|agua/i.test(name));
    const foliage = category === 'vegetation' && (/hojas|leaf|crown|flex/i.test(name+' '+render.entity.name) || material.diffuseVertexColor);
    if(foliage && !/hojas|leaf|crown|flex/i.test(render.entity.name))render.entity.name='hojas';
    const agave = /maguey|agave/.test(type) && foliage;
    // Named materials on imported models take precedence over inferred
    // colours. Preserve their supplied albedo maps and use surface detail.
    const glass = /glass|window|vidrio|cristal|windshield/i.test(name) || (vehicle && color.b > color.r * 1.25 && color.g > color.r * 1.3 && color.r < .22);
    const rubber = /rubber|tire|tyre|llanta/i.test(name) || (vehicle && Math.max(color.r,color.g,color.b)<.11 && !glass);
    const photoDetail = /rust|oxide|oxido|hierro|acero|metal/i.test(name) && !/chrome|cromado/i.test(name) ? 'metal-desgastado' : /estuco|plaster|painted.wall|pintura/i.test(name) ? 'pintura-descamada' : person ? (/skin|piel/i.test(name) ? 'cuero-natural' : /eye|hair|eyebrow/i.test(name) ? null : 'tejido-denim') : animal && !/eye|hoof|muzzle|horn/i.test(name) ? 'cuero-natural' : category === 'vegetation' && !foliage && /trunk|bark|tronco|madera/i.test(name+' '+render.entity.name) ? 'corteza-real' : null;
    const isMetal = /metal|hierro|acero|chrome|cromado/i.test(name);
    const namedWood = /madera|wood|bark|tronco/i.test(name);
    const namedStone = name === 'piedra';
    const brown = material.diffuse.r > material.diffuse.b * 1.18 && material.diffuse.g > material.diffuse.b * 1.06;
    const wood = namedWood || (woodTypes.has(type) && !isMetal && brown);
    if (!type.startsWith('mod:') && (wood || namedStone)) {
      const mesh = withSurfaceUV(instance.mesh, device);
      if (!mesh) continue;
      instance.mesh = mesh;
      if (visited.has(material)) continue;
      try {
        const maps = await textureFor(wood ? woodTexture : stoneTexture);
        if (!maps) continue;
        material.diffuse.set(wood ? .87 : 1, wood ? .72 : 1, wood ? .54 : 1);
        material.useMetalness = true; material.metalness = 0; material.metalnessMap = null;
        applyRelief(material, maps, { uvScale: wood ? 2 : 1.4, bump: wood ? 1.15 : 1.3, relief: wood ? .035 : .065 });
      } catch (error) { console.warn('Acabado de rancho:', error); }
    } else if (!visited.has(material)) {
      for (const map of ['diffuseMap','normalMap','glossMap','aoMap']) {
        if (material[map]) material[map].anisotropy = Math.min(16, device.maxAnisotropy || 1);
      }
      if (category === 'vegetation') {
        material.useMetalness = true; material.metalness = 0;
        material.glossMap = null; material.glossInvert = false; material.gloss = .22;
        material.update();
      }
      if (rocks.has(type) || /piedra|barro|ladrillo/i.test(name)) {
        enhanceExistingTexture(device, material, 1.1, .045);
      }
    }
    if (!visited.has(material)) {
      if (water) { const uvMesh=withSurfaceUV(instance.mesh,device); if(uvMesh)instance.mesh=uvMesh; finishWater(material,device); }
      else if (glass) {
        material.useMetalness=true;material.metalness=0;material.gloss=.96;material.glossInvert=false;
        material.reflectivity=.82;material.specularityFactor=.9;material.opacity=category==='lighting'?.34:.72;material.blendType=pc.BLEND_NORMAL;material.depthWrite=false;
      } else if (vehicle) {
        material.useMetalness=true;material.metalness=rubber?0:isMetal?.95:.45;
        material.gloss=rubber?.13:isMetal?.83:.84;material.glossInvert=false;
        material.reflectivity=rubber?.12:.8;material.specularityFactor=rubber?.25:.9;
        if (!rubber && !isMetal) { material.clearCoat=.7; material.clearCoatGloss=.92; }
      } else if (isMetal || category==='lighting' && Math.max(color.r,color.g,color.b)<.28) {
        material.useMetalness=true;material.metalness=.72;material.gloss=.65;material.glossInvert=false;material.reflectivity=.75;
      } else if (person || animal) {
        material.useMetalness=true;material.metalness=0;material.gloss=/eye|loza|vaso/i.test(name)?.8:.22;material.glossInvert=false;material.reflectivity=.25;
      }
      // Add mineral texture and imperfections to legacy untextured exterior
      // surfaces while keeping the original ranch colours.
      if(building && !material.diffuseMap && !glass && !isMetal && !instance.mesh.skin) {
        const wall=color.r>.32 && color.g>.23 && color.b>.12;
        const roof=color.r>.16 && color.r>color.g*2.1;
        const preset=wall?'pintura-descamada':roof?'teja':null;
        if(preset){
          const mesh=withSurfaceUV(instance.mesh,device);
          if(mesh){instance.mesh=mesh;try{const maps=await textureFor(preset);if(maps){
            applyRelief(material,maps,{uvScale:wall?.7:1.2,bump:wall?.85:.7,relief:wall?.025:.035,roughness:.88});
            material.useMetalness=true;material.metalness=0;material.reflectivity=.16;
          }}catch(error){console.warn('Acabado arquitectónico:',error);}}
        }
      }
      if (photoDetail && !material.normalMap && instance.mesh.vertexBuffer.format.elements.some(element=>element.name==='TEXCOORD0')) {
        try {
          const maps=await textureFor(photoDetail);
          if(maps){
            material.normalMap=maps.normal;material.normalMapTiling.set(person?4:3,person?4:3);material.bumpiness=person?.22:.32;
            if(maps.arm){material.aoMap=maps.arm;material.aoMapChannel='r';material.aoMapTiling.set(3,3);material.glossMap=maps.arm;material.glossMapChannel='g';material.glossMapTiling.set(3,3);material.glossInvert=true;material.gloss=.88;}
          }
        } catch(error){console.warn('Detalle de material:',error);}
      }
      if(animal && /main|hair|fur|coat/i.test(name) && instance.mesh.vertexBuffer.format.elements.some(element=>element.name==='TEXCOORD0')){
        const coat=coatDetail(device);material.diffuseMap=coat.color;material.normalMap=coat.normal;material.normalMapTiling.set(4,4);material.diffuseMapTiling.set(4,4);material.bumpiness=.19;material.gloss=.22;material.glossMap=null;material.glossInvert=false;
      }
      if(foliage){material.gloss=.35;material.glossInvert=false;material.reflectivity=.22;if(!name||name==='Untitled')material.name='Follaje';}
      if(agave){
        const maps=agaveDetail(device);material.normalMap=maps.normal;material.diffuseMap=maps.color;
        material.diffuse.set(1,1,1);material.diffuseVertexColor=true;material.bumpiness=.8;
        material.gloss=.27;material.reflectivity=.28;
      } else if(category==='vegetation' && !foliage && material.diffuseMap) { enhanceExistingTexture(device,material,.8,.018);if(!name||name==='Untitled')material.name='Corteza y tronco'; }
      material.update();
    }
    visited.add(material);
  }
}

// Animated water is a standard PBR surface with a tileable wave normal.
const waterByDevice = new WeakMap();
function waterState(device) {
  if (waterByDevice.has(device)) return waterByDevice.get(device);
  const size = 128, bytes = new Uint8Array(size * size * 4);
  const height = (x,z) => Math.sin(x*6.283*3/size+Math.sin(z*6.283*2/size))*.45 + Math.sin((x+z)*6.283*7/size)*.17 + Math.sin((x-z)*6.283*11/size)*.08;
  for(let z=0;z<size;z++) for(let x=0;x<size;x++) {
    const dx=(height(x-1,z)-height(x+1,z))*1.8, dz=(height(x,z-1)-height(x,z+1))*1.8;
    const n=Math.hypot(dx,dz,1), i=(z*size+x)*4;
    bytes.set([128+127*dx/n,128+127*dz/n,128+127/n,255],i);
  }
  const texture=new pc.Texture(device,{width:size,height:size,format:pc.PIXELFORMAT_RGBA8,levels:[bytes],mipmaps:true,addressU:pc.ADDRESS_REPEAT,addressV:pc.ADDRESS_REPEAT,minFilter:pc.FILTER_LINEAR_MIPMAP_LINEAR,magFilter:pc.FILTER_LINEAR});
  const state={texture,materials:new Set()};waterByDevice.set(device,state);return state;
}
export function animateRanchWater(app, requestFrame) {
  let time=0,frame=0;
  app.on('update',dt=>{
    const state=waterByDevice.get(app.graphicsDevice);
    if(!state?.materials.size||document.hidden||app.ambientPaused)return;
    time+=dt;frame+=dt;if(frame<.05)return;frame=0;
    for(const material of state.materials){material.normalMapOffset.set(time*.027%1,time*.013%1);material.update();}
    requestFrame?.();
  });
}
function finishWater(material,device) {
  const state=waterState(device);state.materials.add(material);
  material.diffuse.set(.13,.28,.25);material.normalMap=state.texture;material.normalMapTiling.set(3,3);
  material.bumpiness=.65;material.gloss=.88;material.glossInvert=false;material.useMetalness=true;material.metalness=0;
  material.reflectivity=.8;material.specularityFactor=.8;material.opacity=.82;material.blendType=pc.BLEND_NORMAL;
  material.depthWrite=false;material.update();
}

const agaveMaps=new WeakMap();
function agaveDetail(device){
  if(agaveMaps.has(device))return agaveMaps.get(device);
  const size=128, color=new Uint8Array(size*size*4), normal=new Uint8Array(color.length);
  const height=(x,y)=>.5*Math.cos(x*.22)+.12*Math.sin(x*1.43+y*.07)+.09*Math.sin(x*2.3+y*.31);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/(size-1),v=y/(size-1),h=height(x,y),dry=Math.pow(Math.abs(u-.5)*2,12)*.16+Math.pow(v,12)*.17;
    const tone=Math.max(90,Math.min(255,225+h*23-dry*95));const i=(y*size+x)*4;
    color.set([tone,Math.max(0,tone-dry*15),Math.max(0,tone-dry*40),255],i);
    const dx=(height(x-1,y)-height(x+1,y))*.65,dy=(height(x,y-1)-height(x,y+1))*.65,n=Math.hypot(dx,dy,1);
    normal.set([128+127*dx/n,128+127*dy/n,128+127/n,255],i);
  }
  const make=(bytes,format)=>new pc.Texture(device,{width:size,height:size,format,levels:[bytes],mipmaps:true,addressU:pc.ADDRESS_CLAMP_TO_EDGE,addressV:pc.ADDRESS_CLAMP_TO_EDGE,minFilter:pc.FILTER_LINEAR_MIPMAP_LINEAR,magFilter:pc.FILTER_LINEAR});
  const maps={color:make(color,pc.PIXELFORMAT_SRGBA8),normal:make(normal,pc.PIXELFORMAT_RGBA8)};agaveMaps.set(device,maps);return maps;
}

const animalCoats=new WeakMap();
function coatDetail(device){
  if(animalCoats.has(device))return animalCoats.get(device);
  const size=128,color=new Uint8Array(size*size*4),normal=new Uint8Array(color.length);
  const tau=Math.PI*2;
  const height=(x,y)=>Math.sin(tau*x*17/size+Math.sin(tau*y*2/size)*.8)*.34+Math.sin(tau*x*29/size+Math.sin(tau*y*5/size))*.13+Math.sin(tau*(x*7+y*3)/size)*.14;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const h=height(x,y),i=(y*size+x)*4,tone=235+h*27;
    color.set([tone,tone,tone,255],i);
    const dx=(height(x-1,y)-height(x+1,y))*.42,dy=(height(x,y-1)-height(x,y+1))*.42,n=Math.hypot(dx,dy,1);
    normal.set([128+127*dx/n,128+127*dy/n,128+127/n,255],i);
  }
  const make=(bytes,format)=>new pc.Texture(device,{width:size,height:size,format,levels:[bytes],mipmaps:true,addressU:pc.ADDRESS_REPEAT,addressV:pc.ADDRESS_REPEAT,minFilter:pc.FILTER_LINEAR_MIPMAP_LINEAR,magFilter:pc.FILTER_LINEAR});
  const result={color:make(color,pc.PIXELFORMAT_SRGBA8),normal:make(normal,pc.PIXELFORMAT_RGBA8)};animalCoats.set(device,result);return result;
}
