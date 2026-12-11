import { prisma } from "@/lib/prisma";
import { createChatCompletion, isAiConfigured } from "@/lib/ai";
import { sendCustomerTicketEmail, sendTicketNotification } from "@/lib/mailer";
import {
    getCategoryMeta,
    inferCategoryFromText,
    isValidTicketCategory,
    isValidTicketPriority,
    type TicketCategory,
    type TicketPriority,
} from "@/lib/tickets";

export interface HeuristicTriageInput {
    category?: string | null;
    priorityHint?: string | null;
    subject?: string | null;
    description: string;
    chatTranscript?: string | null;
    city: string;
}

export interface HeuristicTriageResult {
    category: TicketCategory;
    priority: TicketPriority;
    subject: string;
    summary: string;
    suggestedAction: string;
}

const PRIORITY_RANK: Record<TicketPriority, number> = {
    low: 1,
    medium: 2,
    high: 3,
    urgent: 4,
};

function higherPriority(a: TicketPriority, b: TicketPriority): TicketPriority {
    return PRIORITY_RANK[a] >= PRIORITY_RANK[b] ? a : b;
}

const DEFAULT_ACTIONS: Record<TicketCategory, string> = {
    no_internet: "Verify OLT optical signal/PON status; if LOS red light persists, dispatch local fiber technician.",
    frequent_drops: "Check optical attenuation (dBm) and ONT uptime logs; inspect fiber patch cord & power adapter.",
    slow_speed: "Audit subscriber bandwidth profile on radius/OLT and verify 5 GHz Wi-Fi or wired speed test.",
    router_wifi: "Walk customer through router band/channel setup or schedule ONT hardware inspection.",
    billing_payment: "Verify recent payment receipt/UTR in billing ledger and update invoice status.",
    ott_activation: "Confirm bundled OTT entitlement on registered mobile number and re-trigger activation.",
    shifting_relocation: "Check fiber feasibility at the destination address and schedule relocation visit.",
    other: "Contact customer to clarify issue details and assign to the appropriate local desk.",
};

/**
 * Deterministic, zero-latency triage that always runs even when AI APIs are
 * unavailable or rate-limited.
 */
export function computeHeuristicTriage(input: HeuristicTriageInput): HeuristicTriageResult {
    const combinedText = [input.subject, input.description, input.chatTranscript]
        .filter(Boolean)
        .join("\n");

    const inferred = inferCategoryFromText(combinedText);
    const category: TicketCategory = isValidTicketCategory(input.category)
        ? input.category
        : inferred.category;

    const categoryDefault = getCategoryMeta(category).defaultPriority;
    let priority: TicketPriority = higherPriority(categoryDefault, inferred.priority);

    if (isValidTicketPriority(input.priorityHint)) {
        priority = higherPriority(priority, input.priorityHint);
    }

    // Explicit escalation cues in customer complaint
    const lower = combinedText.toLowerCase();
    if (/\b(red light|los\b|blinking red|fiber cut|cable cut|wire broken|leased line|office down)\b/.test(lower)) {
        priority = "urgent";
    } else if (/\b(wfh|work from home|exam|urgent|since yesterday|2 days|two days|double charged)\b/.test(lower)) {
        priority = higherPriority(priority, "high");
    }

    const catMeta = getCategoryMeta(category);
    const trimmedSubject = (input.subject || "").trim();
    const subject =
        trimmedSubject.length >= 4
            ? trimmedSubject.slice(0, 140)
            : `${catMeta.label} — ${input.city.trim().slice(0, 50)}`;

    const firstSentence = input.description.trim().replace(/\s+/g, " ").slice(0, 180);
    const summary = `${catMeta.label} reported in ${input.city.trim()}: ${firstSentence}${
        input.description.trim().length > 180 ? "…" : ""
    }`;

    return {
        category,
        priority,
        subject,
        summary,
        suggestedAction: DEFAULT_ACTIONS[category],
    };
}

interface AiTriageJson {
    summary?: string;
    suggestedAction?: string;
    category?: string;
    priority?: string;
    confidence?: string;
}

/**
 * Runs after ticket creation (via Next.js `after()`): optionally enriches the
 * ticket with an LLM summary & technician next step, then fires admin &
 * optional customer email notifications.
 */
