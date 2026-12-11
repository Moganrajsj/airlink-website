"use client";

import React, { useState } from 'react';
import { motion, Variants } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';
import { DarkHeroBg, LightSectionBg, NavySectionBg, MeshBg, LightHeroBg, GraySectionBg, LightMeshBg } from '@/components/ui/AnimatedBackground';
import {
    ShieldCheck,
    Globe,
    Server,
    Cpu,
    Lock,
    Zap,
    Layers,
    ChevronRight,
    Database,
    Network,
    Award,
    ArrowRight,
    Building2
} from 'lucide-react';

const partnersData = [
    { name: "HPE Aruba", category: "Networking", logo: "/images/partners/hpe-aruba-networking.png" },
    { name: "Ubiquiti", category: "Wireless & Routing", logo: "/images/partners/u.png" },
    { name: "Cisco", category: "Core Networking", logo: "/images/partners/cisco.png" },
    { name: "Equinix", category: "Data Center & Colocation", logo: "/images/partners/equinix.png" },
    { name: "ST Telemedia", category: "Data Center & Colocation", logo: "/images/partners/st-telemedia.png" },
    { name: "Broadcom", category: "Semiconductor", logo: "/images/partners/broadcom.png" },
    { name: "Zscaler", category: "Cloud Security", logo: "/images/partners/zsaler.png" },
    { name: "Microsoft 365", category: "Enterprise Software", logo: "/images/partners/microsoft-365.png" },
    { name: "Google Workspace", category: "Enterprise Software", logo: "/images/partners/google-workspace.png" },
    { name: "Observium", category: "Network Monitoring", logo: "/images/partners/observium.png" },
    { name: "Cloudstack", category: "Cloud Computing", logo: "/images/partners/cloudstack.png" },
    { name: "Dell", category: "Server Hardware", logo: "/images/partners/dell-technologies.png" },
    { name: "HPE", category: "Server Hardware", logo: "/images/partners/HPE.png" },
    { name: "D-Link", category: "Networking", logo: "/images/partners/d-link.png" },
    { name: "Fortinet", category: "Network Security", logo: "/images/partners/fortinet.png" },
    { name: "SonicWall", category: "Network Security", logo: "/images/partners/Sonicwall.png" },
    { name: "Cloud Cube", category: "Cloud Services", logo: "/images/partners/cloud-cube.png" }
];

const PartnerCard = ({ partner, index }: { partner: any, index: number }) => {
    const [imgError, setImgError] = useState(false);

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: (index % 4) * 0.1 }}
            className="bg-white rounded-2xl sm:rounded-[2rem] p-4 sm:p-8 border border-[#E5E7EB] hover:border-[#FBBF24]/40 hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 flex flex-col justify-center items-center text-center group h-40 sm:h-56 relative overflow-hidden"
        >
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#FBBF24]/5 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

            <div className="flex-1 flex items-center justify-center w-full relative z-10 mb-4">
                {!imgError && partner.logo ? (
                    <img
                        src={partner.logo}
                        alt={`${partner.name} logo`}
                        className="max-h-[80px] max-w-[80%] object-contain filter grayscale opacity-60 group-hover:grayscale-0 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
                        onError={() => setImgError(true)}
                    />
                ) : (
                    <div className="flex flex-col items-center gap-2">
                        <Building2 size={32} className="text-[#1F2933]/30 group-hover:text-[#FBBF24] transition-colors duration-300" />
                        <span className="font-extrabold text-2xl text-[#1F2933]/50 group-hover:text-[#0A192F] transition-colors duration-300">
                            {partner.name}
                        </span>
                    </div>
                )}
            </div>

            <div className="relative z-10 w-full pt-4 border-t border-gray-50 flex items-center justify-center">
                <p className="text-[10px] font-black text-[#1F2933]/50 uppercase tracking-[0.2em] group-hover:text-[#FBBF24] transition-colors duration-300 text-center">
                    {partner.category}
                </p>
            </div>
        </motion.div>
    );
};

