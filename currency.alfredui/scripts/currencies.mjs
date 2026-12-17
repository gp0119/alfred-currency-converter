export const CURRENCIES = [
  { code: 'CNY', symbol: '¥', flag: '🇨🇳', zh: '人民币', en: 'Chinese Yuan', aliases: ['rmb', 'cnh', '元', '块', '人民币', '中国'], decimals: 2, ecb: true },
  { code: 'USD', symbol: '$', flag: '🇺🇸', zh: '美元', en: 'US Dollar', aliases: ['us', 'dollar', 'usd', '刀', '美金', '美元', '美国'], decimals: 2, ecb: true },
  { code: 'HKD', symbol: 'HK$', flag: '🇭🇰', zh: '港币', en: 'Hong Kong Dollar', aliases: ['hk', '港币', '港元', '香港'], decimals: 2, ecb: true },
  { code: 'JPY', symbol: '¥', flag: '🇯🇵', zh: '日元', en: 'Japanese Yen', aliases: ['jp', 'yen', '日元', '日币', '日本'], decimals: 0, ecb: true },
  { code: 'EUR', symbol: '€', flag: '🇪🇺', zh: '欧元', en: 'Euro', aliases: ['eu', 'euro', '欧元', '欧洲'], decimals: 2, ecb: true },
  { code: 'GBP', symbol: '£', flag: '🇬🇧', zh: '英镑', en: 'British Pound', aliases: ['uk', 'pound', '英镑', '英国'], decimals: 2, ecb: true },
  { code: 'SGD', symbol: 'S$', flag: '🇸🇬', zh: '新加坡元', en: 'Singapore Dollar', aliases: ['sg', '新币', '坡币', '新加坡元', '新加坡'], decimals: 2, ecb: true },
  { code: 'KRW', symbol: '₩', flag: '🇰🇷', zh: '韩元', en: 'South Korean Won', aliases: ['kr', 'won', '韩元', '韩币', '韩国'], decimals: 0, ecb: true },
  { code: 'AUD', symbol: 'A$', flag: '🇦🇺', zh: '澳元', en: 'Australian Dollar', aliases: ['au', '澳元', '澳币', '澳大利亚', '澳洲'], decimals: 2, ecb: true },
  { code: 'CAD', symbol: 'C$', flag: '🇨🇦', zh: '加元', en: 'Canadian Dollar', aliases: ['ca', '加元', '加币', '加拿大'], decimals: 2, ecb: true },
  { code: 'CHF', symbol: 'CHF', flag: '🇨🇭', zh: '瑞士法郎', en: 'Swiss Franc', aliases: ['ch', '瑞郎', '瑞士法郎', '瑞士'], decimals: 2, ecb: true },
  { code: 'TWD', symbol: 'NT$', flag: '🪙', zh: '新台币', en: 'New Taiwan Dollar', aliases: ['tw', 'ntd', '台币', '新台币', '台湾'], decimals: 2, ecb: false },
  { code: 'MOP', symbol: 'MOP', flag: '🇲🇴', zh: '澳门元', en: 'Macanese Pataca', aliases: ['mo', '澳门元', '澳门币', '葡币', '澳门'], decimals: 2, ecb: false },
  { code: 'THB', symbol: '฿', flag: '🇹🇭', zh: '泰铢', en: 'Thai Baht', aliases: ['th', 'baht', '泰铢', '泰国'], decimals: 2, ecb: true },
  { code: 'MYR', symbol: 'RM', flag: '🇲🇾', zh: '马来西亚林吉特', en: 'Malaysian Ringgit', aliases: ['my', '马币', '林吉特', '马来西亚'], decimals: 2, ecb: true },
  { code: 'NZD', symbol: 'NZ$', flag: '🇳🇿', zh: '新西兰元', en: 'New Zealand Dollar', aliases: ['nz', '纽币', '新西兰元', '新西兰'], decimals: 2, ecb: true },
  { code: 'VND', symbol: '₫', flag: '🇻🇳', zh: '越南盾', en: 'Vietnamese Dong', aliases: ['vn', '越南盾', '越南'], decimals: 0, ecb: false },
  { code: 'IDR', symbol: 'Rp', flag: '🇮🇩', zh: '印尼盾', en: 'Indonesian Rupiah', aliases: ['id', '印尼盾', '印尼卢比', '印尼'], decimals: 0, ecb: true },
  { code: 'PHP', symbol: '₱', flag: '🇵🇭', zh: '菲律宾比索', en: 'Philippine Peso', aliases: ['ph', '比索', '菲律宾'], decimals: 2, ecb: true },
  { code: 'INR', symbol: '₹', flag: '🇮🇳', zh: '印度卢比', en: 'Indian Rupee', aliases: ['in', '卢比', '印度'], decimals: 2, ecb: true },
  { code: 'AED', symbol: 'AED', flag: '🇦🇪', zh: '阿联酋迪拉姆', en: 'UAE Dirham', aliases: ['ae', 'dubai', '迪拉姆', '阿联酋', '迪拜'], decimals: 2, ecb: false },
  { code: 'SAR', symbol: 'SAR', flag: '🇸🇦', zh: '沙特里亚尔', en: 'Saudi Riyal', aliases: ['sa', '里亚尔', '沙特'], decimals: 2, ecb: false },
  { code: 'RUB', symbol: '₽', flag: '🇷🇺', zh: '俄罗斯卢布', en: 'Russian Ruble', aliases: ['ru', '卢布', '俄罗斯'], decimals: 2, ecb: false },
  { code: 'TRY', symbol: '₺', flag: '🇹🇷', zh: '土耳其里拉', en: 'Turkish Lira', aliases: ['tr', '里拉', '土耳其'], decimals: 2, ecb: true },
  { code: 'BRL', symbol: 'R$', flag: '🇧🇷', zh: '巴西雷亚尔', en: 'Brazilian Real', aliases: ['br', '雷亚尔', '巴西'], decimals: 2, ecb: true },
  { code: 'MXN', symbol: 'MX$', flag: '🇲🇽', zh: '墨西哥比索', en: 'Mexican Peso', aliases: ['mx', '墨西哥比索', '墨西哥'], decimals: 2, ecb: true },
  { code: 'SEK', symbol: 'kr', flag: '🇸🇪', zh: '瑞典克朗', en: 'Swedish Krona', aliases: ['se', '瑞典克朗', '瑞典'], decimals: 2, ecb: true },
  { code: 'NOK', symbol: 'kr', flag: '🇳🇴', zh: '挪威克朗', en: 'Norwegian Krone', aliases: ['no', '挪威克朗', '挪威'], decimals: 2, ecb: true },
  { code: 'DKK', symbol: 'kr', flag: '🇩🇰', zh: '丹麦克朗', en: 'Danish Krone', aliases: ['dk', '丹麦克朗', '丹麦'], decimals: 2, ecb: true },
  { code: 'PLN', symbol: 'zł', flag: '🇵🇱', zh: '波兰兹罗提', en: 'Polish Zloty', aliases: ['pl', '兹罗提', '波兰'], decimals: 2, ecb: true },
  { code: 'CZK', symbol: 'Kč', flag: '🇨🇿', zh: '捷克克朗', en: 'Czech Koruna', aliases: ['cz', '捷克克朗', '捷克'], decimals: 2, ecb: true },
  { code: 'HUF', symbol: 'Ft', flag: '🇭🇺', zh: '匈牙利福林', en: 'Hungarian Forint', aliases: ['hu', '福林', '匈牙利'], decimals: 0, ecb: true },
  { code: 'ZAR', symbol: 'R', flag: '🇿🇦', zh: '南非兰特', en: 'South African Rand', aliases: ['za', '兰特', '南非'], decimals: 2, ecb: true },
  { code: 'ILS', symbol: '₪', flag: '🇮🇱', zh: '以色列新谢克尔', en: 'Israeli Shekel', aliases: ['il', '谢克尔', '以色列'], decimals: 2, ecb: true },
  { code: 'ARS', symbol: 'AR$', flag: '🇦🇷', zh: '阿根廷比索', en: 'Argentine Peso', aliases: ['ar', '阿根廷比索', '阿根廷'], decimals: 2, ecb: false },
  { code: 'CLP', symbol: 'CL$', flag: '🇨🇱', zh: '智利比索', en: 'Chilean Peso', aliases: ['cl', '智利比索', '智利'], decimals: 0, ecb: false },
];

