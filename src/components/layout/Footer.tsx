"use client";

import React from 'react';
import Link from 'next/link';
import { openCookiePreferences } from '@/lib/cookie-consent';
import Image from 'next/image';
import { Facebook, Instagram, Linkedin, Mail, Phone, MapPin, ArrowUpRight, Wifi, Share2, Youtube, Globe, X as TwitterX, MessageCircle, Send, Music2, Ghost, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { LightSectionBg } from '@/components/ui/AnimatedBackground';

interface SocialLinkItem {
    id: string;
    platform: string;
    url?: string | null;
}

const platformIcons: Record<string, LucideIcon> = {
    'Facebook': Facebook,
    'Instagram': Instagram,
    'LinkedIn': Linkedin,
    'YouTube': Youtube,
    'Pinterest': Share2,
    'Twitter': TwitterX,
    'WhatsApp': MessageCircle,
    'Telegram': Send,
    'TikTok': Music2,
    'Snapchat': Ghost,
    'Website': Globe
};

const Footer = () => {
    const year = new Date().getFullYear();
    const [socialLinks, setSocialLinks] = React.useState<SocialLinkItem[]>([]);

    React.useEffect(() => {
        fetch('/api/social')
            .then(r => r.json())
            .then(data => setSocialLinks(data || []))
            .catch(() => setSocialLinks([]));
    }, []);

    return (
        <footer className="relative bg-[#F7F8FA] text-[#0A192F] pt-16 pb-36 md:pt-28 md:pb-24 overflow-hidden border-t border-[#0A192F]/10">
            <LightSectionBg variant="particles" />

            {/* Top accent line */}
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#FACC15]/50 to-transparent" />

            {/* Background decorative rings */}
            <div className="absolute right-[-100px] top-[-100px] w-[500px] h-[500px] rounded-full border border-[#FACC15]/10 pointer-events-none" />
            <div className="absolute right-[-60px] top-[-60px] w-[350px] h-[350px] rounded-full border border-[#FACC15]/10 pointer-events-none" />

            <div className="container mx-auto px-4 sm:px-6 relative z-10">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 md:gap-14 mb-12 md:mb-20">

                    {/* Brand column */}
                    <div className="space-y-5 md:space-y-7">
                        <Link href="/" className="group inline-flex flex-col">
                            <Image
                                src="/airlink-logo.png"
                                alt="Airlink Broadband"
                                width={200}
                                height={80}
                                className="h-14 md:h-20 w-auto object-contain"
                            />
                        </Link>

                        <p className="text-[#0A192F]/60 text-sm leading-relaxed max-w-xs font-medium">
                            Sriram Broadband Services Private Limited. Delivering speed beyond your thinking with futuristic fiber infrastructure — trusted across Tamil Nadu.
                        </p>

                        {/* Social links */}
                        <div className="flex flex-wrap gap-3">
                            {socialLinks.length > 0 ? (
                                socialLinks.map((link) => {
                                    const Icon = platformIcons[link.platform] || Globe;
                                    const iconClass = "w-10 h-10 rounded-xl border border-[#0A192F]/10 flex items-center justify-center text-[#0A192F]/40 hover:border-[#FACC15]/50 hover:text-[#FACC15] transition-all duration-300 hover:-translate-y-1 bg-white";
                                    if (link.url) {
                                        return (
                                            <a
                                                key={link.id}
                                                href={link.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                title={link.platform}
                                                className={iconClass}
                                            >
                                                <Icon size={16} />
                                            </a>
                                        );
                                    }
                                    return (
                                        <span
                                            key={link.id}
                                            title={link.platform}
                                            className={iconClass}
                                        >
                                            <Icon size={16} />
                                        </span>
                                    );
                                })
                            ) : null}
                        </div>
                    </div>

                    {/* Mobile 2-column grouping for Company + Solutions */}
                    <div className="grid grid-cols-2 gap-8 md:contents">
                    {/* Company links */}
                    <div>
                        <h4 className="text-[#FACC15] font-black mb-5 md:mb-7 uppercase tracking-[0.22em] text-[10px] flex items-center gap-2">
                            <span className="w-5 md:w-6 h-px bg-[#FACC15]/60 inline-block" /> Company
                        </h4>
                        <ul className="space-y-3 md:space-y-4">
                            {[
                                { name: 'Home', href: '/' },
                                { name: 'Plans', href: '/plans' },
                                { name: 'Infrastructure', href: '/infrastructure' },
                                { name: 'Speed Test', href: '/speed-test' },
                                { name: 'Coverage Map', href: '/coverage' },
                                { name: 'Shop', href: '/shop' },
                                { name: 'About', href: '/about' },
                                { name: 'Blogs', href: '/blogs' },
                                { name: 'Careers', href: '/careers' },
                                { name: 'Contact Us', href: '/contact' },
                            ].map((link) => (
                                <li key={link.name}>
                                    <Link
                                        href={link.href}
                                        className="text-[#0A192F]/60 hover:text-[#0A192F] text-sm font-semibold transition-colors flex items-center gap-2 group py-0.5"
                                    >
                                        <span className="w-0 group-hover:w-3 h-px bg-[#FACC15] transition-all duration-300 inline-block" />
                                        {link.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Solutions */}
                    <div>
                        <h4 className="text-[#FACC15] font-black mb-5 md:mb-7 uppercase tracking-[0.22em] text-[10px] flex items-center gap-2">
                            <span className="w-5 md:w-6 h-px bg-[#FACC15]/60 inline-block" /> Solutions
                        </h4>
                        <ul className="space-y-3 md:space-y-4">
                            {['Residential Fiber', 'Business Leased Line', 'SD-WAN Solutions', 'Cloud Connectivity', 'Managed Security', 'Colocation'].map((s) => (
                                <li key={s}>
                                    <span className="text-[#0A192F]/60 hover:text-[#0A192F] text-sm font-semibold transition-colors flex items-center gap-2 group py-0.5">
                                        <span className="w-0 group-hover:w-3 h-px bg-[#FACC15] transition-all duration-300 inline-block" />
                                        {s}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    </div>

                    {/* Contact */}
                    <div>
                        <h4 className="text-[#FACC15] font-black mb-7 uppercase tracking-[0.25em] text-[10px] flex items-center gap-2">
                            <span className="w-6 h-px bg-[#FACC15]/60 inline-block" /> Get in Touch
                        </h4>
                        <ul className="space-y-5">
                            <li>
                                <a
                                    href="mailto:info@srirambroadband.com"
                                    className="flex items-start gap-3 group"
                                >
                                    <div className="w-9 h-9 rounded-xl bg-[#FACC15]/10 border border-[#FACC15]/20 flex items-center justify-center text-[#FACC15] flex-shrink-0 group-hover:bg-[#FACC15] group-hover:text-[#0A192F] transition-all duration-300">
                                        <Mail size={15} />
                                    </div>
                                    <span className="text-sm font-semibold text-[#0A192F]/60 group-hover:text-[#0A192F] transition-colors pt-1.5 break-all sm:break-normal">
                                        info@srirambroadband.com
                                    </span>
                                </a>
                            </li>
                            <li>
                                <a
                                    href="tel:+919344584000"
                                    className="flex items-start gap-3 group"
                                >
                                    <div className="w-9 h-9 rounded-xl bg-[#FACC15]/10 border border-[#FACC15]/20 flex items-center justify-center text-[#FACC15] flex-shrink-0 group-hover:bg-[#FACC15] group-hover:text-[#0A192F] transition-all duration-300">
                                        <Phone size={15} />
                                    </div>
                                    <span className="text-sm font-semibold text-[#0A192F]/55 group-hover:text-[#0A192F] transition-colors pt-1.5">
                                        +91 93445 84000 | +91 93452 17979
                                    </span>
                                </a>
                            </li>
                            <li>
                                <div className="flex items-start gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-[#FACC15]/10 border border-[#FACC15]/20 flex items-center justify-center text-[#FACC15] flex-shrink-0">
                                        <MapPin size={15} />
                                    </div>
                                    <span className="text-sm font-semibold text-[#0A192F]/55 pt-1.5 leading-relaxed">
                                        Dharmapuri &amp; Chennai<br />Tamil Nadu, India
                                    </span>
                                </div>
                            </li>
                        </ul>

                        {/* Quick CTA */}
                        <Link
                            href="/contact"
                            className="mt-8 inline-flex items-center gap-2 bg-[#FACC15] text-[#0A192F] font-black text-xs py-3 px-5 rounded-xl uppercase tracking-widest hover:-translate-y-1 transition-all duration-300"
                            style={{ boxShadow: '0 6px 20px rgba(250,204,21,0.25)' }}
                        >
                            Get Connected <ArrowUpRight size={14} />
                        </Link>
                    </div>
                </div>

                {/* Redesigned Colophon Card */}
                <div className="relative rounded-2xl bg-[#0A192F] text-white border border-[#0A192F] shadow-[0_14px_38px_rgba(10,25,47,0.12)] overflow-hidden">
                    {/* Crisp Airlink Yellow top hairline */}
                    <div className="h-[2px] w-full bg-gradient-to-r from-[#FACC15] via-[#FACC15]/70 to-transparent" />

                    <div className="px-5 py-5 sm:px-7 sm:py-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                        {/* Identity, copyright & craft credit */}
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-[#FACC15]/15 border border-[#FACC15]/30 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                                <Wifi size={17} className="text-[#FACC15]" />
                            </div>
                            <div className="min-w-0 space-y-1">
                                <p className="text-[13px] sm:text-sm font-semibold text-white leading-snug">
                                    © {year} Sriram Broadband Services Pvt. Ltd.
                                </p>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/60">
                                    <span>All rights reserved</span>
                                    <span aria-hidden="true" className="hidden sm:inline-block h-3 w-px bg-white/20" />
                                    <a
                                        href="https://mjwebdesign.in"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-white/75 hover:text-[#FACC15] transition-colors group"
                                    >
                                        <span>Crafted by</span>
                                        <span className="font-semibold text-[#FACC15] group-hover:underline underline-offset-4">
                                            MJ Web Designs
                                        </span>
                                        <ArrowUpRight size={12} className="text-[#FACC15] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                    </a>
                                </div>
                            </div>
                        </div>

                        {/* Legal navigation + interactive Cookie Settings control */}
                        <div className="pt-4 border-t border-white/10 lg:pt-0 lg:border-t-0 flex flex-wrap items-center justify-between sm:justify-start lg:justify-end gap-x-5 gap-y-3 shrink-0">
                            <nav aria-label="Legal links" className="flex items-center gap-5">
                                {[
                                    { label: 'Privacy', href: '/privacy' },
                                    { label: 'Terms', href: '/terms' },
                                    { label: 'Cookies', href: '/cookies' },
                                ].map((item) => (
                                    <Link
                                        key={item.label}
                                        href={item.href}
                                        className="text-[13px] font-medium text-white/75 hover:text-white transition-colors py-1 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] rounded"
                                    >
                                        {item.label}
                                    </Link>
                                ))}
                            </nav>

                            <button
                                type="button"
                                onClick={openCookiePreferences}
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[#FACC15] text-white hover:text-[#0A192F] border border-white/15 hover:border-[#FACC15] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
                            >
                                <SlidersHorizontal size={13} />
                                Cookie settings
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
