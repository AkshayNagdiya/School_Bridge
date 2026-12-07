import { ApiError } from './ApiError';
import type { ContactMatch } from './contactScan';

export function apiErrorFromMatches(matches: ContactMatch[], message: string): void {
  if (matches.length === 0) return;
  throw ApiError.badRequest('CONTACT_DETAILS_NOT_ALLOWED', message, {
    matches: matches.map((m) => m.label),
  });
}
