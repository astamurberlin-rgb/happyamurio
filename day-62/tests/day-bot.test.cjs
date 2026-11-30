'use strict';

const { execFileSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const replay = path.join(__dirname, 'day-bot', 'replay.mjs');
const run = (...args) => execFileSync(process.execPath, [replay, ...args], { stdio: 'inherit' });

test('бот Day: 58 основных сценариев и 5 проверок диктовки и разделов', () => run());
test('бот Day: 50 фраз Астамура с накоплением записей', () => run('--user50'));
