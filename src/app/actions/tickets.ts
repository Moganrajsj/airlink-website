"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { COOKIE_CONSENT_NAME, LEAD_DONE_COOKIE_NAME, parseConsentValue } from "@/lib/cookie-consent";
import { requireAdminAction } from "@/lib/auth/admin-session";
import { normalizeIndianMobile } from "@/lib/validation/phone";
import { getClientIpFromHeaders, hashIp, hashUserAgent } from "@/lib/anti-abuse/ip";
import { consumeRateLimit, envInt } from "@/lib/anti-abuse/rate-limit";
import { isTooFast, verifyFormToken } from "@/lib/anti-abuse/timing-token";
import { logSecurityEvent } from "@/lib/security-log";
import { sendCustomerTicketEmail } from "@/lib/mailer";
import { computeHeuristicTriage, processNewTicket } from "@/lib/ticket-triage";
import {
    generateTicketNumber,
    getCategoryMeta,
    isValidTicketCategory,
    isValidTicketPriority,
    isValidTicketStatus,
    normalizeTicketNumber,
    type TicketCategory,
    type TicketPriority,
    type TicketStatus,
} from "@/lib/tickets";

const HALF_HOUR_MS = 30 * 60 * 1000;
const FIFTEEN_MIN_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface CreateSupportTicketInput {
    customerName: string;
    mobile: string;
    email?: string;
    customerId?: string;
    city: string;
    address?: string;
    category?: string;
    priorityHint?: string;
    subject?: string;
    description: string;
    chatTranscript?: string;
    source?: "ai_assistant" | "website_form";
    honeypot?: string;
    formToken?: string;
}

export type CreateSupportTicketResult =
    | {
          success: true;
          ticketId: string;
          ticketNumber: string;
          priority: TicketPriority;
          status: string;
          categoryLabel: string;
          slaText: string;
          existingTicketNumber?: string;
      }
    | {
          success: false;
          error: string;
          field?: string;
          retryAfter?: number;
          dbOffline?: boolean;
      };

export interface PublicTicketView {
    ticketNumber: string;
    status: string;
    priority: string;
    category: string;
    categoryLabel: string;
    subject: string;
    city: string;
    assignedTo: string | null;
    publicNote: string | null;
    createdAt: string;
    updatedAt: string;
    resolvedAt: string | null;
}

export type LookupSupportTicketResult =
    | { success: true; ticket: PublicTicketView }
    | { success: false; error: string; retryAfter?: number; dbOffline?: boolean };

function isDbConnectionError(error: unknown): boolean {
    const message = error instanceof Error ? error.message : String(error ?? "");
    return /Can't reach database|P1001|P1002|P2021|ECONNREFUSED|Table .* doesn't exist/i.test(message);
}

function cleanOptionalText(value: string | undefined | null, maxLen: number): string | null {
    if (!value) return null;
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, maxLen) : null;
}

function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

async function generateUniqueTicketNumber(): Promise<string> {
    for (let attempt = 0; attempt < 6; attempt++) {
        const candidate = generateTicketNumber();
        const existing = await prisma.supportTicket.findUnique({
            where: { ticketNumber: candidate },
            select: { id: true },
        });
        if (!existing) return candidate;
    }
    return `AIR-${Date.now().toString().slice(-6)}`;
}

/**
 * Public support ticket creation (from Airlink AI Assistant or website form).
 * Validates all inputs server-side, enforces rate limits & anti-bot checks,
 * persists an immutable TicketEvent, and runs background AI triage + alerts.
 */
