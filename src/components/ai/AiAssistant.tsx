"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    Check,
    CheckCircle2,
    Copy,
    LifeBuoy,
    Loader2,
    MessageCircle,
    Phone,
    Search,
    Ticket,
    X,
} from "lucide-react";
import { createLead } from "@/app/actions/leads";
import { getLeadFormToken } from "@/app/actions/lead-token";
import {
    createSupportTicket,
    lookupSupportTicket,
    type PublicTicketView,
} from "@/app/actions/tickets";
import {
    TICKET_CATEGORIES,
    getCategoryMeta,
    getPriorityLabel,
    getStatusLabel,
    inferCategoryFromText,
    parseAssistantActions,
    type SupportActionHint,
    type TicketCategory,
    type TicketPriority,
} from "@/lib/tickets";
import styles from "./AiAssistant.module.css";

type Role = "user" | "assistant";
type PanelView = "chat" | "lead" | "complaint" | "track";

interface PlanRecommendation {
    speed: string;
    badge: string;
    price: string;
    percent: number;
    bullets: string[];
}

type ChatItem = {
    id: string;
    role: Role;
    content: string;
    planCard?: PlanRecommendation;
    supportAction?: SupportActionHint;
};

interface ComplaintPrefill {
    category: TicketCategory;
    priority: TicketPriority;
    description: string;
}

const WHATSAPP_BASE = "https://wa.me/919345217979";
const WHATSAPP_URL = `${WHATSAPP_BASE}?text=${encodeURIComponent(
    "Hi, I want to know more about Airlink Broadband plans & support"
)}`;
const PHONE = "+919344584000";

const GREETING =
    "Vanakkam! I’m the Airlink assistant. Ask about fiber plans, troubleshoot your internet, or raise & track a support complaint.";

const CHAT_SUGGESTIONS = [
    "WFH + 4K streaming, 4 devices",
    "My internet is down / red light",
    "Best plan for OTT & IPL",
];

const TOPICS = [
    "New connection",
    "Plan upgrade",
    "Business leased line",
    "Coverage check",
    "Something else",
];

const PLAN_PRESETS: Record<string, PlanRecommendation> = {
    "40": {
        speed: "40 Mbps",
        badge: "Value Starter",
        price: "₹499/month · about ₹17 a day",
        percent: 25,
        bullets: [
            "Smooth browsing & online classes",
            "Ideal for 1–2 devices",
            "1 month free on annual plans",
        ],
    },
    "50": {
        speed: "50 Mbps",
        badge: "Home Basic",
        price: "₹599/month · about ₹20 a day",
        percent: 32,
        bullets: [
            "Unlimited data & smooth HD streaming",
            "5 OTT apps included",
            "1 month free on annual plans",
        ],
    },
    "100": {
        speed: "100 Mbps",
        badge: "Family Pick",
        price: "₹799/month · about ₹27 a day",
        percent: 45,
        bullets: [
            "Buffer-free 4K streaming",
            "7 OTT apps included",
            "1 month free on annual plans",
        ],
    },
    "200": {
        speed: "200 Mbps",
        badge: "Most popular",
        price: "₹899/month · about ₹30 a day",
        percent: 62,
        bullets: [
            "Lag-free gaming & 4K sports",
            "JioHotstar & OTT apps included",
            "1 month free on annual plans",
        ],
    },
    "300": {
        speed: "300 Mbps",
        badge: "Ultra Speed",
        price: "₹999/month · about ₹33 a day",
        percent: 78,
        bullets: [
            "Competitive low-ping gaming",
            "8+ OTT apps included",
            "1 month free on annual plans",
        ],
    },
    "500": {
        speed: "500 Mbps",
        badge: "Power Home",
        price: "₹1299/month · about ₹43 a day",
        percent: 96,
        bullets: [
            "8K streaming & smart homes",
            "12+ OTT incl. Amazon Prime",
            "1 month free on annual plans",
        ],
    },
};

