import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { CURRENCIES, CURRENCY_MAP } from './currencies.mjs';

const directory = process.env.alfred_workflow_data || path.join(os.homedir(),
  'Library/Application Support/Alfred/Workflow Data/com.local.alfred.currencyconverter');
const file = path.join(directory, 'preferences.json');
export const defaults = { from: 'USD', to: 'CNY', pinned: CURRENCIES.slice(0, 16).map(c => c.code) };

function migrate() {
  const plist = fileURLToPath(new URL('../../prefs.plist', import.meta.url));
  const old = fs.existsSync(plist)
    ? JSON.parse(execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', plist], { encoding: 'utf8' }))
    : {};
  const legacy = key => String(old[key] || process.env[key] || '').trim().toUpperCase();
  const from = CURRENCY_MAP.has(legacy('default_from')) ? legacy('default_from') : defaults.from;
  let to = CURRENCY_MAP.has(legacy('default_to')) ? legacy('default_to') : defaults.to;
  if (from === to) to = from === 'CNY' ? 'USD' : 'CNY';
  const pinned = legacy('pinned_currencies').split(/[\s,;|，]+/).filter(code => CURRENCY_MAP.has(code));
  return { from, to, pinned: pinned.length ? [...new Set(pinned)] : defaults.pinned };
}

function validate({ from, to, pinned }) {
  if (!CURRENCY_MAP.has(from) || !CURRENCY_MAP.has(to) || from === to ||
      !Array.isArray(pinned) || !pinned.every(c => CURRENCY_MAP.has(c)) ||
      new Set(pinned).size !== pinned.length) throw new Error('货币设置无效，请重新选择');
}

export function savePreferences(prefs) {
  validate(prefs);
  fs.mkdirSync(directory, { recursive: true });
  const tmp = file + '.' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(prefs));
  fs.renameSync(tmp, file);
}

export function readPreferences() {
  if (!fs.existsSync(file)) savePreferences(migrate());
  const prefs = JSON.parse(fs.readFileSync(file, 'utf8'));
  validate(prefs);
  return prefs;
}

export function formatCurrencyLabel(code) {
  const info = CURRENCY_MAP.get(code);
  return `${info.flag} ${info.code} · ${info.zh}`;
}

function editorText(pinned) {
  const data = { prefs: { pinned }, currencies: CURRENCIES.map(({ code }) => [code, formatCurrencyLabel(code)]) };
  return fs.readFileSync(new URL('../components/settings.html', import.meta.url), 'utf8')
    .replace('__DATA__', () => JSON.stringify(data));
}

function draftUpdate(from, to) {
  return {
    variables: { draft_from: from, draft_to: to },
    update: { ids: {
      draft_fromLabel: { text: formatCurrencyLabel(from) },
      draft_toLabel: { text: formatCurrencyLabel(to) },
    } },
  };
}

export function draftSelection(key, code, selected, other) {
  const opposite = code === other ? selected : other;
  return key === 'from' ? draftUpdate(code, opposite) : draftUpdate(opposite, code);
}

export function resetSettings() {
  const result = draftUpdate(defaults.from, defaults.to);
  result.update.ids.editor = { text: editorText(defaults.pinned) };
  return result;
}

function button(text, action) {
  return { type: 'button', text, events: [{ triggers: 'actioned', action }] };
}

function pillButton(text, action, { width, height = 26, background = '#F4F6F9', colour = '#475569', weight = 'medium', size = 12 } = {}) {
  return {
    type: 'view', layout: 'stack', background, cornerradius: 7,
    constraints: { size: { width, height } },
    components: [{
      type: 'button', text, bordered: false,
      font: { size, weight },
      contenttintcolour: colour,
      constraints: { size: { width, height } },
      events: [{ triggers: 'actioned', action }],
    }],
  };
}

function script(...args) {
  return { type: 'script', src: 'scripts/run.sh', args };
}