export async function createSupportTicket(
    input: CreateSupportTicketInput
): Promise<CreateSupportTicketResult> {
    const customerName = (input.customerName || "").trim();
    if (customerName.length < 2 || customerName.length > 80) {
        return { success: false, field: "customerName", error: "Please enter your name (2–80 characters)." };
    }

    const phoneCheck = normalizeIndianMobile(input.mobile || "");
    if (!phoneCheck.valid || !phoneCheck.local) {
        return {
            success: false,
            field: "mobile",
            error: phoneCheck.reason ?? "Please enter a valid 10-digit Indian mobile number.",
        };
    }
    const normalizedPhone = phoneCheck.local;

    const city = (input.city || "").trim();
    if (city.length < 2 || city.length > 100) {
        return { success: false, field: "city", error: "Please enter your city or locality." };
    }

    const description = (input.description || "").trim();
    if (description.length < 8 || description.length > 2000) {
        return {
            success: false,
            field: "description",
            error: "Please describe your issue briefly (at least 8 characters).",
        };
    }

    const email = cleanOptionalText(input.email, 120);
    if (email && !isValidEmail(email)) {
        return { success: false, field: "email", error: "Please enter a valid email address or leave it blank." };
    }

    const requestHeaders = await headers();
    const ipHash = hashIp(getClientIpFromHeaders(requestHeaders));
    const userAgent = requestHeaders.get("user-agent");
    const userAgentHash = hashUserAgent(userAgent);

    const ipLimit = envInt("TICKET_RATE_LIMIT_PER_30M", 5);
    const phoneLimit = envInt("TICKET_PHONE_LIMIT_PER_30M", 3);

    if (ipHash) {
        const ipBudget = await consumeRateLimit(`ticket:ip:${ipHash}`, ipLimit, HALF_HOUR_MS);
        if (!ipBudget.allowed) {
            await logSecurityEvent("ticket_rate_limit_ip", ipHash, { retryAfterSeconds: ipBudget.retryAfterSeconds });
            return {
                success: false,
                error: "Too many support tickets from this connection. Please call +91 93445 84000 for immediate help.",
                retryAfter: ipBudget.retryAfterSeconds,
            };
        }
    }

    const phoneBudget = await consumeRateLimit(`ticket:phone:${normalizedPhone}`, phoneLimit, HALF_HOUR_MS);
    if (!phoneBudget.allowed) {
        await logSecurityEvent("ticket_rate_limit_phone", ipHash, { retryAfterSeconds: phoneBudget.retryAfterSeconds });
        return {
            success: false,
            error: "Multiple tickets were just logged for this number. Track your existing ticket or call +91 93445 84000.",
            retryAfter: phoneBudget.retryAfterSeconds,
        };
    }

    // Anti-abuse signals (honeypot + form timing token)
    const honeypotTriggered = Boolean((input.honeypot || "").trim());
    const tokenCheck = verifyFormToken(input.formToken);
    let botRisk = 0;
    if (honeypotTriggered) botRisk = 100;
    else {
        if (tokenCheck.present && !tokenCheck.valid) botRisk += 35;
        if (tokenCheck.valid && isTooFast(tokenCheck.ageMs)) botRisk += 35;
        if (!userAgent) botRisk += 20;
    }

    const triage = computeHeuristicTriage({
        category: input.category,
        priorityHint: input.priorityHint,
        subject: input.subject,
        description,
        chatTranscript: input.chatTranscript,
        city,
    });

    const source = input.source === "website_form" ? "website_form" : "ai_assistant";
    const categoryMeta = getCategoryMeta(triage.category);

    try {
        // Check if customer already has an open ticket in the same category within 24h
        const duplicate = !honeypotTriggered
            ? await prisma.supportTicket.findFirst({
                  where: {
                      phoneNormalized: normalizedPhone,
                      category: triage.category,
                      status: { in: ["open", "in_progress", "waiting_customer"] },
                      createdAt: { gte: new Date(Date.now() - DAY_MS) },
                  },
                  orderBy: { createdAt: "desc" },
                  select: { id: true, ticketNumber: true },
              })
            : null;

        const ticketNumber = await generateUniqueTicketNumber();

        const created = await prisma.supportTicket.create({
            data: {
                ticketNumber,
                customerName,
                mobile: normalizedPhone,
                phoneNormalized: normalizedPhone,
                email,
                customerId: cleanOptionalText(input.customerId, 50),
                city,
                address: cleanOptionalText(input.address, 200),
                category: triage.category,
                subject: triage.subject,
                description,
                chatTranscript: cleanOptionalText(input.chatTranscript, 4000),
                status: honeypotTriggered ? "spam" : "open",
                priority: triage.priority,
                source,
                aiSummary: triage.summary,
                aiSuggestedAction: triage.suggestedAction,
                aiCategory: triage.category,
                aiPriority: triage.priority,
                aiStatus: honeypotTriggered ? "skipped" : "pending",
                ipHash,
                userAgentHash,
                botRisk,
                duplicateOfId: duplicate?.id ?? null,
            },
        });

        await prisma.ticketEvent.create({
            data: {
                ticketId: created.id,
                type: honeypotTriggered ? "spam_detected" : "created",
                actor: "customer",
                payload: JSON.stringify({
                    source,
                    category: triage.category,
                    priority: triage.priority,
                    botRisk,
                    duplicateOfId: duplicate?.id ?? null,
                }),
            },
        });

        if (duplicate) {
            await prisma.ticketEvent.create({
                data: {
                    ticketId: created.id,
                    type: "duplicate_flagged",
                    actor: "system",
                    payload: JSON.stringify({
                        duplicateOfId: duplicate.id,
                        existingTicketNumber: duplicate.ticketNumber,
                    }),
                },
            });
        }

        if (honeypotTriggered) {
            await logSecurityEvent("ticket_honeypot", ipHash, { ticketId: created.id });
        } else {
            try {
                const cookieStore = await cookies();
                const consent = parseConsentValue(cookieStore.get(COOKIE_CONSENT_NAME)?.value);
                const isLocalhost = (requestHeaders.get("host") || "").includes("localhost");
                if (!consent || consent.functional) {
                    cookieStore.set(LEAD_DONE_COOKIE_NAME, "1", {
                        maxAge: 60 * 60 * 24 * 90,
                        sameSite: "lax",
                        secure: process.env.NODE_ENV === "production" && !isLocalhost,
                        path: "/",
                        httpOnly: false,
                    });
                }
            } catch {
                // Non-request context
            }

            after(async () => {
                try {
                    await processNewTicket(created.id);
                } catch (err) {
                    console.error("Background ticket processing failed:", err);
                }
            });
        }

        revalidatePath("/admin");
        revalidatePath("/admin/tickets");

        return {
            success: true,
            ticketId: created.id,
            ticketNumber: created.ticketNumber,
            priority: triage.priority,
            status: created.status,
            categoryLabel: categoryMeta.label,
            slaText: categoryMeta.slaText,
            existingTicketNumber: duplicate?.ticketNumber,
        };
    } catch (error) {
        console.error("Failed to create support ticket:", error instanceof Error ? error.message : error);
        if (isDbConnectionError(error)) {
            return {
                success: false,
                dbOffline: true,
                error: "Our ticket database is currently syncing. Please tap WhatsApp below or call +91 93445 84000 for immediate 24/7 support.",
            };
        }
        return {
            success: false,
            error: "Could not log your ticket right now. Please try again or reach us on WhatsApp (+91 93452 17979).",
        };
    }
}

