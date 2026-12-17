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
  formatRate,
  evaluateAmountExpression,
  parseLaunchQuery,
} from './currencies.mjs';
import {
  getRates,
  convertAmount,
  getPairHistory,
  formatTimestampLocal,
} from './rates.mjs';
import { renderTrendChartHtml } from './chart.mjs';

const ACCENT_COLOUR = '#059669';
const MUTED_COLOUR = '#94A3B8';
const UP_COLOUR = '#059669';
const DOWN_COLOUR = '#E11D48';
const WARN_COLOUR = '#D97706';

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
    ? '↩ 复制并关闭  ·  ⌘S 切外币折人民币  ·  ⌘F 搜索  ·  ↑↓ 切币种'
    : '↩ 复制并关闭  ·  ⌘S 切人民币换外币  ·  ⌘F 搜索  ·  ↑↓ 切币种';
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

function parsePinnedList(raw) {
  const fallback = ['CNY', 'USD', 'HKD', 'JPY', 'EUR', 'GBP', 'SGD', 'KRW', 'AUD', 'CAD', 'CHF', 'TWD', 'MOP', 'THB', 'MYR', 'NZD'];
  const s = String(raw || '').trim();
  if (!s) return fallback;
  const parsed = s
    .split(/[\s,;|]+/)
    .map((x) => x.trim().toUpperCase())
    .filter((code) => CURRENCY_MAP.has(code));
  return parsed.length > 0 ? [...new Set(parsed)] : fallback;
}

function getOrderedCurrencies(state) {
  const mode = getBoardMode(state);
  const excludeCode = mode === 'pick-target' ? state.from : state.to;
  const activeCode = mode === 'pick-target' ? state.to : state.from;

  const pinnedSet = new Set(state.pinned);
  const pinned = [];
  for (const code of state.pinned) {
    if (code === excludeCode) continue;
    const info = CURRENCY_MAP.get(code);
    if (info) pinned.push(info);
  }
  const rest = CURRENCIES.filter((c) => c.code !== excludeCode && !pinnedSet.has(c.code));
  const combined = [...pinned, ...rest];

  // Keep active non-pinned currency visible at the top
  if (activeCode && activeCode !== excludeCode && !pinnedSet.has(activeCode)) {
    const idx = combined.findIndex((c) => c.code === activeCode);
    if (idx > 0) {
      const [item] = combined.splice(idx, 1);
      combined.unshift(item);
    }
  }
  return combined;
}

function buildBoardRows(state) {
  const ordered = getOrderedCurrencies(state);
  const mode = getBoardMode(state);
  const amount = state.amount;
  const rates = state.rates;
  const toInfo = getCurrencyInfo(state.to);

  return ordered.map((c) => {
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
      copy_plain: plainResult,
      copy_formula: formula,
    },
  };
}

function buildTrendUpdates(state, history) {
  const chartHtml = renderTrendChartHtml(history);
  const title = `近 30 天 · ${state.from}/${state.to}`;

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

function buildBoardUpdate(state) {
  return {
    data: {
      src: buildBoardRows(state),
      select: getBoardSelectedUid(state),
    },
  };
}

async function handleInit(args) {
  const rawQuery = args[0] || process.env.launch_args || '';
  const defaultFrom = String(process.env.default_from || 'USD').trim().toUpperCase();
  const defaultTo = String(process.env.default_to || 'CNY').trim().toUpperCase();
  const pinned = parsePinnedList(process.env.pinned_currencies);

  const parsed = parseLaunchQuery(rawQuery, defaultFrom, defaultTo);
  const evaled = parsed.hasExplicitAmount
    ? evaluateAmountExpression(parsed.amountText)
    : { ok: true, value: 100, isExpression: false };
  const sessionId = crypto.randomBytes(6).toString('hex');

  const [rateRes, history] = await Promise.all([
    getRates({ forceRefresh: false }),
    getPairHistory(parsed.from, parsed.to, { forceRefresh: false }),
  ]);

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
  const trend = buildTrendUpdates(state, history);

  out({
    variables: {
      session_id: sessionId,
      ...hero.variables,
    },
    update: {
      ids: {
        amountField: parsed.hasExplicitAmount
          ? { text: state.amountText }
          : { text: '', focus: true },
        fromPicker: { selected: state.from },
        toPicker: { selected: state.to },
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
  });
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
  let toChanged = false;
  state.from = newFrom;
  if (state.to === newFrom) {
    state.to = prevFrom;
    toChanged = true;
  }
  writeSession(sessionId, state);

  const history = await getPairHistory(state.from, state.to);
  const hero = buildHeroUpdates(state);
  const trend = buildTrendUpdates(state, history);

  const ids = {
    ...hero.ids,
    ...trend,
    currencyList: buildBoardUpdate(state),
    statusLabel: {
      text: getDefaultHint(state),
      colour: MUTED_COLOUR,
    },
  };
  if (toChanged) {
    ids.toPicker = { selected: state.to };
  }

  const response = {
    variables: hero.variables,
    update: { ids },
  };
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

  let fromChanged = false;
  if (newTo === state.from) {
    state.from = state.to;
    fromChanged = true;
  }
  state.to = newTo;
  writeSession(sessionId, state);

  const history = await getPairHistory(state.from, state.to);
  const hero = buildHeroUpdates(state);
  const trend = buildTrendUpdates(state, history);

  const ids = {
    ...hero.ids,
    ...trend,
    currencyList: buildBoardUpdate(state),
    statusLabel: {
      text: getDefaultHint(state),
      colour: MUTED_COLOUR,
    },
  };
  if (fromChanged) {
    ids.fromPicker = { selected: state.from };
  }

  const response = {
    variables: hero.variables,
    update: { ids },
  };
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
  if (!uid || !CURRENCY_MAP.has(uid)) return out({});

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

  const history = await getPairHistory(state.from, state.to);
  const hero = buildHeroUpdates(state);
  const trend = buildTrendUpdates(state, history);
  const modeChanged = getBoardMode(state) !== prevMode;

  const ids = {
    fromPicker: { selected: state.from },
    toPicker: { selected: state.to },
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

  out({
    variables: hero.variables,
    update: { ids },
  });
}

async function handleSwap(args) {
  const [sessionId, filterText] = args;
  const state = readSession(sessionId);
  if (!state) return out({});

  const prevFrom = state.from;
  state.from = state.to;
  state.to = prevFrom;
  writeSession(sessionId, state);

  const history = await getPairHistory(state.from, state.to);
  const hero = buildHeroUpdates(state);
  const trend = buildTrendUpdates(state, history);

  const modeHint = getBoardMode(state) === 'pick-target'
    ? `⇄ 已切为：人民币 → 外币 (${state.from} → ${state.to})`
    : `⇄ 已切为：外币 → ${getCurrencyInfo(state.to).zh} (${state.from} → ${state.to})`;

  const response = {
    variables: hero.variables,
    update: {
      ids: {
        fromPicker: { selected: state.from },
        toPicker: { selected: state.to },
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

  if (filterText && String(filterText).trim()) {
    response.functions = { ids: { currencyList: 'filterdata' } };
  }
  out(response);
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

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  switch (cmd) {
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
