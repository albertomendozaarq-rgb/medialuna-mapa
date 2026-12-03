export function moduleUrl(type, entry, modbase) {
  return modbase ? modbase + type.slice(4) + '.glb' : entry.server;
}

export function thumbnailFile(type, entry) {
  return entry.sha256 ? `${encodeURIComponent(type.replace(':', '-'))}-${entry.sha256.slice(0, 12)}.webp` : null;
}
