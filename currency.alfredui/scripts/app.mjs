import { readPreferences, savePreferences, settingsSheet, resetSettings, draftSelection, formatCurrencyLabel } from './preferences.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  CURRENCIES,
  CURRENCY_MAP,
  getCurrencyInfo,
  formatAmount,
  formatPlainNumber,
  evaluateAmountExpression,
  parseLaunchQuery,
} from './currencies.mjs';
import {
  getRates,
  convertAmount,
  getCachedPairHistory,
  getPairHistory,
  formatTimestampLocal,
} from './rates.mjs';
import { renderTrendChartHtml } from './chart.mjs';

const ACCENT_COLOUR = '#059669';
const MUTED_COLOUR = '#94A3B8';
const UP_COLOUR = '#059669';
const DOWN_COLOUR = '#E11D48';
const WARN_COLOUR = '#D97706';

function handleMenu(args) {
  const [key, selectedRaw, other] = args;
  const editing = Boolean(other);
  if (key !== 'from' && key !== 'to') return out({});
  const selected = String(selectedRaw || '').trim().toUpperCase();
  const cmd = key === 'from' ? 'set-from' : 'set-to';

  const codes = editing ? CURRENCIES.map(c => c.code) : readPreferences().pinned;
  const menu = codes.map(code => ({
    type: 'text',
    text: formatCurrencyLabel(code),
    state: code === selected ? 'on' : 'off',
    action: editing ? {
      type: 'json', src: draftSelection(key, code, selected, other),
    } : {
      type: 'script',
      src: 'scripts/run.sh',
      args: [cmd, '{var:session_id}', code, '{value:searchField.text}'],
    },
  }));
  if (!menu.length) {
    menu.push({
      type: 'text',
      text: '添加常用货币…',
      action: { type: 'script', src: 'scripts/run.sh', args: ['settings', '{var:session_id}'] },
    });
  }

  out({ popupmenu: { src: `${editing ? 'draft_' : ''}${key}Anchor`, menu } });
}

function out(obj) {
  process.stdout.write(JSON.stringify(obj));
}

/**
 * Smart CNY-anchored board mode:
 * - Default (target is CNY or source != CNY): right list shows each currency converted to target (CNY),
 *   and clicking a row switches the SOURCE currency (`from`) while keeping target (`CNY`) fixed.
 * - When source is CNY (e.g. after ⌘S swap or `cc 1000 rmb`): right list shows CNY converted to each
 *   foreign currency, and clicking a row switches the TARGET currency (`to`) while keeping source (`CNY`) fixed.
 */
function getBoardMode(state) {
  return state.from === 'CNY' ? 'pick-target' : 'pick-source';
}

function getBoardSelectedUid(state) {
  return getBoardMode(state) === 'pick-target' ? state.to : state.from;
}

function getDefaultHint(state) {
  return getBoardMode(state) === 'pick-target'
    ? '↩ 复制并关闭  ·  ⌘S 切外币折人民币  ·  ⌘R 刷新  ·  ⌘? 快捷键'
    : '↩ 复制并关闭  ·  ⌘S 切人民币换外币  ·  ⌘R 刷新  ·  ⌘? 快捷键';
}

function sessionFileFor(sessionId) {
  const safe = String(sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safe) return null;
  return path.join(os.tmpdir(), `alfred-currency-session-${safe}.json`);
}

