import { describe, expect, it } from "vitest";
import {
    CONSENT_MAX_AGE_SECONDS,
    COOKIE_CONSENT_NAME,
    buildCookieAttributeString,
    createConsentPreferences,
    parseConsentValue,
    parseCookieString,
    serializeConsentValue,
} from "@/lib/cookie-consent";

describe("cookie-consent helpers", () => {
    it("round-trips serialized consent preferences cleanly", () => {
        const prefs = createConsentPreferences({
            functional: true,
            analytics: false,
            marketing: true,
            updatedAt: "2026-12-13T07:00:00.000Z",
        });

        const encoded = serializeConsentValue(prefs);
        const decoded = parseConsentValue(encoded);

        expect(decoded).toEqual({
            version: 1,
            essential: true,
            functional: true,
            analytics: false,
            marketing: true,
            updatedAt: "2026-12-13T07:00:00.000Z",
        });
    });

    it("returns null on missing, malformed, or tampered consent values", () => {
        expect(parseConsentValue(null)).toBeNull();
        expect(parseConsentValue("")).toBeNull();
        expect(parseConsentValue("not-json")).toBeNull();
        expect(parseConsentValue(encodeURIComponent(JSON.stringify({ v: 99, f: 1 })))).toBeNull();
    });

    it("parses standard cookie header strings", () => {
        const parsed = parseCookieString("foo=bar; airlink_lead_done=1; airlink_cookie_consent=%7B%7D");
        expect(parsed.foo).toBe("bar");
        expect(parsed.airlink_lead_done).toBe("1");
        expect(parsed.airlink_cookie_consent).toBe("%7B%7D");
    });

    it("builds SameSite=Lax cookie strings with Secure on HTTPS", () => {
        const httpCookie = buildCookieAttributeString({
            name: COOKIE_CONSENT_NAME,
            value: "abc",
            maxAgeSeconds: CONSENT_MAX_AGE_SECONDS,
            isHttps: false,
        });
        expect(httpCookie).toBe("airlink_cookie_consent=abc; Max-Age=15552000; Path=/; SameSite=Lax");

        const httpsCookie = buildCookieAttributeString({
            name: COOKIE_CONSENT_NAME,
            value: "abc",
            maxAgeSeconds: CONSENT_MAX_AGE_SECONDS,
            isHttps: true,
        });
        expect(httpsCookie).toContain("; Secure");
    });
});
