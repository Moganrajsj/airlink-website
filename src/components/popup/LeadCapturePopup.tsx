"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronRight, RadioTower } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { createLead } from '@/app/actions/leads';
import { getLeadFormToken } from '@/app/actions/lead-token';
import {
    LEAD_CAPTURED_EVENT,
    OPEN_LEAD_POPUP_EVENT,
    isPopupExcludedPath,
    markLeadCaptured,
    markPopupDismissed,
    markPopupOptedOut,
    shouldAutoShowLeadPopup,
} from '@/lib/lead-popup-state';
import Aurora from '@/components/animations/Aurora';
import BlurText from '@/components/animations/BlurText';

const INTEREST_OPTIONS = [
    'Home Broadband (Fiber)',
    'Business Internet',
    'Wireless Internet',
    'WiFi Router Setup',
    'CCTV Security',
];

const INITIAL_DELAY_MS = 12_000;
const DEFER_RETRY_MS = 5_000;
const SCROLL_TRIGGER_RATIO = 0.35;

interface FormData {
    name: string;
    mobile: string;
    email: string;
    interest: string;
    locality: string;
}

function isVisitorBusy(): boolean {
    if (typeof document === 'undefined') return true;
    const root = document.documentElement;
    if (root.dataset.airlinkCookieBannerOpen === 'true') return true;
    if (root.dataset.airlinkChatOpen === 'true') return true;

    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
        return true;
    }
    return false;
}

