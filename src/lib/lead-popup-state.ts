/**
 * Persistent, consent-aware lead popup state manager.
 *
 * Balances high lead conversion for new visitors with zero repeated annoyance
 * for visitors who already submitted an enquiry, raised a support ticket, or
 * dismissed the popup. Stores only timestamps & counts (zero PII).
 */

import {
    LEAD_DONE_COOKIE_NAME,
    POPUP_STORAGE_KEY,
    getBrowserCookie,
    readCookieConsent,
    setBrowserCookie,
} from "@/lib/cookie-consent";

export const LEAD_CAPTURED_EVENT = "airlink:lead-captured";
export const OPEN_LEAD_POPUP_EVENT = "airlink:open-lead-popup";

const SESSION_DISMISSED_KEY = "airlink_popup_dismissed_session";
const SESSION_DONE_KEY = "airlink_popup_done_session";

const DAY_MS = 24 * 60 * 60 * 1000;
export const SUBMITTED_SUPPRESS_DAYS = 90;
export const OPT_OUT_SUPPRESS_DAYS = 90;
export const FIRST_DISMISS_COOLDOWN_DAYS = 7;
export const REPEAT_DISMISS_COOLDOWN_DAYS = 30;
export const LEAD_DONE_COOKIE_MAX_AGE = 60 * 60 * 24 * SUBMITTED_SUPPRESS_DAYS;

export interface LeadPopupState {
    submittedAt?: number;
    optedOutAt?: number;
    lastDismissedAt?: number;
    dismissCount?: number;
}

export const POPUP_EXCLUDED_PREFIXES = [
    "/admin",
    "/auth",
    "/portal",
    "/contact",
    "/coverage",
    "/speed-test",
    "/privacy",
    "/terms",
    "/cookies",
    "/reset-password",
] as const;

export function isPopupExcludedPath(pathname: string | null | undefined): boolean {
    if (!pathname) return false;
    return POPUP_EXCLUDED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
}

/**
 * Pure eligibility evaluator (tested directly in Vitest).
 */
export function evaluatePopupEligibility(options: {
    state: LeadPopupState | null;
    hasLeadDoneCookie: boolean;
    sessionSuppressed: boolean;
    now?: number;
}): boolean {
    if (options.hasLeadDoneCookie || options.sessionSuppressed) return false;

    const state = options.state;
    if (!state) return true;

    const now = options.now ?? Date.now();

    if (
        typeof state.submittedAt === "number" &&
        now - state.submittedAt < SUBMITTED_SUPPRESS_DAYS * DAY_MS
    ) {
        return false;
    }

    if (
        typeof state.optedOutAt === "number" &&
        now - state.optedOutAt < OPT_OUT_SUPPRESS_DAYS * DAY_MS
    ) {
        return false;
    }

    if (typeof state.lastDismissedAt === "number") {
        const cooldownDays =
            (state.dismissCount ?? 1) >= 2
                ? REPEAT_DISMISS_COOLDOWN_DAYS
                : FIRST_DISMISS_COOLDOWN_DAYS;
        if (now - state.lastDismissedAt < cooldownDays * DAY_MS) {
            return false;
        }
    }

    return true;
}

function canPersistFunctional(): boolean {
    const consent = readCookieConsent();
    // Respect explicit opt-out if visitor chose Essential Only; if undecided or
    // functional enabled, allow remembering form submission / dismissal preference.
    if (consent && !consent.functional) return false;
    return true;
}

function readStoredState(): LeadPopupState | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = window.localStorage.getItem(POPUP_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as LeadPopupState;
        return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
        return null;
    }
}

function writeStoredState(next: LeadPopupState): void {
    if (typeof window === "undefined" || !canPersistFunctional()) return;
    try {
        window.localStorage.setItem(POPUP_STORAGE_KEY, JSON.stringify(next));
    } catch {
        // Storage unavailable
    }
}

export function shouldAutoShowLeadPopup(): boolean {
    if (typeof window === "undefined") return false;

    let sessionSuppressed = false;
    try {
        sessionSuppressed =
            window.sessionStorage.getItem(SESSION_DISMISSED_KEY) === "1" ||
            window.sessionStorage.getItem(SESSION_DONE_KEY) === "1" ||
            window.sessionStorage.getItem("airlink_popup_success") === "1";
    } catch {
        sessionSuppressed = false;
    }

    const hasLeadDoneCookie = getBrowserCookie(LEAD_DONE_COOKIE_NAME) === "1";
    const state = readStoredState();

    return evaluatePopupEligibility({
        state,
        hasLeadDoneCookie,
        sessionSuppressed,
    });
}

/**
 * Call whenever a visitor submits ANY lead form or support ticket so the
 * availability popup cancels immediately and stays suppressed across visits.
 */
export function markLeadCaptured(): void {
    if (typeof window === "undefined") return;

    try {
        window.sessionStorage.setItem(SESSION_DONE_KEY, "1");
    } catch {
        // ignore
    }

    if (canPersistFunctional()) {
        const current = readStoredState() ?? {};
        writeStoredState({
            ...current,
            submittedAt: Date.now(),
        });
        setBrowserCookie(LEAD_DONE_COOKIE_NAME, "1", LEAD_DONE_COOKIE_MAX_AGE);
    }

    window.dispatchEvent(new Event(LEAD_CAPTURED_EVENT));
}

/**
 * Call when the visitor closes the popup without submitting (`X`, Esc, backdrop).
 * Guarantees zero repeat popups during this session plus a respectful multi-day cooldown.
 */
export function markPopupDismissed(): void {
    if (typeof window === "undefined") return;

    try {
        window.sessionStorage.setItem(SESSION_DISMISSED_KEY, "1");
    } catch {
        // ignore
    }

    if (canPersistFunctional()) {
        const current = readStoredState() ?? {};
        writeStoredState({
            ...current,
            lastDismissedAt: Date.now(),
            dismissCount: (current.dismissCount ?? 0) + 1,
        });
    }
}

/**
 * Call when the visitor clicks "No thanks, don't show again".
 */
export function markPopupOptedOut(): void {
    if (typeof window === "undefined") return;

    try {
        window.sessionStorage.setItem(SESSION_DISMISSED_KEY, "1");
    } catch {
        // ignore
    }

    if (canPersistFunctional()) {
        const current = readStoredState() ?? {};
        writeStoredState({
            ...current,
            optedOutAt: Date.now(),
        });
    }
}

/**
 * Opens the Lead Capture Popup on demand (e.g. from an explicit CTA button).
 */
export function openLeadPopupManually(): void {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(OPEN_LEAD_POPUP_EVENT));
    }
}
