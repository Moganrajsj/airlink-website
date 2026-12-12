/**
 * Shared support ticket vocabulary, types, action markers, and safe helpers.
 * Kept outside `"use server"` modules so Client Components and Server Actions
 * can share the same definitions.
 */

export const TICKET_CATEGORIES = [
    {
        value: "no_internet",
        label: "No Internet / Red LOS",
        shortLabel: "No Internet",
        defaultPriority: "urgent" as const,
        slaText: "Priority NOC dispatch — usually responded to within 30–60 mins.",
    },
    {
        value: "frequent_drops",
        label: "Frequent Disconnections",
        shortLabel: "Frequent Drops",
        defaultPriority: "high" as const,
        slaText: "Line stability check — our local engineer will reach out shortly.",
    },
    {
        value: "slow_speed",
        label: "Slow Speed / Buffering",
        shortLabel: "Slow Speed",
        defaultPriority: "medium" as const,
        slaText: "Speed & signal check — our team will inspect your fiber profile.",
    },
    {
        value: "router_wifi",
        label: "Wi-Fi / Router Issue",
        shortLabel: "Wi-Fi / Router",
        defaultPriority: "medium" as const,
        slaText: "Router configuration support — our team will call you shortly.",
    },
    {
        value: "billing_payment",
        label: "Billing & Payment",
        shortLabel: "Billing",
        defaultPriority: "medium" as const,
        slaText: "Accounts desk review — we will verify your invoice/payment soon.",
    },
    {
        value: "ott_activation",
        label: "OTT App Activation",
        shortLabel: "OTT Apps",
        defaultPriority: "low" as const,
        slaText: "OTT bundle support — we will verify your registered mobile link.",
    },
    {
        value: "shifting_relocation",
        label: "Relocation / Shifting",
        shortLabel: "Shifting",
        defaultPriority: "low" as const,
        slaText: "Feasibility & relocation scheduling — our local team will call.",
    },
    {
        value: "other",
        label: "Other Support Query",
        shortLabel: "Other",
        defaultPriority: "medium" as const,
        slaText: "Our 24/7 support desk has logged your request and will reach out.",
    },
] as const;

export type TicketCategory = (typeof TICKET_CATEGORIES)[number]["value"];

export const TICKET_PRIORITIES = [
    { value: "urgent", label: "Urgent" },
    { value: "high", label: "High" },
    { value: "medium", label: "Medium" },
    { value: "low", label: "Low" },
] as const;

export type TicketPriority = (typeof TICKET_PRIORITIES)[number]["value"];

export const TICKET_STATUSES = [
    { value: "open", label: "Open" },
    { value: "in_progress", label: "In Progress" },
    { value: "waiting_customer", label: "Waiting on Customer" },
    { value: "resolved", label: "Resolved" },
    { value: "closed", label: "Closed" },
    { value: "spam", label: "Spam" },
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number]["value"];

export const TICKET_SOURCES = [
    { value: "ai_assistant", label: "AI Chat" },
    { value: "website_form", label: "Website Form" },
    { value: "admin_manual", label: "Manual (Admin)" },
] as const;

export type TicketSource = (typeof TICKET_SOURCES)[number]["value"];

export type SupportActionHint =
    | {
          type: "raise_ticket";
          category: TicketCategory;
          priority: TicketPriority;
      }
    | {
          type: "track_ticket";
      }
    | {
          type: "business_quote";
      };

const VALID_CATEGORY_SET = new Set<string>(TICKET_CATEGORIES.map((c) => c.value));
const VALID_PRIORITY_SET = new Set<string>(TICKET_PRIORITIES.map((p) => p.value));
const VALID_STATUS_SET = new Set<string>(TICKET_STATUSES.map((s) => s.value));

export function isValidTicketCategory(value: unknown): value is TicketCategory {
    return typeof value === "string" && VALID_CATEGORY_SET.has(value);
}

export function isValidTicketPriority(value: unknown): value is TicketPriority {
    return typeof value === "string" && VALID_PRIORITY_SET.has(value);
}

export function isValidTicketStatus(value: unknown): value is TicketStatus {
    return typeof value === "string" && VALID_STATUS_SET.has(value);
}

export function getCategoryMeta(category: string) {
    return (
        TICKET_CATEGORIES.find((item) => item.value === category) ??
        TICKET_CATEGORIES[TICKET_CATEGORIES.length - 1]
    );
}

export function getPriorityLabel(priority: string): string {
    return TICKET_PRIORITIES.find((item) => item.value === priority)?.label ?? "Medium";
}

export function getStatusLabel(status: string): string {
    return TICKET_STATUSES.find((item) => item.value === status)?.label ?? status;
}

