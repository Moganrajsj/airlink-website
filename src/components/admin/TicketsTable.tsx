"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
    AlertTriangle,
    Brain,
    Check,
    ChevronDown,
    ChevronRight,
    Clock,
    Download,
    Filter,
    Loader2,
    MapPin,
    MessageCircle,
    MessageSquare,
    Phone,
    Plus,
    Save,
    Search,
    Trash2,
    UserCheck,
    X,
} from "lucide-react";
import {
    createManualTicket,
    deleteSupportTicket,
    updateSupportTicket,
    type AdminTicketRecord,
} from "@/app/actions/tickets";
import {
    TICKET_CATEGORIES,
    TICKET_PRIORITIES,
    TICKET_SOURCES,
    TICKET_STATUSES,
    getCategoryMeta,
    getPriorityLabel,
    getSourceLabel,
    getStatusLabel,
    type TicketCategory,
    type TicketPriority,
    type TicketStatus,
} from "@/lib/tickets";

const PRIORITY_RANK: Record<string, number> = {
    urgent: 4,
    high: 3,
    medium: 2,
    low: 1,
};

const PRIORITY_STYLES: Record<string, string> = {
    urgent: "bg-red-500/20 text-red-300 border border-red-500/40",
    high: "bg-amber-500/20 text-amber-300 border border-amber-500/40",
    medium: "bg-blue-500/20 text-blue-300 border border-blue-500/40",
    low: "bg-slate-500/20 text-slate-300 border border-slate-500/40",
};

const STATUS_STYLES: Record<string, string> = {
    open: "bg-amber-500/20 text-amber-200 border border-amber-400/40",
    in_progress: "bg-blue-500/20 text-blue-200 border border-blue-400/40",
    waiting_customer: "bg-purple-500/20 text-purple-200 border border-purple-400/40",
    resolved: "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40",
    closed: "bg-slate-500/20 text-slate-300 border border-slate-400/30",
    spam: "bg-red-500/20 text-red-300 border border-red-500/40",
};

function formatDate(value: string | null | undefined, withTime = true): string {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString(
        "en-IN",
        withTime
            ? { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }
            : { day: "2-digit", month: "short", year: "numeric" }
    );
}

function formatEventLabel(type: string, payloadRaw: string | null): string {
    let payload: Record<string, unknown> = {};
    if (payloadRaw) {
        try {
            payload = JSON.parse(payloadRaw) as Record<string, unknown>;
        } catch {
            // ignore non-JSON payload
        }
    }

    switch (type) {
        case "created":
            return `Ticket created (${getSourceLabel(String(payload.source || "ai_assistant"))})`;
        case "ai_triaged":
            return `AI triaged (${payload.mergedPriority ? `priority: ${String(payload.mergedPriority)}` : "completed"})`;
        case "status_changed":
            return `Status changed: ${getStatusLabel(String(payload.from || "—"))} → ${getStatusLabel(String(payload.to || "—"))}`;
        case "priority_changed":
            return `Priority changed: ${getPriorityLabel(String(payload.from || "—"))} → ${getPriorityLabel(String(payload.to || "—"))}`;
        case "assigned":
            return payload.to ? `Assigned to ${String(payload.to)}` : "Unassigned";
        case "public_note_updated":
            return "Updated customer-visible status note";
        case "internal_note_added":
            return "Updated internal staff notes";
        case "email_sent":
            return "Notification email sent";
        case "duplicate_flagged":
            return `Linked to recent open ticket ${String(payload.existingTicketNumber || "")}`;
        case "spam_detected":
            return "Flagged as automated spam";
        default:
            return type.replace(/_/g, " ");
    }
}

