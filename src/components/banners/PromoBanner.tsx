"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Zap,
} from "lucide-react";
import type { Banner } from "@prisma/client";

interface PromoBannerProps {
  banners: Banner[];
}

const AUTO_ADVANCE_MS = 6500;

const OTT_BADGES = [
  { name: "JioHotstar", src: "/images/ott-logos/jio-hotstar-logo.webp" },
  { name: "Amazon Prime", src: "/images/ott-logos/amazon-prime-logo.webp" },
  { name: "Sun NXT", src: "/images/ott-logos/sun-nxt-logo.webp" },
  { name: "Zee5", src: "/images/ott-logos/zee5-logo.webp" },
  { name: "SonyLIV", src: "/images/ott-logos/sony-liv-logo.webp" },
];

const NON_OTT_PILLS = [
  "Zero Installation Fee",
  "Free Dual-Band Router",
  "24-Hr Activation",
];

function splitPromoHeadline(title: string): { lead: string; accent: string } {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return { lead: "", accent: words[0] || "" };
  if (words.length === 2) return { lead: words[0], accent: words[1] };
  const splitAt = Math.ceil(words.length / 2);
  return {
    lead: words.slice(0, splitAt).join(" "),
    accent: words.slice(splitAt).join(" "),
  };
}

function isOttPromo(banner: Banner): boolean {
  const haystack = `${banner.id} ${banner.title} ${banner.subtitle || ""} ${banner.offerHighlight || ""}`.toLowerCase();
  return (
    haystack.includes("ipl") ||
    haystack.includes("ott") ||
    haystack.includes("hotstar") ||
    haystack.includes("entertainment")
  );
}

function getOfferStamp(banner: Banner): { eyebrow: string; value: string; note: string } {
  const haystack = `${banner.id} ${banner.title}`.toLowerCase();
  if (haystack.includes("ipl")) {
    return { eyebrow: "IPL Cricket Pack", value: "₹899/MO", note: "On 200 Mbps+ Fiber" };
  }
  if (haystack.includes("ott") || haystack.includes("entertainment")) {
    return { eyebrow: "Annual OTT Perks", value: "₹2,000+", note: "Value Bundled Free" };
  }
  if (haystack.includes("install") || haystack.includes("zero") || haystack.includes("router")) {
    return { eyebrow: "Switch Today", value: "₹0 SETUP", note: "+ Free Wi-Fi Router" };
  }
  return {
    eyebrow: "Limited Offer",
    value: banner.offerHighlight || "FIBER DEAL",
    note: "Dharmapuri & Chennai",
  };
}