export function getSourceLabel(source: string): string {
    return TICKET_SOURCES.find((item) => item.value === source)?.label ?? source.replace(/_/g, " ");
}

/**
 * Generates a human-friendly ticket reference like `AIR-2612-4821`.
 * Collision checks happen on insert in the server action.
 */
export function generateTicketNumber(now: Date = new Date()): string {
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `AIR-${yy}${mm}-${rand}`;
}

export function normalizeTicketNumber(raw: string): string {
    return raw.trim().toUpperCase().replace(/\s+/g, "");
}

/**
 * Infers the best-matching complaint category & priority from free-text customer messages.
 */
export function inferCategoryFromText(text: string): {
    category: TicketCategory;
    priority: TicketPriority;
} {
    const lower = text.toLowerCase();

    const isBusiness =
        /\b(leased line|ill|dia|static ip|office internet|corporate|enterprise|business line)\b/.test(lower);

    if (
        /\b(red light|los\b|blinking red|fiber cut|cable cut|no internet|net not working|wifi not working|completely down|internet down|net down|offline|no connection)\b/.test(
            lower
        )
    ) {
        return { category: "no_internet", priority: "urgent" };
    }

    if (
        /\b(disconnect|dropping|drops|keeps cutting|fluctuat|unstable|intermittent|keeps going off)\b/.test(
            lower
        )
    ) {
        return { category: "frequent_drops", priority: isBusiness ? "urgent" : "high" };
    }

    if (/\b(slow|buffering|high ping|lag|low speed|not getting speed|speed issue)\b/.test(lower)) {
        return { category: "slow_speed", priority: isBusiness ? "urgent" : "medium" };
    }

    if (
        /\b(router|ont|modem|wifi password|wi-fi password|range|signal weak|ssid|5ghz|2\.4ghz)\b/.test(
            lower
        )
    ) {
        return { category: "router_wifi", priority: isBusiness ? "high" : "medium" };
    }

    if (
        /\b(bill|invoice|payment|recharge|deducted|refund|overcharged|receipt|autopay|due date)\b/.test(
            lower
        )
    ) {
        return { category: "billing_payment", priority: "medium" };
    }

    if (
        /\b(ott|hotstar|jiohotstar|sun nxt|sonyliv|zee5|prime|activation|app login)\b/.test(lower)
    ) {
        return { category: "ott_activation", priority: "low" };
    }

    if (/\b(shift|relocat|moving house|new address|transfer connection)\b/.test(lower)) {
        return { category: "shifting_relocation", priority: "low" };
    }

    return { category: "other", priority: isBusiness ? "high" : "medium" };
}

const COMPLETE_ACTION_REGEX =
    /\[\[ACTION:(RAISE_TICKET|TRACK_TICKET|BUSINESS_QUOTE)(?:\|([a-z0-9_-]+))?(?:\|([a-z0-9_-]+))?\]\]/gi;

// Strips an incomplete trailing `[[ACTION...` tag during live SSE streaming so
// visitors never see raw control syntax flash in the bubble.
const TRAILING_PARTIAL_ACTION_REGEX = /\[\[(?:A(?:C(?:T(?:I(?:O(?:N(?::[^\]]*)?)?)?)?)?)?)?$/i;

export function parseAssistantActions(rawText: string): {
    cleanText: string;
    supportAction?: SupportActionHint;
} {
    let supportAction: SupportActionHint | undefined;

    const stripped = rawText.replace(
        COMPLETE_ACTION_REGEX,
        (_match, actionRaw: string, catRaw?: string, prioRaw?: string) => {
            const action = actionRaw.toUpperCase();
            if (action === "TRACK_TICKET") {
                supportAction = { type: "track_ticket" };
            } else if (action === "BUSINESS_QUOTE") {
                supportAction = { type: "business_quote" };
            } else if (action === "RAISE_TICKET") {
                const category: TicketCategory = isValidTicketCategory(catRaw?.toLowerCase())
                    ? (catRaw!.toLowerCase() as TicketCategory)
                    : inferCategoryFromText(rawText).category;
                const fallbackPrio = getCategoryMeta(category).defaultPriority;
                const priority: TicketPriority = isValidTicketPriority(prioRaw?.toLowerCase())
                    ? (prioRaw!.toLowerCase() as TicketPriority)
                    : fallbackPrio;
                supportAction = { type: "raise_ticket", category, priority };
            }
            return "";
        }
    );

    const cleanText = stripped.replace(TRAILING_PARTIAL_ACTION_REGEX, "").trimEnd();
    return { cleanText, supportAction };
}