function newId(): string {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function detectPlanCard(text: string): PlanRecommendation | undefined {
    const lower = text.toLowerCase();
    const matches: Array<keyof typeof PLAN_PRESETS> = [];
    if (/\b500\s*mbps\b/.test(lower)) matches.push("500");
    if (/\b300\s*mbps\b/.test(lower)) matches.push("300");
    if (/\b200\s*mbps\b/.test(lower)) matches.push("200");
    if (/\b100\s*mbps\b/.test(lower)) matches.push("100");
    if (/\b50\s*mbps\b/.test(lower)) matches.push("50");
    if (/\b40\s*mbps\b/.test(lower)) matches.push("40");
    if (matches.length === 1) return PLAN_PRESETS[matches[0]];
    if (matches.length === 2) return PLAN_PRESETS[matches[0]];
    return undefined;
}

/**
 * Safety net when the LLM answers a complaint or tracking query naturally but
 * omits the hidden [[ACTION:...]] tag.
 */
function inferFallbackSupportAction(
    userText: string,
    assistantText: string
): SupportActionHint | undefined {
    const userLower = userText.toLowerCase();
    const combined = `${userLower}\n${assistantText.toLowerCase()}`;

    if (
        /\b(track|status|check)\b.*\b(ticket|complaint)\b/.test(userLower) ||
        /\b(ticket|complaint)\b.*\b(status|track|update)\b/.test(userLower) ||
        /\bair-\d{4}-\d{4}\b/i.test(userText)
    ) {
        return { type: "track_ticket" };
    }

    if (
        /\b(complaint|raise a ticket|create ticket|log a ticket|open a ticket|raise support|red light|red los|\blos\b|not working|internet down|no internet|net down|disconnect|dropping|slow speed|buffering|bill issue|payment deducted|refund|shift connection|relocat|ott not working)\b/.test(
            userLower
        ) ||
        /raise support ticket|log a ticket|create a support ticket/i.test(assistantText)
    ) {
        const inferred = inferCategoryFromText(combined);
        return { type: "raise_ticket", category: inferred.category, priority: inferred.priority };
    }

    return undefined;
}

function buildLocalFallbackReply(userText: string): {
    text: string;
    planCard?: PlanRecommendation;
    supportAction?: SupportActionHint;
} {
    const lower = userText.toLowerCase().trim();

    if (/^(hi|hello|hey|vanakkam|hai|good\s*(morning|afternoon|evening))\b/.test(lower) && lower.length < 32) {
        return {
            text: "Vanakkam! Welcome to Airlink Broadband. Ask me about fiber plans (40–500 Mbps), OTT/IPL bundles, troubleshooting your Wi-Fi, or raising & tracking a support complaint.",
        };
    }

    if (
        /\b(track|status|check)\b.*\b(ticket|complaint)\b/.test(lower) ||
        /\b(ticket|complaint)\b.*\b(status|track|update)\b/.test(lower) ||
        /\bair-\d{4}-\d{4}\b/i.test(userText)
    ) {
        return {
            text: "You can check your live ticket status right here — tap **Track Ticket Status** below and enter your **Ticket Number** along with your registered 10-digit mobile number.",
            supportAction: { type: "track_ticket" },
        };
    }

    if (/\b(red light|red los|\blos\b|blinking red|fiber cut|cable cut|wire broken)\b/.test(lower)) {
        return {
            text: "A **red/blinking LOS light** on your ONT indicates an optical fiber signal cut or loose patch cord:\n• Gently check that the thin fiber cable behind your router isn't bent or loose.\n• If the red light stays on, a local technician visit is required.\nTap **Raise Support Ticket** below to log an **Urgent** outage ticket directly with our NOC team.",
            supportAction: { type: "raise_ticket", category: "no_internet", priority: "urgent" },
        };
    }

    if (
        /\b(no internet|internet down|net down|not working|offline|wifi not working|no connection)\b/.test(
            lower
        )
    ) {
        return {
            text: "Let’s try 2 quick checks first:\n• Check your ONT/router LEDs — if **LOS is red/blinking**, it needs a technician immediately.\n• If **PON is green**, switch off your router for **30 seconds** and power it back on.\nStill offline? Tap **Raise Support Ticket** below so our 24/7 NOC team investigates right away.",
            supportAction: { type: "raise_ticket", category: "no_internet", priority: "urgent" },
        };
    }

    if (/\b(disconnect|dropping|drops|keeps cutting|unstable|fluctuat)\b/.test(lower)) {
        return {
            text: "For frequent disconnections, please check:\n• Ensure the router power adapter is snug and the unit isn’t overheating.\n• Check that the fiber patch cord isn’t bent tightly.\nIf drops continue, tap **Raise Support Ticket** below so our team checks your fiber signal levels.",
            supportAction: { type: "raise_ticket", category: "frequent_drops", priority: "high" },
        };
    }

    if (/\b(slow|buffering|high ping|low speed|speed issue|not getting speed)\b/.test(lower)) {
        return {
            text: "Quick steps to check slow speeds:\n• Connect to the **5 GHz Wi-Fi** band near your router (or test on Ethernet).\n• Pause background OS/game downloads and restart your router for 30 seconds.\n• Run a check at **/speed-test**.\nStill below your plan speed? Tap **Raise Support Ticket** below for a line & profile check.",
            supportAction: { type: "raise_ticket", category: "slow_speed", priority: "medium" },
        };
    }

    if (/\b(bill|invoice|payment|recharge|deducted|refund|overcharged)\b/.test(lower)) {
        return {
            text: "You can view your active plan and renewal date at **/portal**. If a payment was deducted but not updated, or you need an invoice correction, tap **Raise Support Ticket** below so our billing desk resolves it quickly.",
            supportAction: { type: "raise_ticket", category: "billing_payment", priority: "medium" },
        };
    }

    if (/\b(shift|relocat|moving house|transfer connection)\b/.test(lower)) {
        return {
            text: "We can help relocate your Airlink fiber connection to your new address! Tap **Raise Support Ticket** below with your new locality/landmark so our local team confirms feasibility and schedules shifting.",
            supportAction: { type: "raise_ticket", category: "shifting_relocation", priority: "low" },
        };
    }

    if (
        /\b(complaint|support|ticket|issue|problem|help|not activating|ott not working)\b/.test(lower)
    ) {
        const inferred = inferCategoryFromText(userText);
        return {
            text: "I can help log your complaint straight into our Support & Admin desk so you get an official **Ticket Number** and priority follow-up. Tap **Raise Support Ticket** below to submit your details.",
            supportAction: {
                type: "raise_ticket",
                category: inferred.category,
                priority: inferred.priority,
            },
        };
    }

    if (
        lower.includes("contact") ||
        lower.includes("phone") ||
        lower.includes("number") ||
        lower.includes("call") ||
        lower.includes("whatsapp") ||
        lower.includes("email") ||
        lower.includes("address") ||
        lower.includes("office")
    ) {
        return {
            text: "You can reach our 24/7 team anytime:\n• **Sales / WhatsApp:** +91 93452 17979\n• **Head Office (Dharmapuri):** +91 93445 84000\n• **Chennai Office:** +91 93456 74000\n• **Email:** info@srirambroadband.com\nOr tap **Raise Complaint** or **Sales Callback** below.",
        };
    }

    if (
        lower.includes("business") ||
        lower.includes("office") ||
        lower.includes("enterprise") ||
        lower.includes("leased") ||
        lower.includes("ill") ||
        lower.includes("dia") ||
        lower.includes("static ip") ||
        lower.includes("sd-wan") ||
        lower.includes("corporate")
    ) {
        return {
            text: "Airlink offers **Dedicated Internet Leased Lines (ILL / DIA)** with **1:1 uncontended symmetrical bandwidth**, **Static IPv4/IPv6**, **99.5%+ SLA**, SD-WAN, and 24/7 NOC monitoring across Dharmapuri & Chennai. Tap **Sales Callback** below to request a custom business quote.",
        };
    }

    if (
        lower.includes("area") ||
        lower.includes("coverage") ||
        lower.includes("pincode") ||
        lower.includes("pin code") ||
        lower.includes("available") ||
        lower.includes("availability") ||
        lower.includes("dharmapuri") ||
        lower.includes("chennai") ||
        lower.includes("salem") ||
        lower.includes("hosur") ||
        lower.includes("krishnagiri")
    ) {
        return {
            text: "**Dharmapuri** and **Chennai** are our primary live fiber zones, and we are expanding into nearby Tamil Nadu corridors. Share your locality & PIN code via **Sales Callback** below so our local team can confirm exact street-level feasibility.",
        };
    }

    if (lower.includes("500") || lower.includes("prime") || lower.includes("8k") || lower.includes("smart home")) {
        return {
            text: "For power homes, 8K streaming, and **Amazon Prime + 12+ OTT apps**, our **500 Mbps** plan (**₹1,299/month**) is our flagship tier.",
            planCard: PLAN_PRESETS["500"],
        };
    }

    if (lower.includes("gaming") || lower.includes("game") || lower.includes("ping") || lower.includes("lag") || lower.includes("300")) {
        return {
            text: "For low-ping competitive gaming and heavy downloads, **300 Mbps** (**₹999/month**) gives dedicated speed headroom with 8+ OTT apps included.",
            planCard: PLAN_PRESETS["300"],
        };
    }

    if (lower.includes("40") || lower.includes("cheap") || lower.includes("lowest") || lower.includes("budget") || lower.includes("starter")) {
        return {
            text: "Our most affordable unlimited fiber plan is **40 Mbps** at **₹499/month** — ideal for browsing, UPI/billing, and online classes.",
            planCard: PLAN_PRESETS["40"],
        };
    }

    if (lower.includes("50 mbps") || lower.includes("50mbps") || lower.includes("599")) {
        return {
            text: "**Airlink 50 Mbps** is **₹599/month** with truly unlimited data and 5 OTT apps (Sun NXT, SonyLIV, OM TV, Dollywood Play & Fridaay).",
            planCard: PLAN_PRESETS["50"],
        };
    }

    if (lower.includes("100") || lower.includes("799")) {
        return {
            text: "**Airlink 100 Mbps** (**₹799/month**) is a great family pick with buffer-free 4K streaming and 7 OTT apps included.",
            planCard: PLAN_PRESETS["100"],
        };
    }

    if (lower.includes("ott") || lower.includes("ipl") || lower.includes("cricket") || lower.includes("hotstar") || lower.includes("sun nxt") || lower.includes("zee5") || lower.includes("sony")) {
        return {
            text: "For live IPL cricket in 4K and top OTT platforms (**JioHotstar, Sun NXT, Zee5 & SonyLIV**), **200 Mbps** (**₹899/month**) is our best-value bundle. Want **Amazon Prime** too? Check out **500 Mbps** at **₹1,299/month**.",
            planCard: PLAN_PRESETS["200"],
        };
    }

    if (lower.includes("wfh") || lower.includes("work from home") || lower.includes("4 device") || lower.includes("4k streaming") || lower.includes("200")) {
        return {
            text: "For 4 devices with work calls and 4K streaming, **200 Mbps** (**₹899/month**) is the sweet spot.",
            planCard: PLAN_PRESETS["200"],
        };
    }

    if (lower.includes("install") || lower.includes("router") || lower.includes("setup") || lower.includes("free") || lower.includes("annual") || lower.includes("yearly") || lower.includes("offer")) {
        return {
            text: "All new Airlink fiber connections feature **free installation**, a **dual-band Wi-Fi router**, typical **24-hour activation** after confirmation, and **1 month FREE** when paid annually. Tap **Sales Callback** below to book your setup.",
        };
    }

    if (lower.includes("plan") || lower.includes("price") || lower.includes("tariff") || lower.includes("pack") || lower.includes("speed") || lower.includes("cost") || lower.includes("rate")) {
        return {
            text: "Here are our unlimited residential fiber plans (monthly):\n• **40 Mbps** – ₹499 · **50 Mbps** – ₹599 (5 OTTs)\n• **100 Mbps** – ₹799 (7 OTTs) · **200 Mbps** – ₹899 (JioHotstar + OTTs)\n• **300 Mbps** – ₹999 (8+ OTTs) · **500 Mbps** – ₹1,299 (Prime + 12+ OTTs)\nTell me how many devices you use or your locality and I’ll help pick the best match!",
        };
    }

    return {
        text: "I can help with Airlink fiber plans (₹499–₹1,299/month), OTT & IPL bundles, troubleshooting internet issues, or raising & tracking support complaints. What would you like help with today?",
    };
}

/** Renders **bold** segments safely. */
function renderText(content: string): React.ReactNode {
    return content.split("**").map((part, index) =>
        index % 2 === 1 ? <strong key={index}>{part}</strong> : <React.Fragment key={index}>{part}</React.Fragment>
    );
}

function formatDateTime(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function FiberTypingIndicator({ label }: { label: string }) {
    return (
        <div className={styles.fiberThinking} aria-label={label}>
            <svg viewBox="0 0 150 20" aria-hidden="true">
                <line className={styles.fiberLine} x1="6" y1="10" x2="144" y2="10" />
                <circle className={styles.fiberDot} cx="6" cy="10" r="5" />
            </svg>
            <small>{label}</small>
        </div>
    );
}

function PlanRecommendationCard({
    plan,
    onBook,
}: {
    plan: PlanRecommendation;
    onBook: () => void;
}) {
    const [meterWidth, setMeterWidth] = useState(0);

    useEffect(() => {
        const frame = window.requestAnimationFrame(() => setMeterWidth(plan.percent));
        return () => window.cancelAnimationFrame(frame);
    }, [plan.percent]);

    return (
        <div className={styles.planCard}>
            <div className={styles.planCardTop}>
                <b>{plan.speed}</b>
                <em>{plan.badge}</em>
            </div>
            <div className={styles.planPrice}>{plan.price}</div>
            <div className={styles.meter}>
                <i className={styles.meterFill} style={{ width: `${meterWidth}%` }} />
            </div>
            <div className={styles.planMeta}>
                <span>Speed</span>
                <span>Symmetrical fiber</span>
            </div>
            <ul>
                {plan.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                ))}
            </ul>
            <button type="button" className={styles.planCta} onClick={onBook}>
                Book free installation
            </button>
        </div>
    );
}