function picker(key, prefs) {
  const id = 'draft_' + key;
  const other = key === 'from' ? 'draft_to' : 'draft_from';
  const size = { width: 154, height: 28 };
  // Match the converter's 12-point offset below the 28-point button.
  const anchorHeight = 52;
  const field = {
    type: 'view', layout: 'border', constraints: { position: 'centre', size: { width: 254, height: 38 } },
    background: '#F5F6F8', cornerradius: 10, padding: 5,
    components: [
      { type: 'label', text: key === 'from' ? '默认源货币' : '默认目标货币', colour: '#475569',
        font: { size: 12, weight: 'medium' },
        constraints: { region: 'centre', position: 'centre', insets: { left: 6 } } },
      { type: 'view', layout: 'stack', constraints: { region: 'right', size }, components: [
        { type: 'view', layout: 'border', background: '#FFFFFF', cornerradius: 8, padding: 7, spacing: 4,
          constraints: { position: 'centre', size }, components: [
            { type: 'label', id: id + 'Label', text: formatCurrencyLabel(prefs[key]), colour: '#0F172A',
              font: { size: 12, weight: 'medium' }, linebreak: 'truncatetail',
              constraints: { region: 'centre', position: 'centre', stretch: 'horizontal' } },
            { type: 'imageview', opacity: 0.45, image: { type: 'symbol', src: 'chevron.down' },
              constraints: { region: 'right', position: 'centre', size: { width: 10, height: 10 } } },
          ] },
        { ...button('', script('menu', key, `{var:${id}}`, `{var:${other}}`)), bordered: false,
          constraints: { position: 'centre', size } },
      ] },
    ],
  };
  return {
    type: 'view', layout: 'stack', constraints: { size: { width: 254, height: anchorHeight } },
    components: [
      { type: 'view', layout: 'border', constraints: { position: 'bottom', size: { width: 254, height: 1 } },
        components: [{ type: 'view', id: id + 'Anchor',
          constraints: { region: 'right', size: { width: size.width, height: 1 }, insets: { right: 5 } } }] },
      field,
    ],
  };
}

export function settingsSheet(sessionId) {
  const prefs = readPreferences();
  const { variables } = draftUpdate(prefs.from, prefs.to);
  return { variables, sheet: { id: 'preferences', root: {
    type: 'view', layout: 'border', background: '#FFFFFF', padding: 14, spacing: 6,
    components: [
      { type: 'view', layout: 'inline', direction: 'vertical', spacing: 4,
        constraints: { region: 'top', position: 'centre' }, components: [
          { type: 'view', layout: 'border', spacing: 8, constraints: { size: { width: 524, height: 28 } }, components: [
            { type: 'view', layout: 'inline', direction: 'horizontal', spacing: 7,
              constraints: { region: 'left', position: 'centre' }, components: [
                { type: 'view', background: '#059669', cornerradius: 4,
                  constraints: { size: { width: 7, height: 7 }, position: 'centre' } },
                { type: 'label', text: '货币设置', font: { size: 16, weight: 'bold' }, colour: '#0F172A',
                  constraints: { position: 'centre' } },
                { type: 'label', text: '默认币种下次打开时生效', font: { size: 11 }, colour: '#94A3B8',
                  constraints: { position: 'centre' } },
              ] },
            { ...pillButton('恢复默认设置', script('reset-settings'), { width: 92, height: 24, size: 11 }),
              constraints: { region: 'right', position: 'centre', size: { width: 92, height: 24 } } },
          ] },
          { type: 'view', background: '#F1F5F9', constraints: { size: { width: 524, height: 1 } } },
          { type: 'view', layout: 'inline', spacing: 16, components: [picker('from', prefs), picker('to', prefs)] },
        ] },
      { type: 'webkitview', id: 'editor', text: editorText(prefs.pinned),
        constraints: { region: 'centre', size: { width: 540, height: 250 } } },
      { type: 'view', layout: 'border',
        constraints: { region: 'bottom', position: 'centre', size: { width: 524, height: 28 }, insets: { top: 4 } },
        components: [
          { type: 'label', id: 'settingsError', text: '', colour: '#BE123C', font: { size: 11 },
            constraints: { region: 'centre', position: 'centre', stretch: 'horizontal' } },
          { type: 'view', layout: 'inline', direction: 'horizontal', spacing: 8,
            constraints: { region: 'right', position: 'centre' }, components: [
              pillButton('取消', { type: 'json', src: { sheet: { close: 'preferences' } } }, { width: 60, height: 26 }),
              pillButton('保存', script('save-settings', sessionId, '{value:editor.src}', '{var:draft_from}', '{var:draft_to}'),
                { width: 66, height: 26, background: '#059669', colour: '#FFFFFF', weight: 'semibold' }),
            ] },
        ] },
    ],
  } } };
}
