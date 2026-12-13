"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    Building2,
    Check,
    CheckCircle2,
    Copy,
    Headset,
    LifeBuoy,
    Loader2,
    MessageSquare,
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
import { markLeadCaptured } from "@/lib/lead-popup-state";
import {
    TICKET_CATEGORIES,
    getCategoryMeta,
    getPriorityLabel,
    getStatusLabel,
    inferCategoryFromText,
    isValidTicketCategory,
    isValidTicketPriority,
    parseAssistantActions,
    type SupportActionHint,
    type TicketCategory,
    type TicketPriority,
} from "@/lib/tickets";
import {
    ESCALATION_CONTACTS,
    SUPPORT_DESK,
    getDepartment,
    type DepartmentId,
} from "@/data/supportDesk";
import DepartmentMenu from "./DepartmentMenu";
import BusinessQuoteForm from "./BusinessQuoteForm";
import EscalationCard from "./EscalationCard";
import styles from "./AiAssistant.module.css";

type Role = "user" | "assistant";
type PanelView = "menu" | "chat" | "lead" | "complaint" | "track" | "business";

interface OpenAssistantDetail {
    view: "complaint" | "chat" | "track" | "business";
    category?: TicketCategory;
    priority?: TicketPriority;
    description?: string;
}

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
    timestamp: string;
    isIntro?: boolean;
    planCard?: PlanRecommendation;
    supportAction?: SupportActionHint;
    showEscalation?: boolean;
};

interface ComplaintPrefill {
    category: TicketCategory;
    priority: TicketPriority;
    description: string;
}

const WHATSAPP_BASE = `https://wa.me/${ESCALATION_CONTACTS.whatsappNumber}`;
const WHATSAPP_URL = `${WHATSAPP_BASE}?text=${encodeURIComponent(
    "Hello Airlink Customer Care, I would like assistance regarding Airlink Broadband services."
)}`;
const PHONE = ESCALATION_CONTACTS.nocPhone;

const TOPICS = [
    "New residential connection",
    "Plan upgrade",
    "Coverage verification",
    "General enquiry",
];

const PLAN_PRESETS: Record<string, PlanRecommendation> = {
    "40": {
        speed: "40 Mbps",
        badge: "Value Starter",
        price: "₹499/month · Unlimited data",
        percent: 25,
        bullets: [
            "Reliable browsing and online classes",
            "Suitable for 1–2 connected devices",
            "1 month complimentary on annual billing",
        ],
    },
    "50": {
        speed: "50 Mbps",
        badge: "Home Basic",
        price: "₹599/month · Unlimited data",
        percent: 32,
        bullets: [
            "Unlimited data and steady HD streaming",
            "5 OTT applications included",
            "1 month complimentary on annual billing",
        ],
    },
    "100": {
        speed: "100 Mbps",
        badge: "Family Tier",
        price: "₹799/month · Unlimited data",
        percent: 45,
        bullets: [
            "Consistent 4K streaming across devices",
            "7 OTT applications included",
            "1 month complimentary on annual billing",
        ],
    },
    "200": {
        speed: "200 Mbps",
        badge: "Recommended",
        price: "₹899/month · Unlimited data",
        percent: 62,
        bullets: [
            "Low-latency work calls and 4K streaming",
            "JioHotstar and OTT bundle included",
            "1 month complimentary on annual billing",
        ],
    },
    "300": {
        speed: "300 Mbps",
        badge: "Ultra Speed",
        price: "₹999/month · Unlimited data",
        percent: 78,
        bullets: [
            "High-bandwidth downloads and low-ping gaming",
            "8+ OTT applications included",
            "1 month complimentary on annual billing",
        ],
    },
    "500": {
        speed: "500 Mbps",
        badge: "Power Home",
        price: "₹1,299/month · Unlimited data",
        percent: 96,
        bullets: [
            "Multi-user 4K/8K streaming and smart homes",
            "12+ OTT applications including Amazon Prime",
            "1 month complimentary on annual billing",
        ],
    },
};

const ESCALATION_TRIGGER_REGEX =
    /\b(escalat\w*|manager|supervisor|nodal|grievance|senior\s*(officer|executive|engineer|support|team)|higher\s*authority|human\s*agent|real\s*person|speak\s*to\s*(a\s*)?(human|person|manager|someone)|talk\s*to\s*(a\s*)?(human|person|manager)|complaint\s*(is\s*)?(not|still\s*not|never|un)\s*(resolved|fixed|solved)|not\s*resolved|still\s*not\s*(resolved|fixed|working)|unresolved|no\s*response|nobody\s*(called|responded|came))\b/i;

const TAMIL_ESCALATION_REGEX =
    /மேலாளர்|புகார்\s*தீர்க்கப்படவில்லை|தீர்வு\s*இல்லை|உயர்\s*அதிகாரி|நேரடி\s*அதிகாரி/;

const GENERAL_ISSUE_REGEX =
    /\b(complaint|issue|problem|ticket|broken|failed|error|not\s+working|still\s+facing|same\s+problem|not\s+fixed)\b/i;

const TAMIL_SCRIPT_REGEX = /[\u0B80-\u0BFF]/;

