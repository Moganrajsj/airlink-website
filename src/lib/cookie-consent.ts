/**
 * First-party cookie consent state and safe client helpers.
 * Stores only boolean preference flags and an ISO timestamp — zero PII.
 */

export const COOKIE_CONSENT_NAME = "airlink_cookie_consent";
export const LEAD_DONE_COOKIE_NAME = "airlink_lead_done";
export const POPUP_STORAGE_KEY = "airlink_popup_state_v1";

export const COOKIE_CONSENT_EVENT = "airlink:cookie-consent-changed";
export const OPEN_COOKIE_SETTINGS_EVENT = "airlink:open-cookie-settings";

export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days

export type OptionalCookieCategory = "functional" | "analytics" | "marketing";

export interface CookieConsentPreferences {
    version: 1;
    essential: true;
    functional: boolean;
    analytics: boolean;
    marketing: boolean;
    updatedAt: string;
}

export function createConsentPreferences(input: {
    functional: boolean;
    analytics: boolean;
    marketing: boolean;
    updatedAt?: string;
}): CookieConsentPreferences {
    return {
        version: 1,
        essential: true,
        functional: Boolean(input.functional),
        analytics: Boolean(input.analytics),
        marketing: Boolean(input.marketing),
        updatedAt: input.updatedAt ?? new Date().toISOString(),
    };
}

/** Parses a `document.cookie` header string into a key-value map. */
export function parseCookieString(cookieHeader: string): Record<string, string> {
    const out: Record<string, string> = {};
    if (!cookieHeader) return out;

    for (const part of cookieHeader.split(";")) {
        const idx = part.indexOf("=");
        if (idx <= 0) continue;
        const name = part.slice(0, idx).trim();
        const value = part.slice(idx + 1).trim();
        if (!name) continue;
        out[name] = value;
    }
    return out;
}

export function serializeConsentValue(prefs: CookieConsentPreferences): string {
    return encodeURIComponent(
        JSON.stringify({
            v: prefs.version,
            f: prefs.functional ? 1 : 0,
            a: prefs.analytics ? 1 : 0,
            m: prefs.marketing ? 1 : 0,
            t: prefs.updatedAt,
        })
    );
}

export function parseConsentValue(raw: string | undefined | null): CookieConsentPreferences | null {
    if (!raw) return null;
    try {
        const decoded = decodeURIComponent(raw);
        const parsed = JSON.parse(decoded) as Record<string, unknown>;
        if (!parsed || typeof parsed !== "object") return null;

        // Support compact (v/f/a/m/t) and verbose (version/functional/...) formats
        const version = parsed.v ?? parsed.version;
        if (version !== 1) return null;

        const functional = parsed.f !== undefined ? parsed.f === 1 || parsed.f === true : parsed.functional === true;
        const analytics = parsed.a !== undefined ? parsed.a === 1 || parsed.a === true : parsed.analytics === true;
        const marketing = parsed.m !== undefined ? parsed.m === 1 || parsed.m === true : parsed.marketing === true;
        const updatedAtRaw = parsed.t ?? parsed.updatedAt;
        const updatedAt =
            typeof updatedAtRaw === "string" && !Number.isNaN(Date.parse(updatedAtRaw))
                ? updatedAtRaw
                : new Date(0).toISOString();

        return {
            version: 1,
            essential: true,
            functional,
            analytics,
            marketing,
            updatedAt,
        };
    } catch {
        return null;
    }
}

export function buildCookieAttributeString(options: {
    name: string;
    value: string;
    maxAgeSeconds: number;
    isHttps?: boolean;
}): string {
    const secureFlag = options.isHttps ? "; Secure" : "";
    return `${options.name}=${options.value}; Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}; Path=/; SameSite=Lax${secureFlag}`;
}

function isBrowserHttps(): boolean {
    return typeof window !== "undefined" && window.location?.protocol === "https:";
}

