// ============================================================
// Input Sanitization Utilities
// Prevents XSS by stripping dangerous content from user inputs
// ============================================================

/**
 * Strip HTML tags from a string
 */
export function stripHtml(input: string): string {
  return input.replace(/<[^>]*>/g, '');
}

/**
 * Escape HTML special characters to prevent XSS
 */
export function escapeHtml(input: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return input.replace(/[&<>"']/g, (char) => map[char] || char);
}

/**
 * Sanitize a search query — strip tags, trim, limit length
 */
export function sanitizeSearchQuery(input: string, maxLength = 200): string {
  return stripHtml(input).trim().slice(0, maxLength);
}

/**
 * Sanitize a text input field — strip tags, trim
 */
export function sanitizeTextInput(input: string, maxLength = 500): string {
  return stripHtml(input).trim().slice(0, maxLength);
}

/**
 * Sanitize a numeric input — ensure it's a valid number
 */
export function sanitizeNumericInput(input: string): number | null {
  const cleaned = input.replace(/[^0-9.\-]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

/**
 * Validate that a UUID is properly formatted
 */
export function isValidUUID(input: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(input);
}
