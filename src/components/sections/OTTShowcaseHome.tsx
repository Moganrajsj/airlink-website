"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, ChevronLeft, ChevronRight, MonitorPlay, Sparkles } from "lucide-react";
import {
    ALL_OTTS,
    OTT_GENRE_CARDS,
    buildPlanOttMap,
    getMinPlanForOtt,
    planIncludesOtt,
    type OttGenreCard,
    type PlanLike,
    type PlanOttEntry,
} from "@/data/ottShowcase";

interface OTTShowcaseHomeProps {
    plans?: PlanLike[];
}

const logoFor = (name: string) => ALL_OTTS.find((o) => o.name === name)?.logo;

function GenreCard({ card, minPlan, index }: { card: OttGenreCard; minPlan?: PlanOttEntry; index: number }) {
    const [imageFailed, setImageFailed] = useState(false);
    const logo = logoFor(card.ott);

    return (
        <motion.article
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.5, delay: Math.min(index, 5) * 0.06 }}
            className="group relative shrink-0 snap-start w-[62vw] max-w-[250px] sm:w-[230px] lg:w-[250px] aspect-[3/4] rounded-2xl sm:rounded-3xl overflow-hidden border border-white/10 hover:border-[#FACC15]/70 shadow-[0_18px_40px_rgba(0,0,0,0.35)] hover:shadow-[0_24px_50px_rgba(250,204,21,0.22)] transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1.5"
            style={{ background: `linear-gradient(160deg, ${card.accent} 0%, #0A192F 85%)` }}
        >
            {!imageFailed && (
                <Image
                    src={card.image}
                    alt={`${card.title} on ${card.ott}`}
                    fill
                    sizes="(max-width: 640px) 62vw, 250px"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                    onError={() => setImageFailed(true)}
                />
            )}

            {/* Readability gradient */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A192F] via-[#0A192F]/35 to-transparent" />

            {/* Top badges */}
            <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FACC15] text-[#0A192F] px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] shadow-md">
                    <MonitorPlay size={11} strokeWidth={2.75} /> Airlink OTT
                </span>
                {logo && (
                    <span className="w-9 h-9 rounded-full bg-white p-1 shadow-md ring-2 ring-white/40 overflow-hidden flex items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={logo} alt={card.ott} className="w-full h-full object-contain rounded-full" loading="lazy" />
                    </span>
                )}
            </div>

            {/* Bottom content */}
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#FACC15]/90 mb-1">
                    {card.category} · {card.ott}
                </p>
                <h3 className="text-white font-black text-lg sm:text-xl leading-tight tracking-tight mb-3">
                    {card.title}
                </h3>
                {minPlan && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 border border-white/15 backdrop-blur-sm px-2.5 py-1 text-[10px] font-bold text-white">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FACC15]" />
                        From {minPlan.speed} Mbps · ₹{minPlan.price}/mo
                    </span>
                )}
            </div>
        </motion.article>
    );
}

