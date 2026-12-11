import React from 'react';
import type { BackgroundAsset, Lead } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import DashboardView, { type DashboardTicket } from '@/components/admin/DashboardView';
import { getLeadAiStats, type LeadAiStats } from '@/lib/lead-intelligence';

// Force dynamic ensures we always get the latest data from the DB
export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
    let leads: Lead[] = [];
    let totalLeads = 0;
    let totalPlans = 0;
    let totalCoverage = 0;
    let totalBanners = 0;
    let activeAssets: BackgroundAsset[] = [];

    try {
        [leads, totalLeads, totalPlans, totalCoverage, totalBanners, activeAssets] = await Promise.all([
            prisma.lead.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
            prisma.lead.count(),
            prisma.plan.count(),
            prisma.coverage.count(),
            prisma.banner.count({ where: { status: true } }),
            prisma.backgroundAsset.findMany({ where: { status: true }, take: 5 }),
        ]);
    } catch (error) {
        console.warn('Dashboard: core DB queries unavailable:', error);
    }

    // AI lead intelligence: free heuristics + optional free-model enrichment.
    let aiStats: LeadAiStats | null = null;
    let hotLeads: Lead[] = [];
    try {
        [aiStats, hotLeads] = await Promise.all([
            getLeadAiStats(),
            prisma.lead.findMany({
                where: {
                    aiTier: 'hot',
                    status: { notIn: ['converted', 'closed'] },
                },
                orderBy: [{ aiScore: 'desc' }, { createdAt: 'desc' }],
                take: 5,
            }),
        ]);
    } catch (error) {
        console.warn('Dashboard: AI lead intelligence unavailable:', error);
    }

    // Support tickets overview (safe fallback if table not yet migrated)
    let openTicketsCount = 0;
    let urgentTicketsCount = 0;
    let recentTickets: DashboardTicket[] = [];
    try {
        const [openCount, urgentCount, ticketRows] = await Promise.all([
            prisma.supportTicket.count({
                where: { status: { in: ['open', 'in_progress', 'waiting_customer'] } },
            }),
            prisma.supportTicket.count({
                where: {
                    priority: 'urgent',
                    status: { in: ['open', 'in_progress', 'waiting_customer'] },
                },
            }),
            prisma.supportTicket.findMany({
                where: { status: { in: ['open', 'in_progress', 'waiting_customer'] } },
                orderBy: [{ createdAt: 'desc' }],
                take: 5,
                select: {
                    id: true,
                    ticketNumber: true,
                    customerName: true,
                    mobile: true,
                    city: true,
                    category: true,
                    priority: true,
                    status: true,
                    subject: true,
                    aiSummary: true,
                },
            }),
        ]);
        openTicketsCount = openCount;
        urgentTicketsCount = urgentCount;
        recentTickets = ticketRows;
    } catch (error) {
        console.warn('Dashboard: support tickets unavailable:', error);
    }

    // Stats for the view
    const stats = {
        totalLeads: totalLeads.toString(),
        totalPlans: totalPlans.toString(),
        totalCoverage: totalCoverage.toString(),
        activeBanners: totalBanners.toString(),
        openTickets: openTicketsCount.toString(),
        urgentTickets: urgentTicketsCount,
    };

    return (
        <DashboardView
            leads={leads}
            stats={stats}
            activeAssets={activeAssets}
            aiStats={aiStats}
            hotLeads={hotLeads}
            openTickets={recentTickets}
        />
    );
}
