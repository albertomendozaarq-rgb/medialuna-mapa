// Licensed, rigged character replacements. Existing world IDs, scales and
// locations remain valid; the source models are normalized to one metre.
const groups = {
  farmer: ['sombrero','persona-ranchero','persona-guia','persona-jardinero','persona-albanil','persona-abuelo'],
  man: ['persona','persona-padre','persona-adolescente-chico','persona-mesero','persona-nino','adultoMayor','turista','nino','mesero'],
  woman: ['persona-madre','persona-abuela','persona-agricultora','persona-cocinera','mujer','mujerSombrero','hostes','nina','persona-nina'],
  woman2: ['persona-adolescente-chica','persona-veterinaria'],
  pickup: ['pickup'], suv: ['suv'], sedan: ['sedan'],
  horse: ['caballo'], mare: ['yegua'], donkey: ['burrita','burrito'], cow: ['vaca'], sheep: ['oveja'], chicken: ['gallina','gallo','pollito'],
};
export function upgradeCharacterCatalog(catalog) {
  catalog.procedural.pickup ??= {name:'Pickup de rancho',category:'vehicles',layer:'vehiculos',folder:'Vehículos',heightM:1.85};
  catalog.procedural.sedan ??= {name:'Sedán',category:'vehicles',layer:'vehiculos',folder:'Vehículos',heightM:1.55};
  for (const [asset, types] of Object.entries(groups)) for (const type of types) {
    const entry = catalog.procedural[type];
    if (!entry) continue;
    Object.assign(entry, { animated: true, characterAsset: asset, file: `procedural/animated/${asset}.glb`,
      thumbnail: `../world/medialuna/procedural/animated/${asset}.webp`, variants: [{node:'variant-0'}], note: ['pickup','suv','sedan'].includes(asset) ? 'Vehículo con ruedas articuladas y acabado PBR' : 'Modelo articulado con animación esquelética' });
  }
}
const animations = new WeakMap();
export function mountCharacter(pivot, model, container, record, enabled) {
  if (/^persona|sombrero|^nino$|^nina$|^mujer|mesero|turista|adultoMayor|hostes/.test(record.type)) {
    // A muted ranch palette varies clothing on individual visitors. Skin,
    // hair, eyes and the material textures remain as authored.
    let seed=0;for(const letter of String(record.id || record.type))seed=(seed*31+letter.charCodeAt(0))>>>0;
    const colors=['#657767','#9a7657','#6d8393','#9b8a6f','#754b45','#637158'];
    const clones=new Map();
    for(const render of model.findComponents('render'))for(const instance of render.meshInstances){
      const original=instance.material;
      if(!/shirt|pants|lightblue|orange|limegreen|red|white|grey/i.test(original.name||''))continue;
      if(!clones.has(original)){const material=original.clone();material.diffuse.fromString(colors[(seed+clones.size*3)%colors.length]);material.update();clones.set(original,material);}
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
  const child = /(?:nino|nina)$/.test(record.type);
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
  if(!enabled){ model.anim.update(.08); model.anim.playing=false; }
  animations.set(pivot, { choose, child, states, model, restPosition, get state() { return state; } });
}
export function characterMotion(entity, moving, speed = 1, elapsed = 0) {
  const anim = animations.get(entity);
  if (!anim) return false;
  const phase=elapsed%16;
  const jump = anim.child && elapsed > 6 && phase > 13 && phase < 14.3;
  anim.choose(jump ? (anim.states.jump ? 'jump' : anim.states.wave ? 'wave' : 'idle') : moving ? 'walk' : 'idle', moving ? Math.max(.55, Math.min(1.8, speed / 1.25)) : 1);
  if(jump&&!anim.states.jump){const p=anim.restPosition.clone();p.y+=Math.sin((phase-13)/1.3*Math.PI)*.18;anim.model.setLocalPosition(p);}else if(anim.child)anim.model.setLocalPosition(anim.restPosition);
  return true;
}
