// Licensed, rigged character replacements. Existing world IDs, scales and
// locations remain valid; the source models are normalized to one metre.
const groups = {
  farmer: ['sombrero','persona-ranchero','persona-guia','persona-jardinero','persona-albanil','persona-abuelo'],
  man: ['persona','persona-padre','persona-adolescente-chico','persona-mesero','persona-nino','adultoMayor','turista','nino','mesero'],
  woman: ['persona-madre','persona-abuela','persona-agricultora','persona-cocinera','mujer','mujerSombrero','hostes','nina','persona-nina'],
  woman2: ['persona-adolescente-chica','persona-veterinaria'],
  pickup: ['pickup'], suv: ['suv'], sedan: ['sedan'],
};
// Animales de granja generados con tools/fauna. El id es también el nombre del GLB.
// paso: m/s que avanza el clip Walk con 1 m de alto, para que las patas no patinen.
const farm = {
  'oveja': ['Oveja', 'Fauna de rancho', 1.12, 0.995, 'Lana marfil rizada · camina y come'],
  'oveja-cara-negra': ['Oveja cara negra', 'Fauna de rancho', 1.12, 0.995, 'Cara y patas negras · camina y come'],
  'cordero': ['Cordero', 'Fauna de rancho', 0.68, 0.895, 'Cría de lana corta · camina y come'],
  'chivoBarba': ['Chivo con barba', 'Fauna de rancho', 1.35, 0.814, 'Cuernos largos y barba · camina y come'],
  'chiva': ['Chiva', 'Fauna de rancho', 1.3301, 0.881, 'Tipo Boer, orejas caídas · camina y come'],
  'chivo-enano': ['Chivo enano', 'Fauna de rancho', 1.1567, 0.788, 'Pelaje gris agutí · camina y come'],
  'gallina': ['Gallina', 'Aves de corral', 0.7041, 1.161, 'Colorada · camina y come'],
  'gallina-ponedora': ['Gallina ponedora', 'Aves de corral', 0.6619, 1.145, 'Blanca, cresta grande · camina y come'],
  'gallo': ['Gallo', 'Aves de corral', 0.86, 1.089, 'Golilla dorada y cola de hoces · camina y come'],
  'pollito': ['Pollito', 'Aves de corral', 0.2938, 2.233, 'Plumón amarillo · camina y come'],
  'pato': ['Pato', 'Aves de corral', 0.504, 1.168, 'Pato de collar · camina y come'],
  'pata': ['Pata', 'Aves de corral', 0.504, 1.168, 'Parda moteada · camina y come'],
  'patito': ['Patito', 'Aves de corral', 0.257, 2.236, 'Plumón con antifaz · camina y come'],
  'caballo': ['Caballo', 'Fauna de rancho', 2.2116, 0.665, 'Alazán, crin oscura · camina y come'],
  'yegua': ['Yegua', 'Fauna de rancho', 2.2116, 0.665, 'Palomina, crin arena · camina y come'],
  'burrita': ['Burrita mamá', 'Fauna de rancho', 2.1266, 0.569, 'Gris con cruz en el lomo · camina y come'],
  'burrito': ['Burrito hijo', 'Fauna de rancho', 1.5826, 0.496, 'Cría de patas largas · camina y come'],
  'vaca': ['Vaca', 'Fauna de rancho', 1.75, 0.786, 'Roja de cara blanca · camina y come'],
  'perro-ranchero': ['Perro ranchero', 'Fauna de rancho', 0.834, 1.168, 'Café, pecho crema · camina y come'],
  'gavilan': ['Gavilán', 'Aves en vuelo', 0.2249, 18.181, 'Cola rojiza · vuela a 20 m'],
  'gavilan-vuelo': ['Gavilán en vuelo', 'Aves en vuelo', 0.2249, 18.181, 'Cola rojiza · vuela a 20 m'],
  'gorrion-vuelo': ['Gorrión en vuelo', 'Aves en vuelo', 0.1472, 14.589, 'Aleteo rápido · vuela a 20 m'],
  'golondrina-vuelo': ['Golondrina en vuelo', 'Aves en vuelo', 0.1169, 20.975, 'Cola ahorquillada · vuela a 20 m'],
};
// Aves que vuelan: metros sobre el terreno al colocarlas. Su ruta se traza en el
// suelo, pero ellas la recorren a esta altura (o a la que tengan en el mapa).
const flight = { 'gavilan': 20, 'gavilan-vuelo': 20, 'gorrion-vuelo': 20, 'golondrina-vuelo': 20 };
const sharedModel = { 'gavilan-vuelo': 'gavilan' };
// Por debajo de esto un ave en vuelo se considera mal puesta en el suelo.
const LOW_FLIGHT = 3;
export const isFlying = type => type in flight;
export function flightAltitude(record, ground) {
  const height = record.position[1] - ground;
  return height >= LOW_FLIGHT ? height : flight[record.type];
}
export function upgradeCharacterCatalog(catalog) {
  catalog.procedural.pickup ??= {name:'Pickup de rancho',category:'vehicles',layer:'vehiculos',folder:'Vehículos',heightM:1.85};
  catalog.procedural.sedan ??= {name:'Sedán',category:'vehicles',layer:'vehiculos',folder:'Vehículos',heightM:1.55};
  for (const [asset, types] of Object.entries(groups)) for (const type of types) {
    const entry = catalog.procedural[type];
    if (!entry) continue;
    Object.assign(entry, { animated: true, characterAsset: asset, file: `procedural/animated/${asset}.glb`,
      thumbnail: clothing.has(type) ? `./thumbnails/${type}-ropa-1.webp` : `../world/medialuna/procedural/animated/${asset}.webp`, variants: [{node:'variant-0'}], note: ['pickup','suv','sedan'].includes(asset) ? 'Vehículo con ruedas articuladas y acabado PBR' : 'Modelo articulado con animación esquelética' });
  }
  for (const [type, [name, folder, heightM, paso, note]] of Object.entries(farm)) {
    const entry = catalog.procedural[type] ??= { name, category: 'animals', layer: 'fauna', folder, heightM };
    const asset = sharedModel[type] || type;
    Object.assign(entry, { animated: true, characterAsset: asset, paso, heightM, folder, file: `procedural/animated/${asset}.glb`,
      thumbnail: clothing.has(type) ? `./thumbnails/${type}-ropa-1.webp` : `../world/medialuna/procedural/animated/${asset}.webp`, variants: [{node:'variant-0'}], note,
      ...(isFlying(type) && { flying: true, altitude: flight[type] }) });
  }
}
// Prenda superior, pantalón y acento por oficio o integrante de la familia.
const clothing = new Map(Object.entries({
  sombrero: ['#d3bd8e','#464a37','#994932'],
  persona: ['#78988d','#444b52','#cfa569'],
  'persona-abuela': ['#a96872','#584157','#ebbc8c'],
  'persona-abuelo': ['#ac9474','#56493e','#556c71'],
  'persona-adolescente-chica': ['#367b7e','#404c6a','#db8856'],
  'persona-adolescente-chico': ['#b65c41','#374657','#cda053'],
  'persona-agricultora': ['#94a479','#4d5040','#ce7137'],
  'persona-albanil': ['#e18a3c','#4d5360','#ead390'],
  'persona-cocinera': ['#f2e8d2','#794237','#aa4933'],
  'persona-guia': ['#bca370','#4b563a','#9a5039'],
  'persona-jardinero': ['#659064','#394d42','#d1a65b'],
  'persona-madre': ['#51807d','#51404b','#e0ae78'],
  'persona-mesero': ['#f4efe1','#292b31','#8c3929'],
  'persona-nina': ['#df9863','#664e77','#eeca60'],
  'persona-nino': ['#598fa7','#394c5e','#e19640'],
  'persona-padre': ['#919eaa','#4d413a','#b18456'],
  'persona-ranchero': ['#70899e','#3c4655','#b14532'],
  'persona-veterinaria': ['#60a59e','#285353','#deeee6'],
}));
const animations = new WeakMap();
export function mountCharacter(pivot, model, container, record, enabled) {
  if (/^persona|sombrero|^nino$|^nina$|^mujer|mesero|turista|adultoMayor|hostes/.test(record.type)) {
    // A muted ranch palette varies clothing on individual visitors. Skin,
    // hair, eyes and the material textures remain as authored.
    let seed=0;for(const letter of String(record.id || record.type))seed=(seed*31+letter.charCodeAt(0))>>>0;
    const colors=['#657767','#9a7657','#6d8393','#9b8a6f','#754b45','#637158'];
    const palette = clothing.get(record.type);
    const clones=new Map();
    for(const render of model.findComponents('render'))for(const instance of render.meshInstances){
      const original=instance.material;
      if(!/shirt|pants|lightblue|orange|limegreen|red|white|grey/i.test(original.name||''))continue;
      if (!clones.has(original)) {
        const material = original.clone();
        const slot = /pants|grey/i.test(original.name) ? 1 :
          /orange|limegreen/i.test(original.name) || (groups.farmer.includes(record.type) && /red/i.test(original.name)) ? 2 : 0;
        material.diffuse.fromString(palette ? palette[slot] : colors[(seed + clones.size * 3) % colors.length]);
        material.update();
        clones.set(original, material);
      }
      instance.material=clones.get(original);
    }
    pivot.once('destroy',()=>{for(const material of clones.values())material.destroy();});
  }
  const clips = new Map((container.animations || []).map(asset => [asset.resource.name, asset.resource]));
  if (!clips.size) return;
  model.addComponent('anim', { activate: true, playing: enabled });
  const findClip = (name,pattern) => clips.get(name) || [...clips].find(([key])=>pattern.test(key))?.[1];
  const idle = findClip('Idle', /idle|stand|reposo/i) || clips.values().next().value;
  const walk = findClip('Walk', /walk|camina|trot/i) || findClip('Run',/run|gallop|corre/i) || idle;
  const seated = /^(?:persona-sentada|grupo)-/.test(record.type);
  const child = !seated && /(?:nino|nina)$/.test(record.type);
  const states = { idle, walk, jump: findClip('Jump',/jump|salto/i), wave: findClip('Wave',/wave|salud/i) };
  const restPosition=model.getLocalPosition().clone();
  let state = '';
  const choose = (next, rate = 1, play = true) => {
    const track = states[next] || idle;
    if (state !== next) {
      model.anim.assignAnimation('Motion', track, undefined, 1, true);
      model.anim.baseLayer.play('Motion');
      state = next;
    }
    model.anim.speed = rate;
    model.anim.playing = play;
  };
  choose('idle');
  const paso = farm[record.type]?.[3] * farm[record.type]?.[2] * pivot.getLocalScale().y;
  // Cada animal de la parvada, y cada persona sentada, empieza en otro momento del reposo.
  let seed = 0; for (const letter of String(record.id || '')) seed = (seed * 31 + letter.charCodeAt(0)) >>> 0;
  if ((paso || seated) && record.id && enabled) model.anim.baseLayer.activeStateCurrentTime = seed % 1000 / 1000 * idle.duration;
  if(!enabled){ model.anim.update(.08); model.anim.playing=false; }
  animations.set(pivot, { choose, child, states, model, restPosition, paso, flying: isFlying(record.type), get state() { return state; } });
}
export function characterMotion(entity, moving, speed = 1, elapsed = 0) {
  const anim = animations.get(entity);
  if (!anim) return false;
  const phase=elapsed%16;
  const jump = anim.child && elapsed > 6 && phase > 13 && phase < 14.3;
  anim.choose(jump ? (anim.states.jump ? 'jump' : anim.states.wave ? 'wave' : 'idle') : moving ? 'walk' : 'idle', !moving ? 1 : anim.flying ? Math.max(.8, Math.min(1.35, Math.sqrt(speed / 8))) : anim.paso ? Math.max(.4, Math.min(2.4, speed / anim.paso)) : Math.max(.55, Math.min(1.8, speed / 1.25)));
  if(jump&&!anim.states.jump){const p=anim.restPosition.clone();p.y+=Math.sin((phase-13)/1.3*Math.PI)*.18;anim.model.setLocalPosition(p);}else if(anim.child)anim.model.setLocalPosition(anim.restPosition);
  return true;
}