export const CURRENCY_MAP = new Map(CURRENCIES.map((c) => [c.code, c]));

// Fallback snapshot rates (base USD) in case user is completely offline on first run
export const FALLBACK_USD_RATES = {
  USD: 1,
  CNY: 6.7073,
  HKD: 7.8342,
  JPY: 161.88,
  EUR: 0.948,
  GBP: 0.789,
  TWD: 33.12,
  SGD: 1.345,
  KRW: 1412.5,
  AUD: 1.548,
  CAD: 1.402,
  CHF: 0.884,
  MOP: 8.069,
  THB: 34.45,
  MYR: 4.42,
  NZD: 1.695,
  VND: 25420,
  IDR: 15980,
  PHP: 58.65,
  INR: 84.75,
  AED: 3.6725,
  SAR: 3.75,
  RUB: 98.5,
  TRY: 34.9,
  BRL: 5.98,
  MXN: 20.15,
  SEK: 10.92,
  NOK: 11.08,
  DKK: 7.07,
  PLN: 4.06,
  CZK: 23.85,
  HUF: 389.5,
  ZAR: 18.12,
  ILS: 3.62,
  ARS: 1015,
  CLP: 978,
};

const SYMBOL_TO_CODE = [
  ['HK$', 'HKD'],
  ['NT$', 'TWD'],
  ['MOP$', 'MOP'],
  ['NZ$', 'NZD'],
  ['MX$', 'MXN'],
  ['AR$', 'ARS'],
  ['CL$', 'CLP'],
  ['US$', 'USD'],
  ['S$', 'SGD'],
  ['A$', 'AUD'],
  ['C$', 'CAD'],
  ['R$', 'BRL'],
  ['RM', 'MYR'],
  ['￥', 'CNY'],
  ['¥', 'CNY'],
  ['$', 'USD'],
  ['€', 'EUR'],
  ['£', 'GBP'],
  ['₩', 'KRW'],
  ['฿', 'THB'],
  ['₫', 'VND'],
  ['₱', 'PHP'],
  ['₹', 'INR'],
  ['₽', 'RUB'],
  ['₺', 'TRY'],
  ['₪', 'ILS'],
];