export default function PromoBanner({ banners }: PromoBannerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [direction, setDirection] = useState(1);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const count = banners?.length || 0;
  const safeIndex = count > 0 && currentIndex < count ? currentIndex : 0;

  const goTo = useCallback(
    (target: number, explicitDir?: number) => {
      if (count <= 1) return;
      const normalized = ((target % count) + count) % count;
      setDirection(explicitDir ?? (normalized > safeIndex ? 1 : -1));
      setCurrentIndex(normalized);
    },
    [count, safeIndex]
  );

  const handleNext = useCallback(() => goTo(safeIndex + 1, 1), [goTo, safeIndex]);
  const handlePrev = useCallback(() => goTo(safeIndex - 1, -1), [goTo, safeIndex]);

  useEffect(() => {
    if (count <= 1 || isPaused) return;
    const timer = setInterval(() => {
      handleNext();
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [count, isPaused, handleNext]);

  if (!banners || banners.length === 0) return null;

  const activeBanner = banners[safeIndex];
  const bgUrl = activeBanner.imageUrl || "/images/banners/promo-ipl-cricket.webp";
  const isExternalBg = bgUrl.startsWith("http://") || bgUrl.startsWith("https://");
  const { lead, accent } = splitPromoHeadline(activeBanner.title);
  const showOttLogos = isOttPromo(activeBanner);
  const stamp = getOfferStamp(activeBanner);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || count <= 1) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) handleNext();
      else handlePrev();
    }
  };

  return (
    <section
      aria-roledescription={count > 1 ? "carousel" : undefined}
      aria-label="Promotional Offers"
      className="w-full py-6 md:py-10 bg-[#F7F8FA] relative overflow-hidden"
    >
      <div className="container mx-auto px-4 sm:px-6">
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={() => setIsPaused(false)}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          className="relative w-full min-h-[360px] sm:min-h-[390px] lg:min-h-[430px] rounded-2xl sm:rounded-3xl overflow-hidden bg-[#0A192F] border border-[#FACC15]/30 shadow-[0_24px_60px_rgba(10,25,47,0.22)] group flex flex-col justify-between"
        >
          {/* Top Yellow Brand Accent Line */}
          <div className="relative z-20 h-1 w-full bg-gradient-to-r from-[#FACC15] via-[#FDE047] to-transparent" />

          {/* Full-Bleed Photographic Background */}
          <div className="absolute inset-0 z-0">
            <AnimatePresence initial={false}>
              <motion.div
                key={activeBanner.id || safeIndex}
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ opacity: { duration: 0.55 }, scale: { duration: 5.5, ease: "easeOut" } }}
                className="absolute inset-0"
              >
                <Image
                  src={bgUrl}
                  alt={activeBanner.title}
                  fill
                  unoptimized={isExternalBg}
                  sizes="(max-width: 1280px) 100vw, 1280px"
                  className="object-cover object-right md:object-center"
                />
              </motion.div>
            </AnimatePresence>

            {/* Mobile Scrim (Bottom-up deep navy) */}
            <div
              className="md:hidden absolute inset-0 pointer-events-none"
              style={{
                background:
                  "linear-gradient(0deg, rgba(10, 25, 47, 0.98) 0%, rgba(10, 25, 47, 0.88) 55%, rgba(10, 25, 47, 0.30) 100%)",
              }}
            />

            {/* Desktop Scrim (Left-to-right rich navy fading to clear photographic right stage) */}
            <div
              className="hidden md:block absolute inset-0 pointer-events-none"
              style={{
                background:
                  "linear-gradient(90deg, rgba(10, 25, 47, 0.98) 0%, rgba(10, 25, 47, 0.92) 42%, rgba(10, 25, 47, 0.45) 68%, rgba(10, 25, 47, 0.10) 100%)",
              }}
            />
          </div>

          {/* Desktop Side Prev / Next Arrows */}
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous promotional offer"
                className="hidden lg:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 hover:bg-[#FACC15] text-white hover:text-[#0A192F] items-center justify-center backdrop-blur-md border border-white/20 opacity-0 group-hover:opacity-100 transition-all duration-300"
              >
                <ChevronLeft size={20} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next promotional offer"
                className="hidden lg:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 hover:bg-[#FACC15] text-white hover:text-[#0A192F] items-center justify-center backdrop-blur-md border border-white/20 opacity-0 group-hover:opacity-100 transition-all duration-300"
              >
                <ChevronRight size={20} strokeWidth={2.5} />
              </button>
            </>
          )}

          {/* Main Overlay Content Row */}
          <div className="relative z-10 flex-1 flex flex-col justify-end md:justify-center px-5 sm:px-8 lg:px-14 pt-20 sm:pt-12 pb-6">
            <div className="w-full flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
              {/* Left Copy Block */}
              <div className="max-w-2xl">
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={activeBanner.id || safeIndex}
                    initial={{ opacity: 0, y: 12, x: direction > 0 ? 14 : -14 }}
                    animate={{ opacity: 1, y: 0, x: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.35 }}
                  >
                    {/* Badge Row */}
                    <div className="flex flex-wrap items-center gap-2 mb-3.5 sm:mb-4">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#0A192F] text-[10px] sm:text-xs font-black uppercase tracking-[0.14em] shadow-md">
                        <Sparkles size={12} />
                        Limited Time Offer
                      </span>

                      {activeBanner.offerHighlight && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0A192F]/80 border border-[#FACC15]/50 text-[#FACC15] text-[10px] sm:text-xs font-black uppercase tracking-wider backdrop-blur-md">
                          <Zap size={12} className="fill-[#FACC15]" />
                          {activeBanner.offerHighlight}
                        </span>
                      )}
                    </div>

                    {/* Display Headline */}
                    <h2 className="text-2xl sm:text-4xl lg:text-[3.1rem] font-black uppercase leading-[1.05] tracking-tight mb-3">
                      {lead && <span className="text-white mr-2.5">{lead}</span>}
                      <span className="text-[#FACC15]">{accent}</span>
                    </h2>

                    {/* Readable Subtitle on Both Mobile & Desktop */}
                    {activeBanner.subtitle && (
                      <p className="text-white/90 text-sm sm:text-base lg:text-lg max-w-xl leading-relaxed font-medium mb-4 sm:mb-5">
                        {activeBanner.subtitle}
                      </p>
                    )}

                    {/* Context-Aware OTT Logos Strip or Feature Checkmarks */}
                    {showOttLogos ? (
                      <div className="flex flex-wrap items-center gap-2 mb-5 sm:mb-6">
                        {OTT_BADGES.map((ott) => (
                          <div
                            key={ott.name}
                            className="bg-white/95 px-2.5 py-1.5 rounded-lg shadow-sm border border-white/60 h-8 flex items-center justify-center"
                          >
                            <Image
                              src={ott.src}
                              alt={ott.name}
                              width={56}
                              height={20}
                              className="h-4 sm:h-5 w-auto object-contain"
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-5 sm:mb-6">
                        {NON_OTT_PILLS.map((pill) => (
                          <span
                            key={pill}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white text-xs font-bold backdrop-blur-sm"
                          >
                            <CheckCircle2 size={13} className="text-[#FACC15] shrink-0" />
                            {pill}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Dual CTA Row */}
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
                      <Link
                        href={activeBanner.ctaLink || "/plans"}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 bg-[#FACC15] hover:bg-white text-[#0A192F] font-black text-[11px] sm:text-sm uppercase tracking-wider px-3.5 sm:px-7 py-3 sm:py-3.5 rounded-xl shadow-[0_12px_28px_rgba(250,204,21,0.3)] transition-all duration-300 min-h-[44px]"
                      >
                        <span className="truncate">{activeBanner.ctaText || "Claim Offer"}</span>
                        <ArrowRight size={15} className="shrink-0" />
                      </Link>

                      <Link
                        href="/plans"
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white/15 hover:bg-white text-white hover:text-[#0A192F] border border-white/25 font-black text-[11px] sm:text-sm uppercase tracking-wider px-3.5 sm:px-6 py-3 sm:py-3.5 rounded-xl backdrop-blur-md transition-all duration-300 min-h-[44px]"
                      >
                        <span className="truncate">View All Plans</span>
                      </Link>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right-Side Floating Offer Stamp (Desktop lg+) */}
              <div className="hidden lg:flex flex-col items-start bg-[#0A192F]/85 backdrop-blur-xl border border-[#FACC15]/50 rounded-2xl px-6 py-4 shadow-2xl shrink-0 min-w-[210px]">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/75 mb-1">
                  {stamp.eyebrow}
                </span>
                <span className="text-2xl font-black text-[#FACC15] tracking-tight leading-none mb-1">
                  {stamp.value}
                </span>
                <span className="text-xs font-semibold text-white/85">{stamp.note}</span>
              </div>
            </div>
          </div>

          {/* Bottom Centered Carousel Controls */}
          {count > 1 && (
            <div className="relative z-20 pb-4 flex justify-center px-4">
              <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#0A192F]/80 backdrop-blur-xl border border-white/20 shadow-lg">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous promo banner"
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-[#FACC15] text-white hover:text-[#0A192F] flex items-center justify-center transition-colors"
                >
                  <ChevronLeft size={15} strokeWidth={2.5} />
                </button>

                <div className="flex items-center gap-1.5" role="tablist" aria-label="Promo offers">
                  {banners.map((item, idx) => {
                    const isActive = idx === safeIndex;
                    return (
                      <button
                        key={item.id || idx}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Show offer ${idx + 1}: ${item.title}`}
                        onClick={() => goTo(idx)}
                        className={`relative h-1.5 rounded-full overflow-hidden transition-all duration-300 ${
                          isActive ? "w-8 bg-white/25" : "w-2 bg-white/35 hover:bg-white/60"
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            key={`${safeIndex}-${isPaused ? "paused" : "playing"}`}
                            initial={{ scaleX: isPaused ? 1 : 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{
                              duration: isPaused ? 0.2 : AUTO_ADVANCE_MS / 1000,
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

                <span className="text-[10px] font-black tracking-widest text-white/85 tabular-nums px-0.5">
                  {String(safeIndex + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
                </span>

                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next promo banner"
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-[#FACC15] text-white hover:text-[#0A192F] flex items-center justify-center transition-colors"
                >
                  <ChevronRight size={15} strokeWidth={2.5} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
