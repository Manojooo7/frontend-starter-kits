export function dateFromIso(value: string | null | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;

  const [year = 0, month = 0, day = 0] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return Number.isNaN(date.getTime()) || toIsoDate(date) !== value ? undefined : date;
}

export function toIsoDate(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function formatDate(value: string | null | undefined): string {
  const date = dateFromIso(value);
  if (!date) return 'dd-mm-yyyy';

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
    .format(date)
    .replaceAll('/', '-');
}

/** Normalizes supported date formats into dd-mm-yyyy. */
export function normalizeDateInput(value: string) {
  const input = String(value ?? '').trim();

  // Format: YYYY-MM-DD or YYYY/MM/DD
  const yearFirst = /^(\d{4})[-/](\d{2})[-/](\d{2})$/.exec(input);

  if (yearFirst) {
    const [, year, month, day] = yearFirst;
    return `${day}-${month}-${year}`;
  }

  // Format: DD-MM-YYYY or DD/MM/YYYY
  const dayFirst = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(input);

  if (dayFirst) {
    const [, day, month, year] = dayFirst;
    return `${day}-${month}-${year}`;
  }

  // Preserve existing behavior for partial input.
  const digits = input.replace(/\D/g, '').slice(0, 8);

  if (digits.length <= 2) return digits;
  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  }

  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

/** Keeps a manual edit in place rather than shifting later date segments left. */
export function sanitizeDateInput(value: string) {
  return value.replaceAll(/[^\d-]/g, '').slice(0, 10);
}

/** Auto-adds separators only while the user is typing forward at the end. */
export function addTrailingDateSeparator(
  value: string,
  inputType: string | undefined,
  cursorPosition: number | null,
) {
  const isTypingAtEnd = inputType === 'insertText' && cursorPosition === value.length;
  if (!isTypingAtEnd) return value;

  return /^\d{2}$/.test(value) || /^\d{2}-\d{2}$/.test(value) ? `${value}-` : value;
}

/** Returns an ISO date only when a complete displayed date is a real calendar date. */
export function parseDateInput(value: string) {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (!match) return undefined;

  const [, day, month, year] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  const isValidDate =
    date.getFullYear() === Number(year) &&
    date.getMonth() === Number(month) - 1 &&
    date.getDate() === Number(day);

  return isValidDate ? `${year}-${month}-${day}` : undefined;
}