const ALIAS_MAP = new Map();
for (const c of CURRENCIES) {
  ALIAS_MAP.set(c.code.toLowerCase(), c.code);
  ALIAS_MAP.set(c.zh.toLowerCase(), c.code);
  ALIAS_MAP.set(c.en.toLowerCase(), c.code);
  for (const alias of c.aliases) {
    ALIAS_MAP.set(alias.toLowerCase(), c.code);
  }
}

export function resolveCurrencyToken(token) {
  if (!token) return null;
  const clean = String(token).trim().toLowerCase();
  if (!clean) return null;
  if (ALIAS_MAP.has(clean)) return ALIAS_MAP.get(clean);
  return null;
}

export function getCurrencyInfo(code) {
  return CURRENCY_MAP.get(String(code || '').toUpperCase()) || CURRENCY_MAP.get('USD');
}

export function buildPickerItems() {
  return CURRENCIES.map((c) => ({
    text: `${c.flag} ${c.code} · ${c.zh}`,
    value: c.code,
  }));
}

export function formatAmount(value, code, { compact = false } = {}) {
  if (!Number.isFinite(value)) return '0.00';
  const info = getCurrencyInfo(code);
  const abs = Math.abs(value);
  let decimals = info.decimals;
  if (abs > 0 && abs < 0.01) {
    decimals = 6;
  } else if (abs > 0 && abs < 1 && decimals === 0) {
    decimals = 2;
  } else if (compact && abs >= 1000000) {
    decimals = 0;
  }
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPlainNumber(value, code) {
  if (!Number.isFinite(value)) return '0';
  const info = getCurrencyInfo(code);
  const abs = Math.abs(value);
  let decimals = info.decimals;
  if (abs > 0 && abs < 0.01) decimals = 6;
  else if (abs > 0 && abs < 1 && decimals === 0) decimals = 2;
  return value.toFixed(decimals);
}

export function formatRate(rate) {
  if (!Number.isFinite(rate) || rate <= 0) return '—';
  if (rate >= 1000) return rate.toFixed(2);
  if (rate >= 100) return rate.toFixed(3);
  if (rate >= 1) return rate.toFixed(4);
  if (rate >= 0.01) return rate.toFixed(4);
  return rate.toFixed(6);
}

/**
 * Safely evaluate a simple math expression like "199*3", "500 + 120.5", "(80+20)/2", "2.5k", "1.2w"
 */
export function evaluateAmountExpression(raw) {
  const input = String(raw || '').trim();
  if (!input) return { ok: false, value: 0, isExpression: false, cleaned: '' };

  // Normalize full-width digits/operators, remove commas and currency symbols
  let s = input
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/，/g, ',')
    .replace(/＋/g, '+')
    .replace(/－/g, '-')
    .replace(/[×xX＊]/g, '*')
    .replace(/[÷／]/g, '/')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/,/g, '')
    .replace(/^\s*(?:HK\$|NT\$|MOP\$|NZ\$|MX\$|US\$|S\$|A\$|C\$|R\$|RM|[¥￥$€£₩฿₫₱₹₽₺₪])\s*/i, '')
    .trim();

  // Support shorthand suffixes: k/K, w/W/万, m/M
  s = s.replace(/(\d+(?:\.\d+)?)\s*(k)\b/gi, '($1*1000)');
  s = s.replace(/(\d+(?:\.\d+)?)\s*(m)\b/gi, '($1*1000000)');
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:w|万)/gi, '($1*10000)');

  // Strictly validate allowed math tokens only
  if (!/^[0-9+\-*/().\s]+$/.test(s)) {
    const numMatch = s.match(/-?\d+(?:\.\d+)?/);
    if (numMatch) {
      const n = Number(numMatch[0]);
      if (Number.isFinite(n)) return { ok: true, value: Math.max(0, n), isExpression: false, cleaned: numMatch[0] };
    }
    return { ok: false, value: 0, isExpression: false, cleaned: s };
  }

  const isExpression = /[+\-*/()]/.test(s.replace(/^-/, ''));
  try {
    const val = Function(`"use strict"; return (${s});`)();
    if (typeof val === 'number' && Number.isFinite(val)) {
      return { ok: true, value: Math.max(0, val), isExpression, cleaned: s };
    }
  } catch {
    // ignore incomplete expression while user is still typing (e.g. "100+")
  }
  return { ok: false, value: 0, isExpression, cleaned: s };
}

