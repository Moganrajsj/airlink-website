"use client";
import React from 'react';
import { motion } from 'framer-motion';
import { Award, ShieldCheck, Server, Network, Shield, Headphones, MonitorDot, Link2 } from 'lucide-react';
import DynamicBackground from '@/components/animations/DynamicBackground';

const features = [
    {
        icon: <img src="https://upload.wikimedia.org/wikipedia/commons/5/55/Emblem_of_India.svg" alt="India Emblem" style={{ width: '40px', height: '40px', objectFit: 'contain' }} />,
        title: "Govt of India Licensed ISP",
        description: "Department of Telecom licensed Internet Service Provider for Tamil Nadu offering trusted and regulatory compliant connectivity."
    },
    {
        icon: <ShieldCheck className="text-[#0A192F] group-hover:text-[#0A192F]" size={32} />,
        title: "15+ Years Experience",
        description: "Over a decade and a half of proven expertise in delivering high-speed internet to enterprise and residential users."
    },
    {
        icon: <Server className="text-[#0A192F] group-hover:text-[#0A192F]" size={32} />,
        title: "Tier 3 Data Center",
        description: "Strategically located Point of Presence (POP) in world-class Tier 3 Data Centers ensuring 99.98% reliability."
    },
    {
        icon: <Network className="text-[#0A192F] group-hover:text-[#0A192F]" size={32} />,
        title: "Direct IXP & CDN",
        description: "Direct peering with major Internet Exchanges and global Content Delivery Networks for ultra-low latency."
    },
    {
        icon: <Link2 className="text-[#0A192F] group-hover:text-[#0A192F]" size={32} />,
        title: "Submarine Cable Access",
        description: "Direct connectivity to submarine cable landing stations ensuring unmatched international bandwidth capabilities."
    },
    {
        icon: <Shield className="text-[#0A192F] group-hover:text-[#0A192F]" size={32} />,
        title: "Redundant Core Network",
        description: "Fully redundant fiber optic core network architecture to prevent single points of failure."
    },
    {
        icon: <Headphones className="text-[#0A192F] group-hover:text-[#0A192F]" size={32} />,
        title: "24/7 NOC Monitoring",
        description: "Proactive, round-the-clock Network Operations Center (NOC) monitoring all circuits 24/7/365."
    },
    {
        icon: <MonitorDot className="text-[#0A192F] group-hover:text-[#0A192F]" size={32} />,
        title: "Symmetrical Speeds",
        description: "Equal upload and download speeds, crucial for video conferencing, cloud access, and large file transfers."
    }
];

const Features = () => {
    return (
        <section className="py-14 md:py-32 bg-white relative overflow-hidden" id="features">
            {/* ── Layered Premium Background ── */}
            <DynamicBackground layers={["circuit", "particles"]} opacity={0.6} />
            <div className="container mx-auto px-4 sm:px-6">
                <div className="text-center mb-10 md:mb-20">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="inline-block bg-[#FACC15]/10 text-[#0A192F] uppercase text-[10px] font-black tracking-[0.25em] sm:tracking-[0.3em] py-2 px-5 sm:px-6 rounded-full mb-4 md:mb-6 border border-[#FACC15]/20"
                    >
                        Why Choose Us
                    </motion.div>
                    <motion.h2
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="text-3xl sm:text-5xl md:text-7xl font-black text-[#0A192F] mb-4 md:mb-6 tracking-tighter uppercase leading-[1.05]"
                    >
                        Enterprise-Grade Infrastructure <br className="hidden md:block" />
                        <span className="text-[#FACC15]">Delivered to You.</span>
                    </motion.h2>
                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.2 }}
                        className="text-[#0A192F]/55 max-w-3xl mx-auto text-sm sm:text-lg md:text-xl font-medium"
                    >
                        We don't just provide internet; we power your digital life with next-gen fiber technology, direct CDN peering, and highly redundant systems.
                    </motion.p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 md:gap-8">
                    {features.map((feature, index) => {
                        const isBlue = [0, 1, 2, 3, 4, 5, 6, 7].includes(index);
                        return (
                            <motion.div
                                key={index}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: index * 0.06 }}
                                whileHover={{ y: -8 }}
                                className={`p-5 sm:p-6 md:p-10 rounded-2xl sm:rounded-[2rem] md:rounded-[3rem] transition-all duration-500 group cursor-default ${
                                    isBlue 
                                    ? "bg-[#0A192F] border border-[#0A192F] shadow-[0_20px_40px_rgba(10,25,47,0.22)] hover:border-[#FACC15]/30" 
                                    : "bg-white/80 backdrop-blur-md border border-gray-100 shadow-[0_8px_32px_rgba(10,25,47,0.04)] hover:shadow-2xl hover:border-[#FACC15]/30"
                                }`}
                            >
                                <div className={`w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-2xl md:rounded-[1.5rem] flex items-center justify-center mb-4 sm:mb-6 md:mb-8 transition-all duration-500 shadow-lg ${
                                    isBlue 
                                    ? "bg-[#FACC15] group-hover:bg-white shadow-[#FACC15]/20 group-hover:shadow-white/20" 
                                    : "bg-[#0A192F] group-hover:bg-[#FACC15] shadow-[#0A192F]/10 group-hover:shadow-[#FACC15]/20"
                                }`}>
                                    {React.cloneElement(feature.icon as React.ReactElement<any>, {
                                        className: isBlue ? "text-[#0A192F] transition-colors duration-500" : "text-white group-hover:text-[#0A192F] transition-colors duration-500"
                                    })}
                                </div>
                                <h3 className={`text-lg sm:text-xl font-black mb-2.5 sm:mb-4 uppercase tracking-tighter transition-colors duration-300 ${
                                    isBlue ? "text-white" : "text-[#0A192F]"
                                }`}>
                                    {feature.title}
                                </h3>
                                <p className={`text-sm font-medium leading-relaxed ${
                                    isBlue ? "text-white/75" : "text-[#0A192F]/55"
                                }`}>
                                    {feature.description}
                                </p>
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
};

export default Features;
