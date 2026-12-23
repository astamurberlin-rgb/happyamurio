import {readFile} from 'node:fs/promises';

// Keep existing cache keys when a new catalog reuses an immutable image.
// 23.12.2026: v6 — те же рисунки v2, v4 и v5, пересжатые в WebP с потерями (качество 90, 192 × 192): вдвое легче.
// Исходники без потерь остаются в v2, v4 и v5. options.json — значки ручного выбора, catalog.json — рисунки карточек.
export const SPORT_ICON_VERSION = 'v6';
async function readIcons(version, name = 'catalog.json') {
  const directory = 'sport-icons/' + version + '/';
  const file = new URL('../../../assets/' + directory + name, import.meta.url);
  const items = JSON.parse(await readFile(file, 'utf8'));
  return items.map(({version: imageVersion = version, ...item}) => ({
    ...item, src: 'sport-icons/' + imageVersion + '/' + item.src
  }));
}

export async function loadSportIcons(seed, assetBase) {
  const [options, pictures] = await Promise.all([readIcons(SPORT_ICON_VERSION, 'options.json'), readIcons(SPORT_ICON_VERSION)]);
  const known = new Set([...seed.exercises, ...seed.activities].map(item => item.id));
  if (known.size !== seed.exercises.length + seed.activities.length) throw Error('Duplicate Sport ID in seed');
  const used = new Set();
  for (const {src, cards} of pictures) {
    if (!Array.isArray(cards) || !cards.length) throw Error('Unassigned Sport image: ' + src);
    for (const id of cards) {
      if (!known.has(id) || used.has(id)) throw Error('Unknown or duplicate Sport card: ' + id);
      used.add(id);
    }
  }
  for (const id of known) if (!used.has(id)) throw Error('Missing Sport card image: ' + id);
  return [...options, ...pictures].map(item => ({...item, src: assetBase + item.src}));
}
