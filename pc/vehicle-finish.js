import * as pc from 'playcanvas';

// Keep the same surface response in the catalog, on the map and along routes.
export function finishVehicleSurface(material) {
  const name = material.name;
  if (name === 'Faros') {
    material.emissive = new pc.Color(1, .95, .84);
    material.emissiveIntensity = 8;
    material.cull = pc.CULLFACE_NONE;
  } else if (/^Cristal/.test(name)) {
    material.blendType = pc.BLEND_NORMAL;
    material.opacity = name === 'Cristal trasero' ? .46 : .26;
    material.depthWrite = false;
    material.cull = pc.CULLFACE_NONE;
    material.twoSidedLighting = true;
    material.opacityFadesSpecular = false;
    material.reflectivity = 1;
    material.clearCoat = .63;
    material.clearCoatGloss = .96;
    material.glossInvert = false;
    material.gloss = .96;
  } else if (name === 'Esmalte') {
    material.clearCoat = .93;
    material.clearCoatGloss = .94;
    material.reflectivity = .88;
  } else if (name === 'Cromo' || name === 'Aluminio') {
    material.reflectivity = .96;
  } else if (name === 'Asiento' || name === 'Caucho') {
    material.reflectivity = .14;
  } else if (!['Moldura', 'Pilotos', 'Ámbar', 'Caja'].includes(name)) {
    return false;
  }
  material.update();
  return true;
}