const AboutPage = () => {
    const containerVariants: Variants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1,
                delayChildren: 0.3,
            },
        },
    };

    const itemVariants: Variants = {
        hidden: { y: 20, opacity: 0 },
        visible: {
            y: 0,
            opacity: 1,
            transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] }
        }
    };

    const services = [
        {
            icon: <Zap className="w-8 h-8" />,
            title: "Dedicated Leased Line",
            description: "High-performance symmetrical connectivity with guaranteed bandwidth and 99.9% uptime for mission-critical operations."
        },
        {
            icon: <Layers className="w-8 h-8" />,
            title: "SD-WAN & Cloud On-ramp",
            description: "Simplify branch networking and optimize application performance with secure, cloud-ready software-defined networking."
        },
        {
            icon: <Network className="w-8 h-8" />,
            title: "Enterprise Networking",
            description: "Secure point-to-point and multipoint connectivity across Tamil Nadu using resilient fiber and wireless infrastructure."
        },
        {
            icon: <ShieldCheck className="w-8 h-8" />,
            title: "Cybersecurity Protection",
            description: "Cloud-native firewalling, DDoS protection, and managed security services to safeguard your business assets."
        },
        {
            icon: <Database className="w-8 h-8" />,
            title: "Colocation & Hosting",
            description: "Mission-critical infrastructure hosting in our Tier-3 data center environment with redundant power and cooling."
        },
        {
            icon: <Cpu className="w-8 h-8" />,
            title: "IT Enablement",
            description: "Full-stack software licensing and strategic IT infra consulting to accelerate your digital transformation journey."
        },
        {
            icon: <Lock className="w-8 h-8" />,
            title: "Secure Managed Internet",
            description: "Enterprise-grade internet access with built-in security protocols and 24/7 proactive monitoring."
        }
    ];

    return (
        <div className="min-h-screen bg-white text-[#0A192F] font-inter">
            {/* 1. Hero Section */}
            <section className="relative pt-[108px] sm:pt-[136px] lg:pt-[156px] pb-16 sm:pb-24 min-h-[480px] sm:min-h-[560px] lg:min-h-[640px] flex items-center overflow-hidden bg-[#0A192F]">
                <div className="absolute inset-0 z-0">
                    <Image
                        src="/images/pages/about-hero-natural.webp"
                        alt="Sriram Broadband and Airlink engineering and customer solutions team in Tamil Nadu"
                        fill
                        priority
                        sizes="100vw"
                        className="object-cover object-[70%_25%] sm:object-[66%_center] lg:object-center"
                    />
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

                <div className="container mx-auto px-5 sm:px-6 relative z-10 pt-16 sm:pt-6 text-left">
                    <motion.div
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                        className="max-w-3xl"
                    >
                        <span className="inline-flex items-center gap-2 py-1.5 px-4 sm:py-2 sm:px-5 rounded-full bg-[#0A192F]/85 text-[#FACC15] text-[10px] sm:text-xs font-black tracking-[0.18em] uppercase mb-5 sm:mb-7 border border-[#FACC15]/60 backdrop-blur-md shadow-lg">
                            <span className="w-2 h-2 rounded-full bg-[#FACC15] animate-pulse"></span>
                            Government Licensed ISP
                        </span>
                        <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-white mb-5 sm:mb-6 tracking-tight leading-[1.04] uppercase">
                            About <span className="text-[#FACC15]">Sriram</span> <br />
                            Broadband.
                        </h1>
                        <p className="text-base sm:text-xl md:text-2xl text-white/85 max-w-2xl font-medium leading-relaxed">
                            Trusted High-Speed Fiber & Enterprise Internet Infrastructure Partner Serving Tamil Nadu for 15+ Years.
                        </p>
                    </motion.div>
                </div>
            </section>

            {/* 2. Company Introduction */}
            <section className="py-16 md:py-28 bg-white relative overflow-hidden">
                <LightSectionBg variant="dots" />
                <div className="container mx-auto px-5 sm:px-6 relative z-10">
                    <div className="flex flex-col lg:flex-row gap-12 lg:gap-20 items-center">
                        <motion.div
                            initial={{ opacity: 0, x: -50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.8 }}
                            className="lg:w-1/2"
                        >
                            <div className="inline-flex items-center gap-4 mb-8">
                                <div className="w-12 h-[1px] bg-[#FBBF24]"></div>
                                <span className="text-xs font-black uppercase tracking-[0.2em] text-[#FBBF24]">Our Legacy</span>
                            </div>
                            <h2 className="text-3xl sm:text-4xl md:text-6xl font-black text-[#1F2933] mb-6 sm:mb-10 leading-[1.1] tracking-tight">
                                Engineering <span className="text-[#FBBF24]">Connectivity</span> <br />
                                with 15 Years of Excellence.
                            </h2>
                            <div className="space-y-5 sm:space-y-8 text-base sm:text-lg md:text-xl text-[#1F2933]/65 leading-relaxed font-medium">
                                <p>
                                    Sriram Broadband Services Pvt. Ltd. is a Government of India, Department of Telecommunications licensed Internet Service Provider serving Tamil Nadu. With over 15 years of proven excellence, we deliver high-performance internet and enterprise networking solutions.
                                </p>
                                <p>
                                    Whether you're powering complex business <strong className="text-[#0A192F] font-black">interactions</strong>, indulging in high-speed, lag-free <strong className="text-[#0A192F] font-black">fun</strong>, or scaling massive enterprise operations, our infrastructure ensures your digital experience is blazing fast, ultra-reliable, and always seamless.
                                </p>
                                <p>
                                    We combine enterprise-grade infrastructure with a customer-centric service approach, making Sriram Broadband a trusted long-term technology partner for both serious business operations and daily digital thrills.
                                </p>
                            </div>

                            <div className="mt-10 sm:mt-16 grid grid-cols-2 gap-6 sm:gap-12">
                                <div>
                                    <div className="text-4xl sm:text-5xl font-black text-[#FBBF24] mb-1.5 sm:mb-2 tracking-tight">15+</div>
                                    <div className="text-xs font-black text-[#1F2933]/40 uppercase tracking-widest">Years of Trust</div>
                                </div>
                                <div>
                                    <div className="text-4xl sm:text-5xl font-black text-[#FBBF24] mb-1.5 sm:mb-2 tracking-tight">99.9%</div>
                                    <div className="text-xs font-black text-[#1F2933]/40 uppercase tracking-widest">Network Uptime</div>
                                </div>
                            </div>
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            whileInView={{ opacity: 1, scale: 1 }}
                            viewport={{ once: true }}
                            className="lg:w-1/2 w-full relative"
                        >
                            <div className="relative z-10 rounded-[2rem] md:rounded-[3rem] overflow-hidden shadow-[0_30px_90px_rgba(10,25,47,0.1)] bg-[#F7F7F8] p-2 border border-[#E5E7EB]">
                                <div className="bg-[#0A192F] rounded-[1.6rem] md:rounded-[2.5rem] relative overflow-hidden aspect-[16/11] flex flex-col justify-end p-6 sm:p-10 group">
                                    <Image
                                        src="/images/pages/about-tamilnadu-natural.webp"
                                        alt="Tamil Nadu fiber-optic distribution cabinet and telecom tower network"
                                        fill
                                        sizes="(max-width: 1024px) 100vw, 50vw"
                                        className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                                    />
                                    <div
                                        className="absolute inset-0 pointer-events-none"
                                        style={{
                                            background:
                                                "linear-gradient(0deg, rgba(10, 25, 47, 0.94) 0%, rgba(10, 25, 47, 0.45) 45%, rgba(10, 25, 47, 0) 100%)",
                                        }}
                                    ></div>
                                    <div className="relative z-10 flex items-center gap-3.5 mb-2">
                                        <div className="w-12 h-12 rounded-2xl bg-[#FACC15] flex items-center justify-center shrink-0 shadow-lg">
                                            <Award className="w-6 h-6 text-[#0A192F]" />
                                        </div>
                                        <div>
                                            <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                                                Tamil Nadu&apos;s Trusted ISP
                                            </h3>
                                            <p className="text-white/80 text-xs sm:text-sm font-medium">
                                                Dedicated fiber & wireless backbone across South India
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </section >

            {/* 3. Animated Services Grid */}
            < section className="py-16 md:py-32 bg-[#F7F8FA] relative overflow-hidden" >
                <GraySectionBg />
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="text-center mb-12 md:mb-20 max-w-3xl mx-auto">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                        >
                            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-[#1F2933] mb-4 md:mb-6 tracking-tight">
                                Advanced <span className="text-[#FBBF24]">Connectivity</span> Solutions.
                            </h2>
                            <p className="text-base sm:text-lg text-[#1F2933]/55 font-medium">
                                We support businesses of all sizes with advanced connectivity and IT infrastructure services.
                            </p>
                        </motion.div>
                    </div>

                    <motion.div
                        variants={containerVariants}
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true }}
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-10"
                    >
                        {services.map((service, index) => (
                            <motion.div
                                key={index}
                                variants={itemVariants}
                                whileHover={{ y: -8, transition: { duration: 0.3 } }}
                                className="bg-white p-6 sm:p-10 rounded-3xl sm:rounded-[2rem] border border-[#E5E7EB] shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_15px_45px_rgba(250,204,21,0.14)] hover:border-[#FACC15]/40 transition-all duration-500 overflow-hidden group"
                            >
                                <div className="w-16 h-16 rounded-2xl bg-[#F7F7F8] flex items-center justify-center text-[#FBBF24] mb-8 group-hover:bg-[#FBBF24] group-hover:text-white transition-all duration-500 shadow-sm">
                                    {service.icon}
                                </div>
                                <h3 className="text-2xl font-bold text-[#1F2933] mb-4 leading-tight group-hover:text-[#FBBF24] transition-colors">
                                    {service.title}
                                </h3>
                                <p className="text-[#1F2933]/60 leading-relaxed font-medium">
                                    {service.description}
                                </p>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </section >

            {/* 4. Infrastructure Highlight (Light Refactor) */}
            < section className="py-16 md:py-32 bg-white overflow-hidden relative" >
                <LightSectionBg />
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-24">
                        <div className="lg:w-1/2">
                            <motion.div
                                initial={{ opacity: 0, x: -30 }}
                                whileInView={{ opacity: 1, x: 0 }}
                                viewport={{ once: true }}
                            >
                                <div className="inline-flex items-center gap-4 mb-6 md:mb-8">
                                    <div className="w-12 h-[1px] bg-[#FBBF24]"></div>
                                    <span className="text-xs font-black uppercase tracking-[0.2em] text-[#FBBF24]">Our Backbone</span>
                                </div>
                                <h2 className="text-3xl sm:text-4xl md:text-6xl font-black text-[#1F2933] mb-6 md:mb-10 leading-[1.1] tracking-tight">
                                    Tier-3 Data Center <br />
                                    <span className="text-[#FBBF24]">Network Ecosystem.</span>
                                </h2>
                                <p className="text-base sm:text-lg md:text-xl text-[#1F2933]/65 mb-8 md:mb-12 leading-relaxed font-medium">
                                    Our core infrastructure operates from a Tier-3 environment engineered for maximum uptime, serving as the heartbeat of your digital operations.
                                </p>

                                <ul className="space-y-6">
                                    {[
                                        "Direct connectivity to Internet Exchange Points (IXPs)",
                                        "Strategically located CDN nodes for local traffic",
                                        "Multiple upstream telecom carrier integrations",
                                        "Submarine cable system landing station backhaul"
                                    ].map((item, i) => (
                                        <motion.li
                                            key={i}
                                            initial={{ opacity: 0, x: -20 }}
                                            whileInView={{ opacity: 1, x: 0 }}
                                            viewport={{ once: true }}
                                            transition={{ delay: i * 0.1 }}
                                            className="flex items-center gap-4 text-[#1F2933]/80 font-semibold"
                                        >
                                            <div className="w-6 h-6 rounded-full bg-[#FBBF24]/10 flex items-center justify-center shrink-0">
                                                <ChevronRight className="w-4 h-4 text-[#FBBF24]" />
                                            </div>
                                            {item}
                                        </motion.li>
                                    ))}
                                </ul>
                            </motion.div>
                        </div>

                        <div className="lg:w-1/2 w-full">
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                whileInView={{ opacity: 1, scale: 1 }}
                                viewport={{ once: true }}
                                className="relative p-2 bg-[#F7F7F8] rounded-[2rem] md:rounded-[3rem] border border-[#E5E7EB]"
                            >
                                <div className="bg-white p-5 sm:p-8 rounded-[1.6rem] md:rounded-[2.6rem] shadow-[0_30px_100px_rgba(10,25,47,0.06)] relative overflow-hidden space-y-6">
                                    <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden">
                                        <Image
                                            src="/images/pages/infra-datacenter-natural.webp"
                                            alt="Tier-3 Data Center Network Ecosystem"
                                            fill
                                            sizes="(max-width: 1024px) 100vw, 45vw"
                                            className="object-cover object-center"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4 sm:gap-6 relative z-10">
                                        <div className="text-center p-5 sm:p-6 border border-[#E5E7EB] rounded-2xl bg-white group hover:border-[#FACC15] transition-all">
                                            <div className="text-2xl sm:text-3xl font-black text-[#0A192F] mb-1">Low</div>
                                            <div className="text-[11px] uppercase tracking-widest text-[#1F2933]/50 font-bold">Latency</div>
                                        </div>
                                        <div className="text-center p-5 sm:p-6 border border-[#E5E7EB] rounded-2xl bg-white group hover:border-[#FACC15] transition-all">
                                            <div className="text-2xl sm:text-3xl font-black text-[#0A192F] mb-1">High</div>
                                            <div className="text-[11px] uppercase tracking-widest text-[#1F2933]/50 font-bold">Redundancy</div>
                                        </div>
                                        <div className="text-center p-5 sm:p-6 border border-[#E5E7EB] rounded-2xl bg-white group hover:border-[#FACC15] transition-all">
                                            <div className="text-2xl sm:text-3xl font-black text-[#0A192F] mb-1">Full</div>
                                            <div className="text-[11px] uppercase tracking-widest text-[#1F2933]/50 font-bold">Scalability</div>
                                        </div>
                                        <div className="text-center p-5 sm:p-6 border border-[#E5E7EB] rounded-2xl bg-white group hover:border-[#FACC15] transition-all">
                                            <div className="text-2xl sm:text-3xl font-black text-[#0A192F] mb-1">24/7</div>
                                            <div className="text-[11px] uppercase tracking-widest text-[#1F2933]/50 font-bold">Monitoring</div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        </div>
                    </div>
                </div>
            </section >

            {/* Partners Section added per user request (Grid format) */}
            < section className="py-16 md:py-32 bg-[#F7F8FA] relative overflow-hidden text-center" >
                <GraySectionBg />
                <div className="container mx-auto px-4 sm:px-6 relative z-10">
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="mb-10 md:mb-16"
                    >
                        <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-[#1F2933] mb-4 md:mb-6 tracking-tight">
                            Technology <span className="text-[#FBBF24]">Alliance</span> Partners.
                        </h2>
                        <p className="text-base sm:text-lg text-[#1F2933]/60 max-w-2xl mx-auto font-medium leading-relaxed">
                            We collaborate with industry leaders to bring you enterprise-grade networking and security solutions.
                        </p>
                    </motion.div>

                    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-6">
                        {partnersData.map((partner, index) => (
                            <PartnerCard key={index} partner={partner} index={index} />
                        ))}
                    </div>
                </div>
            </section >

            {/* 5. Trust & Reliability Statement (Light) */}
            < section className="py-16 md:py-32 bg-[#FBBF24] relative overflow-hidden" >
                {/* <YellowAccentBg /> */}
                < div className="container mx-auto px-4 sm:px-6" >
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="border border-[#0A192F]/10 rounded-3xl md:rounded-[4rem] p-7 sm:p-14 md:p-24 text-center relative overflow-hidden bg-white/40"
                    >
                        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#0A192F]/30 to-transparent" />

                        <div className="relative z-10 max-w-4xl mx-auto">
                            <h2 className="text-3xl sm:text-5xl md:text-7xl font-black text-[#0A192F] mb-5 md:mb-10 tracking-tight leading-[1.06]">
                                Your Trusted <span className="text-[#0A192F] tracking-tighter">Technology Partner.</span>
                            </h2>
                            <p className="text-base sm:text-xl md:text-2xl text-[#0A192F]/70 max-w-3xl mx-auto mb-8 md:mb-16 font-medium leading-relaxed">
                                We combine enterprise-grade infrastructure with a customer-centric service approach, making Sriram Broadband a trusted long-term partner.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-4 sm:gap-8 justify-center items-center">
                                <Link href="/contact" className="w-full sm:w-auto px-8 sm:px-14 py-4 sm:py-6 bg-[#0A192F] text-white font-black rounded-2xl sm:rounded-3xl hover:-translate-y-1 transition-all shadow-xl text-sm sm:text-lg text-center">
                                    Get Started Today
                                </Link>
                                <Link href="/plans" className="flex items-center gap-3 text-[#0A192F]/85 font-bold text-base sm:text-lg hover:text-[#0A192F] transition-colors group py-2">
                                    View Our Packages
                                    <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6 group-hover:translate-x-1 transition-transform" />
                                </Link>
                            </div>
                        </div>
                    </motion.div>
                </div >
            </section >

            {/* Clean Bottom Edge */}
            < div className="h-px bg-gradient-to-r from-transparent via-[#0A192F]/10 to-transparent" ></div >
        </div >
    );
};

export default AboutPage;
