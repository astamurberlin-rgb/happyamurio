'use strict';

const { execFileSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const replay = path.join(__dirname, 'day-bot', 'replay.mjs');
const run = (...args) => execFileSync(process.execPath, [replay, ...args], { stdio: 'inherit' });

test('бот Day: 58 основных сценариев и 6 проверок диктовки и разделов', () => run());
test('бот Day: 50 фраз Астамура с накоплением записей', () => run('--user50'));
test('бот Day: поправить запись — 10 фраз, утверждённых Астамуром, и проверки', () => run('--edit'));
test('бот Day: другой день — 12 фраз, утверждённых Астамуром, и дневник', () => run('--days'));
test('бот Day: чат, открытый из раздела, пишет в этот раздел и за этот день (Астамур, 03.12.2026)', () => run('--home'));
test('бот Day: шкалы нет в открытом разделе — добавить сюда, отметить там или создать новую, 39 фраз (Астамур, 03.12 и 07.12.2026)', () => run('--scales'));
test('бот Day: вопросы о «Связях» — 15 фраз и разговоров на придуманном дневнике (Астамур «Да» 17.12.2026)', () => run('--links'));
test('бот Day: пилот Олега — 37 живых фраз придуманного персонажа, прогон 18.12.2026', () => run('--pilot'));