export default function LeadCapturePopup() {
    const pathname = usePathname();
    const [isVisible, setIsVisible] = useState(false);
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);

    const isHardRestricted = pathname.startsWith('/admin') || pathname.startsWith('/auth') || pathname.startsWith('/portal');
    const isAutoSuppressedRoute = isPopupExcludedPath(pathname);

    const [mobileError, setMobileError] = useState('');
    const [formError, setFormError] = useState('');
    const [form, setForm] = useState<FormData>({
        name: '', mobile: '', email: '', interest: INTEREST_OPTIONS[0], locality: ''
    });
    // Hidden honeypot: only scripts fill this. Never shown to real visitors.
    const [honeypot, setHoneypot] = useState('');
    const [formToken, setFormToken] = useState('');
    const hasAutoTriggeredRef = useRef(false);

    useEffect(() => {
        if (isHardRestricted) return;
        let cancelled = false;
        getLeadFormToken()
            .then((token) => { if (!cancelled) setFormToken(token); })
            .catch(() => { /* timing is a signal, not a requirement */ });
        return () => { cancelled = true; };
    }, [isHardRestricted]);

    const closePopup = useCallback(() => {
        setIsVisible(false);
        if (!success) {
            markPopupDismissed();
        }
    }, [success]);

    const optOutPopup = useCallback(() => {
        setIsVisible(false);
        markPopupOptedOut();
    }, []);

    // Keyboard Escape to close cleanly
    useEffect(() => {
        if (!isVisible) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') closePopup();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isVisible, closePopup]);

    // Listen for cross-form lead capture & manual on-demand open triggers
    useEffect(() => {
        if (isHardRestricted) return;

        const handleLeadCaptured = () => {
            hasAutoTriggeredRef.current = true;
            setIsVisible(false);
        };
        const handleManualOpen = () => {
            setSuccess(false);
            setFormError('');
            setMobileError('');
            setIsVisible(true);
        };

        window.addEventListener(LEAD_CAPTURED_EVENT, handleLeadCaptured);
        window.addEventListener(OPEN_LEAD_POPUP_EVENT, handleManualOpen);
        return () => {
            window.removeEventListener(LEAD_CAPTURED_EVENT, handleLeadCaptured);
            window.removeEventListener(OPEN_LEAD_POPUP_EVENT, handleManualOpen);
        };
    }, [isHardRestricted]);

    // Smart once-per-eligible-visit auto-trigger (12s or 35% scroll, zero repeat nag)
    useEffect(() => {
        if (isAutoSuppressedRoute || success || isVisible || hasAutoTriggeredRef.current) return;
        if (!shouldAutoShowLeadPopup()) {
            hasAutoTriggeredRef.current = true;
            return;
        }

        let cancelled = false;
        let timer: ReturnType<typeof setTimeout> | null = null;

        const tryOpen = () => {
            if (cancelled || hasAutoTriggeredRef.current) return;
            if (!shouldAutoShowLeadPopup()) {
                hasAutoTriggeredRef.current = true;
                return;
            }
            if (isVisitorBusy()) {
                // Visitor is interacting with Cookie Bar, AI Chat, or another input — retry quietly later
                timer = setTimeout(tryOpen, DEFER_RETRY_MS);
                return;
            }
            hasAutoTriggeredRef.current = true;
            setIsVisible(true);
        };

        timer = setTimeout(tryOpen, INITIAL_DELAY_MS);

        const onScroll = () => {
            if (cancelled || hasAutoTriggeredRef.current) return;
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            if (docHeight > 300 && window.scrollY / docHeight >= SCROLL_TRIGGER_RATIO) {
                if (timer) clearTimeout(timer);
                tryOpen();
            }
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            cancelled = true;
            if (timer) clearTimeout(timer);
            window.removeEventListener('scroll', onScroll);
        };
    }, [isAutoSuppressedRoute, success, isVisible]);

    const validateMobile = (val: string) => {
        if (!/^[6-9]\d{9}$/.test(val)) {
            setMobileError('Enter a valid 10-digit Indian mobile number.');
            return false;
        }
        setMobileError('');
        return true;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateMobile(form.mobile)) return;

        setLoading(true);
        setFormError('');
        const result = await createLead({
            name: form.name,
            mobile: form.mobile,
            email: form.email || undefined,
            city: form.locality.trim() || undefined,
            interest: form.interest,
            source: 'popup_lead',
            honeypot,
            formToken,
        });
        setLoading(false);

        if (result.success) {
            setSuccess(true);
            markLeadCaptured();
            setTimeout(() => {
                setIsVisible(false);
            }, 2200);
        } else {
            setFormError(result.error);
            if (result.field === 'phone') setMobileError(result.error);
        }
    };

    if (isHardRestricted) return null;

    return (
        <AnimatePresence>
            {isVisible && (
                <>
                    {/* Dark Blurred Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={closePopup}
                        className="fixed inset-0 z-[2000] bg-[#0A192F]/80 backdrop-blur-sm cursor-pointer"
                    />

                    {/* 3D Container for Flip Animation */}
                    <div className="fixed inset-0 z-[2001] flex items-center justify-center p-3 sm:p-6 pointer-events-none" style={{ perspective: '1200px' }}>
                        <motion.div
                            initial={{ rotateX: -90, opacity: 0, y: 50 }}
                            animate={{ rotateX: 0, opacity: 1, y: 0 }}
                            exit={{ rotateX: 90, opacity: 0, y: -50 }}
                            transition={{ type: "spring", stiffness: 120, damping: 15, mass: 1 }}
                            style={{ transformStyle: 'preserve-3d' }}
                            className="w-full max-w-[385px] max-h-[92dvh] pointer-events-auto flex flex-col"
                        >
                            <div className="bg-[#FACC15] relative overflow-y-auto overflow-x-hidden max-h-[92dvh] rounded-3xl border border-white/30 shadow-[0_30px_60px_rgba(0,0,0,0.4),0_0_40px_rgba(250,204,21,0.3)]">

                                {/* Background Aesthetic Patterns */}
                                <div className="absolute inset-0 z-0 pointer-events-none opacity-40 mix-blend-overlay">
                                    <Aurora colorStops={["#ffffff", "#FDE047", "#ffffff"]} speed={0.8} />
                                </div>

                                {/* Close Button */}
                                <button
                                    type="button"
                                    onClick={closePopup}
                                    suppressHydrationWarning
                                    className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full bg-black/10 hover:bg-black/20 transition-colors text-[#0A192F]/80 hover:text-[#0A192F] z-50 cursor-pointer"
                                    aria-label="Close"
                                >
                                    <X size={17} strokeWidth={3} />
                                </button>

                                {/* Header Area */}
                                <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-3 sm:pb-3.5 text-center relative z-10">
                                    <div className="w-9 h-9 sm:w-10 sm:h-10 bg-[#FEF08A] rounded-full flex items-center justify-center mx-auto mb-2 sm:mb-2.5 border border-white/60 shadow-sm relative overflow-hidden">
                                        <div className="absolute inset-0 bg-white/40 pointer-events-none" />
                                        <RadioTower className="text-[#0A192F] relative z-10 w-4 h-4 sm:w-5 sm:h-5" />
                                    </div>
                                    <h2 className="text-xl sm:text-2xl font-black text-[#0A192F] mb-1.5 tracking-tight leading-tight">Check Fiber / Wireless <br className="hidden sm:inline" /> Availability</h2>
                                    <p className="text-xs text-[#0A192F]/80 leading-snug max-w-[270px] mx-auto font-medium">
                                        Enter your details to check if high-speed internet is available in your area.
                                    </p>
                                    <div className="mt-2 sm:mt-2.5 flex justify-center">
                                        <div className="bg-green-100/90 border border-green-500/30 text-green-800 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-bold inline-flex items-center gap-1.5 shadow-sm">
                                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse border border-green-200"></span>
                                            <BlurText text="Free Installation Available ." animateBy="word" delay={200} className="m-0 leading-none" />
                                        </div>
                                    </div>
                                </div>

                                {/* Form Body */}
                                <div className="px-5 sm:px-6 pb-5 sm:pb-6 relative z-10">
                                    {success ? (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            className="text-center py-6"
                                        >
                                            <div className="w-16 h-16 rounded-full bg-green-500/20 flex flex-col items-center justify-center mx-auto mb-4 border border-green-500/30">
                                                <div className="w-8 h-8 rounded-full border-2 border-green-700 flex items-center justify-center animate-pulse">
                                                    <div className="w-4 h-4 bg-green-700 rounded-full" />
                                                </div>
                                            </div>
                                            <h3 className="text-xl font-bold text-[#0A192F] mb-2">Thank You!</h3>
                                            <p className="text-[#0A192F]/80 text-sm font-medium">We&apos;ll check availability and contact you shortly.</p>
                                        </motion.div>
                                    ) : (
                                        <form onSubmit={handleSubmit} className="space-y-2.5">
                                            <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', top: 'auto', width: 1, height: 1, overflow: 'hidden' }}>
                                                <label htmlFor="popup-company-website">Company website</label>
                                                <input
                                                    id="popup-company-website"
                                                    type="text"
                                                    name="company_website"
                                                    tabIndex={-1}
                                                    autoComplete="off"
                                                    value={honeypot}
                                                    onChange={(e) => setHoneypot(e.target.value)}
                                                />
                                            </div>
                                            <div>
                                                <input
                                                    type="text"
                                                    required
                                                    placeholder="Name *"
                                                    value={form.name}
                                                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                                                    className="w-full bg-white/55 border border-white/40 focus:border-[#0A192F] focus:bg-white text-[#0A192F] placeholder-[#0A192F]/50 rounded-xl px-4 py-2.5 text-sm outline-none transition-all font-semibold"
                                                />
                                            </div>
                                            <div>
                                                <input
                                                    type="tel"
                                                    required
                                                    maxLength={10}
                                                    placeholder="Mobile Number *"
                                                    value={form.mobile}
                                                    onChange={e => {
                                                        const val = e.target.value.replace(/\D/, '');
                                                        setForm(f => ({ ...f, mobile: val }));
                                                        if (mobileError) setMobileError('');
                                                    }}
                                                    className={`w-full bg-white/55 border ${mobileError ? 'border-red-600' : 'border-white/40 focus:border-[#0A192F] focus:bg-white'} text-[#0A192F] placeholder-[#0A192F]/50 rounded-xl px-4 py-2.5 text-sm outline-none transition-all font-semibold`}
                                                />
                                                {mobileError && <p className="text-red-600 font-bold text-xs mt-1 px-2">{mobileError}</p>}
                                            </div>
                                            <div>
                                                <input
                                                    type="email"
                                                    placeholder="Email"
                                                    value={form.email}
                                                    onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                                                    className="w-full bg-white/55 border border-white/40 focus:border-[#0A192F] focus:bg-white text-[#0A192F] placeholder-[#0A192F]/50 rounded-xl px-4 py-2.5 text-sm outline-none transition-all font-semibold"
                                                />
                                            </div>
                                            <div>
                                                <input
                                                    type="text"
                                                    placeholder="Area / PIN code"
                                                    value={form.locality}
                                                    onChange={e => setForm(f => ({ ...f, locality: e.target.value }))}
                                                    className="w-full bg-white/55 border border-white/40 focus:border-[#0A192F] focus:bg-white text-[#0A192F] placeholder-[#0A192F]/50 rounded-xl px-4 py-2.5 text-sm outline-none transition-all font-semibold"
                                                />
                                            </div>
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={form.interest}
                                                    onChange={e => setForm(f => ({ ...f, interest: e.target.value }))}
                                                    className="w-full bg-white/55 border border-white/40 focus:border-[#0A192F] focus:bg-white text-[#0A192F] rounded-xl px-4 py-2.5 text-sm outline-none transition-all appearance-none font-semibold"
                                                >
                                                    {INTEREST_OPTIONS.map(opt => (
                                                        <option key={opt} value={opt} className="bg-white text-[#0A192F]">
                                                            {opt}
                                                        </option>
                                                    ))}
                                                </select>
                                                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-60 text-[#0A192F]">
                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                                </div>
                                            </div>
                                            {formError && (
                                                <p className="text-red-700 bg-white/70 border border-red-500/30 rounded-xl px-3.5 py-2 text-xs font-bold">
                                                    {formError}
                                                </p>
                                            )}
                                            <button
                                                type="submit"
                                                disabled={!form.name.trim() || !form.mobile || loading}
                                                suppressHydrationWarning
                                                className="w-full mt-2 py-3 rounded-xl bg-[#0A192F] hover:bg-black text-white font-black text-xs uppercase tracking-widest transition-all disabled:opacity-40 disabled:grayscale flex items-center justify-center gap-2 group shadow-[0_10px_20px_rgba(10,25,47,0.2)] hover:shadow-[0_10px_25px_rgba(10,25,47,0.3)] hover:-translate-y-0.5"
                                            >
                                                {loading ? 'Processing...' : 'Check Availability'}
                                                {!loading && <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform stroke-[2.5px]" />}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={optOutPopup}
                                                className="w-full pt-1 text-[11px] font-bold text-[#0A192F]/70 hover:text-[#0A192F] underline underline-offset-2 transition-colors cursor-pointer"
                                            >
                                                No thanks, don&apos;t show this again
                                            </button>
                                        </form>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </>
            )}
        </AnimatePresence>
    );
}
