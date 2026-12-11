"use client";

import React from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import { CheckCircle2, Zap } from "lucide-react";

export default function PlansHero() {
    return (
        <section className="relative pt-[108px] sm:pt-[132px] lg:pt-[152px] pb-14 sm:pb-20 lg:pb-24 min-h-[460px] sm:min-h-[540px] lg:min-h-[600px] flex items-center overflow-hidden bg-[#0A192F]">
            {/* Natural Daylight Family Multi-Device Background */}
            <div className="absolute inset-0 z-0">
                <Image
                    src="/images/pages/plans-hero-natural.webp"
                    alt="Tamil Nadu family enjoying high-speed Airlink fiber Wi-Fi across devices"
                    fill
                    priority
                    sizes="100vw"
                    className="object-cover object-[72%_25%] sm:object-[68%_center] lg:object-center"
                />
                {/* Mobile & Desktop WordPress Directional Navy Readability Gradients */}
                <div
                    className="md:hidden absolute inset-0 pointer-events-none"
                    style={{
                        background:
                            "linear-gradient(0deg, rgba(10, 25, 47, 0.97) 0%, rgba(10, 25, 47, 0.88) 58%, rgba(10, 25, 47, 0.42) 100%)",
                    }}
                />
                <div
                    className="hidden md:block absolute inset-0 pointer-events-none"
                    style={{
                        background:
                            "linear-gradient(90deg, rgba(10, 25, 47, 0.96) 0%, rgba(10, 25, 47, 0.88) 46%, rgba(10, 25, 47, 0.45) 72%, rgba(10, 25, 47, 0.12) 100%)",
                    }}
                />
            </div>

            <div className="container mx-auto px-5 sm:px-6 relative z-10 pt-20 sm:pt-6">
                <motion.div
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                    className="max-w-2xl text-left"
                >
                    <span className="inline-flex items-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-[#0A192F]/85 border border-[#FACC15]/60 text-[#FACC15] text-[10px] sm:text-xs font-black uppercase tracking-[0.16em] mb-4 sm:mb-6 backdrop-blur-md shadow-lg">
                        <Zap size={13} className="fill-[#FACC15] text-[#FACC15]" />
                        Home & Business Fiber Packages
                    </span>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black mb-4 sm:mb-6 tracking-tight leading-[1.06] text-white uppercase">
                        Best Broadband Plans in <br />
                        <span className="text-[#FACC15]">Dharmapuri & Chennai.</span>
                    </h1>

                    <p className="text-white/85 text-sm sm:text-lg font-medium leading-relaxed mb-6 max-w-xl">
                        Choose truly unlimited symmetric fiber internet with zero hidden charges, free dual-band Wi-Fi router installation, and bundled 4K OTT entertainment.
                    </p>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                        {["Free Router & Setup", "Truly Unlimited Data", "15+ OTT Apps"].map((item) => (
                            <span
                                key={item}
                                className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-white/90"
                            >
                                <CheckCircle2 size={15} className="text-[#FACC15] shrink-0" />
                                {item}
                            </span>
                        ))}
                    </div>
                </motion.div>
            </div>
        </section>
    );
}