function newId(): string {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function nowTimeLabel(): string {
    return new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
}

function isTamilText(text: string): boolean {
    return TAMIL_SCRIPT_REGEX.test(text);
}

function detectIssueCategory(text: string): TicketCategory | null {
    const inferred = inferCategoryFromText(text);
    if (inferred.category !== "other") return inferred.category;
    if (GENERAL_ISSUE_REGEX.test(text)) return "other";
    return null;
}

function shouldTriggerEscalation(userText: string, priorMessages: ChatItem[]): boolean {
    if (ESCALATION_TRIGGER_REGEX.test(userText) || TAMIL_ESCALATION_REGEX.test(userText)) {
        return true;
    }

    const currentCategory = detectIssueCategory(userText);
    if (!currentCategory) return false;

    const priorSameCategoryCount = priorMessages.filter(
        (m) => m.role === "user" && detectIssueCategory(m.content) === currentCategory
    ).length;

    return priorSameCategoryCount >= 1;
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
    if (matches.length === 1 || matches.length === 2) return PLAN_PRESETS[matches[0]];
    return undefined;
}

/**
 * Safety net when the LLM answers a complaint, tracking, or business quote query
 * naturally but omits the hidden [[ACTION:...]] marker.
 */
function inferFallbackSupportAction(
    userText: string,
    assistantText: string,
    department: DepartmentId | null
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

    if (
        department === "business" ||
        /\b(business quote|enterprise quote|leased line|\bill\b|\bdia\b|sd-wan|colocation|managed security|multi-site|multi site|corporate connection|enterprise connectivity)\b/.test(
            userLower
        ) ||
        /open business quote form|business quote form/i.test(assistantText)
    ) {
        return { type: "business_quote" };
    }

    return undefined;
}

function buildTamilLocalFallback(
    userText: string,
    department: DepartmentId | null
): {
    text: string;
    planCard?: PlanRecommendation;
    supportAction?: SupportActionHint;
} {
    if (/டிக்கெட்|நிலை|புகார்\s*எண்|\bair-\d{4}-\d{4}\b/i.test(userText)) {
        return {
            text: "உங்கள் புகார் நிலையைப் பார்வையிடுவதற்கான கோரிக்கையைப் பெற்றுள்ளோம்.\n• கீழே உள்ள **Track Ticket Status** பொத்தானைத் தேர்ந்தெடுக்கவும்.\n• உங்கள் Ticket Number மற்றும் பதிவு செய்யப்பட்ட 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்.\nஉடனடி உதவி தேவைப்பட்டால் +91 93445 84000 என்ற எண்ணில் அழைக்கவும்.",
            supportAction: { type: "track_ticket" },
        };
    }

    if (/இணையம்\s*இல்லை|சிவப்பு\s*விளக்கு|வேகம்\s*குறைவு|துண்டிப்பு|புகார்|பில்|கட்டணம்/.test(userText)) {
        const inferred = inferCategoryFromText(userText);
        return {
            text: "உங்கள் சேவையில் ஏற்பட்டுள்ள சிரமத்திற்கு வருந்துகிறோம்.\n• உங்கள் ரவுட்டர் மின்சாரத்தை 30 வினாடிகள் நிறுத்தி மீண்டும் இயக்கவும்.\n• சிவப்பு LOS விளக்கு எரிந்தால், ஃபைபர் கேபிள் மடியாமல் இணைக்கப்பட்டுள்ளதா என்பதைச் சரிபார்க்கவும்.\n• பிரச்சினை தொடர்ந்தால், எங்கள் 24×7 NOC குழுவின் ஆய்வுக்காகக் கீழே உள்ள **Raise Support Ticket** பொத்தானைத் தேர்ந்தெடுக்கவும்.",
            supportAction: {
                type: "raise_ticket",
                category: inferred.category,
                priority: inferred.priority,
            },
        };
    }

    if (department === "business" || /வணிகம்|நிறுவனம்|லீஸ்டு\s*லைன்|கார்ப்பரேட்/.test(userText)) {
        return {
            text: "உங்கள் நிறுவன இணையத் தேவை குறித்த விசாரணைக்கு நன்றி.\n• Airlink நிறுவனம் 1:1 Dedicated Internet Leased Line (ILL), Static IP, SD-WAN மற்றும் 99.5% SLA சேவைகளை வழங்குகிறது.\n• எங்கள் கணக்கு மேலாளர் 4 வேலை மணி நேரத்திற்குள் (காலை 9 – மாலை 7, திங்கள்–சனி) உங்களைத் தொடர்பு கொள்வார்.\nதொடர, கீழே உள்ள **Open Business Quote Form** பொத்தானைத் தேர்ந்தெடுக்கவும்.",
            supportAction: { type: "business_quote" },
        };
    }

    return {
        text: "Airlink Broadband வாடிக்கையாளர் சேவையைத் தொடர்பு கொண்டமைக்கு நன்றி.\n• வீட்டு ஃபைபர் திட்டங்கள்: 40 Mbps (₹499/மாதம்) முதல் 500 Mbps (₹1,299/மாதம்) வரை.\n• தொழில்நுட்ப உதவி மற்றும் புகார் பதிவு: 24×7 சேவை.\n• வணிக இணையத் திட்டங்கள்: Dedicated Leased Line மற்றும் Static IP.\nதயவுசெய்து உங்கள் பகுதி மற்றும் அஞ்சல் குறியீடு (PIN code) அல்லது உங்களுக்குத் தேவையான சேவையைக் குறிப்பிடவும்.",
    };
}

function buildLocalFallbackReply(
    userText: string,
    department: DepartmentId | null,
    isEscalated: boolean
): {
    text: string;
    planCard?: PlanRecommendation;
    supportAction?: SupportActionHint;
} {
    if (isTamilText(userText)) {
        return buildTamilLocalFallback(userText, department);
    }

    const lower = userText.toLowerCase().trim();

    if (isEscalated) {
        return {
            text: "We sincerely apologise for the inconvenience and understand that this matter requires immediate attention.\n• You may log a priority escalation ticket directly into our 24×7 Network Operations Centre queue.\n• Alternatively, you may contact our NOC helpline on **+91 93445 84000**, WhatsApp **+91 93452 17979**, or email **info@srirambroadband.com**.\nPlease select one of the priority escalation options below so our senior support team can assist you.",
        };
    }

    if (/^(hi|hello|hey|good\s*(morning|afternoon|evening))\b/.test(lower) && lower.length < 36) {
        const activeDept = department ? getDepartment(department) : null;
        return {
            text: activeDept
                ? `Thank you for contacting Airlink Customer Care (${activeDept.name}).\n• Desk hours: ${activeDept.hours}.\n• First-response commitment: ${activeDept.sla}.\nHow may we assist you today?`
                : "Thank you for contacting Airlink Customer Care.\n• Residential fiber plans range from 40 Mbps (₹499/month) to 500 Mbps (₹1,299/month).\n• Technical Support operates 24×7 with formal ticket tracking.\n• Enterprise leased lines (ILL), Static IP and SD-WAN are available via our Business desk.\nPlease let us know how we may assist you.",
        };
    }

    if (
        /\b(track|status|check)\b.*\b(ticket|complaint)\b/.test(lower) ||
        /\b(ticket|complaint)\b.*\b(status|track|update)\b/.test(lower) ||
        /\bair-\d{4}-\d{4}\b/i.test(userText)
    ) {
        return {
            text: "Certainly. You may check the live status of your support ticket directly here.\n• Select **Track Ticket Status** below.\n• Enter your Ticket Number (for example, AIR-2612-4821) and your registered 10-digit mobile number.\nPlease proceed using the button below.",
            supportAction: { type: "track_ticket" },
        };
    }

    if (/\b(red light|red los|\blos\b|blinking red|fiber cut|cable cut|wire broken)\b/.test(lower)) {
        return {
            text: "Thank you for reporting this outage. A red or blinking LOS indicator on the ONT denotes an optical fiber signal interruption.\n• Please inspect the fiber patch cord behind your router to ensure it is not sharply bent or disconnected.\n• If the red LOS indicator persists, field engineer attendance is required.\n• Outage tickets carry a 30–60 minute first-response commitment from our 24×7 NOC.\nPlease select **Raise Support Ticket** below to log an Urgent outage ticket immediately.",
            supportAction: { type: "raise_ticket", category: "no_internet", priority: "urgent" },
        };
    }

    if (
        /\b(no internet|internet down|net down|not working|offline|wifi not working|no connection)\b/.test(
            lower
        )
    ) {
        return {
            text: "We apologise for the disruption to your connection. Please verify the following steps:\n• Inspect your ONT/router LEDs — if **LOS** is red or blinking, a field engineer visit is required immediately.\n• If the **PON** indicator is steady green, power off the router for 30 seconds and switch it back on.\n• Confirm whether the issue affects all connected devices or a single device.\nIf service remains offline, please select **Raise Support Ticket** below for 24×7 NOC investigation.",
            supportAction: { type: "raise_ticket", category: "no_internet", priority: "urgent" },
        };
    }

    if (/\b(disconnect|dropping|drops|keeps cutting|unstable|fluctuat)\b/.test(lower)) {
        return {
            text: "Thank you for informing us of the intermittent connectivity. Please check the following points:\n• Confirm that the router power adapter is firmly seated and the unit has adequate ventilation.\n• Verify that the fiber patch cord is not tightly bent or loose.\n• Restart the router for 30 seconds and monitor line stability.\nIf disconnections continue, please select **Raise Support Ticket** below so our engineers can review your optical signal levels.",
            supportAction: { type: "raise_ticket", category: "frequent_drops", priority: "high" },
        };
    }

    if (/\b(slow|buffering|high ping|low speed|speed issue|not getting speed)\b/.test(lower)) {
        return {
            text: "Thank you for letting us know about the speed issue. Please complete these preliminary checks:\n• Connect to the **5 GHz Wi-Fi** band near the router, or test over a wired Ethernet connection.\n• Pause large background downloads or software updates and reboot the router for 30 seconds.\n• Run a measurement at **/speed-test** to record your current throughput.\nIf speeds remain below your subscribed tier, please select **Raise Support Ticket** below for a line and profile check.",
            supportAction: { type: "raise_ticket", category: "slow_speed", priority: "medium" },
        };
    }

    if (/\b(bill|invoice|payment|recharge|deducted|refund|overcharged|renewal)\b/.test(lower)) {
        return {
            text: "Thank you for contacting Billing & Accounts.\n• You may review your active plan, billing date and payment status at **/portal**.\n• For deducted payments not reflected, invoice corrections or refund requests, our Billing desk responds within 1 working day (10 AM – 6 PM, Mon–Sat).\n• Please do not share OTPs, passwords or card details in this chat.\nPlease select **Raise Support Ticket** below to log your billing enquiry.",
            supportAction: { type: "raise_ticket", category: "billing_payment", priority: "medium" },
        };
    }

    if (/\b(shift|relocat|moving house|transfer connection)\b/.test(lower)) {
        return {
            text: "We can assist with relocating your Airlink fiber connection.\n• Please log a relocation request with your new locality, landmark and PIN code.\n• Our local operations team will confirm street-level fiber feasibility and schedule installation.\nPlease select **Raise Support Ticket** below to submit your relocation details.",
            supportAction: { type: "raise_ticket", category: "shifting_relocation", priority: "low" },
        };
    }

    if (
        /\b(complaint|support|ticket|issue|problem|not activating|ott not working)\b/.test(lower)
    ) {
        const inferred = inferCategoryFromText(userText);
        return {
            text: "Thank you for reporting this concern. We can register your request directly with our Support desk.\n• Once submitted, you will receive a formal Ticket Number for live status tracking.\n• Technical Support operates 24×7 (outages: 30–60 min; other issues: same day).\nPlease select **Raise Support Ticket** below to submit your details.",
            supportAction: {
                type: "raise_ticket",
                category: inferred.category,
                priority: inferred.priority,
            },
        };
    }

    if (
        department === "business" ||
        lower.includes("business") ||
        lower.includes("office") ||
        lower.includes("enterprise") ||
        lower.includes("leased") ||
        /\bill\b/.test(lower) ||
        /\bdia\b/.test(lower) ||
        lower.includes("static ip") ||
        lower.includes("sd-wan") ||
        lower.includes("colocation") ||
        lower.includes("corporate") ||
        lower.includes("multi-site")
    ) {
        return {
            text: "Thank you for your interest in Airlink Business & Enterprise connectivity.\n• Dedicated Internet Leased Lines (ILL / DIA) with 1:1 uncontended symmetrical bandwidth and 99.5% SLA.\n• Static IPv4/IPv6, SD-WAN, managed security, colocation and multi-site links across Chennai and Dharmapuri (other locations on request).\n• Account manager first response within 4 working hours (9 AM – 7 PM, Mon–Sat).\nPlease select **Open Business Quote Form** below to share your requirements.",
            supportAction: { type: "business_quote" },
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
        lower.includes("office") ||
        lower.includes("hours") ||
        lower.includes("timing")
    ) {
        return {
            text: `Here are the official Airlink Customer Care contact channels:\n• **24×7 NOC & Head Office (Dharmapuri):** ${ESCALATION_CONTACTS.nocPhoneDisplay}\n• **WhatsApp Support & Sales:** ${ESCALATION_CONTACTS.whatsappDisplay}\n• **Chennai Office:** +91 93456 74000\n• **Email:** ${ESCALATION_CONTACTS.email}\nPlease let us know if you would like to raise a ticket or request a callback.`,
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
            text: "Thank you for enquiring about service availability.\n• **Dharmapuri** and **Chennai** are our primary active fiber coverage zones.\n• Published coverage lists city-level zones only; exact street or building feasibility is confirmed by our local engineering team.\n• Sales callbacks are returned within 2 working hours (9 AM – 8 PM, all days).\nPlease share your locality and PIN code, or select **Sales Callback** below for a feasibility check.",
        };
    }

    if (lower.includes("500") || lower.includes("prime") || lower.includes("8k") || lower.includes("smart home")) {
        return {
            text: "Thank you for enquiring about our flagship residential tier.\n• **500 Mbps Power Home** is priced at **₹1,299/month** with unlimited data.\n• Includes 12+ OTT applications, including Amazon Prime.\n• Annual billing includes 1 complimentary month.\nCould you please share your locality and PIN code so we can verify availability?",
            planCard: PLAN_PRESETS["500"],
        };
    }

    if (lower.includes("gaming") || lower.includes("game") || lower.includes("ping") || lower.includes("lag") || lower.includes("300")) {
        return {
            text: "For low-latency gaming and heavy downloads, we recommend our 300 Mbps tier.\n• **300 Mbps Ultra Speed** is priced at **₹999/month** with unlimited data.\n• Includes 8+ OTT applications and dual-band router support.\n• Annual billing includes 1 complimentary month.\nPlease share your locality and PIN code to confirm feasibility.",
            planCard: PLAN_PRESETS["300"],
        };
    }

    if (lower.includes("40") || lower.includes("cheap") || lower.includes("lowest") || lower.includes("budget") || lower.includes("starter")) {
        return {
            text: "Our entry-level unlimited fiber plan is designed for everyday household use.\n• **40 Mbps Value Starter** is priced at **₹499/month** with unlimited data.\n• Well suited for 1–2 devices, browsing and online classes.\n• Annual billing includes 1 complimentary month.\nPlease share your locality and PIN code so our Sales team can check availability.",
            planCard: PLAN_PRESETS["40"],
        };
    }

    if (lower.includes("50 mbps") || lower.includes("50mbps") || lower.includes("599")) {
        return {
            text: "Here are the details for our 50 Mbps residential plan:\n• **50 Mbps Home Basic** is priced at **₹599/month** with unlimited data.\n• Includes 5 OTT applications (Sun NXT, SonyLIV, OM TV, Dollywood Play and Fridaay).\n• Annual billing includes 1 complimentary month.\nPlease share your locality and PIN code to check feasibility.",
            planCard: PLAN_PRESETS["50"],
        };
    }

    if (lower.includes("100") || lower.includes("799")) {
        return {
            text: "Here are the details for our 100 Mbps residential plan:\n• **100 Mbps Family Tier** is priced at **₹799/month** with unlimited data.\n• Supports steady 4K streaming with 7 OTT applications included.\n• Annual billing includes 1 complimentary month.\nPlease share your locality and PIN code to check feasibility.",
            planCard: PLAN_PRESETS["100"],
        };
    }

    if (
        lower.includes("ott") ||
        lower.includes("ipl") ||
        lower.includes("cricket") ||
        lower.includes("hotstar") ||
        lower.includes("sun nxt") ||
        lower.includes("zee5") ||
        lower.includes("sony")
    ) {
        return {
            text: "Thank you for enquiring about OTT-bundled fiber plans.\n• **200 Mbps** (**₹899/month**) includes JioHotstar, Sun NXT, Zee5 and SonyLIV for 4K streaming.\n• **500 Mbps** (**₹1,299/month**) includes Amazon Prime alongside 12+ OTT applications.\nPlease share your locality and PIN code if you would like to check availability.",
            planCard: PLAN_PRESETS["200"],
        };
    }

    if (lower.includes("wfh") || lower.includes("work from home") || lower.includes("4 device") || lower.includes("4k streaming") || lower.includes("200")) {
        return {
            text: "For work-from-home video calls and 4K streaming across multiple devices, we recommend our 200 Mbps plan.\n• **200 Mbps** is priced at **₹899/month** with unlimited data.\n• Includes JioHotstar and bundled OTT applications.\n• Annual billing includes 1 complimentary month.\nPlease share your locality and PIN code so we can verify availability.",
            planCard: PLAN_PRESETS["200"],
        };
    }

    if (lower.includes("install") || lower.includes("router") || lower.includes("setup") || lower.includes("free") || lower.includes("annual") || lower.includes("yearly") || lower.includes("offer")) {
        return {
            text: "Here is an overview of our standard residential onboarding terms:\n• Published offers include free installation and dual-band Wi-Fi router options (subject to plan terms).\n• Installation is typically completed within 24 hours of booking confirmation, subject to address feasibility.\n• Annual subscriptions include 1 complimentary month.\nPlease select **Sales Callback** below to confirm feasibility at your address.",
        };
    }

    if (lower.includes("plan") || lower.includes("price") || lower.includes("tariff") || lower.includes("pack") || lower.includes("speed") || lower.includes("cost") || lower.includes("rate") || lower.includes("upgrade")) {
        return {
            text: "Here is our current residential unlimited fiber tariff (monthly, INR):\n• **40 Mbps** – ₹499 · **50 Mbps** – ₹599 (5 OTTs)\n• **100 Mbps** – ₹799 (7 OTTs) · **200 Mbps** – ₹899 (JioHotstar + OTTs)\n• **300 Mbps** – ₹999 (8+ OTTs) · **500 Mbps** – ₹1,299 (Amazon Prime + 12+ OTTs)\nPlease share your locality, PIN code and typical usage so we can recommend the most suitable option.",
        };
    }

    return {
        text: "Thank you for reaching out to Airlink Customer Care.\n• We can assist with residential fiber plans (₹499–₹1,299/month), technical troubleshooting, billing queries and enterprise leased lines.\n• You may also raise or track a formal support ticket directly within this window.\nCould you please share a few more details regarding your enquiry?",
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

function TypingIndicator() {
    return (
        <div className={styles.typingCard} role="status" aria-label="Airlink Assistant is typing">
            <span className={styles.typingDots} aria-hidden="true">
                <i className={styles.typingDot} />
                <i className={styles.typingDot} />
                <i className={styles.typingDot} />
            </span>
            <span className={styles.typingLabel}>Typing</span>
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
                <span>Bandwidth</span>
                <span>Symmetrical fiber</span>
            </div>
            <ul>
                {plan.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                ))}
            </ul>
            <button type="button" className={styles.planCta} onClick={onBook}>
                Request Sales Callback
            </button>
        </div>
    );
}

function SupportActionCard({
    action,
    onRaiseTicket,
    onTrackTicket,
    onOpenBusinessQuote,
}: {
    action: SupportActionHint;
    onRaiseTicket: (category: TicketCategory, priority: TicketPriority) => void;
    onTrackTicket: () => void;
    onOpenBusinessQuote: () => void;
}) {
    if (action.type === "business_quote") {
        const businessDept = getDepartment("business");
        return (
            <div className={styles.supportCard}>
                <div className={styles.supportCardTop}>
                    <span className={styles.supportCardTitle}>
                        <Building2 size={15} color="#FACC15" aria-hidden="true" />
                        Business Quote Request
                    </span>
                    <span className={styles.supportPriorityPill}>Enterprise Desk</span>
                </div>
                <p className={styles.supportCardDesc}>
                    Share your company and connectivity specifications. {businessDept.sla} ({businessDept.hours}).
                </p>
                <button type="button" className={styles.supportCardCta} onClick={onOpenBusinessQuote}>
                    <Building2 size={14} aria-hidden="true" /> Open Business Quote Form
                </button>
            </div>
        );
    }

    if (action.type === "track_ticket") {
        return (
            <div className={styles.supportCard}>
                <div className={styles.supportCardTop}>
                    <span className={styles.supportCardTitle}>
                        <Search size={15} color="#FACC15" aria-hidden="true" />
                        Live Ticket Tracker
                    </span>
                    <span className={styles.supportPriorityPill}>24×7 NOC</span>
                </div>
                <p className={styles.supportCardDesc}>
                    View real-time engineering updates using your Ticket Number and registered mobile number.
                </p>
                <button type="button" className={styles.supportCardCta} onClick={onTrackTicket}>
                    <Search size={14} aria-hidden="true" /> Track Ticket Status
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
                        <AlertTriangle size={15} color="#fca5a5" aria-hidden="true" />
                    ) : (
                        <Ticket size={15} color="#FACC15" aria-hidden="true" />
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
                Log this request directly with our Support &amp; NOC desk to receive a trackable Ticket Number.
            </p>
            <button
                type="button"
                className={styles.supportCardCta}
                onClick={() => onRaiseTicket(action.category, action.priority)}
            >
                <LifeBuoy size={14} aria-hidden="true" /> Raise Support Ticket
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
    const salesDept = getDepartment("sales");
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
            markLeadCaptured();
            setStatus("done");
        } else {
            setStatus("error");
            setErrorMessage(result.error || "Unable to submit your request. Please try again.");
        }
    };

    if (status === "done") {
        return (
            <div className={styles.success}>
                <div className={styles.successIcon}>
                    <CheckCircle2 size={30} />
                </div>
                <h3>Callback Request Received</h3>
                <p>
                    Thank you. Our Sales team will contact you on <strong>{mobile}</strong> ({salesDept.sla}, {salesDept.hours}).
                </p>
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={styles.whatsappBtn}>
                    <MessageSquare size={15} /> Message on WhatsApp
                </a>
                <button type="button" className={styles.backLink} onClick={onBack}>
                    Return to chat
                </button>
            </div>
        );
    }

    return (
        <div>
            <button type="button" className={styles.backLink} onClick={onBack}>
                ← Back to chat
            </button>
            <h3 className={styles.leadTitle}>Request a Sales Callback</h3>
            <p className={styles.leadSubtitle}>
                Provide your contact details and locality for feasibility verification. {salesDept.sla} ({salesDept.hours}).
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
                    <span>Full name *</span>
                    <input
                        type="text"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Your full name"
                        required
                        maxLength={80}
                        autoComplete="name"
                    />
                </label>

                <label className={styles.field}>
                    <span>Mobile number *</span>
                    <input
                        type="tel"
                        value={mobile}
                        onChange={(event) => setMobile(event.target.value)}
                        placeholder="10-digit Indian mobile number"
                        required
                        minLength={10}
                        maxLength={15}
                        inputMode="tel"
                        autoComplete="tel"
                    />
                </label>

                <label className={styles.field}>
                    <span>City / Locality &amp; PIN code *</span>
                    <input
                        type="text"
                        value={city}
                        onChange={(event) => setCity(event.target.value)}
                        placeholder="e.g. Dharmapuri 636701 / Anna Nagar, Chennai"
                        required
                        maxLength={80}
                        autoComplete="address-level2"
                    />
                </label>

                <label className={styles.field}>
                    <span>Enquiry type</span>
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
                    {status === "saving" ? "Submitting..." : "Request Callback"}
                </button>
                <p className={styles.consent}>By submitting, you consent to be contacted regarding Airlink services.</p>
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
            markLeadCaptured();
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
            `Airlink Support Ticket ${receipt.ticketNumber} (${receipt.categoryLabel}) - Location: ${city}. Registered Mobile: ${mobile}.`
        )}`;
        return (
            <div className={styles.success}>
                <div className={styles.successIcon}>
                    <CheckCircle2 size={30} />
                </div>
                <h3>Support Ticket Logged</h3>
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
                        Note: An existing open ticket ({receipt.existingTicketNumber}) was found for this category and has been linked automatically.
                    </div>
                )}
                <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => onTrackNow(receipt.ticketNumber, mobile.trim())}
                >
                    <Search size={14} /> Track Ticket Status
                </button>
                <a href={waTicketUrl} target="_blank" rel="noopener noreferrer" className={styles.whatsappBtn}>
                    <MessageSquare size={15} /> Follow Up on WhatsApp
                </a>
                <button type="button" className={styles.backLink} onClick={onBack}>
                    Return to chat
                </button>
            </div>
        );
    }

    const waFallbackUrl = `${WHATSAPP_BASE}?text=${encodeURIComponent(
        `Airlink Customer Care - Support enquiry (${getCategoryMeta(category).label}) in ${city || "my locality"}. ${description.slice(0, 200)}`
    )}`;

    return (
        <div>
            <button type="button" className={styles.backLink} onClick={onBack}>
                ← Back to chat
            </button>
            <h3 className={styles.leadTitle}>Raise a Support Ticket</h3>
            <p className={styles.leadSubtitle}>
                Register your issue directly with our 24×7 Support &amp; NOC desk to receive a trackable Ticket Number.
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
                        <span>Full name *</span>
                        <input
                            type="text"
                            value={customerName}
                            onChange={(event) => setCustomerName(event.target.value)}
                            placeholder="Your full name"
                            required
                            maxLength={80}
                            autoComplete="name"
                        />
                    </label>

                    <label className={styles.field}>
                        <span>Registered mobile *</span>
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
                    <span>City / Locality &amp; Landmark *</span>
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
                    <span>Describe the issue *</span>
                    <textarea
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        placeholder="e.g. Red LOS light blinking on ONT since morning, no internet access..."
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
                                <MessageSquare size={12} /> WhatsApp Support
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
                    Recent conversation context is attached automatically for our engineering desk.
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
                ← Back
            </button>
            <h3 className={styles.leadTitle}>Track Support Ticket</h3>
            <p className={styles.leadSubtitle}>
                Enter your Ticket Number and registered 10-digit mobile number to view current status updates.
            </p>

            <form className={styles.leadForm} onSubmit={handleLookup}>
                <label className={styles.field}>
                    <span>Ticket Number *</span>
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
                    <span>Registered mobile *</span>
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
                                <MessageSquare size={12} /> WhatsApp Support
                            </a>
                            <a href={`tel:${PHONE}`}>
                                <Phone size={12} /> Call NOC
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
                            <dd>{ticket.assignedTo || "24×7 NOC Queue"}</dd>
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
                                ? "This ticket has been marked resolved. Please contact us if the issue recurs."
                                : "Your ticket is active in our support desk. Our team will update you shortly.")}
                    </div>
                </div>
            )}

            <div style={{ marginTop: 14 }}>
                <button type="button" className={styles.secondaryBtn} onClick={onRaiseNew}>
                    <LifeBuoy size={14} /> Raise a New Support Ticket
                </button>
            </div>
        </div>
    );
}

export default function AiAssistant() {
    const [isOpen, setIsOpen] = useState(false);
    const [activeDepartment, setActiveDepartment] = useState<DepartmentId | null>(null);
    const [panelView, setPanelView] = useState<PanelView>("menu");
    const [messages, setMessages] = useState<ChatItem[]>([]);
    const [input, setInput] = useState("");
    const [isStreaming, setIsStreaming] = useState(false);
    const [error, setError] = useState<{ message: string; code?: string } | null>(null);
    const [complaintKey, setComplaintKey] = useState(0);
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

    const buildUserIssueSummary = useCallback(() => {
        const userTurns = messages
            .filter((m) => m.role === "user" && m.content.trim())
            .slice(-3)
            .map((m) => m.content.trim());
        return userTurns.join(" — ").slice(0, 600);
    }, [messages]);

    const openComplaintForm = useCallback(
        (category?: TicketCategory, priority?: TicketPriority, explicitDescription?: string) => {
            const summary = explicitDescription?.trim() || buildUserIssueSummary();
            const inferred = summary
                ? inferCategoryFromText(summary)
                : { category: "no_internet" as TicketCategory, priority: "medium" as TicketPriority };
            const resolvedCategory = category ?? inferred.category;
            const resolvedPriority = priority ?? inferred.priority;
            setComplaintPrefill({
                category: resolvedCategory,
                priority: resolvedPriority,
                description: summary,
            });
            setComplaintKey((count) => count + 1);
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

    const selectDepartment = useCallback((deptId: DepartmentId) => {
        const dept = getDepartment(deptId);
        setActiveDepartment(deptId);
        setError(null);

        const introMessage: ChatItem = {
            id: newId(),
            role: "assistant",
            content: dept.intro,
            timestamp: nowTimeLabel(),
            isIntro: true,
        };

        setMessages((current) => {
            const hasUserMessages = current.some((item) => item.role === "user");
            return hasUserMessages ? [...current, introMessage] : [introMessage];
        });

        if (deptId === "business") {
            setPanelView("business");
        } else {
            setPanelView("chat");
        }
    }, []);

    // Shared contract listener: allows other sections (e.g. Speed Test) to open
    // Customer Care directly to a specific view with optional complaint prefill.
    useEffect(() => {
        const handleOpenAssistant = (event: Event) => {
            const detail = (event as CustomEvent<OpenAssistantDetail>).detail;
            setIsOpen(true);

            if (!detail || !detail.view) {
                return;
            }

            if (detail.view === "complaint") {
                const desc = typeof detail.description === "string" ? detail.description.trim() : "";
                const inferred = desc
                    ? inferCategoryFromText(desc)
                    : { category: "no_internet" as TicketCategory, priority: "medium" as TicketPriority };
                const resolvedCategory = isValidTicketCategory(detail.category)
                    ? detail.category
                    : inferred.category;
                const resolvedPriority = isValidTicketPriority(detail.priority)
                    ? detail.priority
                    : getCategoryMeta(resolvedCategory).defaultPriority;

                setActiveDepartment(resolvedCategory === "billing_payment" ? "billing" : "support");
                setComplaintPrefill({
                    category: resolvedCategory,
                    priority: resolvedPriority,
                    description: desc,
                });
                setComplaintKey((count) => count + 1);
                setPanelView("complaint");
                return;
            }

            if (detail.view === "track") {
                setPanelView("track");
                return;
            }

            if (detail.view === "business") {
                selectDepartment("business");
                return;
            }

            if (detail.view === "chat") {
                setMessages((current) => {
                    if (current.length > 0) return current;
                    const defaultDept = getDepartment("support");
                    return [
                        {
                            id: newId(),
                            role: "assistant",
                            content: defaultDept.intro,
                            timestamp: nowTimeLabel(),
                            isIntro: true,
                        },
                    ];
                });
                setActiveDepartment((current) => current ?? "support");
                setPanelView("chat");
            }
        };

        window.addEventListener("airlink:open-assistant", handleOpenAssistant);
        return () => window.removeEventListener("airlink:open-assistant", handleOpenAssistant);
    }, [selectDepartment]);

    useEffect(() => {
        if (isOpen) {
            document.documentElement.dataset.airlinkChatOpen = "true";
        } else {
            delete document.documentElement.dataset.airlinkChatOpen;
        }
        return () => {
            delete document.documentElement.dataset.airlinkChatOpen;
        };
    }, [isOpen]);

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

    const updateMessage = useCallback(
        (
            id: string,
            content: string,
            planCard?: PlanRecommendation,
            supportAction?: SupportActionHint,
            showEscalation?: boolean
        ) => {
            setMessages((current) =>
                current.map((message) =>
                    message.id === id
                        ? {
                              ...message,
                              content,
                              planCard,
                              supportAction,
                              showEscalation: showEscalation ?? message.showEscalation,
                          }
                        : message
                )
            );
        },
        []
    );

    const send = useCallback(
        async (rawText: string) => {
            const text = rawText.trim();
            if (!text || isStreaming) return;

            const escalateNow = shouldTriggerEscalation(text, messages);
            const sentTime = nowTimeLabel();
            const userMessage: ChatItem = {
                id: newId(),
                role: "user",
                content: text,
                timestamp: sentTime,
            };
            const assistantId = newId();

            const history = [...messages.filter((message) => !message.isIntro), userMessage]
                .filter((message) => message.content.trim())
                .slice(-10)
                .map((message) => ({ role: message.role, content: message.content }));

            setMessages((current) => [
                ...current,
                userMessage,
                {
                    id: assistantId,
                    role: "assistant",
                    content: "",
                    timestamp: sentTime,
                    showEscalation: escalateNow,
                },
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
                    body: JSON.stringify({
                        messages: history,
                        ...(activeDepartment ? { department: activeDepartment } : {}),
                    }),
                    signal: controller.signal,
                });

                if (!response.ok) {
                    const data = await response.json().catch(() => ({}));
                    const failure = new Error(data.error || "Unable to process your request.");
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
                                    parsed.supportAction,
                                    escalateNow
                                );
                            }
                        } catch (parseError) {
                            if (parseError instanceof SyntaxError) continue;
                            throw parseError;
                        }
                    }
                }

                if (!accumulated.trim()) {
                    const fallback = buildLocalFallbackReply(text, activeDepartment, escalateNow);
                    updateMessage(
                        assistantId,
                        fallback.text,
                        fallback.planCard,
                        fallback.supportAction,
                        escalateNow
                    );
                } else {
                    const parsed = parseAssistantActions(accumulated);
                    const finalAction =
                        parsed.supportAction ??
                        inferFallbackSupportAction(text, parsed.cleanText, activeDepartment);
                    updateMessage(
                        assistantId,
                        parsed.cleanText,
                        finalAction || escalateNow ? undefined : detectPlanCard(parsed.cleanText),
                        finalAction,
                        escalateNow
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
                    const fallback = buildLocalFallbackReply(text, activeDepartment, escalateNow);
                    updateMessage(
                        assistantId,
                        fallback.text,
                        fallback.planCard,
                        fallback.supportAction,
                        escalateNow
                    );
                } else {
                    setMessages((current) =>
                        current.filter((message) => message.id !== assistantId || message.content.trim())
                    );
                    setError({
                        message: typedError.message || "Unable to complete your request. Please try again.",
                        code: typedError.code,
                    });
                }
            } finally {
                setIsStreaming(false);
                if (abortRef.current === controller) abortRef.current = null;
            }
        },
        [activeDepartment, isStreaming, messages, updateMessage]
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
            .filter((message) => !message.isIntro && message.content.trim())
            .slice(-8)
            .map(
                (message) =>
                    `${message.role === "user" ? "Customer" : SUPPORT_DESK.assistantLabel}: ${message.content.trim()}`
            );
        return (
            lines.length
                ? lines.join("\n")
                : "Customer opened Airlink Customer Care directly."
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
                    content: `Support ticket **${ticketNumber}** (${categoryLabel}) has been registered with our Support & NOC desk.\n• You may track live updates at any time using your Ticket Number and registered 10-digit mobile number.\nPlease select **Track Ticket Status** below whenever you wish to check progress.`,
                    timestamp: nowTimeLabel(),
                    supportAction: { type: "track_ticket" },
                },
            ]);
        },
        []
    );

    const handleBusinessQuoteSubmitted = useCallback((company: string, interest: string) => {
        const businessDept = getDepartment("business");
        setMessages((current) => [
            ...current,
            {
                id: newId(),
                role: "assistant",
                content: `Your business quote request for **${company}** (${interest}) has been logged with our Enterprise desk.\n• First-response commitment: ${businessDept.sla} (${businessDept.hours}).\nPlease let us know if you have additional technical requirements to note.`,
                timestamp: nowTimeLabel(),
            },
        ]);
    }, []);

    const activeDeptMeta = activeDepartment ? getDepartment(activeDepartment) : null;
    const lastMessage = messages[messages.length - 1];
    const showQuickReplies =
        panelView === "chat" &&
        Boolean(activeDeptMeta) &&
        Boolean(lastMessage?.isIntro) &&
        !error &&
        !isStreaming;
    const composerPlaceholder = activeDeptMeta?.placeholder ?? "Type your enquiry here";
    const latestUserIssueSummary = buildUserIssueSummary();

    return (
        <div className={styles.themeScope}>
            {/* Corporate Navy Launcher Button */}
            <div className={styles.launcherWrap}>
                <button
                    type="button"
                    className={`${styles.launcher} ${isOpen ? styles.launcherHidden : ""}`}
                    onClick={() => setIsOpen(true)}
                    aria-expanded={isOpen}
                    aria-label="Open Airlink Customer Care"
                >
                    <span className={styles.launcherIcon} aria-hidden="true">
                        <Headset size={18} />
                    </span>
                    <span className={styles.launcherLabel}>{SUPPORT_DESK.launcherLabel}</span>
                </button>
            </div>

            {/* Backdrop */}
            <div
                className={`${styles.backdrop} ${!isOpen ? styles.backdropHidden : ""}`}
                onClick={close}
                aria-hidden="true"
            />

            {/* Corporate Customer Care Panel */}
            <section
                className={`${styles.panel} ${!isOpen ? styles.panelClosed : ""}`}
                role="dialog"
                aria-modal="true"
                aria-hidden={!isOpen}
                aria-label={SUPPORT_DESK.name}
            >
                <header className={styles.header}>
                    <div className={styles.logo} aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="#0A192F" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 12h4l3-7 4 14 3-7h4" />
                        </svg>
                    </div>
                    <div className={styles.headerMeta}>
                        <b className={styles.title}>{SUPPORT_DESK.name}</b>
                        <span className={styles.subtitle}>
                            <i className={styles.statusDot} aria-hidden="true" />
                            {SUPPORT_DESK.statusLine}
                        </span>
                    </div>
                    <div className={styles.headerRight}>
                        <a
                            href={`tel:${PHONE}`}
                            className={styles.iconButton}
                            aria-label={`Call ${SUPPORT_DESK.name}`}
                            title={`Call ${ESCALATION_CONTACTS.nocPhoneDisplay}`}
                        >
                            <Phone size={15} />
                        </a>
                        <button
                            type="button"
                            className={styles.iconButton}
                            onClick={close}
                            aria-label="Close Customer Care"
                        >
                            <X size={17} />
                        </button>
                    </div>
                </header>

                {/* Active Department Bar */}
                {panelView !== "menu" && (
                    <div className={styles.deptBar}>
                        <div className={styles.deptChip}>
                            <span className={styles.deptChipDot} aria-hidden="true" />
                            <span className={styles.deptChipLabel}>
                                {activeDeptMeta ? activeDeptMeta.name : "Customer Care"}
                            </span>
                        </div>
                        <button
                            type="button"
                            className={styles.changeDeptBtn}
                            onClick={() => setPanelView("menu")}
                        >
                            Change department
                        </button>
                    </div>
                )}

                {panelView === "menu" ? (
                    <>
                        <DepartmentMenu
                            activeDepartment={activeDepartment}
                            canReturnToChat={messages.length > 0}
                            onSelectDepartment={selectDepartment}
                            onTrackTicket={() => openTrackView()}
                            onReturnToChat={() => setPanelView("chat")}
                        />
                        <p className={styles.disclaimer}>{SUPPORT_DESK.privacyNote}</p>
                    </>
                ) : panelView === "business" ? (
                    <>
                        <div className={styles.formArea}>
                            <BusinessQuoteForm
                                transcript={transcript}
                                onBackToChat={() => setPanelView("chat")}
                                onSubmitted={handleBusinessQuoteSubmitted}
                            />
                        </div>
                        <p className={styles.disclaimer}>{SUPPORT_DESK.privacyNote}</p>
                    </>
                ) : panelView === "lead" ? (
                    <>
                        <div className={styles.formArea}>
                            <LeadForm transcript={transcript} onBack={() => setPanelView("chat")} />
                        </div>
                        <p className={styles.disclaimer}>{SUPPORT_DESK.privacyNote}</p>
                    </>
                ) : panelView === "complaint" ? (
                    <>
                        <div className={styles.formArea}>
                            <ComplaintForm
                                key={complaintKey}
                                prefill={complaintPrefill}
                                transcript={transcript}
                                onBack={() => setPanelView(messages.length > 0 ? "chat" : "menu")}
                                onCreated={handleTicketCreated}
                                onTrackNow={(tNo, mob) => openTrackView(tNo, mob)}
                            />
                        </div>
                        <p className={styles.disclaimer}>{SUPPORT_DESK.privacyNote}</p>
                    </>
                ) : panelView === "track" ? (
                    <>
                        <div className={styles.formArea}>
                            <TrackTicketView
                                initialTicketNumber={trackPrefill.ticketNumber}
                                initialMobile={trackPrefill.mobile}
                                onBack={() => setPanelView(messages.length > 0 ? "chat" : "menu")}
                                onRaiseNew={() => openComplaintForm()}
                            />
                        </div>
                        <p className={styles.disclaimer}>{SUPPORT_DESK.privacyNote}</p>
                    </>
                ) : (
                    <>
                        <div className={styles.messages} ref={listRef} aria-live="polite">
                            {messages.map((message, index) => {
                                const isLast = index === messages.length - 1;
                                const isAssistant = message.role === "assistant";
                                const hideDuplicateRaiseCard =
                                    Boolean(message.showEscalation) &&
                                    message.supportAction?.type === "raise_ticket";

                                return (
                                    <div
                                        key={message.id}
                                        className={isAssistant ? styles.rowAssistant : styles.rowUser}
                                    >
                                        <div
                                            className={
                                                isAssistant ? styles.msgMetaAssistant : styles.msgMetaUser
                                            }
                                        >
                                            {isAssistant ? (
                                                <>
                                                    <span className={styles.avatarAssistant} aria-hidden="true">
                                                        {SUPPORT_DESK.assistantInitials}
                                                    </span>
                                                    <span className={styles.senderName}>
                                                        {SUPPORT_DESK.assistantLabel}
                                                    </span>
                                                    {message.timestamp && (
                                                        <span className={styles.msgTime}>{message.timestamp}</span>
                                                    )}
                                                </>
                                            ) : (
                                                <>
                                                    {message.timestamp && (
                                                        <span className={styles.msgTime}>{message.timestamp}</span>
                                                    )}
                                                    <span className={styles.senderName}>You</span>
                                                    <span className={styles.avatarUser} aria-hidden="true">
                                                        YO
                                                    </span>
                                                </>
                                            )}
                                        </div>

                                        {message.content ? (
                                            <div
                                                className={
                                                    isAssistant
                                                        ? styles.bubbleAssistant
                                                        : styles.bubbleUser
                                                }
                                            >
                                                <div className={styles.bubbleText}>
                                                    {renderText(message.content)}
                                                    {isStreaming && isLast && isAssistant && (
                                                        <span className={styles.cursor} />
                                                    )}
                                                </div>
                                            </div>
                                        ) : (
                                            <TypingIndicator />
                                        )}

                                        {message.planCard && (
                                            <PlanRecommendationCard
                                                plan={message.planCard}
                                                onBook={() => setPanelView("lead")}
                                            />
                                        )}

                                        {message.supportAction &&
                                            !hideDuplicateRaiseCard &&
                                            !(isStreaming && isLast) && (
                                                <SupportActionCard
                                                    action={message.supportAction}
                                                    onRaiseTicket={(cat, prio) => openComplaintForm(cat, prio)}
                                                    onTrackTicket={() => openTrackView()}
                                                    onOpenBusinessQuote={() => setPanelView("business")}
                                                />
                                            )}

                                        {message.showEscalation && !(isStreaming && isLast) && (
                                            <EscalationCard
                                                issueSummary={latestUserIssueSummary}
                                                onPriorityTicket={() => {
                                                    const inferred = inferCategoryFromText(latestUserIssueSummary);
                                                    openComplaintForm(
                                                        inferred.category,
                                                        "urgent",
                                                        latestUserIssueSummary
                                                            ? `Escalation: ${latestUserIssueSummary}`
                                                            : ""
                                                    );
                                                }}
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
                                            <MessageSquare size={14} /> WhatsApp
                                        </a>
                                        <a href={`tel:${PHONE}`}>
                                            <Phone size={14} /> Call NOC
                                        </a>
                                    </div>
                                </div>
                            )}

                            {showQuickReplies && activeDeptMeta && (
                                <div className={styles.chips} aria-label="Suggested enquiries">
                                    {activeDeptMeta.quickReplies.map((suggestion) => (
                                        <button
                                            key={suggestion}
                                            type="button"
                                            className={styles.chip}
                                            onClick={() => {
                                                if (
                                                    activeDeptMeta.id === "business" &&
                                                    suggestion === "Request a business quote"
                                                ) {
                                                    setPanelView("business");
                                                    return;
                                                }
                                                void send(suggestion);
                                            }}
                                        >
                                            {suggestion}
                                        </button>
                                    ))}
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
                                placeholder={composerPlaceholder}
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
                                    <Loader2 size={17} className={styles.spin} />
                                ) : (
                                    <svg
                                        viewBox="0 0 24 24"
                                        width="17"
                                        height="17"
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
                                <Ticket size={12} aria-hidden="true" /> Raise Ticket
                            </button>
                            <button
                                type="button"
                                className={styles.trackFooterBtn}
                                onClick={() => openTrackView()}
                            >
                                <Search size={12} aria-hidden="true" /> Track Ticket
                            </button>
                            {activeDepartment === "business" ? (
                                <button
                                    type="button"
                                    className={styles.expertButton}
                                    onClick={() => setPanelView("business")}
                                >
                                    <Building2 size={12} aria-hidden="true" /> Business Quote
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className={styles.expertButton}
                                    onClick={() => setPanelView("lead")}
                                >
                                    <Phone size={12} aria-hidden="true" /> Sales Callback
                                </button>
                            )}
                            <a
                                href={WHATSAPP_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.footerLink}
                            >
                                <MessageSquare size={12} aria-hidden="true" /> WhatsApp
                            </a>
                        </div>
                        <p className={styles.disclaimer}>{SUPPORT_DESK.privacyNote}</p>
                    </>
                )}
            </section>
        </div>
    );
}
