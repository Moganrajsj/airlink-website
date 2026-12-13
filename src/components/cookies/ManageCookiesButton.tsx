"use client";

import React, { useSyncExternalStore } from "react";
import { SlidersHorizontal } from "lucide-react";
import {
    getCookieConsentSnapshot,
    getServerCookieConsentSnapshot,
    openCookiePreferences,
    subscribeCookieConsent,
} from "@/lib/cookie-consent";

export default function ManageCookiesButton() {
    const prefs = useSyncExternalStore(
        subscribeCookieConsent,
        getCookieConsentSnapshot,
        getServerCookieConsentSnapshot
    );

    return (
        <div className="rounded-2xl bg-[#0A192F] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
                <p className="text-sm font-black text-white">Your Current Cookie Settings</p>
                <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Essential: Active
                    </span>
                    <span
                        className={`px-2.5 py-0.5 rounded-full border ${
                            prefs?.functional
                                ? "bg-[#FACC15]/20 text-[#FACC15] border-[#FACC15]/40"
                                : "bg-white/10 text-white/60 border-white/15"
                        }`}
                    >
                        Functional: {prefs ? (prefs.functional ? "On" : "Off") : "Not set"}
                    </span>
                    <span
                        className={`px-2.5 py-0.5 rounded-full border ${
                            prefs?.analytics
                                ? "bg-[#FACC15]/20 text-[#FACC15] border-[#FACC15]/40"
                                : "bg-white/10 text-white/60 border-white/15"
                        }`}
                    >
                        Analytics: {prefs ? (prefs.analytics ? "On" : "Off") : "Not set"}
                    </span>
                    <span
                        className={`px-2.5 py-0.5 rounded-full border ${
                            prefs?.marketing
                                ? "bg-[#FACC15]/20 text-[#FACC15] border-[#FACC15]/40"
                                : "bg-white/10 text-white/60 border-white/15"
                        }`}
                    >
                        Marketing: {prefs ? (prefs.marketing ? "On" : "Off") : "Not set"}
                    </span>
                </div>
            </div>

            <button
                type="button"
                onClick={openCookiePreferences}
                className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FACC15] hover:bg-white text-[#0A192F] text-xs font-black uppercase tracking-wider transition-colors cursor-pointer"
            >
                <SlidersHorizontal size={14} /> Manage Preferences
            </button>
        </div>
    );
}