function readSession(sessionId) {
  const file = sessionFileFor(sessionId);
  if (!file || !fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function writeSession(sessionId, state) {
  const file = sessionFileFor(sessionId);
  if (!file) return;
  const tmp = `${file}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(state));
  fs.renameSync(tmp, file);
}

function handleSaveSettings([sessionId, value, from, to]) {
  const state = readSession(sessionId);
  if (!state) return out({});
  try {
    const payload = value?.split('#prefs=')[1];
    if (payload === undefined) throw new Error('未能读取设置，请重新打开');
    const pinned = payload ? decodeURIComponent(payload).split(',') : [];
    savePreferences({ from, to, pinned });
    state.pinned = pinned;
    writeSession(sessionId, state);
  } catch (err) {
    return out({ update: { ids: { settingsError: { text: err.message } } } });
  }
  out({
    sheet: { close: 'preferences' },
    update: { ids: {
      currencyList: buildBoardUpdate(state),
      statusLabel: { text: '已保存 · 默认币种下次打开时生效', colour: ACCENT_COLOUR },
    } },
    functions: { ids: { currencyList: 'filterdata' } },
  });
}

function buildBoardRows(state) {
  const exclude = getBoardMode(state) === 'pick-target' ? state.from : state.to;
  const mode = getBoardMode(state);
  const amount = state.amount;
  const rates = state.rates;
  const toInfo = getCurrencyInfo(state.to);

  return state.pinned.filter(code => code !== exclude).map(code => {
    const c = CURRENCY_MAP.get(code);
    const matchStr = `${c.code} ${c.zh} ${c.en} ${c.symbol} ${c.aliases.join(' ')}`;

    let formattedVal;
    let plainVal;
    if (mode === 'pick-target') {
      // CNY -> foreign currency
      const { value } = convertAmount(amount, state.from, c.code, rates);
      formattedVal = `${c.symbol} ${formatAmount(value, c.code, { compact: true })}`;
      plainVal = formatPlainNumber(value, c.code);
    } else {
      // Foreign currency -> target (CNY)
      const { value } = convertAmount(amount, c.code, state.to, rates);
      formattedVal = `${toInfo.symbol} ${formatAmount(value, state.to, { compact: true })}`;
      plainVal = formatPlainNumber(value, state.to);
    }

    return {
      uid: c.code,
      match: matchStr,
      plainValue: plainVal,
      'cellFlag.text': c.flag,
      'cellCode.text': `${c.code} · ${c.symbol}`,
      'cellName.text': c.zh,
      'cellAmount.text': formattedVal,
    };
  });
}

function formatPer100Rate(rate) {
  const val = rate * 100;
  if (!Number.isFinite(val) || val <= 0) return '—';
  if (val >= 10) return val.toFixed(2);
  if (val >= 0.01) return val.toFixed(4);
  return val.toFixed(6);
}

function buildHeroUpdates(state) {
  const fromInfo = getCurrencyInfo(state.from);
  const toInfo = getCurrencyInfo(state.to);
  const { value, rate } = convertAmount(state.amount, state.from, state.to, state.rates);

  const formattedResult = formatAmount(value, state.to);
  const plainResult = formatPlainNumber(value, state.to);
  const formula = `${formatAmount(state.amount, state.from)} ${state.from} = ${formattedResult} ${state.to}`;

  let exprHint = '';
  if (state.isExpression && state.evalOk) {
    exprHint = `= ${formatAmount(state.amount, state.from)}`;
  } else if (state.amountText && !state.evalOk) {
    exprHint = '...';
  }

  const timeStr = formatTimestampLocal(state.fetchedAt);
  const rateMeta = state.offline
    ? `● 离线参考 · ${timeStr}`
    : `● 实时 · ${timeStr}`;

  return {
    ids: {
      fromLabel: { text: formatCurrencyLabel(state.from) },
      toLabel: { text: formatCurrencyLabel(state.to) },
      fromSymbol: { text: fromInfo.symbol },
      toSymbol: { text: toInfo.symbol },
      resultValue: { text: formattedResult },
      unitRateLabel: { text: `100 ${state.from} = ${formatPer100Rate(rate)} ${state.to}` },
      exprHintLabel: { text: exprHint },
      rateMeta: {
        text: rateMeta,
        colour: state.offline ? WARN_COLOUR : ACCENT_COLOUR,
      },
    },
    variables: {
      from_value: state.from,
      to_value: state.to,
      copy_plain: plainResult,
      copy_formula: formula,
    },
  };
}

function buildTrendUpdates(state, history) {
  const chartHtml = renderTrendChartHtml(history);
  const title = `近 30 天 · ${state.from}/${state.to}`;

  if (history?.loading) {
    return {
      trendTitle: { text: title },
      trendRange: { text: '' },
      trendDelta: {
        text: '加载中...',
        colour: MUTED_COLOUR,
      },
      trendChart: { text: chartHtml },
    };
  }

  if (!history?.supported || !history.points?.length) {
    return {
      trendTitle: { text: title },
      trendRange: { text: '' },
      trendDelta: {
        text: history?.reason || '暂无历史曲线',
        colour: MUTED_COLOUR,
      },
      trendChart: { text: chartHtml },
    };
  }

  const pct = history.deltaPct ?? 0;
  let deltaText;
  let deltaColour;
  if (Math.abs(pct) < 0.01) {
    deltaText = '0.00%';
    deltaColour = MUTED_COLOUR;
  } else if (pct > 0) {
    deltaText = `▲ +${pct.toFixed(2)}%`;
    deltaColour = UP_COLOUR;
  } else {
    deltaText = `▼ ${pct.toFixed(2)}%`;
    deltaColour = DOWN_COLOUR;
  }

  const rangeText = `${formatPer100Rate(history.min)} – ${formatPer100Rate(history.max)}`;

  return {
    trendTitle: { text: title },
    trendRange: { text: rangeText },
    trendDelta: {
      text: deltaText,
      colour: deltaColour,
    },
    trendChart: { text: chartHtml },
  };
}

function buildTrendSection(state) {
  const { status, history } = getCachedPairHistory(state.from, state.to);
  return {
    needsFetch: status === 'loading',
    trend: buildTrendUpdates(state, history),
  };
}

function buildHistoryPulse(sessionId) {
  return {
    src: 'scripts/run.sh',
    args: ['load-history', sessionId],
    interval: 0,
    now: true,
  };
}

function buildBoardUpdate(state) {
  const rows = buildBoardRows(state);
  const active = getBoardSelectedUid(state);
  return {
    data: { src: rows },
    select: rows.some(row => row.uid === active) ? active : '',
    placeholder: rows.length ? '未找到匹配的常用货币' : '请在设置中添加其他常用货币',
  };
}

async function handleInit(args) {
  const rawQuery = args[0] || process.env.launch_args || '';
  const { from: defaultFrom, to: defaultTo, pinned } = readPreferences();

  const parsed = parseLaunchQuery(rawQuery, defaultFrom, defaultTo);
  const evaled = parsed.hasExplicitAmount
    ? evaluateAmountExpression(parsed.amountText)
    : { ok: true, value: 100, isExpression: false };
  const sessionId = crypto.randomBytes(6).toString('hex');

  const rateRes = await getRates({ forceRefresh: false });

  const state = {
    sessionId,
    from: parsed.from,
    to: parsed.to,
    amountText: parsed.amountText,
    amount: evaled.ok ? evaled.value : 100,
    evalOk: evaled.ok,
    isExpression: evaled.isExpression,
    pinned,
    rates: rateRes.rates,
    fetchedAt: rateRes.fetchedAt,
    provider: rateRes.provider,
    offline: rateRes.offline,
  };
  writeSession(sessionId, state);

  const hero = buildHeroUpdates(state);
  const { needsFetch, trend } = buildTrendSection(state);

  const response = {
    variables: {
      session_id: sessionId,
      ...hero.variables,
    },
    update: {
      ids: {
        amountField: parsed.hasExplicitAmount
          ? { text: state.amountText }
          : { text: '', focus: true },
        ...hero.ids,
        ...trend,
        currencyList: {
          ...buildBoardUpdate(state),
          ...(parsed.hasExplicitAmount ? { focus: true } : {}),
        },
        statusLabel: {
          text: getDefaultHint(state),
          colour: MUTED_COLOUR,
        },
      },
    },
  };
  if (needsFetch) {
    response.pulse = buildHistoryPulse(sessionId);
  }
  out(response);
}

async function handleAmount(args) {
  const [sessionId, rawText, filterText] = args;
  const state = readSession(sessionId);
  if (!state) return out({});

  const trimmed = String(rawText ?? '').trim();
  if (!trimmed) {
    state.amountText = '';
    state.evalOk = true;
    state.isExpression = false;
    state.amount = 100;
  } else {
    const evaled = evaluateAmountExpression(rawText);
    state.amountText = String(rawText ?? '');
    state.evalOk = evaled.ok;
    state.isExpression = evaled.isExpression;
    state.amount = evaled.ok ? evaled.value : 0;
  }
  writeSession(sessionId, state);

  const hero = buildHeroUpdates(state);

  const response = {
    variables: hero.variables,
    update: {
      ids: {
        ...hero.ids,
        currencyList: buildBoardUpdate(state),
        statusLabel: {
          text: getDefaultHint(state),
          colour: MUTED_COLOUR,
        },
      },
    },
  };

  if (filterText && String(filterText).trim()) {
    response.functions = { ids: { currencyList: 'filterdata' } };
  }

  out(response);
}

async function handleSetFrom(args) {
  const [sessionId, newFromRaw, filterText] = args;
  const state = readSession(sessionId);
  if (!state) return out({});

  const newFrom = String(newFromRaw || '').trim().toUpperCase();
  if (!CURRENCY_MAP.has(newFrom) || newFrom === state.from) return out({});

  const prevFrom = state.from;
  state.from = newFrom;
  if (state.to === newFrom) {
    state.to = prevFrom;
  }
  writeSession(sessionId, state);

  const hero = buildHeroUpdates(state);
  const { needsFetch, trend } = buildTrendSection(state);

  const ids = {
    ...hero.ids,
    ...trend,
    currencyList: buildBoardUpdate(state),
    statusLabel: {
      text: getDefaultHint(state),
      colour: MUTED_COLOUR,
    },
  };

  const response = {
    variables: hero.variables,
    update: { ids },
  };
  if (needsFetch) {
    response.pulse = buildHistoryPulse(sessionId);
  }
  if (filterText && String(filterText).trim()) {
    response.functions = { ids: { currencyList: 'filterdata' } };
  }
  out(response);
}

async function handleSetTo(args) {
  const [sessionId, newToRaw, filterText] = args;
  const state = readSession(sessionId);
  if (!state) return out({});

  const newTo = String(newToRaw || '').trim().toUpperCase();
  if (!CURRENCY_MAP.has(newTo) || newTo === state.to) return out({});

  if (newTo === state.from) {
    state.from = state.to;
  }
  state.to = newTo;
  writeSession(sessionId, state);

  const hero = buildHeroUpdates(state);
  const { needsFetch, trend } = buildTrendSection(state);

  const ids = {
    ...hero.ids,
    ...trend,
    currencyList: buildBoardUpdate(state),
    statusLabel: {
      text: getDefaultHint(state),
      colour: MUTED_COLOUR,
    },
  };

  const response = {
    variables: hero.variables,
    update: { ids },
  };
  if (needsFetch) {
    response.pulse = buildHistoryPulse(sessionId);
  }
  if (filterText && String(filterText).trim()) {
    response.functions = { ids: { currencyList: 'filterdata' } };
  }
  out(response);
}

async function handleSelectBoard(args) {
  const [sessionId, uidRaw] = args;
  const state = readSession(sessionId);
  if (!state) return out({});

  const uid = String(uidRaw || '').trim().toUpperCase();
  if (!uid || !state.pinned.includes(uid)) return out({});

  const prevMode = getBoardMode(state);
  const activeUid = getBoardSelectedUid(state);
  if (uid === activeUid) return out({});

  let otherChanged = false;
  if (prevMode === 'pick-target') {
    // Source is CNY -> clicking right picks target foreign currency
    if (uid === state.from) {
      state.from = state.to;
      otherChanged = true;
    }
    state.to = uid;
  } else {
    // Default (target is CNY or foreign) -> clicking right picks source currency
    if (uid === state.to) {
      state.to = state.from;
      otherChanged = true;
    }
    state.from = uid;
  }
  writeSession(sessionId, state);

  const hero = buildHeroUpdates(state);
  const { needsFetch, trend } = buildTrendSection(state);
  const modeChanged = getBoardMode(state) !== prevMode;

  const ids = {
    ...hero.ids,
    ...trend,
    statusLabel: {
      text: getDefaultHint(state),
      colour: MUTED_COLOUR,
    },
  };

  if (otherChanged || modeChanged) {
    ids.currencyList = buildBoardUpdate(state);
  }

  const response = {
    variables: hero.variables,
    update: { ids },
  };
  if (needsFetch) {
    response.pulse = buildHistoryPulse(sessionId);
  }
  out(response);
}

async function handleSwap(args) {
  const [sessionId, filterText] = args;
  const state = readSession(sessionId);
  if (!state) return out({});

  const prevFrom = state.from;
  state.from = state.to;
  state.to = prevFrom;
  writeSession(sessionId, state);

  const hero = buildHeroUpdates(state);
  const { needsFetch, trend } = buildTrendSection(state);

  const modeHint = getBoardMode(state) === 'pick-target'
    ? `⇄ 已切为：人民币 → 外币 (${state.from} → ${state.to})`
    : `⇄ 已切为：外币 → ${getCurrencyInfo(state.to).zh} (${state.from} → ${state.to})`;

  const response = {
    variables: hero.variables,
    update: {
      ids: {
        ...hero.ids,
        ...trend,
        currencyList: buildBoardUpdate(state),
        statusLabel: {
          text: modeHint,
          colour: ACCENT_COLOUR,
        },
      },
    },
  };
  if (needsFetch) {
    response.pulse = buildHistoryPulse(sessionId);
  }
  if (filterText && String(filterText).trim()) {
    response.functions = { ids: { currencyList: 'filterdata' } };
  }
  out(response);
}

async function handleLoadHistory(args) {
  const [sessionId] = args;
  let state = readSession(sessionId);
  if (!state) return out({});

  for (let attempt = 0; attempt < 6; attempt++) {
    const targetFrom = state.from;
    const targetTo = state.to;
    const history = await getPairHistory(targetFrom, targetTo, { forceRefresh: false });

    const latest = readSession(sessionId);
    if (!latest) return out({});

    if (latest.from === targetFrom && latest.to === targetTo) {
      return out({
        update: {
          ids: buildTrendUpdates(latest, history),
        },
      });
    }

    const nextCheck = getCachedPairHistory(latest.from, latest.to);
    if (nextCheck.status !== 'loading') {
      return out({});
    }
    state = latest;
  }

  return out({});
}

async function handlePreset(args) {
  const [sessionId, presetVal, filterText] = args;
  const state = readSession(sessionId);
  if (!state) return out({});

  const nextText = presetVal === 'clear' ? '' : String(presetVal || '100');
  const evaled = evaluateAmountExpression(nextText);
  state.amountText = nextText;
  state.evalOk = evaled.ok;
  state.isExpression = false;
  state.amount = evaled.ok ? evaled.value : 0;
  writeSession(sessionId, state);

  const hero = buildHeroUpdates(state);

  const response = {
    variables: hero.variables,
    update: {
      ids: {
        amountField: { text: nextText, focus: true },
        ...hero.ids,
        currencyList: buildBoardUpdate(state),
        statusLabel: {
          text: getDefaultHint(state),
          colour: MUTED_COLOUR,
        },
      },
    },
  };

  if (filterText && String(filterText).trim()) {
    response.functions = { ids: { currencyList: 'filterdata' } };
  }
  out(response);
}

async function handleRefresh(args) {
  const [sessionId, filterText] = args;
  const state = readSession(sessionId);
  if (!state) return out({});

  const [rateRes, history] = await Promise.all([
    getRates({ forceRefresh: true }),
    getPairHistory(state.from, state.to, { forceRefresh: true }),
  ]);

  state.rates = rateRes.rates;
  state.fetchedAt = rateRes.fetchedAt;
  state.provider = rateRes.provider;
  state.offline = rateRes.offline;
  writeSession(sessionId, state);

  const hero = buildHeroUpdates(state);
  const trend = buildTrendUpdates(state, history);

  const response = {
    sound: { src: 'Pop' },
    variables: hero.variables,
    update: {
      ids: {
        ...hero.ids,
        ...trend,
        currencyList: buildBoardUpdate(state),
        statusLabel: {
          text: state.offline ? '⚠ 网络不可用，已保持当前参考汇率' : `✓ 汇率已刷新 (${formatTimestampLocal(state.fetchedAt)})`,
          colour: state.offline ? WARN_COLOUR : ACCENT_COLOUR,
        },
      },
    },
  };

  if (filterText && String(filterText).trim()) {
    response.functions = { ids: { currencyList: 'filterdata' } };
  }
  out(response);
}

function handleCopy(args) {
  const [sessionId, mode] = args;
  const state = readSession(sessionId);
  if (!state) return out({});

  const { value } = convertAmount(state.amount, state.from, state.to, state.rates);
  const formattedResult = formatAmount(value, state.to);
  const plainResult = formatPlainNumber(value, state.to);
  const formula = `${formatAmount(state.amount, state.from)} ${state.from} = ${formattedResult} ${state.to}`;
  const textToCopy = mode === 'formula' ? formula : plainResult;

  try {
    execFileSync('/usr/bin/pbcopy', [], { input: textToCopy, encoding: 'utf8' });
  } catch {
    // ignore
  }

  out({
    sound: { src: 'Pop' },
    update: {
      ids: {
        statusLabel: {
          text: `✓ 已复制到剪贴板：${textToCopy}`,
          colour: ACCENT_COLOUR,
        },
      },
    },
  });
}

function handleFinish(args) {
  const [sessionId, selectedCode] = args;
  const state = readSession(sessionId);
  if (!state) return out({ finish: { args: '' } });

  const code = selectedCode && CURRENCY_MAP.has(selectedCode.toUpperCase())
    ? selectedCode.toUpperCase()
    : null;

  let fromCode = state.from;
  let toCode = state.to;
  if (code) {
    if (getBoardMode(state) === 'pick-target') {
      toCode = code;
    } else {
      fromCode = code;
    }
  }

  const { value } = convertAmount(state.amount, fromCode, toCode, state.rates);
  const plainResult = formatPlainNumber(value, toCode);

  out({
    finish: {
      args: plainResult,
    },
  });
}

function handleCleanup(args) {
  const [sessionId] = args;
  const file = sessionFileFor(sessionId);
  if (file && fs.existsSync(file)) {
    try {
      fs.unlinkSync(file);
    } catch {
      // ignore
    }
  }
  out({});
}

function handleToolbar([url, sessionId, filter]) {
  const action = url?.match(/#([a-z]+)-[0-9]+$/)?.[1];
  switch (action) {
    case 'swap': return handleSwap([sessionId, filter]);
    case 'copy': return handleCopy([sessionId, 'plain']);
    case 'refresh': return handleRefresh([sessionId, filter]);
    case 'help': return out(JSON.parse(fs.readFileSync(new URL('../components/cheatsheet.json', import.meta.url), 'utf8')));
    case 'settings': return out(settingsSheet(sessionId));
    case 'close': return out({ functions: { ids: { mainWindow: 'close' } } });
    default: return out({});
  }
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  switch (cmd) {
    case 'toolbar':
      return handleToolbar(args);
    case 'settings':
      return out(settingsSheet(args[0]));
    case 'reset-settings':
      return out(resetSettings());
    case 'save-settings':
      return handleSaveSettings(args);
    case 'menu':
      return handleMenu(args);
    case 'init':
      return handleInit(args);
    case 'amount':
      return handleAmount(args);
    case 'set-from':
      return handleSetFrom(args);
    case 'set-to':
      return handleSetTo(args);
    case 'select':
      return handleSelectBoard(args);
    case 'swap':
      return handleSwap(args);
    case 'preset':
      return handlePreset(args);
    case 'refresh':
      return handleRefresh(args);
    case 'load-history':
      return handleLoadHistory(args);
    case 'copy':
      return handleCopy(args);
    case 'finish':
      return handleFinish(args);
    case 'cleanup':
      return handleCleanup(args);
    default:
      out({});
  }
}

main().catch((err) => {
  out({
    update: {
      ids: {
        statusLabel: {
          text: `出错：${err?.message || String(err)}`,
          colour: DOWN_COLOUR,
        },
      },
    },
  });
});
