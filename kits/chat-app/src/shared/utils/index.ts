import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export { truncateText } from './truncateText';
export { displayValue, isEmptyValue, joinLabel, withCode } from './displayValue';
export { formatDisplayLabel } from './formatDisplayLabel';
export { downloadResponseFile } from './downloadResponseFile';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