function SupportActionCard({
    action,
    onRaiseTicket,
    onTrackTicket,
}: {
    action: SupportActionHint;
    onRaiseTicket: (category: TicketCategory, priority: TicketPriority) => void;
    onTrackTicket: () => void;
}) {
    if (action.type === "track_ticket") {
        return (
            <div className={styles.supportCard}>
                <div className={styles.supportCardTop}>
                    <span className={styles.supportCardTitle}>
                        <Search size={15} color="#FACC15" />
                        Live Ticket Tracker
                    </span>
                    <span className={styles.supportPriorityPill}>24/7 NOC</span>
                </div>
                <p className={styles.supportCardDesc}>
                    Check real-time engineering updates using your Ticket Number and registered mobile number.
                </p>
                <button type="button" className={styles.supportCardCta} onClick={onTrackTicket}>
                    <Search size={14} /> Track Ticket Status
                </button>
            </div>
        );
    }

    const catMeta = getCategoryMeta(action.category);
    const isUrgent = action.priority === "urgent";

    return (
        <div className={styles.supportCard}>
            <div className={styles.supportCardTop}>
                <span className={styles.supportCardTitle}>
                    {isUrgent ? (
                        <AlertTriangle size={15} color="#fca5a5" />
                    ) : (
                        <Ticket size={15} color="#FACC15" />
                    )}
                    {catMeta.label}
                </span>
                <span
                    className={`${styles.supportPriorityPill} ${
                        isUrgent ? styles.supportPriorityUrgent : ""
                    }`}
                >
                    {getPriorityLabel(action.priority)}
                </span>
            </div>
            <p className={styles.supportCardDesc}>
                Log this directly in our Admin &amp; NOC portal to get an instant Ticket Number and priority follow-up.
            </p>
            <button
                type="button"
                className={styles.supportCardCta}
                onClick={() => onRaiseTicket(action.category, action.priority)}
            >
                <LifeBuoy size={14} /> Raise Support Ticket
            </button>
        </div>
    );
}

