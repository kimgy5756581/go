const poseFrames = new WeakMap();

export function monsterPose(sprite, frame) {
  if (frame === 0) return sprite;
  let cache = poseFrames.get(sprite);
  if (!cache) poseFrames.set(sprite, cache = new Map());
  if (!cache.has(frame)) {
    const canvas = document.createElement('canvas');
    const w = canvas.width = sprite.naturalWidth;
    const h = canvas.height = sprite.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const scaleX = frame === 1 ? 0.985 : 1;
    const scaleY = frame === 1 ? 0.975 : 0.99;
    const x = Math.round((w - w * scaleX) / 2);
    ctx.drawImage(sprite, x, Math.round(h * (1 - scaleY)), Math.round(w * scaleX), Math.round(h * scaleY));
    cache.set(frame, canvas);
  }
  return cache.get(frame);
}

export function idleBossFrame(seconds) {
  // Base �� settle �� breathe �� settle, with the roots anchored.
  return [0, 2, 1, 2][Math.floor(seconds * 3) % 4];
}
