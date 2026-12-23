import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CURRENCY_MAP, FALLBACK_USD_RATES } from './currencies.mjs';

const CACHE_DIR = path.join(os.homedir(), 'Library', 'Caches', 'com.local.alfred.currencyconverter');
const RATES_CACHE_FILE = path.join(CACHE_DIR, 'rates-usd.json');
const HISTORY_CACHE_DIR = path.join(CACHE_DIR, 'history');

const RATES_TTL_MS = 60 * 60 * 1000; // 1 hour
const HISTORY_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

function ensureDirs() {
  fs.mkdirSync(HISTORY_CACHE_DIR, { recursive: true });
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath, data) {
  ensureDirs();
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, filePath);
}

async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AlfredCurrencyConverter/1.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function formatDateYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTimestampLocal(tsMs) {
  if (!tsMs) return '内置参考';
  const d = new Date(tsMs);
  if (Number.isNaN(d.getTime())) return '实时';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}`;
}

/**
 * Fetch USD-based exchange rates from open.er-api.com (with jsdelivr fallback & disk cache).
 */
export async function getRates({ forceRefresh = false } = {}) {
  const cached = readJsonSafe(RATES_CACHE_FILE);
  const now = Date.now();

  if (!forceRefresh && cached && cached.rates && (now - cached.fetchedAt) < RATES_TTL_MS) {
    return {
      rates: cached.rates,
      fetchedAt: cached.fetchedAt,
      provider: cached.provider || 'ExchangeRate-API',
      fromCache: true,
      offline: false,
    };
  }

  // Primary: open.er-api.com (166 currencies, fast, free)
  try {
    const data = await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD', 4500);
    if (data && data.result === 'success' && data.rates && data.rates.CNY) {
      const payload = {
        rates: data.rates,
        fetchedAt: now,
        apiUpdatedAt: data.time_last_update_utc || '',
        provider: 'ExchangeRate-API',
      };
      writeJsonAtomic(RATES_CACHE_FILE, payload);
      return { ...payload, fromCache: false, offline: false };
    }
  } catch {
    // fall through to secondary
  }

  // Secondary: Frankfurter ECB
  try {
    const data = await fetchJsonWithTimeout('https://api.frankfurter.dev/v1/latest?base=USD', 4500);
    if (data && data.rates && data.rates.CNY) {
      const merged = { ...FALLBACK_USD_RATES, USD: 1, ...data.rates };
      const payload = {
        rates: merged,
        fetchedAt: now,
        apiUpdatedAt: data.date || '',
        provider: 'ECB Frankfurter',
      };
      writeJsonAtomic(RATES_CACHE_FILE, payload);
      return { ...payload, fromCache: false, offline: false };
    }
  } catch {
    // fall through to stale cache or built-in fallback
  }

  if (cached && cached.rates) {
    return {
      rates: cached.rates,
      fetchedAt: cached.fetchedAt,
      provider: `${cached.provider || '缓存'} (离线)`,
      fromCache: true,
      offline: true,
    };
  }

  return {
    rates: FALLBACK_USD_RATES,
    fetchedAt: 0,
    provider: '内置参考汇率 (离线)',
    fromCache: false,
    offline: true,
  };
}

export function convertAmount(amount, fromCode, toCode, usdRates) {
  const from = String(fromCode || 'USD').toUpperCase();
  const to = String(toCode || 'CNY').toUpperCase();
  if (from === to) return { value: amount, rate: 1, inverse: 1 };

  const rFrom = usdRates[from] || FALLBACK_USD_RATES[from];
  const rTo = usdRates[to] || FALLBACK_USD_RATES[to];
  if (!rFrom || !rTo) return { value: 0, rate: 0, inverse: 0 };

  const rate = rTo / rFrom;
  const inverse = rFrom / rTo;
  return {
    value: amount * rate,
    rate,
    inverse,
  };
}

/**
 * Synchronously inspect local per-pair history cache without touching the network.
 * Returns { status: 'ready' | 'loading', history }.
 */
export function getCachedPairHistory(fromCode, toCode) {
  const from = String(fromCode || 'USD').toUpperCase();
  const to = String(toCode || 'CNY').toUpperCase();

  if (from === to) {
    return { status: 'ready', history: { supported: false, reason: '相同币种', points: [] } };
  }

  const fromInfo = CURRENCY_MAP.get(from);
  const toInfo = CURRENCY_MAP.get(to);
  if (!fromInfo?.ecb || !toInfo?.ecb) {
    return { status: 'ready', history: { supported: false, reason: '该币种暂无 ECB 历史曲线', points: [] } };
  }

  const cacheFile = path.join(HISTORY_CACHE_DIR, `${from}-${to}.json`);
  const cached = readJsonSafe(cacheFile);
  const now = Date.now();

  if (cached && Array.isArray(cached.points) && cached.points.length >= 2 && (now - cached.fetchedAt) < HISTORY_TTL_MS) {
    return { status: 'ready', history: cached };
  }

  return {
    status: 'loading',
    history: { supported: false, loading: true, from, to, points: [] },
  };
}

/**
 * Fetch 30-day historical rate series from Frankfurter (ECB) on demand for a given pair.
 * Returns { supported: boolean, points: [{ date, value }], min, max, avg, deltaPct }
 */
export async function getPairHistory(fromCode, toCode, { forceRefresh = false } = {}) {
  const from = String(fromCode || 'USD').toUpperCase();
  const to = String(toCode || 'CNY').toUpperCase();

  if (from === to) {
    return { supported: false, reason: '相同币种', points: [] };
  }

  const fromInfo = CURRENCY_MAP.get(from);
  const toInfo = CURRENCY_MAP.get(to);
  if (!fromInfo?.ecb || !toInfo?.ecb) {
    return { supported: false, reason: '该币种暂无 ECB 历史曲线', points: [] };
  }

  const cacheFile = path.join(HISTORY_CACHE_DIR, `${from}-${to}.json`);
  const cached = readJsonSafe(cacheFile);
  const now = Date.now();

  if (!forceRefresh && cached && Array.isArray(cached.points) && cached.points.length >= 2 && (now - cached.fetchedAt) < HISTORY_TTL_MS) {
    return cached;
  }

  const end = new Date();
  const start = new Date(end.getTime() - 32 * 24 * 60 * 60 * 1000);
  const url = `https://api.frankfurter.dev/v1/${formatDateYMD(start)}..${formatDateYMD(end)}?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`;

  try {
    const data = await fetchJsonWithTimeout(url, 4000);
    const ratesObj = data?.rates || {};
    const dates = Object.keys(ratesObj).sort();
    const points = [];
    for (const dt of dates) {
      const v = ratesObj[dt]?.[to];
      if (typeof v === 'number' && Number.isFinite(v)) {
        points.push({ date: dt, value: v });
      }
    }
    if (points.length >= 2) {
      const vals = points.map((p) => p.value);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      const first = vals[0];
      const last = vals[vals.length - 1];
      const deltaPct = first > 0 ? ((last - first) / first) * 100 : 0;

      const payload = {
        supported: true,
        from,
        to,
        fetchedAt: now,
        points,
        min,
        max,
        avg,
        first,
        last,
        deltaPct,
      };
      writeJsonAtomic(cacheFile, payload);
      return payload;
    }
  } catch {
    if (cached && Array.isArray(cached.points) && cached.points.length >= 2) {
      return cached;
    }
  }

  return { supported: false, reason: '历史走势加载失败', points: [] };
}

export function getChartDir() {
  const dir = path.join(CACHE_DIR, 'charts');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
