import React, { Suspense } from "react";
import { AlertTriangle, CheckCircle2, Clock, Database, LifeBuoy, Wrench } from "lucide-react";
import { getAllTickets, getTicketStats } from "@/app/actions/tickets";
import TicketsTable from "@/components/admin/TicketsTable";

export const dynamic = "force-dynamic";

export default async function AdminTicketsPage({
    searchParams,
}: {
    searchParams: Promise<{ search?: string; status?: string; priority?: string }>;
}) {
    const params = await searchParams;
    const [{ tickets, dbOffline }, stats] = await Promise.all([
        getAllTickets(),
        getTicketStats(),
    ]);

    const showDbBanner = dbOffline || stats.dbOffline;

    return (
        <div className="min-h-screen bg-[#0A192F] text-white p-6 lg:p-10">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                    <div>
                        <div className="inline-flex items-center gap-2 text-[#FACC15] text-xs font-black uppercase tracking-widest mb-1">
                            <LifeBuoy size={14} /> 24/7 NOC &amp; Customer Support
                        </div>
                        <h1 className="text-3xl font-black tracking-tight">Support Tickets</h1>
                        <p className="text-white/40 text-sm font-medium mt-1">
                            Complaints raised through Airlink AI Assistant and manual support entries
                        </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        {stats.urgent > 0 && (
                            <span className="px-3 py-1.5 rounded-full bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-black uppercase tracking-widest">
                                {stats.urgent} Urgent
                            </span>
                        )}
                        <span className="px-3 py-1.5 rounded-full bg-[#FACC15]/20 text-[#FACC15] text-xs font-black uppercase tracking-widest">
                            {stats.total} Total Tickets
                        </span>
                    </div>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                    <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
                        <div className="flex items-center justify-between text-white/50 text-xs font-bold uppercase tracking-wider mb-2">
                            <span>Open Queue</span>
                            <Clock size={16} className="text-[#FACC15]" />
                        </div>
                        <p className="text-3xl font-black tabular-nums text-white">{stats.open}</p>
                        <p className="text-[11px] text-white/40 mt-1">Awaiting assignment or action</p>
                    </div>

                    <div className="rounded-2xl bg-red-500/10 border border-red-500/25 p-5">
                        <div className="flex items-center justify-between text-red-300 text-xs font-bold uppercase tracking-wider mb-2">
                            <span>Urgent / Outages</span>
                            <AlertTriangle size={16} className="text-red-400" />
                        </div>
                        <p className="text-3xl font-black tabular-nums text-red-300">{stats.urgent}</p>
                        <p className="text-[11px] text-red-200/60 mt-1">Active Red LOS / line down</p>
                    </div>

                    <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
                        <div className="flex items-center justify-between text-white/50 text-xs font-bold uppercase tracking-wider mb-2">
                            <span>In Progress</span>
                            <Wrench size={16} className="text-blue-400" />
                        </div>
                        <p className="text-3xl font-black tabular-nums text-white">{stats.inProgress}</p>
                        <p className="text-[11px] text-white/40 mt-1">
                            {stats.waitingCustomer > 0
                                ? `${stats.waitingCustomer} waiting on customer`
                                : "Active field or NOC work"}
                        </p>
                    </div>

                    <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-5">
                        <div className="flex items-center justify-between text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2">
                            <span>Resolved Today</span>
                            <CheckCircle2 size={16} className="text-emerald-400" />
                        </div>
                        <p className="text-3xl font-black tabular-nums text-emerald-300">{stats.resolvedToday}</p>
                        <p className="text-[11px] text-emerald-200/60 mt-1">Completed since midnight</p>
                    </div>
                </div>

                {/* Graceful DB-offline notice */}
                {showDbBanner && (
                    <div className="mb-6 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-5 flex items-start gap-3">
                        <Database size={20} className="text-[#FACC15] shrink-0 mt-0.5" />
                        <div className="text-sm text-amber-100/90 space-y-1">
                            <p className="font-bold text-[#FACC15]">
                                MySQL database is currently offline or the SupportTicket table has not been migrated yet.
                            </p>
                            <p className="text-xs text-white/70">
                                Once MySQL is running, apply the additive migration with{" "}
                                <code className="px-1.5 py-0.5 rounded bg-black/40 text-[#FACC15]">
                                    npx prisma db execute --file prisma/sql/20261211_support_tickets.sql --schema prisma/schema.prisma
                                </code>{" "}
                                or <code className="px-1.5 py-0.5 rounded bg-black/40 text-[#FACC15]">npx prisma db push</code>.
                            </p>
                        </div>
                    </div>
                )}

                <Suspense fallback={<div className="text-white/40">Loading support tickets...</div>}>
                    <TicketsTable
                        initialTickets={tickets}
                        initialSearch={params.search || ""}
                        initialStatus={params.status || ""}
                        initialPriority={params.priority || ""}
                    />
                </Suspense>
            </div>
        </div>
    );
}
