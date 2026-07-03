const towerImages = import.meta.glob('/src/images/towers/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

const dirs8 = ['u', 'ur', 'r', 'dr', 'd', 'dl', 'l', 'ul'];
const towerTypes = ['laser', 'cannon', 'sniper', 'pulse', 'missile'];

export const towerSprites = {};
export const towerIcons = {};

towerTypes.forEach(type => {
  const spriteMap = {};
  dirs8.forEach(dir => {
    const url = towerImages[`/src/images/towers/${type}-${dir}.png`];
    if (url) {
      const img = new Image();
      img.src = url;
      spriteMap[dir] = img;
    }
  });
  towerSprites[type] = spriteMap;

  const iconUrl = towerImages[`/src/images/towers/${type}-icon.png`];
  towerIcons[type] = iconUrl || null;
});

export function dirForAngle(angle) {
  let a = angle % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return dirs8[Math.round(a / (Math.PI / 4)) % 8];
}

const alienImages = import.meta.glob('/src/images/aliens/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

const dirs4 = ['r', 'd', 'l', 'u'];
const alienTypes = ['ant', 'boar', 'bull', 'rhino'];

export const enemySprites = {};
export const enemyIcons = {};

alienTypes.forEach(type => {
  const spriteMap = {};
  dirs4.forEach(dir => {
    const url = alienImages[`/src/images/aliens/${type}-${dir}.png`];
    if (url) {
      const img = new Image();
      img.src = url;
      spriteMap[dir] = img;
    }
  });
  enemySprites[type] = spriteMap;

  const iconUrl = alienImages[`/src/images/aliens/${type}-icon.png`];
  enemyIcons[type] = iconUrl || null;
});

const mapUrls = import.meta.glob('/src/images/maps/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const stageMapSrc = mapUrls['/src/images/maps/stage1.png'] || null;

export function dirForAngle4(angle) {
  let a = angle % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  const idx = Math.round(a / (Math.PI / 2)) % 4;
  return dirs4[idx];
}
