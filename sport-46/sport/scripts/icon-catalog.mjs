import {readFile} from 'node:fs/promises';

// v2 stays at its existing cache keys. v4 maps every built-in exercise and activity to its picture.
async function readIcons(version) {
  const directory = 'sport-icons/' + version + '/';
  const file = new URL('../../../assets/' + directory + 'catalog.json', import.meta.url);
  const items = JSON.parse(await readFile(file, 'utf8'));
  return items.map(item => ({...item, src: directory + item.src}));
}

export async function loadSportIcons(seed, assetBase) {
  const [options, pictures] = await Promise.all([readIcons('v2'), readIcons('v4')]);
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
