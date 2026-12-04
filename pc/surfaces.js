const originals = new WeakMap();

export function namedSurfaces(entity) {
  return entity?.findComponents('render').flatMap(render => render.meshInstances.map((mesh, index) => ({
    mesh, name: `${render.entity.name || 'Malla'} · ${mesh.material.name || 'superficie'} ${index + 1}`,
  }))) || [];
}

export function applySurfaces(entity, overrides = {}, textureFor) {
  let baseline = originals.get(entity);
  if (!baseline && !Object.keys(overrides).length) return;
  if (!baseline) {
    baseline = namedSurfaces(entity).map(({ mesh }) => ({ mesh, original: mesh.material, custom: null }));
    originals.set(entity, baseline);
    entity.once('destroy', () => {
      for (const item of baseline) item.custom?.destroy();
    });
  }
  baseline.forEach((item, index) => {
    const override = overrides[index];
    if (item.custom) {
      item.mesh.material = item.original;
      item.custom.destroy();
      item.custom = null;
    }
    if (!override) return;
    const material = item.original.clone();
    if (Number.isInteger(override.texture) && textureFor) textureFor(override.texture)?.then(texture => {
      if (item.custom !== material) return;
      material.diffuseMap = texture;
      material.update();
    }).catch(error => console.warn('Textura de superficie:', error));
    if (/^#[0-9a-f]{6}$/i.test(override.color)) material.diffuse.fromString(override.color);
    if (Number.isFinite(override.roughness)) {
      material.gloss = 1 - Math.max(0, Math.min(1, override.roughness));
      material.glossInvert = false;
    }
    if (Number.isFinite(override.reflectance)) {
      material.reflectivity = Math.max(0, Math.min(1, override.reflectance));
      material.specularityFactor = material.reflectivity;
    }
    if (Number.isFinite(override.metalness)) {
      material.useMetalness = true;
      material.metalness = Math.max(0, Math.min(1, override.metalness));
    }
    if (Number.isFinite(override.uvScale) && override.uvScale > 0) {
      for (const map of ['diffuse', 'normal', 'gloss', 'metalness', 'ao']) {
        const original = item.original[map + 'MapTiling'];
        if (original) material[map + 'MapTiling'].set(original.x * override.uvScale, original.y * override.uvScale);
      }
    }
    material.update();
    item.custom = material;
    item.mesh.material = material;
  });
}