function LeadForm({
    transcript,
    onBack,
}: {
    transcript: string;
    onBack: () => void;
}) {
    const [name, setName] = useState("");
    const [mobile, setMobile] = useState("");
    const [city, setCity] = useState("");
    const [topic, setTopic] = useState(TOPICS[0]);
    const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">("idle");
    const [errorMessage, setErrorMessage] = useState("");
    const [honeypot, setHoneypot] = useState("");
    const [formToken, setFormToken] = useState("");

    useEffect(() => {
        getLeadFormToken().then(setFormToken).catch(() => {});
    }, []);

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (status === "saving") return;
        setStatus("saving");
        setErrorMessage("");

        const result = await createLead({
            name: name.trim(),
            mobile,
            city: city.trim(),
            interest: `AI Assistant: ${topic}`,
            source: "ai_assistant",
            message: transcript,
            honeypot,
            formToken,
        });

        if (result.success) {
            setStatus("done");
        } else {
            setStatus("error");
            setErrorMessage(result.error || "Something went wrong. Please try again.");
        }
    };

    if (status === "done") {
        return (
            <div className={styles.success}>
                <div className={styles.successIcon}>
                    <CheckCircle2 size={32} />
                </div>
                <h3>Request received!</h3>
                <p>Our team will call you on {mobile} shortly. For anything urgent, message us on WhatsApp.</p>
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={styles.whatsappBtn}>
                    <MessageCircle size={15} /> Chat on WhatsApp
                </a>
                <button type="button" className={styles.backLink} onClick={onBack}>
                    Back to chat
                </button>
            </div>
        );
    }

    return (
        <div>
            <button type="button" className={styles.backLink} onClick={onBack}>
                ← Back to chat
            </button>
            <h3 className={styles.leadTitle}>Book free installation</h3>
            <p className={styles.leadSubtitle}>
                Share your details and our local Tamil Nadu team will call you back to schedule setup.
            </p>

            <form className={styles.leadForm} onSubmit={handleSubmit}>
                <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
                    <label htmlFor="assistant-company-website">Company website</label>
                    <input
                        id="assistant-company-website"
                        type="text"
                        name="company_website"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(event) => setHoneypot(event.target.value)}
                    />
                </div>
                <label className={styles.field}>
                    <span>Name</span>
                    <input
                        type="text"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Your name"
                        required
                        maxLength={80}
                        autoComplete="name"
                    />
                </label>

                <label className={styles.field}>
                    <span>Mobile number</span>
                    <input
                        type="tel"
                        value={mobile}
                        onChange={(event) => setMobile(event.target.value)}
                        placeholder="10-digit mobile number"
                        required
                        minLength={10}
                        maxLength={15}
                        inputMode="tel"
                        autoComplete="tel"
                    />
                </label>

                <label className={styles.field}>
                    <span>City / area</span>
                    <input
                        type="text"
                        value={city}
                        onChange={(event) => setCity(event.target.value)}
                        placeholder="e.g. Dharmapuri, Anna Nagar"
                        required
                        maxLength={80}
                        autoComplete="address-level2"
                    />
                </label>

                <label className={styles.field}>
                    <span>I&apos;m interested in</span>
                    <select value={topic} onChange={(event) => setTopic(event.target.value)}>
                        {TOPICS.map((option) => (
                            <option key={option} value={option}>
                                {option}
                            </option>
                        ))}
                    </select>
                </label>

                {status === "error" && <p className={styles.formError}>{errorMessage}</p>}

                <button type="submit" className={styles.submitBtn} disabled={status === "saving"}>
                    {status === "saving" ? <Loader2 size={16} className={styles.spin} /> : <Phone size={16} />}
                    {status === "saving" ? "Sending..." : "Request a callback"}
                </button>
                <p className={styles.consent}>By submitting, you agree to be contacted about Airlink services.</p>
            </form>
        </div>
    );
}

