"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
    ArrowRight,
    ArrowUpRight,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Play,
    Zap,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import DynamicBackground from "@/components/animations/DynamicBackground";
import BlurText from "@/components/animations/BlurText";
import Magnet from "@/components/animations/Magnet";
import { staticHeroBanners } from "@/data/banners";

export interface HeroSlide {
    id: string;
    title: string;
    subtitle?: string | null;
    offerHighlight?: string | null;
    imageUrl?: string | null;
    ctaText?: string | null;
    ctaLink?: string | null;
    bannerType?: string;
    status?: boolean;
}

interface HeroProps {
    banners?: HeroSlide[];
}

const PRIMARY_SLIDE_INTERVAL_MS = 7500;
const STANDARD_SLIDE_INTERVAL_MS = 6000;

const cycleWords = ["Homes", "Business", "Enterprises", "Gamers", "Creators"];

const WordCycle = () => {
    const [index, setIndex] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => {
            setIndex((prev) => (prev + 1) % cycleWords.length);
        }, 2400);
        return () => clearInterval(timer);
    }, []);

    return (
        <span className="relative inline-block min-w-[3ch] text-[#FACC15]">
            <AnimatePresence mode="wait">
                <motion.span
                    key={index}
                    initial={{ y: 18, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -18, opacity: 0 }}
                    transition={{ duration: 0.42, ease: "circOut" }}
                    className="inline-block"
                >
                    {cycleWords[index]}
                </motion.span>
            </AnimatePresence>
        </span>
    );
};

function splitHeadline(rawTitle: string): { lead: string; accent: string } {
    const words = rawTitle.trim().split(/\s+/).filter(Boolean);
    if (words.length <= 1) {
        return { lead: "", accent: words[0] || "" };
    }
    if (words.length <= 3) {
        return {
            lead: words.slice(0, -1).join(" "),
            accent: words[words.length - 1],
        };
    }
    if (words.length === 4 && words[3].length >= 12) {
        return {
            lead: words.slice(0, 3).join(" "),
            accent: words[3],
        };
    }
    const splitIndex = Math.ceil(words.length / 2);
    return {
        lead: words.slice(0, splitIndex).join(" "),
        accent: words.slice(splitIndex).join(" "),
    };
}

function getSlideBullets(slide: HeroSlide): string[] {
    const img = slide.imageUrl || "";
    if (slide.id === "ott-smart-tv" || img.includes("ott-smart-tv")) {
        return ["20+ Premium OTT Apps", "4K Dolby Vision Ready", "Zero Buffering"];
    }
    if (slide.id === "router-setup" || img.includes("router-setup")) {
        return ["Free Wi-Fi Router", "₹0 Installation Fee", "24-Hr Quick Activation"];
    }
    if (slide.id === "family-wifi" || img.includes("family-wifi")) {
        return ["Truly Unlimited Data", "Whole-Home Wi-Fi", "15+ Devices At Once"];
    }
    return ["Symmetric Fiber Speeds", "99.9% Network Uptime", "24/7 Local Support"];
}