/**
 * Customer-facing ticket status lookup. Requires BOTH Ticket Number AND matching
 * registered 10-digit mobile number to prevent PII enumeration.
 */
export async function lookupSupportTicket(input: {
    ticketNumber: string;
    mobile: string;
}): Promise<LookupSupportTicketResult> {
    const ticketNumber = normalizeTicketNumber(input.ticketNumber || "");
    if (ticketNumber.length < 5 || ticketNumber.length > 32) {
        return { success: false, error: "Please enter a valid Ticket Number (e.g. AIR-2612-4821)." };
    }

    const phoneCheck = normalizeIndianMobile(input.mobile || "");
    if (!phoneCheck.valid || !phoneCheck.local) {
        return { success: false, error: "Please enter the registered 10-digit mobile number." };
    }
    const normalizedPhone = phoneCheck.local;

    const requestHeaders = await headers();
    const ipHash = hashIp(getClientIpFromHeaders(requestHeaders));

    if (ipHash) {
        const budget = await consumeRateLimit(`ticket_lookup:ip:${ipHash}`, 10, FIFTEEN_MIN_MS);
        if (!budget.allowed) {
            await logSecurityEvent("ticket_lookup_rate_limit", ipHash, { retryAfterSeconds: budget.retryAfterSeconds });
            return {
                success: false,
                error: "Too many status checks. Please try again in a few minutes.",
                retryAfter: budget.retryAfterSeconds,
            };
        }
    }

    try {
        const ticket = await prisma.supportTicket.findFirst({
            where: {
                ticketNumber,
                phoneNormalized: normalizedPhone,
                status: { not: "spam" },
            },
            select: {
                ticketNumber: true,
                status: true,
                priority: true,
                category: true,
                subject: true,
                city: true,
                assignedTo: true,
                publicNote: true,
                createdAt: true,
                updatedAt: true,
                resolvedAt: true,
            },
        });

        if (!ticket) {
            return {
                success: false,
                error: "No ticket matched that Ticket Number and mobile number. Please double-check both and try again.",
            };
        }

        return {
            success: true,
            ticket: {
                ticketNumber: ticket.ticketNumber,
                status: ticket.status,
                priority: ticket.priority,
                category: ticket.category,
                categoryLabel: getCategoryMeta(ticket.category).label,
                subject: ticket.subject,
                city: ticket.city,
                assignedTo: ticket.assignedTo,
                publicNote: ticket.publicNote,
                createdAt: ticket.createdAt.toISOString(),
                updatedAt: ticket.updatedAt.toISOString(),
                resolvedAt: ticket.resolvedAt ? ticket.resolvedAt.toISOString() : null,
            },
        };
    } catch (error) {
        console.error("Ticket lookup failed:", error instanceof Error ? error.message : error);
        if (isDbConnectionError(error)) {
            return {
                success: false,
                dbOffline: true,
                error: "Ticket tracking is temporarily unavailable while the database reconnects. Please WhatsApp +91 93452 17979 with your Ticket ID.",
            };
        }
        return { success: false, error: "Could not check ticket status right now. Please try again shortly." };
    }
}

