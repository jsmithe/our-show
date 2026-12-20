import { findSavedShow, type Household } from './household.ts';
import type { Show } from './tv.ts';

// Apply household-specific exclusions locally before limiting the visible batch.
export function unsavedMatches(state: Household, results: Show[]) {
  return results.filter(show => !findSavedShow(state, show)).slice(0, 6);
}
