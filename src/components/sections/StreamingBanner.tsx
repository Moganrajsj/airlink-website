"use client";

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Tv, Tablet, ArrowRight, Video } from 'lucide-react';

const StreamingBanner = () => {
    return (
        <section className="container mx-auto px-4 md:px-6 my-8 md:my-16 font-poppins">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-stretch">
                {/* Text Content Area */}
                <motion.div 
                    initial={{ opacity: 0, x: -30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.7 }}
                    className="order-2 md:order-1 md:col-span-7 bg-[#F7F8FA] rounded-3xl md:rounded-[2rem] p-6 sm:p-8 md:p-10 lg:p-14 flex flex-col justify-center space-y-5 md:space-y-6 relative overflow-hidden border border-[#0A192F]/10 md:border-transparent"
                >
                    <div className="relative z-10 space-y-2.5 md:space-y-6">
                        <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-[#0A192F] tracking-tighter leading-[1.08]">
                            Seamless <span className="text-[#FACC15] italic">4K</span> Streaming
                        </h2>
                        <p className="text-[#0A192F]/65 text-sm sm:text-base md:text-lg font-medium max-w-lg leading-relaxed">
                            Buffering is ancient history. Watch your favorite epics on multiple devices simultaneously without a single hitch.
                        </p>
                    </div>

                    {/* Device Status Row */}
                    <div className="relative z-10 grid grid-cols-2 sm:flex gap-3 sm:gap-4 pb-1">
                        <div className="bg-white p-3 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-[#0A192F]/10 flex items-center gap-2.5 md:gap-4">
                            <div className="bg-[#FACC15]/15 p-2 md:p-3 rounded-xl md:rounded-2xl text-[#FACC15] shrink-0">
                                <Tv size={18} className="fill-[#FACC15]/20 md:w-6 md:h-6" />
                            </div>
                            <div className="min-w-0">
                                <p className="font-black text-[#0A192F] text-xs md:text-base truncate">Living Room</p>
                                <p className="text-[10px] md:text-xs text-[#0A192F]/50 font-bold uppercase tracking-wider truncate">4K UHD • Active</p>
                            </div>
                        </div>
                        <div className="bg-white p-3 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-[#0A192F]/10 flex items-center gap-2.5 md:gap-4">
                            <div className="bg-[#0A192F]/10 p-2 md:p-3 rounded-xl md:rounded-2xl text-[#0A192F]/50 shrink-0">
                                <Tablet size={18} className="md:w-6 md:h-6" />
                            </div>
                            <div className="min-w-0">
                                <p className="font-black text-[#0A192F] text-xs md:text-base truncate">Bedroom 1</p>
                                <p className="text-[10px] md:text-xs text-[#0A192F]/50 font-bold uppercase tracking-wider truncate">1080p • Ready</p>
                            </div>
                        </div>
                    </div>

                    <div className="relative z-10">
                        <Link
                            href="/plans"
                            className="w-full sm:w-auto inline-flex justify-center bg-[#0A192F] text-white px-6 py-3.5 md:px-8 md:py-4 rounded-xl md:rounded-2xl font-black text-sm md:text-base hover:bg-[#112240] transition-all items-center gap-2.5 md:gap-3 shadow-xl shadow-[#0A192F]/20 hover:scale-[1.02] active:scale-[0.98]"
                        >
                            Explore Entertainment Plans
                            <ArrowRight size={17} className="text-[#FACC15]" />
                        </Link>
                    </div>

                    {/* Abstract Decorative Element */}
                    <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-[#FACC15]/10 rounded-full blur-[100px] pointer-events-none" />
                </motion.div>

                {/* Visual Image Area */}
                <motion.div 
                    initial={{ opacity: 0, x: 30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.7, delay: 0.15 }}
                    className="order-1 md:order-2 md:col-span-5 min-h-[210px] sm:min-h-[260px] md:min-h-0 rounded-3xl md:rounded-[2rem] overflow-hidden relative group shadow-xl md:shadow-2xl"
                >
                    <img 
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-[2s] ease-out" 
                        src="/images/stitch/streaming-side.png" 
                        alt="Cinema experience at home"
                        loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A192F] via-[#0A192F]/25 to-transparent flex items-end p-5 md:p-10">
                        <div className="space-y-1.5 md:space-y-3">
                            <Video className="text-[#FACC15] w-6 h-6 md:w-9 md:h-9" />
                            <p className="text-white text-lg md:text-2xl font-black italic tracking-tight leading-tight">
                                &ldquo;The theater, <br className="hidden md:block" /> finally at home.&rdquo;
                            </p>
                        </div>
                    </div>
                </motion.div>
            </div>
        </section>
    );
};

export default StreamingBanner;