// ── Admin Console Actions ─────────────────────────────────────────────────────

export interface TicketEventRecord {
    id: string;
    type: string;
    actor: string | null;
    payload: string | null;
    createdAt: string;
}

export interface AdminTicketRecord {
    id: string;
    ticketNumber: string;
    customerName: string;
    mobile: string;
    email: string | null;
    customerId: string | null;
    city: string;
    address: string | null;
    category: string;
    subject: string;
    description: string;
    chatTranscript: string | null;
    status: string;
    priority: string;
    source: string;
    aiSummary: string | null;
    aiSuggestedAction: string | null;
    aiCategory: string | null;
    aiPriority: string | null;
    aiConfidence: string | null;
    aiStatus: string;
    assignedTo: string | null;
    publicNote: string | null;
    internalNotes: string | null;
    duplicateOfId: string | null;
    createdAt: string;
    updatedAt: string;
    resolvedAt: string | null;
    closedAt: string | null;
    events: TicketEventRecord[];
}

export interface TicketStatsSummary {
    total: number;
    open: number;
    urgent: number;
    inProgress: number;
    waitingCustomer: number;
    resolvedToday: number;
    dbOffline: boolean;
}

export async function getAllTickets(): Promise<{ tickets: AdminTicketRecord[]; dbOffline: boolean }> {
    if (!(await requireAdminAction("viewer"))) {
        return { tickets: [], dbOffline: false };
    }

    try {
        const rows = await prisma.supportTicket.findMany({
            orderBy: { createdAt: "desc" },
            take: 250,
            include: {
                events: {
                    orderBy: { createdAt: "desc" },
                    take: 20,
                },
            },
        });

        const tickets: AdminTicketRecord[] = rows.map((row) => ({
            id: row.id,
            ticketNumber: row.ticketNumber,
            customerName: row.customerName,
            mobile: row.mobile,
            email: row.email,
            customerId: row.customerId,
            city: row.city,
            address: row.address,
            category: row.category,
            subject: row.subject,
            description: row.description,
            chatTranscript: row.chatTranscript,
            status: row.status,
            priority: row.priority,
            source: row.source,
            aiSummary: row.aiSummary,
            aiSuggestedAction: row.aiSuggestedAction,
            aiCategory: row.aiCategory,
            aiPriority: row.aiPriority,
            aiConfidence: row.aiConfidence,
            aiStatus: row.aiStatus,
            assignedTo: row.assignedTo,
            publicNote: row.publicNote,
            internalNotes: row.internalNotes,
            duplicateOfId: row.duplicateOfId,
            createdAt: row.createdAt.toISOString(),
            updatedAt: row.updatedAt.toISOString(),
            resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
            closedAt: row.closedAt ? row.closedAt.toISOString() : null,
            events: row.events.map((ev) => ({
                id: ev.id,
                type: ev.type,
                actor: ev.actor,
                payload: ev.payload,
                createdAt: ev.createdAt.toISOString(),
            })),
        }));

        return { tickets, dbOffline: false };
    } catch (error) {
        console.warn("getAllTickets failed:", error instanceof Error ? error.message : error);
        return { tickets: [], dbOffline: isDbConnectionError(error) };
    }
}

