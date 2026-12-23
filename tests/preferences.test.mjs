import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FALLBACK_USD_RATES } from '../currency.alfredui/scripts/currencies.mjs';

test('currency settings persist, validate and order both menus and board', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const ui = path.join(dir, 'currency.alfredui');
  fs.cpSync(fileURLToPath(new URL('../currency.alfredui', import.meta.url)), ui, { recursive: true });
  const cache = path.join(dir, 'Library/Caches/com.local.alfred.currencyconverter');
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(path.join(cache, 'rates-usd.json'), JSON.stringify({ rates: FALLBACK_USD_RATES, fetchedAt: Date.now() }));
  const run = (...args) => JSON.parse(execFileSync(process.execPath, [path.join(ui, 'scripts/app.mjs'), ...args], {
    env: { ...process.env, HOME: dir, TMPDIR: dir, alfred_workflow_data: dir,
      default_from: 'HKD', default_to: 'JPY', pinned_currencies: 'try,USD,TRY,invalid' },
  }));
  const first = run('init');
  const id = first.variables.session_id;
  const rows = response => response.update.ids.currencyList.data.src.map(row => row.uid);
  assert.deepEqual(rows(first), ['TRY', 'USD']);
  assert.equal(first.variables.from_value, 'HKD');
  const click = hash => run('toolbar', 'file:///components/toolbar.html' + hash, id, '');
  assert.deepEqual(click(''), {});
  assert.ok(click('#help-1').sheet);
  assert.equal(click('#close-2').functions.ids.mainWindow, 'close');
  assert.equal(click('#swap-3').variables.from_value, 'JPY');
  assert.equal(click('#swap-4').variables.from_value, 'HKD');
  const sheet = click('#settings-5');
  assert.deepEqual(sheet.variables, { draft_from: 'HKD', draft_to: 'JPY' });
  for (const key of ['from', 'to']) {
    const menu = run('menu', key, 'HKD', 'JPY').popupmenu;
    assert.equal(menu.src, 'draft_' + key + 'Anchor');
    assert.equal(menu.menu.length, 36);
    assert.match(menu.menu.find(item => item.state === 'on').text, /HKD/);
    const swap = menu.menu.find(item => item.text.includes('JPY')).action.src;
    assert.equal(swap.variables['draft_' + key], 'JPY');
    assert.deepEqual(Object.values(swap.variables).sort(), ['HKD', 'JPY']);
  }
  assert.deepEqual(run('reset-settings').variables, { draft_from: 'USD', draft_to: 'CNY' });
  assert.deepEqual(run('settings', id).variables, sheet.variables);
  const save = data => {
    const [from, to, ...pinned] = data.split(',');
    return run('save-settings', id, 'about:blank#prefs=' + pinned.join(','), from, to);
  };
  assert.ok(save('USD,USD').update.ids.settingsError);
  assert.ok(save('USD,CNY,ABC').update.ids.settingsError);
  assert.deepEqual(rows(save('MOP,THB,CLP,ARS')), ['CLP', 'ARS']);
  for (const key of ['from','to']) {
    const menu = run('menu', key, 'CLP').popupmenu.menu;
    assert.deepEqual(menu.map(item => item.action.args[2]), ['CLP', 'ARS']);
    assert.deepEqual(menu.map(item => item.state), ['on', 'off']);
    assert.ok(run('menu', key, 'USD').popupmenu.menu.every(item => item.state === 'off'));
  }
  const next = run('init');
  assert.equal(next.variables.from_value, 'MOP');
  assert.equal(next.variables.to_value, 'THB');
  assert.deepEqual(rows(next), ['CLP', 'ARS']);
  assert.equal(next.update.ids.currencyList.select, '');
  assert.deepEqual(rows(save('USD,CNY,JPY,HKD')), ['HKD']);
  assert.deepEqual(rows(save('USD,CNY,JPY')), []);
  assert.deepEqual(rows(save('USD,CNY')), []);
  const empty = run('menu','from','USD').popupmenu.menu;
  assert.deepEqual(empty.map(item => item.action.args[0]), ['settings']);
});
