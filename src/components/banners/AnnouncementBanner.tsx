"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { Zap, X } from "lucide-react";
import type { Banner } from "@prisma/client";

interface AnnouncementBannerProps {
    banner: Banner;
    onClose?: () => void;
}

export default function AnnouncementBanner({ banner, onClose }: AnnouncementBannerProps) {
    const [isVisible, setIsVisible] = React.useState(true);

    if (!banner || !isVisible) return null;

    const handleClose = () => {
        setIsVisible(false);
        if (onClose) onClose();
    };

    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="w-full bg-[#FACC15] text-[#0A192F] relative z-[110] overflow-hidden"
                >
                    <div className="container mx-auto px-3 sm:px-6 relative min-h-[40px] py-1.5 md:py-0 md:h-12 flex items-center justify-between gap-2">
                        {/* Scroll Container for Mobile / Centered for Desktop */}
                        <div className="flex-1 min-w-0 flex items-center justify-center overflow-hidden">
                            <motion.div
                                initial={{ x: "40%" }}
                                animate={{ x: 0 }}
                                transition={{ type: "spring", stiffness: 60, damping: 20 }}
                                className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] md:text-[13px] font-black tracking-wider md:tracking-widest uppercase truncate"
                            >
                                <Zap size={13} className="fill-[#0A192F] animate-pulse shrink-0" />

                                {banner.ctaLink ? (
                                    <Link href={banner.ctaLink} className="hover:underline hover:text-white transition-colors duration-300 truncate">
                                        <span className="opacity-95">{banner.title}</span>
                                        {banner.subtitle && <span className="hidden md:inline-block ml-2 opacity-75 font-bold"> - {banner.subtitle}</span>}
                                    </Link>
                                ) : (
                                    <span className="truncate">
                                        <span className="opacity-95">{banner.title}</span>
                                        {banner.subtitle && <span className="hidden md:inline-block ml-2 opacity-75 font-bold"> - {banner.subtitle}</span>}
                                    </span>
                                )}
                            </motion.div>
                        </div>

                        {/* Close Button */}
                        <button
                            type="button"
                            onClick={handleClose}
                            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-black/10 transition-colors shrink-0"
                            aria-label="Close announcement"
                            suppressHydrationWarning
                        >
                            <X size={16} />
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
