import { format } from 'date-fns';

// Change the currency and language here, once.
const LOCALE = 'en-US';
const CURRENCY = 'USD';

const money = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY });
const shortMoney = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  notation: 'compact',
  maximumFractionDigits: 1,
});

export const formatMoney = (value: number) => money.format(value);
/** $12.3K, for tiles and chart axes. */
export const formatShortMoney = (value: number) => shortMoney.format(value);

/** A moment (ISO timestamp) as a day in the reader's time zone. */
export const formatDay = (timestamp: string) => format(new Date(timestamp), 'd MMM yyyy');