function ComplaintForm({
    prefill,
    transcript,
    onBack,
    onCreated,
    onTrackNow,
}: {
    prefill: ComplaintPrefill;
    transcript: string;
    onBack: () => void;
    onCreated: (ticketNumber: string, categoryLabel: string, mobile: string) => void;
    onTrackNow: (ticketNumber: string, mobile: string) => void;
}) {
    const [customerName, setCustomerName] = useState("");
    const [mobile, setMobile] = useState("");
    const [city, setCity] = useState("");
    const [customerId, setCustomerId] = useState("");
    const [email, setEmail] = useState("");
    const [category, setCategory] = useState<TicketCategory>(prefill.category);
    const [description, setDescription] = useState(prefill.description);
    const [honeypot, setHoneypot] = useState("");
    const [formToken, setFormToken] = useState("");
    const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">("idle");
    const [errorMessage, setErrorMessage] = useState("");
    const [copied, setCopied] = useState(false);
    const [receipt, setReceipt] = useState<{
        ticketNumber: string;
        priority: TicketPriority;
        categoryLabel: string;
        slaText: string;
        existingTicketNumber?: string;
    } | null>(null);

    useEffect(() => {
        getLeadFormToken().then(setFormToken).catch(() => {});
    }, []);

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (status === "saving") return;
        setStatus("saving");
        setErrorMessage("");

        const result = await createSupportTicket({
            customerName: customerName.trim(),
            mobile: mobile.trim(),
            city: city.trim(),
            customerId: customerId.trim() || undefined,
            email: email.trim() || undefined,
            category,
            priorityHint: prefill.priority,
            description: description.trim(),
            chatTranscript: transcript,
            source: "ai_assistant",
            honeypot,
            formToken,
        });

        if (result.success) {
            setReceipt({
                ticketNumber: result.ticketNumber,
                priority: result.priority,
                categoryLabel: result.categoryLabel,
                slaText: result.slaText,
                existingTicketNumber: result.existingTicketNumber,
            });
            setStatus("done");
            onCreated(result.ticketNumber, result.categoryLabel, mobile.trim());
        } else {
            setStatus("error");
            setErrorMessage(result.error);
        }
    };

    const handleCopy = async () => {
        if (!receipt) return;
        try {
            await navigator.clipboard.writeText(receipt.ticketNumber);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard unavailable in insecure context
        }
    };

    if (status === "done" && receipt) {
        const waTicketUrl = `${WHATSAPP_BASE}?text=${encodeURIComponent(
            `Hi Airlink Support, I raised Ticket ${receipt.ticketNumber} (${receipt.categoryLabel}) for ${city}. Mobile: ${mobile}.`
        )}`;
        return (
            <div className={styles.success}>
                <div className={styles.successIcon}>
                    <CheckCircle2 size={32} />
                </div>
                <h3>Support ticket logged!</h3>
                <div className={styles.ticketBadgeBox}>
                    <span className={styles.ticketBadgeCode}>{receipt.ticketNumber}</span>
                    <button type="button" className={styles.copyBtn} onClick={() => void handleCopy()}>
                        {copied ? <Check size={12} /> : <Copy size={12} />}
                        {copied ? "Copied" : "Copy ID"}
                    </button>
                </div>
                <div className={styles.ticketMetaRow}>
                    <span className={styles.metaPill}>{receipt.categoryLabel}</span>
                    <span className={styles.metaPill}>Priority: {getPriorityLabel(receipt.priority)}</span>
                </div>
                <p>{receipt.slaText}</p>
                {receipt.existingTicketNumber && (
                    <div className={styles.duplicateNotice}>
                        Note: You also have a recent open ticket ({receipt.existingTicketNumber}) for this category. Our team has linked them automatically.
                    </div>
                )}
                <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => onTrackNow(receipt.ticketNumber, mobile.trim())}
                >
                    <Search size={14} /> Track this ticket
                </button>
                <a href={waTicketUrl} target="_blank" rel="noopener noreferrer" className={styles.whatsappBtn}>
                    <MessageCircle size={15} /> Escalate on WhatsApp
                </a>
                <button type="button" className={styles.backLink} onClick={onBack}>
                    Back to chat
                </button>
            </div>
        );
    }

    const waFallbackUrl = `${WHATSAPP_BASE}?text=${encodeURIComponent(
        `Hi Airlink Support, I need help with ${getCategoryMeta(category).label} in ${city || "my area"}. ${description.slice(0, 200)}`
    )}`;

    return (
        <div>
            <button type="button" className={styles.backLink} onClick={onBack}>
                ← Back to chat
            </button>
            <h3 className={styles.leadTitle}>Raise a Support Complaint</h3>
            <p className={styles.leadSubtitle}>
                Submit your issue directly to our Admin &amp; 24/7 NOC desk and receive a trackable Ticket Number.
            </p>

            <form className={styles.leadForm} onSubmit={handleSubmit}>
                <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
                    <label htmlFor="ticket-company-website">Company website</label>
                    <input
                        id="ticket-company-website"
                        type="text"
                        name="company_website"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(event) => setHoneypot(event.target.value)}
                    />
                </div>

                <label className={styles.field}>
                    <span>Issue category</span>
                    <select
                        value={category}
                        onChange={(event) => setCategory(event.target.value as TicketCategory)}
                    >
                        {TICKET_CATEGORIES.map((item) => (
                            <option key={item.value} value={item.value}>
                                {item.label}
                            </option>
                        ))}
                    </select>
                </label>

                <div className={styles.fieldRow}>
                    <label className={styles.field}>
                        <span>Full name</span>
                        <input
                            type="text"
                            value={customerName}
                            onChange={(event) => setCustomerName(event.target.value)}
                            placeholder="Your name"
                            required
                            maxLength={80}
                            autoComplete="name"
                        />
                    </label>

                    <label className={styles.field}>
                        <span>Registered mobile</span>
                        <input
                            type="tel"
                            value={mobile}
                            onChange={(event) => setMobile(event.target.value)}
                            placeholder="10-digit number"
                            required
                            minLength={10}
                            maxLength={15}
                            inputMode="tel"
                            autoComplete="tel"
                        />
                    </label>
                </div>

                <label className={styles.field}>
                    <span>City / Locality &amp; Landmark</span>
                    <input
                        type="text"
                        value={city}
                        onChange={(event) => setCity(event.target.value)}
                        placeholder="e.g. Dharmapuri Bus Stand / Anna Nagar"
                        required
                        maxLength={100}
                        autoComplete="address-level2"
                    />
                </label>

                <label className={styles.field}>
                    <span>Describe the issue</span>
                    <textarea
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        placeholder="e.g. Red LOS light blinking on router since morning, no internet..."
                        required
                        minLength={8}
                        maxLength={1500}
                    />
                </label>

                <div className={styles.fieldRow}>
                    <label className={styles.field}>
                        <span>Customer ID (optional)</span>
                        <input
                            type="text"
                            value={customerId}
                            onChange={(event) => setCustomerId(event.target.value)}
                            placeholder="e.g. AIR-1042"
                            maxLength={50}
                        />
                    </label>

                    <label className={styles.field}>
                        <span>Email for updates (optional)</span>
                        <input
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="name@example.com"
                            maxLength={120}
                            autoComplete="email"
                        />
                    </label>
                </div>

                {status === "error" && (
                    <div className={styles.formError}>
                        <div>{errorMessage}</div>
                        <div className={styles.errorActionBar}>
                            <a href={waFallbackUrl} target="_blank" rel="noopener noreferrer">
                                <MessageCircle size={12} /> WhatsApp Support
                            </a>
                            <a href={`tel:${PHONE}`}>
                                <Phone size={12} /> Call NOC
                            </a>
                        </div>
                    </div>
                )}

                <button type="submit" className={styles.submitBtn} disabled={status === "saving"}>
                    {status === "saving" ? <Loader2 size={16} className={styles.spin} /> : <Ticket size={16} />}
                    {status === "saving" ? "Creating ticket..." : "Create Support Ticket"}
                </button>
                <p className={styles.consent}>
                    Your recent AI chat troubleshooting context is automatically attached for our engineer.
                </p>
            </form>
        </div>
    );
}