export async function getTicketStats(): Promise<TicketStatsSummary> {
    if (!(await requireAdminAction("viewer"))) {
        return { total: 0, open: 0, urgent: 0, inProgress: 0, waitingCustomer: 0, resolvedToday: 0, dbOffline: false };
    }

    try {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const [total, open, urgent, inProgress, waitingCustomer, resolvedToday] = await Promise.all([
            prisma.supportTicket.count({ where: { status: { not: "spam" } } }),
            prisma.supportTicket.count({ where: { status: "open" } }),
            prisma.supportTicket.count({
                where: { priority: "urgent", status: { in: ["open", "in_progress", "waiting_customer"] } },
            }),
            prisma.supportTicket.count({ where: { status: "in_progress" } }),
            prisma.supportTicket.count({ where: { status: "waiting_customer" } }),
            prisma.supportTicket.count({ where: { resolvedAt: { gte: startOfDay } } }),
        ]);

        return { total, open, urgent, inProgress, waitingCustomer, resolvedToday, dbOffline: false };
    } catch (error) {
        console.warn("getTicketStats failed:", error instanceof Error ? error.message : error);
        return {
            total: 0,
            open: 0,
            urgent: 0,
            inProgress: 0,
            waitingCustomer: 0,
            resolvedToday: 0,
            dbOffline: isDbConnectionError(error),
        };
    }
}

