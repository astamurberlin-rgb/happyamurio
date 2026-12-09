import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { gunzipSync } from 'node:zlib';

const app = new URL('../', import.meta.url);
const repo = new URL('../', app);
const ref = process.env.HAPPY_LIBRARIES_REF || 'origin/meal-libraries';
const show = path => execFileSync('git', ['show', ref + ':' + path], {cwd: repo, maxBuffer: 64 * 1024 * 1024});
const manifest = JSON.parse(show('manifest.json'));
const legacy = JSON.parse(gunzipSync(show('data/' + manifest.libraries.usda.url.split('/data/')[1])));
const entry = manifest.libraries.usdaf;
const raw = entry && gunzipSync(show('data/' + entry.url.split('/data/')[1]));
const foundation = raw && JSON.parse(raw);
const client = vm.createContext({console, Intl});
client.window = client;
client.globalThis = client;
for (const file of ['shared/meal-products-model.js', 'report.js', 'substances.js', 'usda-measures.js', 'usda.js', 'sources.js']) {
    vm.runInContext(await readFile(new URL(file, app), 'utf8'), client, {filename: file});
}
const { MealUSDA: U, MealProducts: P, MealUSDAMeasures: M, HappySubstances: N } = client;

// Exercise the app's actual search list rebuild, with an empty profile and only USDA loaded.
const html = await readFile(new URL('index.html', app), 'utf8');
const rebuild = html.slice(html.indexOf('function rebuildLib(){'), html.indexOf('function newFood('));
Object.assign(client, {
    DB: {}, BASE: [], BLS_TMP: {}, FOODS: {}, LIST: [], WORDS: [],
    freshCatalogNames() {}, porFix() {},
    MealCatalog: {append: (...args) => U.append(...args), renderSettings() {}},
});
vm.runInContext(rebuild, client, {filename: 'index.html:rebuildLib'});

const requested = [];
client.HappyFoodLibraries = {
    manifest: async () => manifest,
    getJson: async key => {
        requested.push(key);
        return key === 'usda' ? legacy : foundation;
    },
};
assert.equal(await U.load(), legacy.foods.length);
assert.deepEqual(requested, entry ? ['usda', 'usdaf'] : ['usda']);

if (!entry) {
    assert.equal(client.LIST.filter(row => row.id.startsWith('usda:')).length, legacy.foods.length);
    assert.ok(!U.settingsHTML().includes('Foundation Foods'));
    console.log('Passed: USDA runs on a manifest without Foundation Foods.');
} else {
    checkFoundation();
}