function TrackTicketView({
    initialTicketNumber,
    initialMobile,
    onBack,
    onRaiseNew,
}: {
    initialTicketNumber: string;
    initialMobile: string;
    onBack: () => void;
    onRaiseNew: () => void;
}) {
    const [ticketNumber, setTicketNumber] = useState(initialTicketNumber);
    const [mobile, setMobile] = useState(initialMobile);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [ticket, setTicket] = useState<PublicTicketView | null>(null);

    const handleLookup = async (event: React.FormEvent) => {
        event.preventDefault();
        if (loading) return;
        setLoading(true);
        setError("");
        setTicket(null);

        const result = await lookupSupportTicket({
            ticketNumber: ticketNumber.trim(),
            mobile: mobile.trim(),
        });

        setLoading(false);
        if (result.success) {
            setTicket(result.ticket);
        } else {
            setError(result.error);
        }
    };

    const statusClass =
        ticket?.status === "resolved" || ticket?.status === "closed"
            ? styles.trackStatusResolved
            : ticket?.status === "in_progress" || ticket?.status === "waiting_customer"
              ? styles.trackStatusProgress
              : "";

    return (
        <div>
            <button type="button" className={styles.backLink} onClick={onBack}>
                ← Back to chat
            </button>
            <h3 className={styles.leadTitle}>Track Support Ticket</h3>
            <p className={styles.leadSubtitle}>
                Enter your Ticket Number and the registered 10-digit mobile number to view live updates.
            </p>

            <form className={styles.leadForm} onSubmit={handleLookup}>
                <label className={styles.field}>
                    <span>Ticket Number</span>
                    <input
                        type="text"
                        value={ticketNumber}
                        onChange={(event) => setTicketNumber(event.target.value)}
                        placeholder="e.g. AIR-2612-4821"
                        required
                        maxLength={32}
                    />
                </label>

                <label className={styles.field}>
                    <span>Registered mobile</span>
                    <input
                        type="tel"
                        value={mobile}
                        onChange={(event) => setMobile(event.target.value)}
                        placeholder="10-digit mobile number"
                        required
                        minLength={10}
                        maxLength={15}
                        inputMode="tel"
                    />
                </label>

                {error && (
                    <div className={styles.formError}>
                        <div>{error}</div>
                        <div className={styles.errorActionBar}>
                            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                                <MessageCircle size={12} /> WhatsApp Help
                            </a>
                            <a href={`tel:${PHONE}`}>
                                <Phone size={12} /> Call Support
                            </a>
                        </div>
                    </div>
                )}

                <button type="submit" className={styles.submitBtn} disabled={loading}>
                    {loading ? <Loader2 size={16} className={styles.spin} /> : <Search size={16} />}
                    {loading ? "Checking status..." : "Check Ticket Status"}
                </button>
            </form>

            {ticket && (
                <div className={styles.trackResultCard}>
                    <div className={styles.trackHeader}>
                        <strong style={{ fontSize: 15, color: "#0A192F" }}>{ticket.ticketNumber}</strong>
                        <span className={`${styles.trackStatusPill} ${statusClass}`}>
                            {getStatusLabel(ticket.status)}
                        </span>
                    </div>

                    <dl className={styles.trackDetailGrid}>
                        <div>
                            <dt>Category</dt>
                            <dd>{ticket.categoryLabel}</dd>
                        </div>
                        <div>
                            <dt>Priority</dt>
                            <dd>{getPriorityLabel(ticket.priority)}</dd>
                        </div>
                        <div>
                            <dt>Assigned To</dt>
                            <dd>{ticket.assignedTo || "24/7 NOC Queue"}</dd>
                        </div>
                        <div>
                            <dt>Last Updated</dt>
                            <dd>{formatDateTime(ticket.updatedAt)}</dd>
                        </div>
                    </dl>

                    <div className={styles.trackPublicNote}>
                        <strong>Support Update:</strong>{" "}
                        {ticket.publicNote ||
                            (ticket.status === "resolved" || ticket.status === "closed"
                                ? "This ticket has been marked resolved. Contact us if the issue recurs."
                                : "Your ticket is active in our support desk. Our team will update you shortly.")}
                    </div>
                </div>
            )}

            <div style={{ marginTop: 14 }}>
                <button type="button" className={styles.secondaryBtn} onClick={onRaiseNew}>
                    <LifeBuoy size={14} /> Need to raise a new complaint?
                </button>
            </div>
        </div>
    );
}

