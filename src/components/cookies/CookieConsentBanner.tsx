"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Cookie, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import {
    OPEN_COOKIE_SETTINGS_EVENT,
    getCookieConsentSnapshot,
    getServerCookieConsentSnapshot,
    readCookieConsent,
    saveCookieConsent,
    subscribeCookieConsent,
    subscribeHydrated,
} from "@/lib/cookie-consent";

export default function CookieConsentBanner() {
    const isClient = useSyncExternalStore(
        subscribeHydrated,
        () => true,
        () => false
    );
    const savedConsent = useSyncExternalStore(
        subscribeCookieConsent,
        getCookieConsentSnapshot,
        getServerCookieConsentSnapshot
    );

    const [showModal, setShowModal] = useState(false);
    const [functional, setFunctional] = useState(true);
    const [analytics, setAnalytics] = useState(false);
    const [marketing, setMarketing] = useState(false);

    const showBar = isClient && savedConsent === null;

    useEffect(() => {
        const handleOpenSettings = () => {
            const current = readCookieConsent();
            if (current) {
                setFunctional(current.functional);
                setAnalytics(current.analytics);
                setMarketing(current.marketing);
            } else {
                setFunctional(true);
                setAnalytics(false);
                setMarketing(false);
            }
            setShowModal(true);
        };

        window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenSettings);
        return () => {
            window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenSettings);
        };
    }, []);

    // Coordinate with LeadCapturePopup so overlays never stack on top of each other
    useEffect(() => {
        if (!isClient) return;
        const isOpen = showBar || showModal;
        if (isOpen) {
            document.documentElement.dataset.airlinkCookieBannerOpen = "true";
        } else {
            delete document.documentElement.dataset.airlinkCookieBannerOpen;
        }
        return () => {
            delete document.documentElement.dataset.airlinkCookieBannerOpen;
        };
    }, [isClient, showBar, showModal]);

    useEffect(() => {
        if (!showModal) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setShowModal(false);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [showModal]);

    if (!isClient) return null;

    const handleOpenCustomize = () => {
        const current = readCookieConsent();
        if (current) {
            setFunctional(current.functional);
            setAnalytics(current.analytics);
            setMarketing(current.marketing);
        } else {
            setFunctional(true);
            setAnalytics(false);
            setMarketing(false);
        }
        setShowModal(true);
    };

    const handleAcceptAll = () => {
        saveCookieConsent({ functional: true, analytics: true, marketing: true });
        setShowModal(false);
    };

    const handleEssentialOnly = () => {
        saveCookieConsent({ functional: false, analytics: false, marketing: false });
        setShowModal(false);
    };

    const handleSaveCustom = () => {
        saveCookieConsent({ functional, analytics, marketing });
        setShowModal(false);
    };

    return (
        <>
            {/* Slim Bottom Cookie Consent Bar */}
            {showBar && !showModal && (
                <aside
                    role="region"
                    aria-label="Cookie consent"
                    className="fixed z-[1250] bottom-3 inset-x-3 md:bottom-5 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[min(640px,calc(100vw-24rem))]"
                >
                    <div className="rounded-2xl bg-[#0A192F] text-white border border-[#FACC15]/45 shadow-[0_18px_45px_rgba(10,25,47,0.45)] p-3.5 sm:p-4">
                        <div className="flex items-start gap-3">
                            <div className="w-8 h-8 rounded-xl bg-[#FACC15]/15 border border-[#FACC15]/35 flex items-center justify-center shrink-0 mt-0.5">
                                <Cookie size={16} className="text-[#FACC15]" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="text-xs sm:text-[13px] text-white/90 leading-snug">
                                    We use essential cookies to keep Airlink secure and optional cookies to remember your enquiry preferences and improve site performance.{" "}
                                    <Link
                                        href="/cookies"
                                        className="text-[#FACC15] font-bold underline underline-offset-2 hover:text-white transition-colors"
                                    >
                                        Cookie Policy
                                    </Link>
                                </p>

                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={handleAcceptAll}
                                        className="px-3.5 py-2 rounded-xl bg-[#FACC15] hover:bg-white text-[#0A192F] text-xs font-black tracking-wide transition-colors cursor-pointer"
                                    >
                                        Accept All
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleEssentialOnly}
                                        className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold tracking-wide transition-colors cursor-pointer"
                                    >
                                        Essential Only
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleOpenCustomize}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-white/75 hover:text-[#FACC15] text-xs font-bold transition-colors cursor-pointer"
                                    >
                                        <SlidersHorizontal size={13} /> Customize
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </aside>
            )}

            {/* Accessible Cookie Preferences Modal */}
            {showModal && (
                <>
                    <div
                        className="fixed inset-0 z-[2100] bg-[#0A192F]/75 backdrop-blur-sm"
                        onClick={() => setShowModal(false)}
                        aria-hidden="true"
                    />
                    <div className="fixed inset-0 z-[2101] flex items-center justify-center p-3 sm:p-6 pointer-events-none">
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-label="Cookie Preferences"
                            className="pointer-events-auto w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl bg-white text-[#0A192F] border border-[#0A192F]/15 shadow-2xl"
                        >
                            {/* Modal Header */}
                            <div className="bg-[#0A192F] text-white px-5 sm:px-6 py-4 flex items-center justify-between border-b-2 border-[#FACC15]">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-xl bg-[#FACC15] text-[#0A192F] flex items-center justify-center shrink-0">
                                        <ShieldCheck size={17} />
                                    </div>
                                    <div>
                                        <h2 className="text-base font-black leading-tight">Cookie Preferences</h2>
                                        <p className="text-[11px] text-white/70">
                                            Choose which cookies Airlink Broadband can store
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    aria-label="Close cookie preferences"
                                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            {/* Categories */}
                            <div className="p-5 sm:p-6 space-y-3.5">
                                {/* Essential (Always Active) */}
                                <div className="rounded-2xl bg-[#F7F8FA] border border-[#E5E7EB] p-4">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <h3 className="text-sm font-black text-[#0A192F]">Essential Cookies</h3>
                                            <p className="text-xs text-[#0A192F]/65 mt-0.5 leading-relaxed">
                                                Required for site security, session login, and remembering your cookie choices. Always active.
                                            </p>
                                        </div>
                                        <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-wider">
                                            <Check size={11} /> Always On
                                        </span>
                                    </div>
                                </div>

                                {/* Functional */}
                                <label className="block rounded-2xl bg-white border border-[#E5E7EB] hover:border-[#0A192F]/30 p-4 cursor-pointer transition-colors">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h3 className="text-sm font-black text-[#0A192F]">Functional Cookies</h3>
                                            <p className="text-xs text-[#0A192F]/65 mt-0.5 leading-relaxed">
                                                Remembers when you already submitted a connection enquiry or dismissed a popup so you are not asked again on return visits. Stores no personal details.
                                            </p>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={functional}
                                            onChange={(e) => setFunctional(e.target.checked)}
                                            className="mt-1 h-5 w-5 accent-[#0A192F] rounded cursor-pointer shrink-0"
                                        />
                                    </div>
                                </label>

                                {/* Analytics */}
                                <label className="block rounded-2xl bg-white border border-[#E5E7EB] hover:border-[#0A192F]/30 p-4 cursor-pointer transition-colors">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h3 className="text-sm font-black text-[#0A192F]">Analytics Cookies</h3>
                                            <p className="text-xs text-[#0A192F]/65 mt-0.5 leading-relaxed">
                                                Helps us measure aggregated page visits and site performance when analytics is enabled. Off by default.
                                            </p>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={analytics}
                                            onChange={(e) => setAnalytics(e.target.checked)}
                                            className="mt-1 h-5 w-5 accent-[#0A192F] rounded cursor-pointer shrink-0"
                                        />
                                    </div>
                                </label>

                                {/* Marketing */}
                                <label className="block rounded-2xl bg-white border border-[#E5E7EB] hover:border-[#0A192F]/30 p-4 cursor-pointer transition-colors">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h3 className="text-sm font-black text-[#0A192F]">Marketing Cookies</h3>
                                            <p className="text-xs text-[#0A192F]/65 mt-0.5 leading-relaxed">
                                                Measures broadband ad campaign effectiveness on platforms like Meta when enabled. Off by default.
                                            </p>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={marketing}
                                            onChange={(e) => setMarketing(e.target.checked)}
                                            className="mt-1 h-5 w-5 accent-[#0A192F] rounded cursor-pointer shrink-0"
                                        />
                                    </div>
                                </label>

                                <p className="text-[11px] text-[#0A192F]/55">
                                    Learn more in our{" "}
                                    <Link
                                        href="/cookies"
                                        onClick={() => setShowModal(false)}
                                        className="text-[#0A192F] font-bold underline"
                                    >
                                        Cookie Policy
                                    </Link>{" "}
                                    and{" "}
                                    <Link
                                        href="/privacy"
                                        onClick={() => setShowModal(false)}
                                        className="text-[#0A192F] font-bold underline"
                                    >
                                        Privacy Policy
                                    </Link>
                                    .
                                </p>

                                {/* Action Buttons */}
                                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={handleEssentialOnly}
                                        className="px-4 py-2.5 rounded-xl border border-[#0A192F]/20 hover:bg-[#F7F8FA] text-[#0A192F] text-xs font-bold transition-colors cursor-pointer"
                                    >
                                        Essential Only
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSaveCustom}
                                        className="px-4 py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#112240] text-white text-xs font-black tracking-wide transition-colors cursor-pointer"
                                    >
                                        Save Preferences
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleAcceptAll}
                                        className="px-4 py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#0A192F] text-xs font-black tracking-wide transition-colors cursor-pointer"
                                    >
                                        Accept All
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </>
    );
}
