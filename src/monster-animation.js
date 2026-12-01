const poseFrames = new WeakMap();

export function monsterPose(sprite, kind, frame) {
  if (frame === 0) return sprite;
  let cache = poseFrames.get(sprite);
  if (!cache) poseFrames.set(sprite, cache = new Map());
  const key = kind + frame;
  if (!cache.has(key)) {
    const canvas = document.createElement('canvas');
    const w = canvas.width = sprite.naturalWidth;
    const h = canvas.height = sprite.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const scaleX = kind === 'cast' ? (frame === 1 ? 0.94 : 0.99) : (frame === 1 ? 0.985 : 1);
    const scaleY = kind === 'cast' ? (frame === 1 ? 0.91 : 0.99) : (frame === 1 ? 0.975 : 0.99);
    const x = Math.round((w - w * scaleX) / 2);
    const lift = kind === 'cast' && frame === 2 ? Math.round(h * 0.055) : 0;
    ctx.drawImage(sprite, x, Math.round(h * (1 - scaleY)) - lift, Math.round(w * scaleX), Math.round(h * scaleY));
    cache.set(key, canvas);
  }
  return cache.get(key);
}

export function idleBossFrame(seconds) {
  // Base → settle → breathe → settle, with the roots anchored.
  return [0, 2, 1, 2][Math.floor(seconds * 3) % 4];
}
