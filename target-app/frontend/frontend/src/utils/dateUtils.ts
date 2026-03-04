/**
 * Formats a date string (YYYY-MM-DD) to a user-friendly format
 * @param dateString - ISO date string (YYYY-MM-DD)
 * @returns Formatted date string (e.g., "Dec 25, 2023")
 */
export function formatDate(dateString: string): string {
  const date = new Date(dateString + 'T00:00:00');
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Formats a date string to a relative format (e.g., "Today", "Tomorrow", "Yesterday")
 * @param dateString - ISO date string (YYYY-MM-DD)
 * @returns Relative date string or formatted date if not within relative range
 */
export function formatRelativeDate(dateString: string): string {
  const date = new Date(dateString + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const diffInDays = Math.floor((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffInDays === 0) return 'Today';
  if (diffInDays === 1) return 'Tomorrow';
  if (diffInDays === -1) return 'Yesterday';
  if (diffInDays > 1 && diffInDays <= 7) return `In ${diffInDays} days`;
  if (diffInDays < -1 && diffInDays >= -7) return `${Math.abs(diffInDays)} days ago`;
  
  return formatDate(dateString);
}

/**
 * Checks if a date is overdue (before today)
 * @param dateString - ISO date string (YYYY-MM-DD)
 * @returns true if the date is before today
 */
export function isOverdue(dateString: string): boolean {
  const dueDate = new Date(dateString + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  return dueDate < today;
}

/**
 * Gets today's date in YYYY-MM-DD format
 * @returns Today's date string
 */
export function getTodayDate(): string {
  const today = new Date();
  return today.toISOString().split('T')[0];
}

/**
 * Converts a Date object to YYYY-MM-DD format
 * @param date - Date object
 * @returns ISO date string (YYYY-MM-DD)
 */
export function dateToISOString(date: Date): string {
  return date.toISOString().split('T')[0];
}