function checkFoundation() {
    const d = client.FOODS, list = new Set(client.LIST.map(row => row.id));
    const ids = new Set(legacy.foods.map(row => row.id));
    assert.equal(raw.length, entry.bytes);
    assert.equal(createHash('sha256').update(raw).digest('hex'), entry.sha256);
    assert.equal(foundation.foods.length, entry.foodCount);
    assert.match(U.settingsHTML(), /29\.10\.2026.*424/);
    for (const [id, definition] of Object.entries(foundation.nutrientDefinitions)) {
        const old = legacy.nutrientDefinitions[id];
        if (old) for (const k of ['key', 'factor', 'standard']) assert.equal(definition[k], old[k], id + ' ' + k);
        assert.match(definition.nameRu, /[а-яё]/i, id);
    }

    let portions = 0, explicitZeros = 0, carriedTotal = 0;
    for (const row of foundation.foods) {
        assert.ok(!ids.has(row.id), row.id);
        ids.add(row.id);
        assert.ok(row.names.en && /[а-яё]/i.test(row.names.ru), row.id);
        const pairSR = foundation.srLegacyMatches[row.id] && d[foundation.srLegacyMatches[row.id].sr];
        const edible = (row.nut.prot != null || row.nut.fat != null) && row.nut.water !== 0;
        assert.equal(list.has(row.id), row.nut.kcal != null || (!pairSR && edible), row.id);   // 09.12.2026: без калорий — в поиске, только если нет пары в SR, есть белок или жир и это не сухое вещество
        const food = d[row.id], definitions = foundation.nutrientDefinitions;
        assert.equal(food.catalogDataset, 'foundation', row.id);
        assert.equal(food.revision, foundation.source.revision);
        assert.equal(food.catalogSource, 'USDA');
        assert.equal(food.k, row.nut.kcal ?? null, row.id);
        assert.equal(food.p, row.nut.prot ?? null, row.id);
        assert.equal(food.f, row.nut.fat ?? null, row.id);
        for (const [key, priority] of [['kcal', ['1008', '2047', '2048']], ['sug', ['2000', '1063']]]) {
            const selected = priority.find(id => Object.hasOwn(row.sourceNutrients, id));
            assert.equal(row.nutOrigins[key], selected, row.id + ' ' + key);
            if (!selected) assert.equal(row.nut[key], undefined, row.id + ' ' + key);
        }
        for (const [key, source] of Object.entries(row.nutOrigins)) {
            assert.equal(row.nut[key], row.sourceNutrients[source] * definitions[source].factor, row.id + ' ' + key);
            if (row.sourceNutrients[source] === 0) explicitZeros++;
        }

        for (const field of food.composition.fields.filter(x => x.kind === 'custom')) {
            if (P.technical(field.key)) continue;
            const mapped = N.get(P.aliasOf(field.key, food));
            assert.ok(mapped?.group, row.id + ' ' + field.key);
            assert.equal(mapped.title, field.name);
        }

        // 09.12.2026: недостающие меры — из надёжной пары SR (вес меры, не состав); ключ и граммы — как у SR
        const carried = Object.keys(food.porFrom || {});
        assert.equal(Object.keys(food.por).length, row.portions.length + carried.length);
        for (const key of carried) {
            const pair = foundation.srLegacyMatches[row.id];
            assert.ok(pair && (pair.by === 'link' || pair.by === 'ndb') && food.porFrom[key] === pair.sr, row.id + ' ' + key);
            assert.ok(food.por[key] > 0, row.id + ' ' + key);
            U.setUnits('metric');
            const label = U.unitLabel(food, key);
            assert.ok(label && !M.latin(label).length, row.id + ' ' + key + ' → ' + label);
            carriedTotal++;
        }
        for (const portion of row.portions) {
            const key = (portion.amount === 1 ? '' : portion.amount + ' ') + portion.measure;
            assert.equal(food.por[key], portion.gramWeight, row.id + ' ' + key);
            U.setUnits('metric');
            const metric = U.unitLabel(food, key);
            assert.ok(metric && !M.latin(metric).length && !/\b(?:oz|lb|NLEA|RACC)\b/.test(metric), key);
            assert.equal(U.unitLabel(null, key, row.id), metric);
            U.setUnits('oz');
            const ounce = U.unitLabel(food, key);
            assert.ok(ounce && !M.latin(ounce).length && !/\b(?:NLEA|RACC)\b/.test(ounce), key);
            portions++;
        }
    }
    assert.equal(portions, 394);
    assert.ok(explicitZeros > 0);

    const hummus = d['usdaf:321358'], almond = d['usdaf:2346393'], soy = d['usdaf:1104705'], pawpaw = d['usdaf:2727577'];
    assert.equal(hummus.k, 229);
    assert.equal(hummus.sourceInfo.nutOrigins.kcal, '1008');
    assert.equal(P.value(hummus, 'carb'), 9.5);
    assert.equal(P.fieldFor(hummus, 'carb').sourceQualifier.derived, 'USDA_total_minus_fiber');
    assert.equal(almond.k, 626);
    assert.equal(almond.sourceInfo.nutOrigins.kcal, '2047');
    assert.equal(almond.sourceInfo.originalNutrients['2048'], 584);
    assert.equal(P.value(almond, 'na'), 0);
    assert.equal(P.value(soy, 'fib_aoac2011'), 24.3);
    assert.equal(P.value(soy, 'carb'), null);
    assert.equal(P.value(soy, 'fib'), null);
    assert.equal(pawpaw.k, null);
    assert.equal(P.fieldFor(pawpaw, 'kcal').status, 'missing');
    assert.equal(P.snapshot(hummus).catalogDataset, 'foundation');
    assert.equal(P.value(d['usdaf:325430'], 'cystine'), 0.011);
    assert.equal(P.value(d['usdaf:325430'], 'cys_'), null);
    assert.equal(P.value(d['usdaf:746766'], 'cys_'), 0.18);
    assert.equal(P.value(d['usdaf:746766'], 'cystine'), null);
    assert.equal(N.get('fa20_5c').group, 'fat');
    assert.equal(N.get('fa20_5c').sub, 1);
    assert.equal(N.get('fib_aoac2011').group, 'carb');
    assert.equal(N.get('cystine').group, 'aa');
    assert.equal(P.technical('prop:usda:2047'), true);
    assert.equal(P.technical('prop:usda:2048'), true);
    assert.equal(P.technical('prop:usda:1002'), true);

    const replacements = foundation.legacySearchReplacements;
    for (const row of legacy.foods) {
        assert.ok(d[row.id], row.id + ' lost from FOODS');
        assert.equal(list.has(row.id), !Object.hasOwn(replacements, row.id), row.id);
    }
    for (const [old, next] of Object.entries(replacements)) {
        const from = d[old], to = d[next];
        assert.ok(to && list.has(next));
        assert.equal(U.legacyReplacement(old), next);
        assert.equal(foundation.srLegacyMatches[next].sr, old);
        assert.ok(['link', 'ndb'].includes(foundation.srLegacyMatches[next].by));
        for (const key of ['k', 'p', 'f', 'c']) assert.ok(from[key] == null || to[key] != null, old + ' lost ' + key);
        for (const key of Object.keys(from.por)) assert.ok(Object.hasOwn(to.por, key), old + ' lost ' + key);
    }
    // Решение Астамура 09.12.2026: «яблоко гренни смит» без граммов — средний плод сорта (SR 167 г), не порция с этикетки RACC 140 г
    const granny = d['usdaf:1750342'], pear = d['usdaf:746773'];
    assert.equal(granny.por.medium, 167);
    assert.equal(granny.porFrom.medium, 'usda:168203');
    assert.equal(pear.por['each, medium'], 178);
    assert.ok(!pear.porFrom || !Object.hasOwn(pear.porFrom, 'medium'), 'своя мера Foundation важнее меры SR');
    assert.ok(carriedTotal > 0);
    console.log('Passed: measures carried from reliable SR pairs:', carriedTotal);
    client.DB.foodSources = {USDA: false};
    client.rebuildLib();
    assert.equal(client.LIST.length, 0);
    assert.ok(client.FOODS[hummus.id]);
    console.log('Passed: Foundation archive, original numbers and definitions, all Russian measures, source rows, snapshots and search replacements.');
}