export default function AiAssistant() {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatItem[]>([
        { id: "welcome", role: "assistant", content: GREETING },
    ]);
    const [input, setInput] = useState("");
    const [isStreaming, setIsStreaming] = useState(false);
    const [thinkingLabel, setThinkingLabel] = useState("Matching your usage…");
    const [error, setError] = useState<{ message: string; code?: string } | null>(null);
    const [panelView, setPanelView] = useState<PanelView>("chat");
    const [complaintPrefill, setComplaintPrefill] = useState<ComplaintPrefill>({
        category: "no_internet",
        priority: "medium",
        description: "",
    });
    const [trackPrefill, setTrackPrefill] = useState<{ ticketNumber: string; mobile: string }>({
        ticketNumber: "",
        mobile: "",
    });

    const listRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const abortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                abortRef.current?.abort();
                setIsOpen(false);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen || panelView !== "chat") return;
        const timer = window.setTimeout(() => inputRef.current?.focus(), 180);
        return () => window.clearTimeout(timer);
    }, [isOpen, panelView]);

    useEffect(() => {
        const node = listRef.current;
        if (node) node.scrollTop = node.scrollHeight;
    }, [messages, error, isStreaming]);

    const buildUserIssueSummary = useCallback(() => {
        const userTurns = messages
            .filter((m) => m.role === "user" && m.content.trim())
            .slice(-3)
            .map((m) => m.content.trim());
        return userTurns.join(" — ").slice(0, 600);
    }, [messages]);

    const openComplaintForm = useCallback(
        (category?: TicketCategory, priority?: TicketPriority) => {
            const summary = buildUserIssueSummary();
            const inferred = summary ? inferCategoryFromText(summary) : { category: "no_internet" as TicketCategory, priority: "medium" as TicketPriority };
            setComplaintPrefill({
                category: category ?? inferred.category,
                priority: priority ?? inferred.priority,
                description: summary,
            });
            setPanelView("complaint");
        },
        [buildUserIssueSummary]
    );

    const openTrackView = useCallback((ticketNumber = "", mobile = "") => {
        if (ticketNumber || mobile) {
            setTrackPrefill({ ticketNumber, mobile });
        }
        setPanelView("track");
    }, []);

    const updateMessage = useCallback(
        (
            id: string,
            content: string,
            planCard?: PlanRecommendation,
            supportAction?: SupportActionHint
        ) => {
            setMessages((current) =>
                current.map((message) =>
                    message.id === id ? { ...message, content, planCard, supportAction } : message
                )
            );
        },
        []
    );

    const send = useCallback(
        async (rawText: string) => {
            const text = rawText.trim();
            if (!text || isStreaming) return;

            const lower = text.toLowerCase();
            const activeLabel =
                /\b(down|slow|red|los|complaint|ticket|support|bill|disconnect|router|not working|shift)\b/.test(
                    lower
                )
                    ? "Checking troubleshooting steps…"
                    : lower.includes("area") || lower.includes("coverage") || lower.includes("pincode")
                      ? "Checking coverage…"
                      : "Matching your usage…";
            setThinkingLabel(activeLabel);

            const userMessage: ChatItem = { id: newId(), role: "user", content: text };
            const assistantId = newId();
            const history = [...messages.filter((message) => message.id !== "welcome"), userMessage]
                .filter((message) => message.content.trim())
                .slice(-10)
                .map((message) => ({ role: message.role, content: message.content }));

            setMessages((current) => [
                ...current,
                userMessage,
                { id: assistantId, role: "assistant", content: "" },
            ]);
            setInput("");
            setError(null);
            setIsStreaming(true);
            setPanelView("chat");

            const controller = new AbortController();
            abortRef.current = controller;

            try {
                const response = await fetch("/api/ai/assistant", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ messages: history }),
                    signal: controller.signal,
                });

                if (!response.ok) {
                    const data = await response.json().catch(() => ({}));
                    const failure = new Error(data.error || "Something went wrong.");
                    (failure as Error & { code?: string }).code = data.code;
                    throw failure;
                }

                if (!response.body) {
                    throw new Error("Assistant response stream missing.");
                }

                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let buffer = "";
                let accumulated = "";

                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split("\n");
                    buffer = lines.pop() ?? "";

                    for (const line of lines) {
                        const trimmed = line.trim();
                        if (!trimmed.startsWith("data:")) continue;
                        const payload = trimmed.slice(5).trim();
                        if (!payload || payload === "[DONE]") continue;

                        try {
                            const json = JSON.parse(payload);
                            if (json?.error) {
                                throw new Error("Assistant unavailable");
                            }
                            const delta: string = json?.choices?.[0]?.delta?.content ?? "";
                            if (delta) {
                                accumulated += delta;
                                const parsed = parseAssistantActions(accumulated);
                                updateMessage(
                                    assistantId,
                                    parsed.cleanText,
                                    parsed.supportAction ? undefined : detectPlanCard(parsed.cleanText),
                                    parsed.supportAction
                                );
                            }
                        } catch (parseError) {
                            if (parseError instanceof SyntaxError) continue;
                            throw parseError;
                        }
                    }
                }

                if (!accumulated.trim()) {
                    const fallback = buildLocalFallbackReply(text);
                    updateMessage(assistantId, fallback.text, fallback.planCard, fallback.supportAction);
                } else {
                    const parsed = parseAssistantActions(accumulated);
                    const finalAction =
                        parsed.supportAction ?? inferFallbackSupportAction(text, parsed.cleanText);
                    updateMessage(
                        assistantId,
                        parsed.cleanText,
                        finalAction ? undefined : detectPlanCard(parsed.cleanText),
                        finalAction
                    );
                }
            } catch (requestError) {
                const typedError = requestError as Error & { code?: string };
                if (typedError.name === "AbortError") {
                    setMessages((current) =>
                        current.filter((message) => message.id !== assistantId || message.content.trim())
                    );
                    return;
                }

                if (
                    typedError.code === "not_configured" ||
                    typedError.code === "upstream_error" ||
                    typedError.code === "empty_response" ||
                    typedError.code === "timeout" ||
                    !typedError.code
                ) {
                    const fallback = buildLocalFallbackReply(text);
                    updateMessage(assistantId, fallback.text, fallback.planCard, fallback.supportAction);
                } else {
                    setMessages((current) =>
                        current.filter((message) => message.id !== assistantId || message.content.trim())
                    );
                    setError({
                        message: typedError.message || "Something went wrong. Please try again.",
                        code: typedError.code,
                    });
                }
            } finally {
                setIsStreaming(false);
                if (abortRef.current === controller) abortRef.current = null;
            }
        },
        [isStreaming, messages, updateMessage]
    );

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        void send(input);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void send(input);
        }
    };

    const close = () => {
        abortRef.current?.abort();
        setIsOpen(false);
    };

    const transcript = (() => {
        const lines = messages
            .filter((message) => message.id !== "welcome" && message.content.trim())
            .slice(-8)
            .map(
                (message) =>
                    `${message.role === "user" ? "Customer" : "Airlink Assistant"}: ${message.content.trim()}`
            );
        return (
            lines.length
                ? lines.join("\n")
                : "Customer opened the AI assistant directly."
        ).slice(0, 3500);
    })();

    const handleTicketCreated = useCallback(
        (ticketNumber: string, categoryLabel: string, mobile: string) => {
            setTrackPrefill({ ticketNumber, mobile });
            setMessages((current) => [
                ...current,
                {
                    id: newId(),
                    role: "assistant",
                    content: `Support ticket **${ticketNumber}** (${categoryLabel}) has been created and routed to our Admin & NOC team. You can track live updates anytime using your Ticket Number and mobile number.`,
                    supportAction: { type: "track_ticket" },
                },
            ]);
        },
        []
    );

    return (
        <div className={styles.themeScope}>
            {/* Pulsing Yellow Ring FAB Launcher */}
            <div className={styles.launcherWrap}>
                <button
                    type="button"
                    className={`${styles.launcher} ${isOpen ? styles.launcherHidden : ""}`}
                    onClick={() => setIsOpen(true)}
                    aria-expanded={isOpen}
                    aria-label="Open Airlink AI assistant"
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 5h16v11H9l-5 4z" />
                        <path d="M8 10h8" />
                    </svg>
                </button>
                {!isOpen && (
                    <button
                        type="button"
                        onClick={() => setIsOpen(true)}
                        className={styles.launcherBadge}
                    >
                        <span className={styles.badgeDot} aria-hidden="true" />
                        <span>Airlink Support AI</span>
                    </button>
                )}
            </div>

            {/* Backdrop */}
            <div
                className={`${styles.backdrop} ${!isOpen ? styles.backdropHidden : ""}`}
                onClick={close}
                aria-hidden="true"
            />

            {/* Animated Chat Panel */}
            <section
                className={`${styles.panel} ${!isOpen ? styles.panelClosed : ""}`}
                role="dialog"
                aria-modal="true"
                aria-hidden={!isOpen}
                aria-label="Airlink AI assistant"
            >
                <header className={styles.header}>
                    <div className={styles.logo} aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="#0A192F" strokeWidth="2.4" strokeLinecap="round">
                            <path d="M3 12h4l3-7 4 14 3-7h4" />
                        </svg>
                    </div>
                    <div className={styles.headerMeta}>
                        <b className={styles.title}>Airlink Assistant</b>
                        <span className={styles.subtitle}>Plans, troubleshooting &amp; tickets</span>
                    </div>
                    <div className={styles.headerRight}>
                        <div className={styles.live}>
                            <i className={styles.liveDot} aria-hidden="true" />
                            24/7
                        </div>
                        <a href={`tel:${PHONE}`} className={styles.iconButton} aria-label="Call Airlink">
                            <Phone size={15} />
                        </a>
                        <button type="button" className={styles.iconButton} onClick={close} aria-label="Close chat">
                            <X size={17} />
                        </button>
                    </div>
                </header>

                {panelView === "lead" ? (
                    <div className={styles.formArea}>
                        <LeadForm transcript={transcript} onBack={() => setPanelView("chat")} />
                    </div>
                ) : panelView === "complaint" ? (
                    <div className={styles.formArea}>
                        <ComplaintForm
                            prefill={complaintPrefill}
                            transcript={transcript}
                            onBack={() => setPanelView("chat")}
                            onCreated={handleTicketCreated}
                            onTrackNow={(tNo, mob) => openTrackView(tNo, mob)}
                        />
                    </div>
                ) : panelView === "track" ? (
                    <div className={styles.formArea}>
                        <TrackTicketView
                            initialTicketNumber={trackPrefill.ticketNumber}
                            initialMobile={trackPrefill.mobile}
                            onBack={() => setPanelView("chat")}
                            onRaiseNew={() => openComplaintForm()}
                        />
                    </div>
                ) : (
                    <>
                        <div className={styles.messages} ref={listRef} aria-live="polite">
                            {messages.map((message, index) => {
                                const isLast = index === messages.length - 1;
                                return (
                                    <div
                                        key={message.id}
                                        className={message.role === "user" ? styles.rowUser : styles.rowAssistant}
                                    >
                                        {message.content ? (
                                            <div
                                                className={
                                                    message.role === "user"
                                                        ? styles.bubbleUser
                                                        : styles.bubbleAssistant
                                                }
                                            >
                                                <div className={styles.bubbleText}>
                                                    {renderText(message.content)}
                                                    {isStreaming && isLast && message.role === "assistant" && (
                                                        <span className={styles.cursor} />
                                                    )}
                                                </div>
                                            </div>
                                        ) : (
                                            <FiberTypingIndicator label={thinkingLabel} />
                                        )}

                                        {message.planCard && (
                                            <PlanRecommendationCard
                                                plan={message.planCard}
                                                onBook={() => setPanelView("lead")}
                                            />
                                        )}

                                        {message.supportAction && !(isStreaming && isLast) && (
                                            <SupportActionCard
                                                action={message.supportAction}
                                                onRaiseTicket={(cat, prio) => openComplaintForm(cat, prio)}
                                                onTrackTicket={() => openTrackView()}
                                            />
                                        )}
                                    </div>
                                );
                            })}

                            {error && (
                                <div className={styles.errorBubble}>
                                    <p>{error.message}</p>
                                    <div className={styles.errorActions}>
                                        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                                            <MessageCircle size={14} /> WhatsApp
                                        </a>
                                        <a href={`tel:${PHONE}`}>
                                            <Phone size={14} /> Call
                                        </a>
                                    </div>
                                </div>
                            )}

                            {messages.length === 1 && !error && (
                                <div className={styles.chips}>
                                    {CHAT_SUGGESTIONS.map((suggestion) => (
                                        <button
                                            key={suggestion}
                                            type="button"
                                            className={styles.chip}
                                            onClick={() => void send(suggestion)}
                                        >
                                            {suggestion}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        className={`${styles.chip} ${styles.chipSupport}`}
                                        onClick={() => openComplaintForm()}
                                    >
                                        🎫 Raise a complaint
                                    </button>
                                    <button
                                        type="button"
                                        className={styles.chip}
                                        onClick={() => openTrackView()}
                                    >
                                        🔍 Track my ticket
                                    </button>
                                </div>
                            )}
                        </div>

                        <form className={styles.composer} onSubmit={handleSubmit}>
                            <textarea
                                ref={inputRef}
                                rows={1}
                                value={input}
                                onChange={(event) => setInput(event.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder="Ask plans, Wi-Fi help, or issues…"
                                maxLength={2000}
                                aria-label="Your message"
                            />
                            <button
                                type="submit"
                                className={styles.sendButton}
                                disabled={!input.trim() || isStreaming}
                                aria-label="Send message"
                            >
                                {isStreaming ? (
                                    <Loader2 size={18} className={styles.spin} />
                                ) : (
                                    <svg
                                        viewBox="0 0 24 24"
                                        width="18"
                                        height="18"
                                        fill="none"
                                        stroke="#FACC15"
                                        strokeWidth="2.4"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="M4 12l16-8-6 16-3-7z" />
                                    </svg>
                                )}
                            </button>
                        </form>

                        <div className={styles.footer}>
                            <button
                                type="button"
                                className={styles.complaintFooterBtn}
                                onClick={() => openComplaintForm()}
                            >
                                <Ticket size={12} /> Raise Complaint
                            </button>
                            <button
                                type="button"
                                className={styles.trackFooterBtn}
                                onClick={() => openTrackView()}
                            >
                                <Search size={12} /> Track Ticket
                            </button>
                            <button
                                type="button"
                                className={styles.expertButton}
                                onClick={() => setPanelView("lead")}
                            >
                                <Phone size={12} /> Sales Callback
                            </button>
                            <a
                                href={WHATSAPP_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.footerLink}
                            >
                                <MessageCircle size={12} /> WhatsApp
                            </a>
                        </div>
                        <p className={styles.disclaimer}>
                            AI replies may be inaccurate. Formal complaints receive a trackable Ticket ID.
                        </p>
                    </>
                )}
            </section>
        </div>
    );
}
