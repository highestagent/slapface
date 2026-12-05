const CURRENCY_SYMBOLS: Record<string, string> = {
  usd: '$',
  eur: '€',
  gbp: '£',
  jpy: '¥',
  krw: '₩',
  inr: '₹',
  btc: '₿',
  eth: 'Ξ',
  sol: 'SOL ',
};

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function getCurrencyPrefix(currency: string): string {
  const normalized = currency.toLowerCase();
  return CURRENCY_SYMBOLS[normalized] ?? `${currency.toUpperCase()} `;
}

export interface SplitPriceParts {
  whole: string;
  fraction: string;
  suffix: string;
}

export function formatSplitPrice(
  value: number | null | undefined,
  currency: string = 'usd',
  isNativeCrypto: boolean = false,
): SplitPriceParts {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return { whole: '—', fraction: '', suffix: '' };
  }

  if (isNativeCrypto) {
    const abs = Math.abs(value);
    const decimals = abs >= 100 ? 1 : abs >= 1 ? 2 : abs >= 0.01 ? 4 : 6;
    const formatted = value.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    const [whole = formatted, frac] = formatted.split('.');
    return {
      whole,
      fraction: frac ? `.${frac}` : '',
      suffix: ` ${currency.toUpperCase()}`,
    };
  }

  const prefix = getCurrencyPrefix(currency);
  const abs = Math.abs(value);

  if (abs === 0) {
    return { whole: `${prefix}0`, fraction: '.00', suffix: '' };
  }

  if (abs < 0.0001) {
    const fixed = value.toFixed(8).replace(/0+$/, '');
    const [intPart = '0', fracPart = ''] = fixed.split('.');
    return { whole: `${prefix}${intPart}`, fraction: fracPart ? `.${fracPart}` : '', suffix: '' };
  }

  const decimals = abs >= 1000 ? 2 : abs >= 1 ? 2 : abs >= 0.01 ? 4 : 6;
  const formatted = value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const [intPart = formatted, fracPart] = formatted.split('.');

  return {
    whole: `${prefix}${intPart}`,
    fraction: fracPart ? `.${fracPart}` : '',
    suffix: '',
  };
}

export function formatCompactCurrency(
  value: number | null | undefined,
  currency: string = 'usd',
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  const prefix = getCurrencyPrefix(currency);
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}${prefix}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${prefix}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${prefix}${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}${prefix}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${prefix}${abs.toFixed(2)}`;
}

export function formatCompactNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return value.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

export function formatSignedPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '0.00%';
  }
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatSentimentLabel(sentiment: string): string {
  return sentiment
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}
