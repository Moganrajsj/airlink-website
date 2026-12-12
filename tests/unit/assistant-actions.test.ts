import { describe, expect, it } from "vitest";
import { parseAssistantActions } from "@/lib/tickets";
import {
    ESCALATION_CONTACTS,
    SUPPORT_DEPARTMENTS,
    SUPPORT_DESK,
    isDepartmentId,
} from "@/data/supportDesk";

describe("parseAssistantActions", () => {
    it("parses RAISE_TICKET with explicit category and priority and strips the marker", () => {
        const raw =
            "Thank you for reporting this outage.\n• Please check the fiber patch cord.\nPlease select Raise Support Ticket below.\n[[ACTION:RAISE_TICKET|no_internet|urgent]]";

        const result = parseAssistantActions(raw);

        expect(result.supportAction).toEqual({
            type: "raise_ticket",
            category: "no_internet",
            priority: "urgent",
        });
        expect(result.cleanText).toBe(
            "Thank you for reporting this outage.\n• Please check the fiber patch cord.\nPlease select Raise Support Ticket below."
        );
        expect(result.cleanText).not.toContain("[[ACTION");
    });

    it("falls back to inferred category and default priority when RAISE_TICKET slugs are invalid or omitted", () => {
        const raw =
            "Our billing desk can review the deducted payment.\n[[ACTION:RAISE_TICKET|unknown_slug|bogus]]";

        const result = parseAssistantActions(raw);

        expect(result.supportAction).toEqual({
            type: "raise_ticket",
            category: "billing_payment",
            priority: "medium",
        });
        expect(result.cleanText).toBe("Our billing desk can review the deducted payment.");
    });

    it("parses TRACK_TICKET and strips the marker", () => {
        const raw =
            "Please select Track Ticket Status below to view your updates.\n[[ACTION:TRACK_TICKET]]";

        const result = parseAssistantActions(raw);

        expect(result.supportAction).toEqual({ type: "track_ticket" });
        expect(result.cleanText).toBe("Please select Track Ticket Status below to view your updates.");
    });

    it("parses BUSINESS_QUOTE and strips the marker", () => {
        const raw =
            "Thank you for enquiring about Dedicated Internet Leased Lines.\n• Select Open Business Quote Form below.\n[[ACTION:BUSINESS_QUOTE]]";

        const result = parseAssistantActions(raw);

        expect(result.supportAction).toEqual({ type: "business_quote" });
        expect(result.cleanText).toBe(
            "Thank you for enquiring about Dedicated Internet Leased Lines.\n• Select Open Business Quote Form below."
        );
        expect(result.cleanText).not.toContain("BUSINESS_QUOTE");
    });

    it("handles lowercase action markers case-insensitively", () => {
        const raw = "Please complete the enterprise quote form.\n[[action:business_quote]]";
        const result = parseAssistantActions(raw);

        expect(result.supportAction).toEqual({ type: "business_quote" });
        expect(result.cleanText).toBe("Please complete the enterprise quote form.");
    });

    it.each([
        ["Hello there. [[", "Hello there."],
        ["Checking your line.\n[[ACT", "Checking your line."],
        ["Open the quote form.\n[[ACTION:BUSI", "Open the quote form."],
        ["Please raise a ticket.\n[[ACTION:RAISE_TICKET|slow_speed|med", "Please raise a ticket."],
    ])("strips incomplete trailing streaming marker: %s", (raw, expectedText) => {
        const result = parseAssistantActions(raw);

        expect(result.cleanText).toBe(expectedText);
        expect(result.supportAction).toBeUndefined();
    });

    it("leaves plain assistant text untouched when no marker is present", () => {
        const raw = "Thank you for contacting Airlink Customer Care.\n• 200 Mbps is ₹899/month.";
        const result = parseAssistantActions(raw);

        expect(result.cleanText).toBe(raw);
        expect(result.supportAction).toBeUndefined();
    });
});

describe("supportDesk department whitelist", () => {
    it("accepts only the four configured departments", () => {
        expect(SUPPORT_DEPARTMENTS.map((d) => d.id)).toEqual([
            "sales",
            "support",
            "billing",
            "business",
        ]);
        expect(isDepartmentId("sales")).toBe(true);
        expect(isDepartmentId("support")).toBe(true);
        expect(isDepartmentId("billing")).toBe(true);
        expect(isDepartmentId("business")).toBe(true);
        expect(isDepartmentId("admin")).toBe(false);
        expect(isDepartmentId("")).toBe(false);
        expect(isDepartmentId(null)).toBe(false);
        expect(isDepartmentId(undefined)).toBe(false);
    });

    it("preserves required desk metadata, SLAs, and escalation contacts", () => {
        expect(SUPPORT_DESK.name).toBe("Airlink Customer Care");
        expect(SUPPORT_DESK.privacyNote).toBe(
            "Chats may be recorded for quality and training. Never share OTPs, passwords or card details."
        );
        expect(ESCALATION_CONTACTS.nocPhoneDisplay).toBe("+91 93445 84000");
        expect(ESCALATION_CONTACTS.whatsappDisplay).toBe("+91 93452 17979");
        expect(ESCALATION_CONTACTS.email).toBe("info@srirambroadband.com");
    });
});