function exportTicketsCSV(tickets: AdminTicketRecord[]) {
    const headers = [
        "Ticket Number",
        "Status",
        "Priority",
        "Category",
        "Customer Name",
        "Mobile",
        "Customer ID",
        "Email",
        "City",
        "Subject",
        "Description",
        "Assigned To",
        "Public Note",
        "AI Summary",
        "Source",
        "Created At",
        "Resolved At",
    ];
    const rows = tickets.map((t) => [
        t.ticketNumber,
        getStatusLabel(t.status),
        getPriorityLabel(t.priority),
        getCategoryMeta(t.category).label,
        t.customerName,
        t.mobile,
        t.customerId || "",
        t.email || "",
        t.city,
        t.subject,
        t.description,
        t.assignedTo || "",
        t.publicNote || "",
        t.aiSummary || "",
        getSourceLabel(t.source),
        new Date(t.createdAt).toLocaleString("en-IN"),
        t.resolvedAt ? new Date(t.resolvedAt).toLocaleString("en-IN") : "",
    ]);

    const csv = [headers, ...rows]
        .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `airlink-support-tickets-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
}

interface DraftState {
    status: TicketStatus;
    priority: TicketPriority;
    assignedTo: string;
    publicNote: string;
    internalNotes: string;
}

function TicketDetailPanel({
    ticket,
    onSaved,
    onDeleted,
}: {
    ticket: AdminTicketRecord;
    onSaved: (updated: AdminTicketRecord) => void;
    onDeleted: (ticketId: string) => void;
}) {
    const router = useRouter();
    const [draft, setDraft] = useState<DraftState>({
        status: ticket.status as TicketStatus,
        priority: ticket.priority as TicketPriority,
        assignedTo: ticket.assignedTo || "",
        publicNote: ticket.publicNote || "",
        internalNotes: ticket.internalNotes || "",
    });
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
    const [showTranscript, setShowTranscript] = useState(false);

    const last10 = ticket.mobile.replace(/\D/g, "").slice(-10);
    const waHref = `https://wa.me/91${last10}?text=${encodeURIComponent(
        `Hi ${ticket.customerName}, reaching out from Airlink Broadband Support regarding Ticket ${ticket.ticketNumber} (${getCategoryMeta(ticket.category).label}).`
    )}`;

    const handleSave = async () => {
        setSaving(true);
        setFeedback(null);
        const res = await updateSupportTicket(ticket.id, {
            status: draft.status,
            priority: draft.priority,
            assignedTo: draft.assignedTo,
            publicNote: draft.publicNote,
            internalNotes: draft.internalNotes,
        });
        setSaving(false);

        if (res.success) {
            if (res.ticket) onSaved(res.ticket);
            setFeedback({ ok: true, text: "Ticket updated successfully." });
            router.refresh();
        } else {
            setFeedback({ ok: false, text: res.error || "Could not update ticket." });
        }
    };

    const handleDelete = async () => {
        if (!window.confirm(`Permanently delete ticket ${ticket.ticketNumber}?`)) return;
        setDeleting(true);
        const res = await deleteSupportTicket(ticket.id);
        setDeleting(false);
        if (res.success) {
            onDeleted(ticket.id);
            router.refresh();
        } else {
            setFeedback({ ok: false, text: res.error || "Could not delete ticket." });
        }
    };

    return (
        <div className="bg-[#071324] border-t border-white/10 px-5 py-6 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Customer Complaint + AI Triage + Transcript */}
                <div className="lg:col-span-7 space-y-4">
                    <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-black uppercase tracking-widest text-[#FBBF24]">
                                Complaint Details
                            </span>
                            <div className="flex items-center gap-2">
                                <a
                                    href={`tel:+91${last10}`}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
                                >
                                    <Phone size={12} /> Call {last10}
                                </a>
                                <a
                                    href={waHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                                >
                                    <MessageCircle size={12} /> WhatsApp
                                </a>
                            </div>
                        </div>

                        <h4 className="text-base font-bold text-white">{ticket.subject}</h4>
                        <p className="text-sm text-white/80 whitespace-pre-wrap leading-relaxed">
                            {ticket.description}
                        </p>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-white/10 text-xs">
                            <div>
                                <span className="text-white/40 block text-[10px] uppercase font-bold">City / Area</span>
                                <span className="text-white/90 font-semibold">{ticket.city}</span>
                            </div>
                            {ticket.customerId && (
                                <div>
                                    <span className="text-white/40 block text-[10px] uppercase font-bold">Customer ID</span>
                                    <span className="text-[#FBBF24] font-bold">{ticket.customerId}</span>
                                </div>
                            )}
                            {ticket.email && (
                                <div>
                                    <span className="text-white/40 block text-[10px] uppercase font-bold">Email</span>
                                    <span className="text-white/90 font-semibold break-all">{ticket.email}</span>
                                </div>
                            )}
                            <div>
                                <span className="text-white/40 block text-[10px] uppercase font-bold">Source</span>
                                <span className="text-white/90 font-semibold">{getSourceLabel(ticket.source)}</span>
                            </div>
                            <div>
                                <span className="text-white/40 block text-[10px] uppercase font-bold">Logged</span>
                                <span className="text-white/90 font-semibold">{formatDate(ticket.createdAt)}</span>
                            </div>
                            {ticket.resolvedAt && (
                                <div>
                                    <span className="text-white/40 block text-[10px] uppercase font-bold">Resolved</span>
                                    <span className="text-emerald-300 font-semibold">{formatDate(ticket.resolvedAt)}</span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* AI Support Triage */}
                    {(ticket.aiSummary || ticket.aiSuggestedAction) && (
                        <div className="rounded-2xl bg-[#FBBF24]/10 border border-[#FBBF24]/30 p-5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#FBBF24]">
                                    <Brain size={14} /> AI Support Triage
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">
                                    {ticket.aiStatus === "done" ? "AI + Rules" : "Rules"}
                                </span>
                            </div>
                            {ticket.aiSummary && (
                                <p className="text-sm text-white/90 leading-relaxed">{ticket.aiSummary}</p>
                            )}
                            {ticket.aiSuggestedAction && (
                                <p className="text-xs text-[#FBBF24] font-semibold">
                                    Suggested Next Step: {ticket.aiSuggestedAction}
                                </p>
                            )}
                        </div>
                    )}

                    {/* Collapsible AI Chat Transcript */}
                    {ticket.chatTranscript && (
                        <div className="rounded-2xl bg-white/5 border border-white/10 overflow-hidden">
                            <button
                                type="button"
                                onClick={() => setShowTranscript((prev) => !prev)}
                                className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-black uppercase tracking-widest text-white/70 hover:text-white transition-colors"
                            >
                                <span className="inline-flex items-center gap-2">
                                    <MessageSquare size={14} className="text-[#FBBF24]" />
                                    AI Chat &amp; Troubleshooting Transcript
                                </span>
                                {showTranscript ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </button>
                            {showTranscript && (
                                <div className="px-5 pb-4 pt-1 border-t border-white/10 text-xs text-white/75 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto font-mono">
                                    {ticket.chatTranscript}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Activity Timeline */}
                    <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
                        <h5 className="text-[11px] font-black uppercase tracking-widest text-white/50 mb-3">
                            Ticket Activity Log ({ticket.events.length})
                        </h5>
                        {ticket.events.length === 0 ? (
                            <p className="text-xs text-white/40">No activity recorded yet.</p>
                        ) : (
                            <ul className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                                {ticket.events.map((ev) => (
                                    <li key={ev.id} className="flex items-start justify-between gap-3 text-xs border-l-2 border-[#FBBF24]/50 pl-3">
                                        <div>
                                            <p className="text-white/90 font-semibold">
                                                {formatEventLabel(ev.type, ev.payload)}
                                            </p>
                                            <p className="text-[11px] text-white/40">
                                                by {ev.actor || "system"}
                                            </p>
                                        </div>
                                        <span className="text-[10px] text-white/40 shrink-0 tabular-nums">
                                            {formatDate(ev.createdAt)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>

                {/* Right Column: Management & Resolution Controls */}
                <div className="lg:col-span-5">
                    <div className="rounded-2xl bg-white/5 border border-white/15 p-5 space-y-4">
                        <h5 className="text-xs font-black uppercase tracking-widest text-[#FBBF24]">
                            Manage &amp; Update Ticket
                        </h5>

                        <div className="grid grid-cols-2 gap-3">
                            <label className="block space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                    Status
                                </span>
                                <select
                                    value={draft.status}
                                    onChange={(e) => setDraft({ ...draft, status: e.target.value as TicketStatus })}
                                    className="w-full px-3 py-2 rounded-xl bg-[#0A192F] border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                                >
                                    {TICKET_STATUSES.map((s) => (
                                        <option key={s.value} value={s.value}>
                                            {s.label}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="block space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                    Priority
                                </span>
                                <select
                                    value={draft.priority}
                                    onChange={(e) =>
                                        setDraft({ ...draft, priority: e.target.value as TicketPriority })
                                    }
                                    className="w-full px-3 py-2 rounded-xl bg-[#0A192F] border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                                >
                                    {TICKET_PRIORITIES.map((p) => (
                                        <option key={p.value} value={p.value}>
                                            {p.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>

                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Assigned Technician / Team
                            </span>
                            <div className="relative">
                                <UserCheck size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                                <input
                                    type="text"
                                    value={draft.assignedTo}
                                    onChange={(e) => setDraft({ ...draft, assignedTo: e.target.value })}
                                    placeholder="e.g. Karthik (Dharmapuri Field Team)"
                                    maxLength={80}
                                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0A192F] border border-white/15 text-sm text-white placeholder-white/30 outline-none focus:border-[#FBBF24]"
                                />
                            </div>
                        </label>

                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                                Public Status Update (Visible to Customer in AI Chat)
                            </span>
                            <textarea
                                rows={3}
                                value={draft.publicNote}
                                onChange={(e) => setDraft({ ...draft, publicNote: e.target.value })}
                                placeholder="e.g. Field engineer assigned and scheduled for visit today between 3 PM and 5 PM."
                                maxLength={1500}
                                className="w-full px-3 py-2 rounded-xl bg-[#0A192F] border border-emerald-500/30 text-sm text-white placeholder-white/30 outline-none focus:border-[#FBBF24]"
                            />
                        </label>

                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Internal Staff / NOC Notes (Hidden from Customer)
                            </span>
                            <textarea
                                rows={3}
                                value={draft.internalNotes}
                                onChange={(e) => setDraft({ ...draft, internalNotes: e.target.value })}
                                placeholder="OLT port reading, splice closure ID, billing notes..."
                                maxLength={3000}
                                className="w-full px-3 py-2 rounded-xl bg-[#0A192F] border border-white/15 text-sm text-white placeholder-white/30 outline-none focus:border-[#FBBF24]"
                            />
                        </label>

                        {feedback && (
                            <div
                                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${
                                    feedback.ok
                                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                        : "bg-red-500/15 text-red-300 border border-red-500/30"
                                }`}
                            >
                                {feedback.ok ? <Check size={14} /> : <AlertTriangle size={14} />}
                                {feedback.text}
                            </div>
                        )}

                        <div className="flex items-center justify-between gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => void handleSave()}
                                disabled={saving}
                                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FBBF24] hover:bg-white text-[#0A192F] text-xs font-black uppercase tracking-widest transition-all disabled:opacity-50"
                            >
                                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                {saving ? "Saving..." : "Save Changes"}
                            </button>

                            <button
                                type="button"
                                onClick={() => void handleDelete()}
                                disabled={deleting}
                                title="Delete ticket"
                                className="inline-flex items-center justify-center p-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/30 border border-red-500/30 text-red-300 transition-colors disabled:opacity-50"
                            >
                                {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function NewTicketModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
    const [customerName, setCustomerName] = useState("");
    const [mobile, setMobile] = useState("");
    const [city, setCity] = useState("");
    const [customerId, setCustomerId] = useState("");
    const [email, setEmail] = useState("");
    const [category, setCategory] = useState<TicketCategory>("no_internet");
    const [priority, setPriority] = useState<TicketPriority>("urgent");
    const [subject, setSubject] = useState("");
    const [description, setDescription] = useState("");
    const [assignedTo, setAssignedTo] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        const res = await createManualTicket({
            customerName,
            mobile,
            city,
            customerId: customerId || undefined,
            email: email || undefined,
            category,
            priority,
            subject,
            description,
            assignedTo: assignedTo || undefined,
        });
        setSaving(false);
        if (res.success) {
            onCreated();
            onClose();
        } else {
            setError(res.error || "Failed to create ticket.");
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-xl bg-[#0A192F] border border-white/15 rounded-3xl p-6 lg:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h3 className="text-xl font-black text-white">Log Manual Support Ticket</h3>
                        <p className="text-xs text-white/50 mt-0.5">
                            Create a ticket for phone call or WhatsApp complaints
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-white/70"
                    >
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Customer Name *
                            </span>
                            <input
                                type="text"
                                required
                                value={customerName}
                                onChange={(e) => setCustomerName(e.target.value)}
                                placeholder="Customer full name"
                                className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                            />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Mobile Number *
                            </span>
                            <input
                                type="tel"
                                required
                                value={mobile}
                                onChange={(e) => setMobile(e.target.value)}
                                placeholder="10-digit mobile"
                                className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                            />
                        </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                City / Locality *
                            </span>
                            <input
                                type="text"
                                required
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                placeholder="e.g. Dharmapuri / Chennai"
                                className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                            />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Customer ID (Optional)
                            </span>
                            <input
                                type="text"
                                value={customerId}
                                onChange={(e) => setCustomerId(e.target.value)}
                                placeholder="e.g. AIR-1042"
                                className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                            />
                        </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Category
                            </span>
                            <select
                                value={category}
                                onChange={(e) => {
                                    const nextCat = e.target.value as TicketCategory;
                                    setCategory(nextCat);
                                    setPriority(getCategoryMeta(nextCat).defaultPriority);
                                }}
                                className="w-full px-3 py-2.5 rounded-xl bg-[#071324] border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                            >
                                {TICKET_CATEGORIES.map((c) => (
                                    <option key={c.value} value={c.value}>
                                        {c.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Priority
                            </span>
                            <select
                                value={priority}
                                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                                className="w-full px-3 py-2.5 rounded-xl bg-[#071324] border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                            >
                                {TICKET_PRIORITIES.map((p) => (
                                    <option key={p.value} value={p.value}>
                                        {p.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>

                    <label className="block space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                            Subject
                        </span>
                        <input
                            type="text"
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            placeholder="Short issue headline (optional — auto-generated if empty)"
                            className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </label>

                    <label className="block space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                            Complaint Description *
                        </span>
                        <textarea
                            rows={3}
                            required
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Full details of the customer complaint..."
                            className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Assign Engineer (Optional)
                            </span>
                            <input
                                type="text"
                                value={assignedTo}
                                onChange={(e) => setAssignedTo(e.target.value)}
                                placeholder="Technician / NOC desk"
                                className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                            />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Customer Email (Optional)
                            </span>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="name@example.com"
                                className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm text-white outline-none focus:border-[#FBBF24]"
                            />
                        </label>
                    </div>

                    {error && (
                        <div className="px-3 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-xs font-bold text-red-300">
                            {error}
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2.5 rounded-xl border border-white/15 text-white/70 hover:text-white text-xs font-bold"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FBBF24] hover:bg-white text-[#0A192F] text-xs font-black uppercase tracking-widest disabled:opacity-50"
                        >
                            {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                            {saving ? "Creating..." : "Create Ticket"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function TicketsTable({
    initialTickets,
    initialSearch = "",
    initialStatus = "",
    initialPriority = "",
}: {
    initialTickets: AdminTicketRecord[];
    initialSearch?: string;
    initialStatus?: string;
    initialPriority?: string;
}) {
    const router = useRouter();
    const [tickets, setTickets] = useState<AdminTicketRecord[]>(initialTickets);
    const [search, setSearch] = useState(initialSearch);
    const [filterStatus, setFilterStatus] = useState(initialStatus);
    const [filterPriority, setFilterPriority] = useState(initialPriority);
    const [filterCategory, setFilterCategory] = useState("");
    const [filterSource, setFilterSource] = useState("");
    const [sort, setSort] = useState<"urgent" | "newest" | "oldest">("urgent");
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [showNewModal, setShowNewModal] = useState(false);

    const statusCounts = useMemo(() => {
        const counts: Record<string, number> = { "": tickets.filter((t) => t.status !== "spam").length };
        for (const s of TICKET_STATUSES) {
            counts[s.value] = tickets.filter((t) => t.status === s.value).length;
        }
        return counts;
    }, [tickets]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        const list = tickets.filter((t) => {
            // Hide spam from default "All" tab unless explicitly filtered
            if (!filterStatus && t.status === "spam") return false;
            const matchSearch =
                !q ||
                t.ticketNumber.toLowerCase().includes(q) ||
                t.customerName.toLowerCase().includes(q) ||
                t.mobile.includes(q) ||
                (t.customerId || "").toLowerCase().includes(q) ||
                t.city.toLowerCase().includes(q) ||
                t.subject.toLowerCase().includes(q) ||
                (t.aiSummary || "").toLowerCase().includes(q);
            const matchStatus = !filterStatus || t.status === filterStatus;
            const matchPriority = !filterPriority || t.priority === filterPriority;
            const matchCategory = !filterCategory || t.category === filterCategory;
            const matchSource = !filterSource || t.source === filterSource;
            return matchSearch && matchStatus && matchPriority && matchCategory && matchSource;
        });

        return list.sort((a, b) => {
            if (sort === "urgent") {
                const aOpen = a.status === "resolved" || a.status === "closed" ? 0 : 1;
                const bOpen = b.status === "resolved" || b.status === "closed" ? 0 : 1;
                if (aOpen !== bOpen) return bOpen - aOpen;
                const pDiff = (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
                if (pDiff !== 0) return pDiff;
            }
            const aTime = new Date(a.createdAt).getTime();
            const bTime = new Date(b.createdAt).getTime();
            return sort === "oldest" ? aTime - bTime : bTime - aTime;
        });
    }, [tickets, search, filterStatus, filterPriority, filterCategory, filterSource, sort]);

    const handleQuickStatus = async (ticketId: string, nextStatus: TicketStatus) => {
        setTickets((prev) =>
            prev.map((t) => (t.id === ticketId ? { ...t, status: nextStatus } : t))
        );
        const res = await updateSupportTicket(ticketId, { status: nextStatus });
        if (res.success && res.ticket) {
            setTickets((prev) => prev.map((t) => (t.id === ticketId ? res.ticket! : t)));
            router.refresh();
        }
    };

    const handleSaved = (updated: AdminTicketRecord) => {
        setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    };

    const handleDeleted = (ticketId: string) => {
        setTickets((prev) => prev.filter((t) => t.id !== ticketId));
        if (expandedId === ticketId) setExpandedId(null);
    };

    return (
        <div>
            {/* Status Quick Tabs */}
            <div className="flex items-center gap-2 flex-wrap mb-5">
                {[
                    { value: "", label: "Active & All" },
                    ...TICKET_STATUSES,
                ].map((tab) => {
                    const active = filterStatus === tab.value;
                    return (
                        <button
                            key={tab.value || "all"}
                            type="button"
                            onClick={() => setFilterStatus(tab.value)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                                active
                                    ? "bg-[#FBBF24] text-[#0A192F]"
                                    : "bg-white/5 text-white/60 hover:text-white hover:bg-white/10 border border-white/10"
                            }`}
                        >
                            <span>{tab.label}</span>
                            <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                                    active ? "bg-[#0A192F]/15 text-[#0A192F]" : "bg-white/10 text-white/70"
                                }`}
                            >
                                {statusCounts[tab.value] ?? 0}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Search & Filter Toolbar */}
            <div className="flex flex-col xl:flex-row gap-3 mb-5">
                <div className="relative flex-1 min-w-[240px]">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
                    <input
                        type="text"
                        placeholder="Search ticket #, customer name, mobile, ID, city, or issue..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-white/30 outline-none focus:border-[#FBBF24] transition-colors"
                    />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <Filter size={14} className="text-white/40" />
                    <select
                        value={filterPriority}
                        onChange={(e) => setFilterPriority(e.target.value)}
                        className="bg-white/5 border border-white/10 text-sm text-white/80 px-3 py-2 rounded-xl outline-none focus:border-[#FBBF24]"
                    >
                        <option value="" className="bg-[#0A192F]">All Priorities</option>
                        {TICKET_PRIORITIES.map((p) => (
                            <option key={p.value} value={p.value} className="bg-[#0A192F]">
                                {p.label}
                            </option>
                        ))}
                    </select>
                    <select
                        value={filterCategory}
                        onChange={(e) => setFilterCategory(e.target.value)}
                        className="bg-white/5 border border-white/10 text-sm text-white/80 px-3 py-2 rounded-xl outline-none focus:border-[#FBBF24]"
                    >
                        <option value="" className="bg-[#0A192F]">All Categories</option>
                        {TICKET_CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value} className="bg-[#0A192F]">
                                {c.label}
                            </option>
                        ))}
                    </select>
                    <select
                        value={filterSource}
                        onChange={(e) => setFilterSource(e.target.value)}
                        className="bg-white/5 border border-white/10 text-sm text-white/80 px-3 py-2 rounded-xl outline-none focus:border-[#FBBF24]"
                    >
                        <option value="" className="bg-[#0A192F]">All Sources</option>
                        {TICKET_SOURCES.map((s) => (
                            <option key={s.value} value={s.value} className="bg-[#0A192F]">
                                {s.label}
                            </option>
                        ))}
                    </select>
                    <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value as "urgent" | "newest" | "oldest")}
                        className="bg-white/5 border border-white/10 text-sm text-white/80 px-3 py-2 rounded-xl outline-none focus:border-[#FBBF24]"
                    >
                        <option value="urgent" className="bg-[#0A192F]">Urgent first</option>
                        <option value="newest" className="bg-[#0A192F]">Newest first</option>
                        <option value="oldest" className="bg-[#0A192F]">Oldest first</option>
                    </select>
                </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 rounded-2xl border border-[#FBBF24]/20 bg-[#FBBF24]/5 px-4 py-3">
                <div className="text-xs font-bold text-white/70">
                    Showing <span className="text-[#FBBF24]">{filtered.length}</span> support ticket
                    {filtered.length === 1 ? "" : "s"} · Click any row to inspect AI chat transcript, assign an engineer, or post a customer-visible status update.
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => setShowNewModal(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FBBF24] hover:bg-white text-[#0A192F] text-[11px] font-black uppercase tracking-widest transition-all"
                    >
                        <Plus size={14} /> New Ticket
                    </button>
                    <button
                        type="button"
                        onClick={() => exportTicketsCSV(filtered)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-white/15 hover:border-white/30 text-white/80 text-[11px] font-black uppercase tracking-widest transition-all"
                    >
                        <Download size={14} /> Export CSV
                    </button>
                </div>
            </div>

            {/* Tickets Table */}
            <div className="rounded-2xl overflow-hidden border border-white/10">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-white/5 border-b border-white/10 text-[10px] uppercase tracking-widest text-white/40">
                                <th className="text-left px-4 py-3">Ticket #</th>
                                <th className="text-left px-4 py-3">Customer</th>
                                <th className="text-left px-4 py-3">Issue &amp; AI Summary</th>
                                <th className="text-left px-4 py-3">Priority</th>
                                <th className="text-left px-4 py-3">Status</th>
                                <th className="text-left px-4 py-3 hidden lg:table-cell">Assigned</th>
                                <th className="text-left px-4 py-3 hidden xl:table-cell">Logged</th>
                                <th className="text-right px-4 py-3">Manage</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                            {filtered.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="text-center py-14 text-white/40 font-medium">
                                        No support tickets match your current filters.
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((ticket) => {
                                    const isExpanded = expandedId === ticket.id;
                                    const catMeta = getCategoryMeta(ticket.category);
                                    return (
                                        <React.Fragment key={ticket.id}>
                                            <tr
                                                onClick={() => setExpandedId(isExpanded ? null : ticket.id)}
                                                className={`cursor-pointer transition-colors ${
                                                    isExpanded ? "bg-white/10" : "hover:bg-white/5"
                                                }`}
                                            >
                                                <td className="px-4 py-4 align-top">
                                                    <div className="font-mono font-black text-[#FBBF24] text-xs">
                                                        {ticket.ticketNumber}
                                                    </div>
                                                    <div className="text-[10px] text-white/40 font-semibold mt-0.5">
                                                        {getSourceLabel(ticket.source)}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-4 align-top">
                                                    <div className="font-bold text-white">{ticket.customerName}</div>
                                                    <div className="text-xs text-white/60 tabular-nums">{ticket.mobile}</div>
                                                    <div className="inline-flex items-center gap-1 text-[11px] text-white/40 mt-0.5">
                                                        <MapPin size={10} className="text-[#FBBF24]" />
                                                        {ticket.city}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-4 align-top max-w-xs">
                                                    <span className="inline-block px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-bold text-white/80 mb-1">
                                                        {catMeta.shortLabel}
                                                    </span>
                                                    <p className="font-bold text-white/95 line-clamp-1">
                                                        {ticket.subject}
                                                    </p>
                                                    <p className="text-xs text-white/50 line-clamp-2 mt-0.5">
                                                        {ticket.aiSummary || ticket.description}
                                                    </p>
                                                </td>

                                                <td className="px-4 py-4 align-top">
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                                            PRIORITY_STYLES[ticket.priority] || PRIORITY_STYLES.medium
                                                        }`}
                                                    >
                                                        {ticket.priority === "urgent" && <AlertTriangle size={10} />}
                                                        {getPriorityLabel(ticket.priority)}
                                                    </span>
                                                </td>

                                                <td
                                                    className="px-4 py-4 align-top"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <select
                                                        value={ticket.status}
                                                        onChange={(e) =>
                                                            void handleQuickStatus(
                                                                ticket.id,
                                                                e.target.value as TicketStatus
                                                            )
                                                        }
                                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider outline-none cursor-pointer ${
                                                            STATUS_STYLES[ticket.status] || STATUS_STYLES.open
                                                        }`}
                                                    >
                                                        {TICKET_STATUSES.map((s) => (
                                                            <option
                                                                key={s.value}
                                                                value={s.value}
                                                                className="bg-[#0A192F] text-white"
                                                            >
                                                                {s.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </td>

                                                <td className="px-4 py-4 align-top hidden lg:table-cell">
                                                    <span className="text-xs text-white/75 font-semibold">
                                                        {ticket.assignedTo || (
                                                            <span className="text-white/30 italic">Unassigned</span>
                                                        )}
                                                    </span>
                                                </td>

                                                <td className="px-4 py-4 align-top hidden xl:table-cell">
                                                    <div className="inline-flex items-center gap-1 text-xs text-white/50 tabular-nums">
                                                        <Clock size={11} />
                                                        {formatDate(ticket.createdAt)}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-4 align-top text-right">
                                                    <button
                                                        type="button"
                                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-[#FBBF24] hover:text-[#0A192F] text-xs font-bold transition-colors"
                                                    >
                                                        {isExpanded ? "Close" : "Open"}
                                                        {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                                                    </button>
                                                </td>
                                            </tr>
                                            {isExpanded && (
                                                <tr>
                                                    <td colSpan={8} className="p-0">
                                                        <TicketDetailPanel
                                                            ticket={ticket}
                                                            onSaved={handleSaved}
                                                            onDeleted={handleDeleted}
                                                        />
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showNewModal && (
                <NewTicketModal
                    onClose={() => setShowNewModal(false)}
                    onCreated={() => router.refresh()}
                />
            )}
        </div>
    );
}
