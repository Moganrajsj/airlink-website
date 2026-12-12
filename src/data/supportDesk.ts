/**
 * Airlink Customer Care desk configuration.
 *
 * This is the single place to edit departments, working hours, response
 * commitments (SLAs) and escalation contacts used by the AI chat and its
 * server prompt. Plain data only: no Tailwind class strings belong here
 * (Tailwind does not scan `src/data`).
 */

export type DepartmentId = "sales" | "support" | "billing" | "business";

export interface SupportDepartment {
    id: DepartmentId;
    /** Full name shown on the department card and the active chip. */
    name: string;
    /** One-line description of what the desk handles. */
    description: string;
    /** Working hours, shown verbatim. */
    hours: string;
    /** First-response commitment, shown verbatim. */
    sla: string;
    /** Formal opening message posted when the customer picks this desk. */
    intro: string;
    /** Suggested first questions shown as quick replies. */
    quickReplies: string[];
    /** Composer placeholder while this desk is active. */
    placeholder: string;
}

export const SUPPORT_DEPARTMENTS: readonly SupportDepartment[] = [
    {
        id: "sales",
        name: "Sales & New Connection",
        description: "New home connections, plan selection and upgrades.",
        hours: "9 AM – 8 PM, all days",
        sla: "Callback within 2 working hours",
        intro: "You are connected to Sales & New Connection. I can help you choose a plan, check service availability in your area and arrange a callback. To begin, please share your locality and PIN code.",
        quickReplies: ["Compare home plans", "Check availability in my area", "Upgrade my current plan"],
        placeholder: "Type your locality, PIN code or question",
    },
    {
        id: "support",
        name: "Technical Support",
        description: "Outages, slow speed, Wi-Fi, router and OTT activation.",
        hours: "24×7",
        sla: "Outages: 30–60 min · other issues: same day",
        intro: "You are connected to Technical Support. Please describe the issue and the lights shown on your router, and I will guide you through the next steps or raise a support ticket.",
        quickReplies: ["No internet / red light", "Slow speed or buffering", "Frequent disconnections"],
        placeholder: "Describe the issue you are facing",
    },
    {
        id: "billing",
        name: "Billing & Accounts",
        description: "Invoices, payments, refunds and renewals.",
        hours: "10 AM – 6 PM, Mon–Sat",
        sla: "Within 1 working day",
        intro: "You are connected to Billing & Accounts. I can help with invoices, payments, renewals and refunds. Please note that you should never share card details, OTPs or passwords in this chat.",
        quickReplies: ["Payment deducted but not updated", "Request an invoice correction", "Check my renewal date"],
        placeholder: "Describe your billing query",
    },
    {
        id: "business",
        name: "Business / Enterprise",
        description: "Leased lines (ILL), static IP, SD-WAN and multi-site.",
        hours: "9 AM – 7 PM, Mon–Sat",
        sla: "Account manager within 4 working hours",
        intro: "You are connected to Business / Enterprise. Please complete the short business quote form, and a business account manager will contact you with a tailored proposal.",
        quickReplies: ["Request a business quote", "Leased line (ILL) details", "Static IP and SLA"],
        placeholder: "Ask about leased lines, static IP or SD-WAN",
    },
];

const DEPARTMENT_ID_SET = new Set<string>(SUPPORT_DEPARTMENTS.map((department) => department.id));

/** Whitelist check used by the client and by the assistant API route. */
export function isDepartmentId(value: unknown): value is DepartmentId {
    return typeof value === "string" && DEPARTMENT_ID_SET.has(value);
}

export function getDepartment(id: DepartmentId): SupportDepartment {
    return SUPPORT_DEPARTMENTS.find((department) => department.id === id) ?? SUPPORT_DEPARTMENTS[1];
}

export const SUPPORT_DESK = {
    name: "Airlink Customer Care",
    launcherLabel: "Customer Care",
    statusLine: "Online · Typical reply under 1 min",
    assistantLabel: "Airlink Assistant",
    assistantInitials: "AC",
    welcomeHeading: "How may we assist you today?",
    welcomeMessage:
        "Welcome to Airlink Broadband Customer Care. Please select a department below so we can assist you promptly, or track an existing support ticket.",
    privacyNote:
        "Chats may be recorded for quality and training. Never share OTPs, passwords or card details.",
} as const;

export const ESCALATION_CONTACTS = {
    nocPhone: "+919344584000",
    nocPhoneDisplay: "+91 93445 84000",
    nocLabel: "24×7 Network Operations Centre",
    whatsappNumber: "919345217979",
    whatsappDisplay: "+91 93452 17979",
    email: "info@srirambroadband.com",
} as const;

/** Options for the guided business quote form. */
export const BUSINESS_QUOTE_OPTIONS = {
    sites: ["1", "2", "3–5", "6–10", "More than 10"],
    bandwidth: ["50 Mbps", "100 Mbps", "200 Mbps", "500 Mbps", "1 Gbps+"],
    services: ["ILL", "Static IP", "SD-WAN", "Colocation", "Managed Security", "Multi-site"],
    timeline: ["Immediately", "Within 1 month", "1–3 months", "Exploring options"],
} as const;
