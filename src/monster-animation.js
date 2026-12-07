const poseFrames = new WeakMap();
const POSES = {
  1: { scaleX: 0.985, scaleY: 0.975 },
  2: { scaleX: 1, scaleY: 0.99 },
  castWindup: { scaleX: 0.94, scaleY: 0.91 },
  castRelease: { scaleX: 0.99, scaleY: 0.99, lift: 0.055 },
};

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
    const { scaleX, scaleY, lift = 0 } = POSES[frame];
    const x = Math.round((w - w * scaleX) / 2);
    const y = Math.round(h * (1 - scaleY)) - Math.round(h * lift);
    ctx.drawImage(sprite, x, y, Math.round(w * scaleX), Math.round(h * scaleY));
    cache.set(frame, canvas);
  }
  return cache.get(frame);
}

export function idleBossFrame(seconds) {
  // Base ?? settle ?? breathe ?? settle, with the roots anchored.
  return [0, 2, 1, 2][Math.floor(seconds * 3) % 4];
}
