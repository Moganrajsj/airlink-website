"use client";

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Facebook, Twitter, Instagram, Linkedin, Mail, Phone, MapPin, ArrowUpRight, Wifi, Share2, Youtube, Globe, X as TwitterX, MessageCircle, Send, Music2, Ghost } from 'lucide-react';
import { LightSectionBg } from '@/components/ui/AnimatedBackground';

const platformIcons: Record<string, any> = {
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
    const [socialLinks, setSocialLinks] = React.useState<any[]>([]);

    React.useEffect(() => {
        fetch('/api/social')
            .then(r => r.json())
            .then(data => setSocialLinks(data || []))
            .catch(() => setSocialLinks([]));
    }, []);

    return (
        <footer className="relative bg-[#F7F8FA] text-[#0A192F] pt-16 pb-28 md:pt-28 md:pb-10 overflow-hidden border-t border-[#0A192F]/10">
            <LightSectionBg variant="particles" />

            {/* Top accent line */}
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#FBBF24]/50 to-transparent" />

            {/* Background decorative rings */}
            <div className="absolute right-[-100px] top-[-100px] w-[500px] h-[500px] rounded-full border border-[#FBBF24]/10 pointer-events-none" />
            <div className="absolute right-[-60px] top-[-60px] w-[350px] h-[350px] rounded-full border border-[#FBBF24]/10 pointer-events-none" />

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
                                    const iconClass = "w-10 h-10 rounded-xl border border-[#0A192F]/10 flex items-center justify-center text-[#0A192F]/40 hover:border-[#FBBF24]/50 hover:text-[#FBBF24] transition-all duration-300 hover:-translate-y-1 bg-white";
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
                        <h4 className="text-[#FBBF24] font-black mb-5 md:mb-7 uppercase tracking-[0.22em] text-[10px] flex items-center gap-2">
                            <span className="w-5 md:w-6 h-px bg-[#FBBF24]/60 inline-block" /> Company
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
                                        <span className="w-0 group-hover:w-3 h-px bg-[#FBBF24] transition-all duration-300 inline-block" />
                                        {link.name}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Solutions */}
                    <div>
                        <h4 className="text-[#FBBF24] font-black mb-5 md:mb-7 uppercase tracking-[0.22em] text-[10px] flex items-center gap-2">
                            <span className="w-5 md:w-6 h-px bg-[#FBBF24]/60 inline-block" /> Solutions
                        </h4>
                        <ul className="space-y-3 md:space-y-4">
                            {['Residential Fiber', 'Business Leased Line', 'SD-WAN Solutions', 'Cloud Connectivity', 'Managed Security', 'Colocation'].map((s) => (
                                <li key={s}>
                                    <span className="text-[#0A192F]/60 hover:text-[#0A192F] text-sm font-semibold transition-colors flex items-center gap-2 group py-0.5">
                                        <span className="w-0 group-hover:w-3 h-px bg-[#FBBF24] transition-all duration-300 inline-block" />
                                        {s}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    </div>

                    {/* Contact */}
                    <div>
                        <h4 className="text-[#FBBF24] font-black mb-7 uppercase tracking-[0.25em] text-[10px] flex items-center gap-2">
                            <span className="w-6 h-px bg-[#FBBF24]/60 inline-block" /> Get in Touch
                        </h4>
                        <ul className="space-y-5">
                            <li>
                                <a
                                    href="mailto:info@srirambroadband.com"
                                    className="flex items-start gap-3 group"
                                >
                                    <div className="w-9 h-9 rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/20 flex items-center justify-center text-[#FBBF24] flex-shrink-0 group-hover:bg-[#FBBF24] group-hover:text-[#0A192F] transition-all duration-300">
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
                                    <div className="w-9 h-9 rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/20 flex items-center justify-center text-[#FBBF24] flex-shrink-0 group-hover:bg-[#FBBF24] group-hover:text-[#0A192F] transition-all duration-300">
                                        <Phone size={15} />
                                    </div>
                                    <span className="text-sm font-semibold text-[#0A192F]/55 group-hover:text-[#0A192F] transition-colors pt-1.5">
                                        +91 93445 84000 | +91 93452 17979
                                    </span>
                                </a>
                            </li>
                            <li>
                                <div className="flex items-start gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/20 flex items-center justify-center text-[#FBBF24] flex-shrink-0">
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
                            className="mt-8 inline-flex items-center gap-2 bg-[#FBBF24] text-[#0A192F] font-black text-xs py-3 px-5 rounded-xl uppercase tracking-widest hover:-translate-y-1 transition-all duration-300"
                            style={{ boxShadow: '0 6px 20px rgba(251,191,36,0.25)' }}
                        >
                            Get Connected <ArrowUpRight size={14} />
                        </Link>
                    </div>
                </div>

                {/* Bottom bar */}
                <div className="pt-8 border-t border-[#0A192F]/10 flex flex-col md:flex-row justify-between items-center gap-5">
                    <div className="flex flex-col md:flex-row items-center gap-2.5 md:gap-6">
                        <div className="w-7 h-7 rounded-lg bg-[#FBBF24]/15 border border-[#FBBF24]/25 flex items-center justify-center">
                            <Wifi size={12} className="text-[#FBBF24]" />
                        </div>
                        <p className="text-[10px] font-black text-[#0A192F]/45 uppercase tracking-[0.14em] md:tracking-[0.25em] text-center md:text-left">
                            © {year} Sriram Broadband Services Pvt. Ltd. All Rights Reserved.
                        </p>
                        <a
                            href="https://mjwebdesign.in"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 md:mt-0 text-[10px] font-black text-[#B45309] md:text-[#FBBF24] uppercase tracking-[0.16em] md:tracking-[0.25em] hover:text-[#0A192F] transition-colors text-center md:text-left"
                        >
                            Crafted by MJ Web Designs
                        </a>
                    </div>
                    <div className="flex flex-wrap justify-center gap-6 sm:gap-8">
                        {[
                            { label: 'Privacy', href: '/privacy' },
                            { label: 'Terms', href: '/terms' },
                            { label: 'Cookies', href: '/cookies' },
                        ].map((item) => (
                            <Link
                                key={item.label}
                                href={item.href}
                                className="text-[11px] font-black text-[#0A192F]/45 uppercase tracking-[0.18em] hover:text-[#0A192F] transition-colors py-1">
                                {item.label}
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
