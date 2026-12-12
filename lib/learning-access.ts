import { canAccessCurriculumDay } from "@/lib/payments/verify";

/** Keep the anonymous preview separate from the signed-in payment policy. */
export function canAccessLearningDay(
  dayNumber: number,
  isSignedIn: boolean,
  hasActiveEntitlement: boolean,
  paywallEnabled: boolean
): boolean {
  if (!isSignedIn) {
    return Number.isInteger(dayNumber) && dayNumber >= 1 && dayNumber <= 2;
  }
  return canAccessCurriculumDay(dayNumber, hasActiveEntitlement, paywallEnabled);
}