export default function Hero({ banners }: HeroProps) {
    const slides = banners && banners.length > 0 ? banners : staticHeroBanners;
    const [currentIndex, setCurrentIndex] = useState(0);
    const [direction, setDirection] = useState(1);
    const [isPaused, setIsPaused] = useState(false);
    const prefersReducedMotion = useReducedMotion();
    const touchStartRef = useRef<{ x: number; y: number } | null>(null);

    const safeIndex = currentIndex >= slides.length ? 0 : currentIndex;
    const activeSlide = slides[safeIndex];
    const nextSlide = slides[(safeIndex + 1) % slides.length];

    const isPrimaryHero =
        activeSlide.id === "hero-primary" ||
        (safeIndex === 0 && activeSlide.imageUrl === "/images/home_hero_new.webp");

    const isOttSlide =
        activeSlide.id === "ott-smart-tv" || (activeSlide.imageUrl || "").includes("ott-smart-tv");

    const activeIntervalMs = isPrimaryHero ? PRIMARY_SLIDE_INTERVAL_MS : STANDARD_SLIDE_INTERVAL_MS;

    const goToSlide = useCallback(
        (targetIndex: number, explicitDir?: number) => {
            if (slides.length <= 1) return;
            const normalized = ((targetIndex % slides.length) + slides.length) % slides.length;
            setDirection(explicitDir ?? (normalized > safeIndex ? 1 : -1));
            setCurrentIndex(normalized);
        },
        [slides.length, safeIndex]
    );

    const handleNext = useCallback(() => {
        goToSlide(safeIndex + 1, 1);
    }, [goToSlide, safeIndex]);

    const handlePrev = useCallback(() => {
        goToSlide(safeIndex - 1, -1);
    }, [goToSlide, safeIndex]);

    useEffect(() => {
        if (slides.length <= 1 || isPaused) return;
        const timer = setInterval(() => {
            handleNext();
        }, activeIntervalMs);
        return () => clearInterval(timer);
    }, [slides.length, isPaused, handleNext, activeIntervalMs]);

    useEffect(() => {
        if (slides.length <= 1) return;
        const onKeyDown = (e: KeyboardEvent) => {
            const tag = (e.target as HTMLElement | null)?.tagName;
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
            if (e.key === "ArrowRight") handleNext();
            if (e.key === "ArrowLeft") handlePrev();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [slides.length, handleNext, handlePrev]);

    const onTouchStart = (e: React.TouchEvent) => {
        const t = e.touches[0];
        touchStartRef.current = { x: t.clientX, y: t.clientY };
    };

    const onTouchEnd = (e: React.TouchEvent) => {
        if (!touchStartRef.current || slides.length <= 1) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - touchStartRef.current.x;
        const dy = t.clientY - touchStartRef.current.y;
        touchStartRef.current = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0) handleNext();
            else handlePrev();
        }
    };

    const bgImage = activeSlide.imageUrl || "/images/home_hero_new.webp";
    const isExternalBg = bgImage.startsWith("http://") || bgImage.startsWith("https://");
    const nextBgImage = nextSlide?.imageUrl || "";
    const isExternalNext = nextBgImage.startsWith("http://") || nextBgImage.startsWith("https://");

    const { lead, accent } = splitHeadline(activeSlide.title);
    const primaryCtaText = activeSlide.ctaText || "Check Availability";
    const primaryCtaLink = activeSlide.ctaLink || "/coverage";
    const secondaryCta =
        primaryCtaLink === "/plans"
            ? { label: "Check Coverage", href: "/coverage" }
            : { label: "View Plans", href: "/plans" };

    const bullets = getSlideBullets(activeSlide);

    const bgVariants = {
        enter: {
            opacity: 0,
            scale: prefersReducedMotion ? 1 : 1.05,
        },
        center: {
            opacity: 1,
            scale: 1,
            transition: {
                opacity: { duration: 0.75, ease: "easeInOut" as const },
                scale: { duration: 6.2, ease: "easeOut" as const },
            },
        },
        exit: {
            opacity: 0,
            transition: {
                opacity: { duration: 0.65, ease: "easeInOut" as const },
            },
        },
    };

    const contentVariants = {
        enter: (dir: number) => ({
            opacity: 0,
            y: prefersReducedMotion ? 0 : 22,
            x: prefersReducedMotion ? 0 : dir > 0 ? 20 : -20,
        }),
        center: {
            opacity: 1,
            y: 0,
            x: 0,
            transition: {
                duration: 0.5,
                ease: "easeOut" as const,
            },
        },
        exit: (dir: number) => ({
            opacity: 0,
            y: prefersReducedMotion ? 0 : -14,
            x: prefersReducedMotion ? 0 : dir > 0 ? -20 : 20,
            transition: { duration: 0.28, ease: "easeIn" as const },
        }),
    };

    return (
        <section
            aria-roledescription="carousel"
            aria-label="Airlink Broadband Featured Highlights"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocusCapture={() => setIsPaused(true)}
            onBlurCapture={() => setIsPaused(false)}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            className={`relative w-full max-w-full min-h-[540px] sm:min-h-[600px] md:min-h-[660px] lg:min-h-[750px] flex flex-col justify-between pt-[108px] sm:pt-[118px] lg:pt-[132px] pb-6 md:pb-8 overflow-hidden group ${
                isPrimaryHero ? "bg-black" : "bg-[#0A192F]"
            }`}
        >
            {/* ── Full-Bleed WordPress Banner Slider Background ── */}
            <div className="absolute inset-0 z-0">
                <AnimatePresence initial={false}>
                    <motion.div
                        key={activeSlide.id || safeIndex}
                        variants={bgVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        className={`absolute inset-0 ${
                            isPrimaryHero ? "opacity-70 mix-blend-luminosity brightness-90" : ""
                        }`}
                    >
                        <Image
                            src={bgImage}
                            alt={
                                isPrimaryHero
                                    ? "High-speed fiber internet infrastructure showcasing modern connectivity for homes and businesses"
                                    : activeSlide.title
                            }
                            fill
                            priority={safeIndex === 0}
                            unoptimized={isExternalBg}
                            sizes="100vw"
                            className="object-cover object-[72%_25%] sm:object-[66%_center] lg:object-center"
                        />
                    </motion.div>
                </AnimatePresence>

                {/* Preload next slide image silently */}
                {slides.length > 1 && nextBgImage && nextBgImage !== bgImage && (
                    <div className="sr-only pointer-events-none opacity-0" aria-hidden="true">
                        <Image
                            src={nextBgImage}
                            alt=""
                            width={1600}
                            height={1000}
                            unoptimized={isExternalNext}
                        />
                    </div>
                )}

                {/* WordPress ISP Directional Navy Scrim — Bright photo on right/top, crisp contrast behind copy */}
                {isPrimaryHero ? (
                    <>
                        <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/35 to-black/85 pointer-events-none" />
                        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-transparent to-transparent opacity-45 pointer-events-none" />
                        <DynamicBackground layers={["grid", "particles", "beams"]} opacity={0.38} />
                        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#FACC15]/10 blur-[140px] rounded-full pointer-events-none" />
                    </>
                ) : (
                    <>
                        {/* Mobile gradient: clear natural image on top, rich dark navy base behind mobile copy */}
                        <div
                            className="md:hidden absolute inset-0 pointer-events-none"
                            style={{
                                background:
                                    "linear-gradient(0deg, rgba(10, 25, 47, 0.97) 0%, rgba(10, 25, 47, 0.88) 58%, rgba(10, 25, 47, 0.42) 100%)",
                            }}
                        />
                        {/* Desktop WordPress HeroBanner directional gradient: rich dark navy left -> crisp natural photo right */}
                        <div
                            className="hidden md:block absolute inset-0 pointer-events-none"
                            style={{
                                background:
                                    "linear-gradient(90deg, rgba(10, 25, 47, 0.96) 0%, rgba(10, 25, 47, 0.88) 44%, rgba(10, 25, 47, 0.48) 70%, rgba(10, 25, 47, 0.12) 100%)",
                            }}
                        />
                        <div
                            className="hidden md:block absolute inset-0 pointer-events-none"
                            style={{
                                background:
                                    "linear-gradient(0deg, rgba(10, 25, 47, 0.65) 0%, rgba(10, 25, 47, 0) 45%, rgba(10, 25, 47, 0.25) 100%)",
                            }}
                        />
                    </>
                )}
            </div>

            {/* ── Desktop Edge Prev / Next Arrows (xl+ with wide container clearance) ── */}
            {slides.length > 1 && (
                <>
                    <button
                        type="button"
                        onClick={handlePrev}
                        aria-label="Previous hero slide"
                        className="hidden xl:flex absolute left-5 top-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-full bg-black/30 hover:bg-[#FACC15] text-white hover:text-[#0A192F] items-center justify-center backdrop-blur-md border border-white/20 opacity-0 group-hover:opacity-100 transition-all duration-300"
                    >
                        <ChevronLeft size={24} strokeWidth={2.5} />
                    </button>
                    <button
                        type="button"
                        onClick={handleNext}
                        aria-label="Next hero slide"
                        className="hidden xl:flex absolute right-5 top-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-full bg-black/30 hover:bg-[#FACC15] text-white hover:text-[#0A192F] items-center justify-center backdrop-blur-md border border-white/20 opacity-0 group-hover:opacity-100 transition-all duration-300"
                    >
                        <ChevronRight size={24} strokeWidth={2.5} />
                    </button>
                </>
            )}

            {/* ── Main Hero Content ── */}
            <div className="container mx-auto px-4 sm:px-8 xl:px-20 relative z-10 flex-1 flex items-end md:items-center pt-16 sm:pt-16 md:py-6">
                <div className="w-full flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
                    <div className="max-w-3xl w-full">
                        <AnimatePresence mode="wait" custom={direction}>
                            <motion.div
                                key={activeSlide.id || safeIndex}
                                custom={direction}
                                variants={contentVariants}
                                initial="enter"
                                animate="center"
                                exit="exit"
                                className="text-left"
                            >
                                {isPrimaryHero ? (
                                    <>
                                        {/* Original Primary Hero Signature Headline */}
                                        <div className="mb-4 sm:mb-6">
                                            <BlurText
                                                text="FUTURE-READY"
                                                delay={130}
                                                animateBy="character"
                                                className="font-black text-white tracking-tighter leading-[0.95] uppercase text-base sm:text-xl md:text-2xl mb-1"
                                            />
                                            <h1 className="font-black tracking-tighter leading-[0.98] uppercase flex items-center flex-wrap text-[2.05rem] sm:text-6xl md:text-7xl lg:text-[5.5rem] xl:text-[6.4rem]">
                                                <span className="text-white/80 mr-2 sm:mr-4">Fiber for</span>
                                                <WordCycle />
                                            </h1>
                                        </div>

                                        <p className="text-white/75 text-sm sm:text-lg md:text-2xl font-medium max-w-2xl mb-6 sm:mb-9 leading-relaxed">
                                            Experience lightning-fast fiber internet with reliable connectivity.{" "}
                                            <br className="hidden md:block" />
                                            Delivering high-speed broadband across Tamil Nadu with consistent performance.
                                        </p>

                                        <div className="grid grid-cols-2 sm:flex sm:flex-row gap-2.5 sm:gap-5 items-center">
                                            <Magnet padding={24} magnetStrength={0.25} wrapperClassName="w-full sm:w-auto">
                                                <Link
                                                    href="/coverage"
                                                    className="group/cta w-full sm:w-auto bg-[#FACC15] text-[#0A192F] font-black py-3.5 px-3 sm:py-4 sm:px-9 md:py-5 md:px-11 rounded-xl sm:rounded-2xl text-[11px] sm:text-sm md:text-base uppercase tracking-wider sm:tracking-widest hover:bg-white transition-all duration-300 shadow-[0_14px_34px_rgba(250,204,21,0.35)] flex items-center justify-center gap-2 relative overflow-hidden min-h-[46px]"
                                                >
                                                    <span className="relative z-10 flex items-center gap-2 truncate">
                                                        Check Availability
                                                        <ArrowRight
                                                            size={18}
                                                            className="hidden sm:inline-block group-hover/cta:translate-x-1 transition-transform"
                                                        />
                                                    </span>
                                                </Link>
                                            </Magnet>

                                            <Link
                                                href="/plans"
                                                className="w-full sm:w-auto border border-white/25 text-white font-black py-3.5 px-3 sm:py-4 sm:px-9 md:py-5 md:px-11 rounded-xl sm:rounded-2xl text-[11px] sm:text-sm md:text-base uppercase tracking-wider sm:tracking-widest hover:bg-white hover:text-[#0A192F] transition-all duration-300 flex items-center justify-center gap-2 bg-white/10 backdrop-blur-md min-h-[46px]"
                                            >
                                                <span className="truncate">Explore Plans</span>
                                                <Play size={15} className="fill-current hidden sm:inline-block" />
                                            </Link>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        {/* WordPress ISP Bright-Yellow Offer Pill */}
                                        {activeSlide.offerHighlight && (
                                            <div className="mb-3.5 sm:mb-5">
                                                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-[#0A192F]/85 border border-[#FACC15]/60 text-[#FACC15] text-[10px] sm:text-xs font-black uppercase tracking-[0.14em] backdrop-blur-md shadow-lg">
                                                    <Zap size={13} className="fill-[#FACC15] text-[#FACC15] shrink-0" />
                                                    {activeSlide.offerHighlight}
                                                </span>
                                            </div>
                                        )}

                                        {/* WordPress ISP White + Pure Bright Yellow Headline */}
                                        <h1 className="font-black uppercase tracking-tight leading-[1.05] text-[2rem] sm:text-5xl md:text-6xl lg:text-[4.15rem] xl:text-[4.55rem] mb-3.5 sm:mb-5">
                                            {lead && (
                                                <span className="block text-white drop-shadow-[0_2px_14px_rgba(0,0,0,0.55)]">
                                                    {lead}
                                                </span>
                                            )}
                                            <span className="block text-[#FACC15] drop-shadow-[0_2px_18px_rgba(0,0,0,0.45)]">
                                                {accent}
                                            </span>
                                        </h1>

                                        {/* Subtitle */}
                                        {activeSlide.subtitle && (
                                            <p className="text-white/95 text-sm sm:text-base md:text-xl font-medium max-w-xl mb-5 sm:mb-7 leading-relaxed drop-shadow-[0_1px_8px_rgba(0,0,0,0.45)]">
                                                {activeSlide.subtitle}
                                            </p>
                                        )}

                                        {/* WordPress ISP Feature Checkmarks Strip */}
                                        <div className="hidden sm:flex flex-wrap items-center gap-x-6 gap-y-2 mb-7">
                                            {bullets.map((item) => (
                                                <span
                                                    key={item}
                                                    className="inline-flex items-center gap-2 text-xs md:text-sm font-bold text-white/90"
                                                >
                                                    <CheckCircle2 size={16} className="text-[#FACC15] shrink-0" />
                                                    {item}
                                                </span>
                                            ))}
                                        </div>

                                        {/* WordPress ISP Rounded XL CTA Buttons (Side-by-Side on Mobile) */}
                                        <div className="grid grid-cols-2 sm:flex sm:flex-row gap-3 sm:gap-4 items-center">
                                            <Link
                                                href={primaryCtaLink}
                                                className="w-full sm:w-auto bg-[#FACC15] text-[#0A192F] py-3.5 px-4 sm:py-4 sm:px-9 rounded-xl font-black text-xs sm:text-sm uppercase tracking-wider sm:tracking-widest hover:bg-white transition-all transform sm:hover:-translate-y-0.5 shadow-[0_12px_30px_rgba(250,204,21,0.35)] flex items-center justify-center gap-2"
                                            >
                                                <span className="truncate">{primaryCtaText}</span>
                                                <ArrowUpRight size={17} className="shrink-0 hidden sm:inline-block" />
                                            </Link>

                                            <Link
                                                href={secondaryCta.href}
                                                className="w-full sm:w-auto bg-white/10 backdrop-blur-md border border-white/25 text-white py-3.5 px-4 sm:py-4 sm:px-9 rounded-xl font-black text-xs sm:text-sm uppercase tracking-wider sm:tracking-widest hover:bg-white hover:text-[#0A192F] transition-all flex items-center justify-center gap-2"
                                            >
                                                <span className="truncate">{secondaryCta.label}</span>
                                            </Link>
                                        </div>
                                    </>
                                )}
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    {/* Floating 4K Smart OTT Box Hardware Card on OTT Slide (Desktop) */}
                    {isOttSlide && (
                        <motion.div
                            initial={{ opacity: 0, y: 18 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.45, delay: 0.15 }}
                            className="hidden lg:flex items-center gap-4 bg-white/95 backdrop-blur-md px-5 py-3.5 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.35)] border border-white/60 shrink-0 mb-2"
                        >
                            <div className="w-24 h-16 relative shrink-0 bg-white rounded-xl overflow-hidden">
                                <Image
                                    src="/images/hero/hero-ott-box.webp"
                                    alt="4K Smart OTT Set-Top Box and Voice Remote"
                                    fill
                                    sizes="96px"
                                    className="object-contain mix-blend-multiply"
                                />
                            </div>
                            <div>
                                <span className="inline-block px-2 py-0.5 rounded-md bg-[#0A192F] text-[#FACC15] text-[10px] font-black uppercase tracking-wider mb-1">
                                    Smart Box Ready
                                </span>
                                <p className="text-sm font-black text-[#0A192F] leading-tight">
                                    4K OTT Set-Top Box
                                </p>
                                <p className="text-xs font-semibold text-[#0A192F]/65">
                                    Voice Remote & Live TV Hub
                                </p>
                            </div>
                        </motion.div>
                    )}
                </div>
            </div>

            {/* ── Centered WordPress Slider Pagination Dock ── */}
            {slides.length > 1 && (
                <div className="container mx-auto px-5 pt-5 relative z-20 flex justify-center">
                    <div className="inline-flex items-center gap-2.5 sm:gap-3.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full bg-[#0A192F]/75 backdrop-blur-xl border border-white/15 shadow-xl">
                        <button
                            type="button"
                            onClick={handlePrev}
                            aria-label="Previous hero slide"
                            className="w-8 h-8 rounded-full bg-white/10 hover:bg-[#FACC15] text-white hover:text-[#0A192F] flex items-center justify-center transition-all duration-300"
                        >
                            <ChevronLeft size={16} strokeWidth={2.5} />
                        </button>

                        <div className="flex items-center gap-2 px-1" role="tablist" aria-label="Hero slides">
                            {slides.map((slide, idx) => {
                                const isActive = idx === safeIndex;
                                return (
                                    <button
                                        key={slide.id || idx}
                                        type="button"
                                        role="tab"
                                        aria-selected={isActive}
                                        aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                                        onClick={() => goToSlide(idx)}
                                        className={`relative h-1.5 sm:h-2 rounded-full overflow-hidden transition-all duration-500 ${
                                            isActive
                                                ? "w-9 sm:w-12 bg-white/25"
                                                : "w-2 sm:w-2.5 bg-white/35 hover:bg-white/65"
                                        }`}
                                    >
                                        {isActive && (
                                            <motion.span
                                                key={`${safeIndex}-${isPaused ? "paused" : "playing"}`}
                                                initial={{ scaleX: isPaused ? 1 : 0 }}
                                                animate={{ scaleX: 1 }}
                                                transition={{
                                                    duration: isPaused ? 0.2 : activeIntervalMs / 1000,
                                                    ease: "linear",
                                                }}
                                                style={{ transformOrigin: "left" }}
                                                className="absolute inset-0 bg-[#FACC15] rounded-full"
                                            />
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        <span className="text-[10px] sm:text-xs font-black tracking-[0.16em] text-white/80 tabular-nums px-0.5">
                            {String(safeIndex + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
                        </span>

                        <button
                            type="button"
                            onClick={handleNext}
                            aria-label="Next hero slide"
                            className="w-8 h-8 rounded-full bg-white/10 hover:bg-[#FACC15] text-white hover:text-[#0A192F] flex items-center justify-center transition-all duration-300"
                        >
                            <ChevronRight size={16} strokeWidth={2.5} />
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}