export async function updateSupportTicket(
    ticketId: string,
    patch: {
        status?: TicketStatus;
        priority?: TicketPriority;
        assignedTo?: string | null;
        publicNote?: string | null;
        internalNotes?: string | null;
    }
): Promise<{ success: boolean; error?: string; ticket?: AdminTicketRecord }> {
    const session = await requireAdminAction("admin");
    if (!session) return { success: false, error: "Not authorised." };

    if (patch.status !== undefined && !isValidTicketStatus(patch.status)) {
        return { success: false, error: "Invalid ticket status." };
    }
    if (patch.priority !== undefined && !isValidTicketPriority(patch.priority)) {
        return { success: false, error: "Invalid priority value." };
    }

    try {
        const current = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
        if (!current) return { success: false, error: "Ticket not found." };

        const data: Record<string, unknown> = {};
        const eventsToCreate: Array<{ type: string; payload: Record<string, unknown> }> = [];

        if (patch.status !== undefined && patch.status !== current.status) {
            data.status = patch.status;
            if (patch.status === "resolved") data.resolvedAt = new Date();
            if (patch.status === "closed") data.closedAt = new Date();
            eventsToCreate.push({
                type: "status_changed",
                payload: { from: current.status, to: patch.status },
            });
        }

        if (patch.priority !== undefined && patch.priority !== current.priority) {
            data.priority = patch.priority;
            eventsToCreate.push({
                type: "priority_changed",
                payload: { from: current.priority, to: patch.priority },
            });
        }

        if (patch.assignedTo !== undefined) {
            const nextAssignee = cleanOptionalText(patch.assignedTo, 80);
            if (nextAssignee !== current.assignedTo) {
                data.assignedTo = nextAssignee;
                eventsToCreate.push({
                    type: "assigned",
                    payload: { from: current.assignedTo, to: nextAssignee },
                });
            }
        }

        if (patch.publicNote !== undefined) {
            const nextPublic = cleanOptionalText(patch.publicNote, 1500);
            if (nextPublic !== current.publicNote) {
                data.publicNote = nextPublic;
                eventsToCreate.push({
                    type: "public_note_updated",
                    payload: { note: nextPublic },
                });
            }
        }

        if (patch.internalNotes !== undefined) {
            const nextInternal = cleanOptionalText(patch.internalNotes, 3000);
            if (nextInternal !== current.internalNotes) {
                data.internalNotes = nextInternal;
                eventsToCreate.push({
                    type: "internal_note_added",
                    payload: { updated: true },
                });
            }
        }

        if (Object.keys(data).length === 0) {
            return { success: true };
        }

        const updated = await prisma.supportTicket.update({
            where: { id: ticketId },
            data,
            include: {
                events: {
                    orderBy: { createdAt: "desc" },
                    take: 20,
                },
            },
        });

        for (const ev of eventsToCreate) {
            await prisma.ticketEvent.create({
                data: {
                    ticketId,
                    type: ev.type,
                    actor: session.email,
                    payload: JSON.stringify(ev.payload),
                },
            });
        }

        // Optional customer resolution email if status moved to resolved
        if (patch.status === "resolved" && current.status !== "resolved" && updated.email) {
            after(async () => {
                try {
                    await sendCustomerTicketEmail(
                        {
                            ticketNumber: updated.ticketNumber,
                            customerName: updated.customerName,
                            mobile: updated.mobile,
                            email: updated.email,
                            city: updated.city,
                            categoryLabel: getCategoryMeta(updated.category).label,
                            priority: updated.priority,
                            subject: updated.subject,
                            description: updated.description,
                            publicNote: updated.publicNote,
                        },
                        "resolved"
                    );
                } catch (err) {
                    console.warn("Customer resolution email failed:", err);
                }
            });
        }

        const refreshedEvents = await prisma.ticketEvent.findMany({
            where: { ticketId },
            orderBy: { createdAt: "desc" },
            take: 20,
        });

        revalidatePath("/admin/tickets");
        revalidatePath("/admin");

        return {
            success: true,
            ticket: {
                id: updated.id,
                ticketNumber: updated.ticketNumber,
                customerName: updated.customerName,
                mobile: updated.mobile,
                email: updated.email,
                customerId: updated.customerId,
                city: updated.city,
                address: updated.address,
                category: updated.category,
                subject: updated.subject,
                description: updated.description,
                chatTranscript: updated.chatTranscript,
                status: updated.status,
                priority: updated.priority,
                source: updated.source,
                aiSummary: updated.aiSummary,
                aiSuggestedAction: updated.aiSuggestedAction,
                aiCategory: updated.aiCategory,
                aiPriority: updated.aiPriority,
                aiConfidence: updated.aiConfidence,
                aiStatus: updated.aiStatus,
                assignedTo: updated.assignedTo,
                publicNote: updated.publicNote,
                internalNotes: updated.internalNotes,
                duplicateOfId: updated.duplicateOfId,
                createdAt: updated.createdAt.toISOString(),
                updatedAt: updated.updatedAt.toISOString(),
                resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
                closedAt: updated.closedAt ? updated.closedAt.toISOString() : null,
                events: refreshedEvents.map((ev) => ({
                    id: ev.id,
                    type: ev.type,
                    actor: ev.actor,
                    payload: ev.payload,
                    createdAt: ev.createdAt.toISOString(),
                })),
            },
        };
    } catch (error) {
        console.error("updateSupportTicket failed:", error instanceof Error ? error.message : error);
        return { success: false, error: "Could not update this ticket." };
    }
}