/**
 * Parse natural launch query such as:
 *   "100 usd"
 *   "500 jpy to cny"
 *   "$49.99"
 *   "¥2000 换 美元"
 *   "199*3 eur cny"
 *   "usd cny"
 */
export function parseLaunchQuery(rawQuery, defaultFrom = 'USD', defaultTo = 'CNY') {
  const raw = String(rawQuery || '').trim();
  const result = {
    amountText: '',
    hasExplicitAmount: false,
    from: CURRENCY_MAP.has(defaultFrom) ? defaultFrom : 'USD',
    to: CURRENCY_MAP.has(defaultTo) ? defaultTo : 'CNY',
  };
  if (!raw) return result;

  let working = raw;
  let detectedSymbolCode = null;

  for (const [sym, code] of SYMBOL_TO_CODE) {
    const idx = working.toUpperCase().indexOf(sym.toUpperCase());
    if (idx !== -1) {
      detectedSymbolCode = code;
      working = working.slice(0, idx) + ' ' + working.slice(idx + sym.length);
      break;
    }
  }

  // Extract math/number prefix or token (only treat k/w/m as multiplier when not part of a currency code like krw/myr/mxn)
  const exprMatch = working.match(/(\d[\d,.\s+\-*/()×÷]*(?:[kKwWmM万](?![a-zA-Z]))?)/);
  if (exprMatch) {
    const candidate = exprMatch[1].trim();
    const evaled = evaluateAmountExpression(candidate);
    if (evaled.ok && evaled.value > 0) {
      result.amountText = candidate.replace(/\s+/g, '');
      result.hasExplicitAmount = true;
      working = working.replace(exprMatch[1], ' ');
    }
  }

  // Extract currency codes / Chinese names from remaining text
  const cleaned = working
    .replace(/\b(to|in|into|as|->|=>)\b/gi, ' ')
    .replace(/(?:换算|换成|转为|转成|兑|换|到|转|等于|是多少|->|=>|→)/g, ' ');

  const tokens = cleaned
    .split(/[\s,;/]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const foundCodes = [];
  if (detectedSymbolCode) foundCodes.push(detectedSymbolCode);

  for (const tok of tokens) {
    const code = resolveCurrencyToken(tok);
    if (code && !foundCodes.includes(code)) {
      foundCodes.push(code);
    } else {
      // Check substring match for Chinese currency names glued together
      for (const c of CURRENCIES) {
        const candidates = [c.zh, ...c.aliases.filter((a) => /[\u4e00-\u9fa5]/.test(a))];
        for (const alias of candidates) {
          if (alias.length >= 2 && tok.includes(alias) && !foundCodes.includes(c.code)) {
            foundCodes.push(c.code);
          }
        }
      }
    }
  }

  if (foundCodes.length >= 2) {
    result.from = foundCodes[0];
    result.to = foundCodes[1];
  } else if (foundCodes.length === 1) {
    result.from = foundCodes[0];
    if (result.from === result.to) {
      result.to = result.from === 'CNY' ? 'USD' : 'CNY';
    }
  }

  return result;
}
