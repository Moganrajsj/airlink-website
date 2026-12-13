import { describe, expect, it } from "vitest";
import {
    FIRST_DISMISS_COOLDOWN_DAYS,
    REPEAT_DISMISS_COOLDOWN_DAYS,
    SUBMITTED_SUPPRESS_DAYS,
    evaluatePopupEligibility,
    isPopupExcludedPath,
} from "@/lib/lead-popup-state";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("lead-popup-state eligibility", () => {
    const now = Date.UTC(2026, 11, 13, 12, 0, 0);

    it("allows auto-show for brand new visitors", () => {
        expect(
            evaluatePopupEligibility({
                state: null,
                hasLeadDoneCookie: false,
                sessionSuppressed: false,
                now,
            })
        ).toBe(true);
    });

    it("suppresses when airlink_lead_done cookie is present even if localStorage is empty", () => {
        expect(
            evaluatePopupEligibility({
                state: null,
                hasLeadDoneCookie: true,
                sessionSuppressed: false,
                now,
            })
        ).toBe(false);
    });

    it("suppresses for 90 days after submission and allows again after window expires", () => {
        expect(
            evaluatePopupEligibility({
                state: { submittedAt: now - (SUBMITTED_SUPPRESS_DAYS - 1) * DAY_MS },
                hasLeadDoneCookie: false,
                sessionSuppressed: false,
                now,
            })
        ).toBe(false);

        expect(
            evaluatePopupEligibility({
                state: { submittedAt: now - (SUBMITTED_SUPPRESS_DAYS + 1) * DAY_MS },
                hasLeadDoneCookie: false,
                sessionSuppressed: false,
                now,
            })
        ).toBe(true);
    });

    it("enforces 7-day cooldown after 1st dismiss and 30-day cooldown after 2nd dismiss", () => {
        expect(
            evaluatePopupEligibility({
                state: { lastDismissedAt: now - (FIRST_DISMISS_COOLDOWN_DAYS - 1) * DAY_MS, dismissCount: 1 },
                hasLeadDoneCookie: false,
                sessionSuppressed: false,
                now,
            })
        ).toBe(false);

        expect(
            evaluatePopupEligibility({
                state: { lastDismissedAt: now - (FIRST_DISMISS_COOLDOWN_DAYS + 1) * DAY_MS, dismissCount: 1 },
                hasLeadDoneCookie: false,
                sessionSuppressed: false,
                now,
            })
        ).toBe(true);

        expect(
            evaluatePopupEligibility({
                state: { lastDismissedAt: now - (REPEAT_DISMISS_COOLDOWN_DAYS - 1) * DAY_MS, dismissCount: 2 },
                hasLeadDoneCookie: false,
                sessionSuppressed: false,
                now,
            })
        ).toBe(false);
    });

    it("excludes admin, auth, portal, contact, coverage, and legal routes", () => {
        expect(isPopupExcludedPath("/contact")).toBe(true);
        expect(isPopupExcludedPath("/coverage")).toBe(true);
        expect(isPopupExcludedPath("/cookies")).toBe(true);
        expect(isPopupExcludedPath("/admin/tickets")).toBe(true);
        expect(isPopupExcludedPath("/")).toBe(false);
        expect(isPopupExcludedPath("/plans")).toBe(false);
    });
});