export async function createManualTicket(input: {
    customerName: string;
    mobile: string;
    email?: string;
    customerId?: string;
    city: string;
    address?: string;
    category: TicketCategory;
    priority: TicketPriority;
    subject: string;
    description: string;
    assignedTo?: string;
}): Promise<{ success: boolean; error?: string; ticketNumber?: string }> {
    const session = await requireAdminAction("admin");
    if (!session) return { success: false, error: "Not authorised." };

    const phoneCheck = normalizeIndianMobile(input.mobile || "");
    if (!phoneCheck.valid || !phoneCheck.local) {
        return { success: false, error: phoneCheck.reason ?? "Enter a valid 10-digit mobile number." };
    }
    const normalizedPhone = phoneCheck.local;

    const customerName = input.customerName.trim();
    const city = input.city.trim();
    const description = input.description.trim();
    if (customerName.length < 2 || city.length < 2 || description.length < 5) {
        return { success: false, error: "Name, city, and complaint description are required." };
    }

    const category: TicketCategory = isValidTicketCategory(input.category) ? input.category : "other";
    const priority: TicketPriority = isValidTicketPriority(input.priority)
        ? input.priority
        : getCategoryMeta(category).defaultPriority;

    const triage = computeHeuristicTriage({
        category,
        priorityHint: priority,
        subject: input.subject,
        description,
        city,
    });

    try {
        const ticketNumber = await generateUniqueTicketNumber();
        const created = await prisma.supportTicket.create({
            data: {
                ticketNumber,
                customerName,
                mobile: normalizedPhone,
                phoneNormalized: normalizedPhone,
                email: cleanOptionalText(input.email, 120),
                customerId: cleanOptionalText(input.customerId, 50),
                city,
                address: cleanOptionalText(input.address, 200),
                category,
                subject: input.subject.trim() || triage.subject,
                description,
                status: "open",
                priority,
                source: "admin_manual",
                assignedTo: cleanOptionalText(input.assignedTo, 80),
                aiSummary: triage.summary,
                aiSuggestedAction: triage.suggestedAction,
                aiCategory: category,
                aiPriority: priority,
                aiStatus: "heuristic",
                aiTriagedAt: new Date(),
            },
        });

        await prisma.ticketEvent.create({
            data: {
                ticketId: created.id,
                type: "created",
                actor: session.email,
                payload: JSON.stringify({ source: "admin_manual", category, priority }),
            },
        });

        revalidatePath("/admin/tickets");
        revalidatePath("/admin");
        return { success: true, ticketNumber: created.ticketNumber };
    } catch (error) {
        console.error("createManualTicket failed:", error instanceof Error ? error.message : error);
        return {
            success: false,
            error: isDbConnectionError(error)
                ? "Database is offline. Connect MySQL and run prisma/sql/20261211_support_tickets.sql first."
                : "Failed to create ticket.",
        };
    }
}

export async function deleteSupportTicket(ticketId: string): Promise<{ success: boolean; error?: string }> {
    const session = await requireAdminAction("admin");
    if (!session) return { success: false, error: "Not authorised." };

    try {
        await prisma.supportTicket.delete({ where: { id: ticketId } });
        revalidatePath("/admin/tickets");
        revalidatePath("/admin");
        return { success: true };
    } catch (error) {
        console.error("deleteSupportTicket failed:", error instanceof Error ? error.message : error);
        return { success: false, error: "Could not delete ticket." };
    }
}