export function getBrowserCookie(name: string): string | null {
    if (typeof document === "undefined") return null;
    const cookies = parseCookieString(document.cookie || "");
    return cookies[name] ?? null;
}

export function setBrowserCookie(name: string, value: string, maxAgeSeconds: number): void {
    if (typeof document === "undefined") return;
    document.cookie = buildCookieAttributeString({
        name,
        value,
        maxAgeSeconds,
        isHttps: isBrowserHttps(),
    });
}

export function expireBrowserCookie(name: string): void {
    if (typeof document === "undefined") return;
    const secureFlag = isBrowserHttps() ? "; Secure" : "";
    document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax${secureFlag}`;

    // Also attempt expiring apex/host domain cookies for third-party analytics/marketing
    if (typeof window !== "undefined" && window.location?.hostname) {
        const host = window.location.hostname;
        if (host.includes(".") && host !== "localhost") {
            document.cookie = `${name}=; Max-Age=0; Path=/; Domain=${host}; SameSite=Lax${secureFlag}`;
            const parts = host.split(".");
            if (parts.length >= 2) {
                const apex = `.${parts.slice(-2).join(".")}`;
                document.cookie = `${name}=; Max-Age=0; Path=/; Domain=${apex}; SameSite=Lax${secureFlag}`;
            }
        }
    }
}

export function readCookieConsent(): CookieConsentPreferences | null {
    const raw = getBrowserCookie(COOKIE_CONSENT_NAME);
    return parseConsentValue(raw);
}

let cachedRaw: string | null | undefined;
let cachedSnapshot: CookieConsentPreferences | null = null;

/**
 * Referentially-stable snapshot getter for React's `useSyncExternalStore`.
 */
export function getCookieConsentSnapshot(): CookieConsentPreferences | null {
    const raw = getBrowserCookie(COOKIE_CONSENT_NAME);
    if (raw === cachedRaw) return cachedSnapshot;
    cachedRaw = raw;
    cachedSnapshot = parseConsentValue(raw);
    return cachedSnapshot;
}

export function getServerCookieConsentSnapshot(): CookieConsentPreferences | null {
    return null;
}

export function subscribeCookieConsent(callback: () => void): () => void {
    if (typeof window === "undefined") return () => {};
    window.addEventListener(COOKIE_CONSENT_EVENT, callback);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, callback);
}

export function subscribeHydrated(): () => void {
    return () => {};
}

export function hasCookieConsent(category: OptionalCookieCategory): boolean {
    const prefs = readCookieConsent();
    if (!prefs) return false;
    return Boolean(prefs[category]);
}

/**
 * Saves visitor cookie preferences, cleans up any disabled non-essential cookies,
 * and notifies listeners across the page in real time.
 */
export function saveCookieConsent(input: {
    functional: boolean;
    analytics: boolean;
    marketing: boolean;
}): CookieConsentPreferences {
    const prefs = createConsentPreferences(input);

    setBrowserCookie(COOKIE_CONSENT_NAME, serializeConsentValue(prefs), CONSENT_MAX_AGE_SECONDS);

    if (!prefs.functional) {
        expireBrowserCookie(LEAD_DONE_COOKIE_NAME);
        if (typeof window !== "undefined") {
            try {
                window.localStorage.removeItem(POPUP_STORAGE_KEY);
            } catch {
                // Storage blocked
            }
        }
    }

    if (!prefs.analytics) {
        expireBrowserCookie("_ga");
        expireBrowserCookie("_gid");
        expireBrowserCookie("_gat");
        if (typeof document !== "undefined") {
            const all = parseCookieString(document.cookie || "");
            for (const key of Object.keys(all)) {
                if (key.startsWith("_ga_")) expireBrowserCookie(key);
            }
        }
    }

    if (!prefs.marketing) {
        expireBrowserCookie("_fbp");
        expireBrowserCookie("_fbc");
    }

    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT, { detail: prefs }));
    }

    return prefs;
}

export function openCookiePreferences(): void {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
    }
}