export default function OTTShowcaseHome({ plans }: OTTShowcaseHomeProps) {
    const prefersReducedMotion = useReducedMotion();
    const planMap = useMemo(() => buildPlanOttMap(plans), [plans]);

    const defaultSpeed = useMemo(() => {
        const popular = planMap.find((p) => p.isPopular);
        return (popular ?? planMap[Math.floor(planMap.length / 2)])?.speed ?? 0;
    }, [planMap]);

    const [selectedSpeed, setSelectedSpeed] = useState<number>(defaultSpeed);
    const selectedPlan = planMap.find((p) => p.speed === selectedSpeed) ?? planMap[0];

    const totalApps = useMemo(
        () => ALL_OTTS.filter((o) => planMap.some((p) => planIncludesOtt(p, o.name))).length,
        [planMap]
    );
    const includedCount = ALL_OTTS.filter((o) => planIncludesOtt(selectedPlan, o.name)).length;
    const startingPlan = planMap[0];

    // Carousel controls
    const trackRef = useRef<HTMLDivElement>(null);
    const [canPrev, setCanPrev] = useState(false);
    const [canNext, setCanNext] = useState(true);

    const updateArrows = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;
        setCanPrev(el.scrollLeft > 8);
        setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
    }, []);

    useEffect(() => {
        updateArrows();
        window.addEventListener("resize", updateArrows);
        return () => window.removeEventListener("resize", updateArrows);
    }, [updateArrows]);

    const scrollByCards = (dir: 1 | -1) => {
        const el = trackRef.current;
        if (!el) return;
        el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: prefersReducedMotion ? "auto" : "smooth" });
    };

    const visibleOtts = ALL_OTTS.filter((o) => planMap.some((p) => planIncludesOtt(p, o.name)));
    const headerLogos = visibleOtts.slice(0, 5);

    return (
        <section id="ott-showcase" aria-labelledby="ott-showcase-title" className="relative overflow-hidden bg-[#0A192F] py-16 md:py-28">
            {/* Ambient glows */}
            <div className="pointer-events-none absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-[#FACC15]/10 blur-[120px]" />
            <div className="pointer-events-none absolute -bottom-40 -right-24 w-[480px] h-[480px] rounded-full bg-[#FACC15]/[0.07] blur-[140px]" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FACC15]/40 to-transparent" />

            <div className="container mx-auto px-4 sm:px-6 relative z-10">
                {/* Header */}
                <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8 mb-10 md:mb-14">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="max-w-2xl"
                    >
                        <span className="inline-flex items-center gap-2 rounded-full bg-[#FACC15]/10 border border-[#FACC15]/25 text-[#FACC15] px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.25em] mb-5">
                            <Sparkles size={12} /> Power up your screen · {totalApps} OTT apps
                        </span>
                        <h2 id="ott-showcase-title" className="text-3xl sm:text-5xl md:text-6xl font-black text-white tracking-[-0.03em] leading-[1.05] mb-4">
                            Stream More with <br className="hidden sm:block" />
                            <span className="text-[#FACC15]">Airlink Fiber OTT Pack</span>
                        </h2>
                        <p className="text-[#FDE047] font-bold text-base sm:text-lg">
                            Live cricket, Tamil blockbusters &amp; fresh releases — all on one connection.
                        </p>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1 }}
                        className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-sm px-5 py-4 self-start lg:self-auto"
                    >
                        <div className="flex -space-x-3">
                            {headerLogos.map((o, i) => (
                                <span
                                    key={o.name}
                                    className="w-11 h-11 rounded-full bg-white p-1 ring-2 ring-[#0A192F] overflow-hidden flex items-center justify-center"
                                    style={{ zIndex: headerLogos.length - i }}
                                >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={o.logo} alt={o.name} className="w-full h-full object-contain rounded-full" loading="lazy" />
                                </span>
                            ))}
                        </div>
                        <div>
                            <div className="text-white font-black text-2xl leading-none">
                                {totalApps}<span className="text-[#FACC15]"> OTTs</span>
                            </div>
                            <div className="text-white/55 text-[10px] font-bold uppercase tracking-[0.18em] mt-1">Premium apps bundled</div>
                        </div>
                    </motion.div>
                </div>

                {/* Genre carousel */}
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => scrollByCards(-1)}
                        disabled={!canPrev}
                        aria-label="Previous"
                        className="hidden md:flex absolute -left-3 lg:-left-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white text-[#0A192F] items-center justify-center shadow-xl hover:bg-[#FACC15] transition-all disabled:opacity-0 disabled:pointer-events-none"
                    >
                        <ChevronLeft size={20} strokeWidth={2.75} />
                    </button>
                    <button
                        type="button"
                        onClick={() => scrollByCards(1)}
                        disabled={!canNext}
                        aria-label="Next"
                        className="hidden md:flex absolute -right-3 lg:-right-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white text-[#0A192F] items-center justify-center shadow-xl hover:bg-[#FACC15] transition-all disabled:opacity-0 disabled:pointer-events-none"
                    >
                        <ChevronRight size={20} strokeWidth={2.75} />
                    </button>

                    <div
                        ref={trackRef}
                        onScroll={updateArrows}
                        className="flex gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory scroll-px-4 sm:scroll-px-1 pb-4 -mx-4 px-4 sm:mx-0 sm:px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                        {OTT_GENRE_CARDS.map((card, i) => (
                            <GenreCard key={card.id} card={card} index={i} minPlan={getMinPlanForOtt(planMap, card.ott)} />
                        ))}
                    </div>
                </div>

                {/* Discover all OTTs + plan selector */}
                {planMap.length > 0 && (
                    <div className="mt-12 md:mt-16 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-8 md:p-10">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 mb-8">
                            <div>
                                <h3 className="text-white font-black text-xl sm:text-2xl tracking-tight">Discover all OTTs</h3>
                                <p className="text-white/55 text-sm font-medium mt-1">Pick a plan to see which apps come free with it.</p>
                            </div>
                            <div role="tablist" aria-label="Choose plan speed" className="flex flex-wrap gap-2">
                                {planMap.map((p) => {
                                    const active = p.speed === selectedPlan?.speed;
                                    return (
                                        <button
                                            key={p.speed}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            onClick={() => setSelectedSpeed(p.speed)}
                                            className={`relative rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider transition-all ${
                                                active
                                                    ? "bg-[#FACC15] text-[#0A192F] shadow-[0_8px_20px_rgba(250,204,21,0.3)]"
                                                    : "bg-white/5 text-white/70 border border-white/10 hover:border-[#FACC15]/50 hover:text-white"
                                            }`}
                                        >
                                            {p.speed} Mbps
                                            {p.isPopular && (
                                                <span className={`ml-1.5 text-[8px] ${active ? "text-[#0A192F]/70" : "text-[#FACC15]"}`}>★</span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <ul className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-7 xl:grid-cols-[repeat(13,minmax(0,1fr))] gap-x-3 gap-y-5">
                            {visibleOtts.map((o) => {
                                const included = planIncludesOtt(selectedPlan, o.name);
                                return (
                                    <li key={o.name} className="flex flex-col items-center gap-2 text-center">
                                        <span
                                            className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white p-1.5 flex items-center justify-center transition-all duration-300 ${
                                                included
                                                    ? "ring-[3px] ring-[#FACC15] shadow-[0_0_24px_rgba(250,204,21,0.35)] opacity-100"
                                                    : "opacity-30 grayscale"
                                            }`}
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={o.logo} alt={o.name} className="w-full h-full object-contain rounded-full" loading="lazy" />
                                            <AnimatePresence>
                                                {included && (
                                                    <motion.span
                                                        initial={{ scale: 0 }}
                                                        animate={{ scale: 1 }}
                                                        exit={{ scale: 0 }}
                                                        className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#FACC15] text-[#0A192F] flex items-center justify-center ring-2 ring-[#0A192F]"
                                                    >
                                                        <Check size={11} strokeWidth={4} />
                                                    </motion.span>
                                                )}
                                            </AnimatePresence>
                                        </span>
                                        <span className={`text-[10px] font-bold leading-tight transition-colors ${included ? "text-white" : "text-white/35"}`}>
                                            {o.name}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>

                        {/* CTA bar */}
                        <div className="mt-8 pt-6 border-t border-white/10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
                            <p className="text-white/70 text-sm font-medium" aria-live="polite">
                                <span className="text-white font-black">{selectedPlan?.speed} Mbps</span> at{" "}
                                <span className="text-[#FACC15] font-black">₹{selectedPlan?.price}/mo</span> includes{" "}
                                <span className="text-white font-black">{includedCount} OTT apps</span>
                                {startingPlan && (
                                    <span className="block text-white/45 text-xs mt-1">
                                        OTT plans start at ₹{startingPlan.price}/mo · Free installation &amp; router
                                    </span>
                                )}
                            </p>
                            <div className="flex flex-col sm:flex-row gap-3">
                                <Link
                                    href="/contact"
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] text-[#0A192F] px-6 py-3 text-xs font-black uppercase tracking-widest hover:bg-[#FDE047] transition-colors shadow-[0_10px_24px_rgba(250,204,21,0.25)]"
                                >
                                    Book Free Installation <ArrowRight size={14} strokeWidth={3} />
                                </Link>
                                <Link
                                    href="/plans"
                                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 text-white px-6 py-3 text-xs font-black uppercase tracking-widest hover:border-[#FACC15] hover:text-[#FACC15] transition-colors"
                                >
                                    View OTT Plans
                                </Link>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