export async function processNewTicket(ticketId: string): Promise<void> {
    const ticket = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) return;

    let aiSummary = ticket.aiSummary;
    let aiSuggestedAction = ticket.aiSuggestedAction;
    let finalPriority = ticket.priority;

    if (isAiConfigured() && ticket.status !== "spam") {
        try {
            const prompt = [
                "You are an ISP NOC triage assistant for Airlink Broadband (Tamil Nadu, India).",
                "Analyze this customer complaint and return ONLY valid JSON with keys:",
                '{"summary": "1-2 concise sentences for the support engineer", "suggestedAction": "1 specific technical next step", "category": "one of no_internet|frequent_drops|slow_speed|router_wifi|billing_payment|ott_activation|shifting_relocation|other", "priority": "urgent|high|medium|low", "confidence": "high|medium|low"}',
                "Rules:",
                "- Red LOS LED, fiber cut, complete outage, or business leased line down => priority urgent.",
                "- Keep summary factual and concise (max 220 chars). Never invent facts.",
            ].join("\n");

            const userPayload = [
                `Ticket: ${ticket.ticketNumber}`,
                `City: ${ticket.city}${ticket.address ? ` (${ticket.address})` : ""}`,
                `Selected Category: ${ticket.category}`,
                `Current Priority: ${ticket.priority}`,
                `Subject: ${ticket.subject}`,
                `Description: ${ticket.description}`,
                ticket.chatTranscript ? `Recent Chat Transcript:\n${ticket.chatTranscript.slice(0, 1200)}` : "",
            ]
                .filter(Boolean)
                .join("\n");

            const completion = await createChatCompletion(
                [
                    { role: "system", content: prompt },
                    { role: "user", content: userPayload },
                ],
                { temperature: 0.2, maxTokens: 280, json: true, timeoutMs: 10_000 }
            );

            if (completion.ok) {
                const parsed = JSON.parse(completion.content) as AiTriageJson;
                const cleanSummary = typeof parsed.summary === "string" ? parsed.summary.trim().slice(0, 400) : null;
                const cleanAction =
                    typeof parsed.suggestedAction === "string" ? parsed.suggestedAction.trim().slice(0, 400) : null;
                const aiCategory = isValidTicketCategory(parsed.category) ? parsed.category : ticket.category;
                const aiPriority = isValidTicketPriority(parsed.priority) ? parsed.priority : null;
                const aiConfidence =
                    parsed.confidence === "high" || parsed.confidence === "medium" || parsed.confidence === "low"
                        ? parsed.confidence
                        : "medium";

                // Only allow AI to escalate priority (never silently downgrade an urgent outage)
                const mergedPriority =
                    aiPriority && isValidTicketPriority(ticket.priority)
                        ? higherPriority(ticket.priority, aiPriority)
                        : ticket.priority;

                await prisma.supportTicket.update({
                    where: { id: ticket.id },
                    data: {
                        aiSummary: cleanSummary || ticket.aiSummary,
                        aiSuggestedAction: cleanAction || ticket.aiSuggestedAction,
                        aiCategory,
                        aiPriority: aiPriority ?? ticket.priority,
                        aiConfidence,
                        aiStatus: "done",
                        aiTriagedAt: new Date(),
                        priority: mergedPriority,
                    },
                });

                await prisma.ticketEvent.create({
                    data: {
                        ticketId: ticket.id,
                        type: "ai_triaged",
                        actor: "ai",
                        payload: JSON.stringify({
                            model: completion.model,
                            aiCategory,
                            aiPriority,
                            mergedPriority,
                            confidence: aiConfidence,
                        }),
                    },
                });

                aiSummary = cleanSummary || aiSummary;
                aiSuggestedAction = cleanAction || aiSuggestedAction;
                finalPriority = mergedPriority;
            } else {
                await prisma.supportTicket.update({
                    where: { id: ticket.id },
                    data: { aiStatus: "heuristic", aiTriagedAt: new Date() },
                });
            }
        } catch (error) {
            console.warn("Ticket AI triage failed:", error instanceof Error ? error.message : error);
            await prisma.supportTicket
                .update({
                    where: { id: ticket.id },
                    data: { aiStatus: "failed", aiTriagedAt: new Date() },
                })
                .catch(() => {});
        }
    } else if (ticket.status !== "spam") {
        await prisma.supportTicket
            .update({
                where: { id: ticket.id },
                data: { aiStatus: "heuristic", aiTriagedAt: new Date() },
            })
            .catch(() => {});
    }

    if (ticket.status === "spam") return;

    const categoryMeta = getCategoryMeta(ticket.category);
    const mailPayload = {
        ticketNumber: ticket.ticketNumber,
        customerName: ticket.customerName,
        mobile: ticket.mobile,
        email: ticket.email,
        customerId: ticket.customerId,
        city: ticket.city,
        address: ticket.address,
        categoryLabel: categoryMeta.label,
        priority: finalPriority,
        subject: ticket.subject,
        description: ticket.description,
        source: ticket.source,
        aiSummary,
        aiSuggestedAction,
    };

    try {
        await sendTicketNotification(mailPayload);
        await prisma.ticketEvent.create({
            data: {
                ticketId: ticket.id,
                type: "email_sent",
                actor: "system",
                payload: JSON.stringify({ target: "admin" }),
            },
        });
    } catch (error) {
        console.warn("Admin ticket email failed:", error instanceof Error ? error.message : error);
    }

    if (ticket.email) {
        try {
            await sendCustomerTicketEmail(mailPayload, "created");
        } catch (error) {
            console.warn("Customer ticket confirmation email failed:", error instanceof Error ? error.message : error);
        }
    }
}
