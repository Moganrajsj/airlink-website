"use client";
import React from 'react';
import { packages } from '@/data/packages';
import { Check, Minus } from 'lucide-react';

import OTTIcon from '../ui/OTTIcon';

export default function ComparisonTable() {
    const comparisonFeatures: { label: string; values: (boolean | string)[]; ott?: string }[] = [
        { label: "Unlimited Data", values: [true, true, true, true, true, true] },
        { label: "Free Dual Band Router", values: [true, true, true, true, true, true] },
        { label: "Support", values: ["24/7", "24/7", "24/7", "24/7", "24/7", "Priority"] },
        { label: "4K Streaming", values: ["Basic", "HD", "Full HD", "4K", "Ultra 4K", "4K / 8K"] },
        { label: "Sun NXT", values: [false, true, true, true, true, true], ott: "Sun NXT" },
        { label: "Sony Liv", values: [false, true, true, true, true, true], ott: "Sony Liv" },
        { label: "Zee5", values: [false, false, true, true, true, true], ott: "Zee5" },
        { label: "OM TV", values: [false, true, true, true, true, true], ott: "OM TV" },
        { label: "Dollywood Play", values: [false, true, false, true, true, true], ott: "Dollywood Play" },
        { label: "Friday", values: [false, true, false, false, false, false], ott: "Friday" },
        { label: "Aha", values: [false, false, false, true, true, true], ott: "Aha" },
        { label: "Jio Hotstar", values: [false, false, false, true, true, true], ott: "Jio Hotstar" },
        { label: "PlayFlix", values: [false, false, false, false, true, true], ott: "PlayFlix" },
        { label: "Fancode", values: [false, false, false, false, false, true], ott: "Fancode" },
        { label: "Distro TV", values: [false, false, false, false, false, true], ott: "Distro TV" },
        { label: "Hubhopper", values: [false, false, false, false, false, true], ott: "Hubhopper" },
        { label: "Amazon Prime", values: [false, false, false, false, false, true], ott: "Amazon Prime" },
    ];

    return (
        <section className="py-14 md:py-20 bg-white border-t border-gray-300 overflow-hidden relative">
            <div className="container mx-auto px-4 sm:px-6">
                <div className="text-center mb-10 md:mb-16 max-w-3xl mx-auto">
                    <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-secondary mb-4 md:mb-6 tracking-tight">
                        Compare <span className="text-primary">Speeds.</span><br />Compare <span className="text-primary">Entertainment.</span>
                    </h2>
                    <p className="text-base sm:text-xl text-secondary/60 font-medium leading-relaxed">
                        Choose What Fits Your Lifestyle. Dive deep into all the features and OTT subscriptions included in each tier.
                    </p>
                    <p className="md:hidden mt-4 inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-secondary/55 bg-surface px-3.5 py-1.5 rounded-full border border-gray-200">
                        ← Swipe table to compare all plans →
                    </p>
                </div>

                <div className="w-full overflow-x-auto pb-6 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
                    <table className="w-full min-w-[780px] sm:min-w-[900px] border-collapse bg-white rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl shadow-gray-200/40 border border-gray-300 outline outline-1 outline-gray-300">
                        <thead className="bg-[#1F2933] text-white text-left">
                            <tr>
                                <th className="sticky left-0 z-10 bg-[#1F2933] p-4 sm:p-6 font-bold uppercase tracking-widest text-xs border-r border-white/20 w-44 sm:w-1/4">Features</th>
                                {packages.map(p => (
                                    <th key={p.id} className={`p-4 sm:p-6 text-center border-r border-white/20 ${p.speed === "200" || p.speed === "500" ? 'bg-primary text-secondary' : ''}`}>
                                        <div className="text-2xl sm:text-3xl font-black tracking-tighter leading-none">{p.speed}</div>
                                        <div className={`text-[10px] font-bold uppercase tracking-widest mt-1 ${p.speed === "200" || p.speed === "500" ? 'text-secondary/60' : 'text-gray-400'}`}>Mbps</div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-300">
                            {/* Price Row */}
                            <tr className="bg-surface/50">
                                <td className="sticky left-0 z-10 bg-[#F7F8FA] p-4 sm:p-6 font-bold text-secondary text-sm border-r border-gray-300">Price</td>
                                {packages.map(p => (
                                    <td key={p.id} className={`p-4 sm:p-6 text-center font-black text-base sm:text-lg border-r border-gray-300 ${p.speed === "200" || p.speed === "500" ? 'bg-yellow-50/70 text-secondary' : 'text-primary'}`}>
                                        ₹{p.price}
                                    </td>
                                ))}
                            </tr>

                            {/* Mapping Features */}
                            {comparisonFeatures.map((feat, idx) => (
                                <tr key={idx} className="hover:bg-gray-50/50 transition-colors">
                                    <td className="sticky left-0 z-10 bg-white p-3.5 sm:p-4 sm:px-6 font-semibold text-secondary/85 text-xs sm:text-sm border-r border-gray-300 flex items-center gap-2.5 sm:gap-3">
                                        {feat.ott ? <OTTIcon name={feat.ott} className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" /> : null}
                                        <span className="truncate">{feat.label}</span>
                                    </td>
                                    {feat.values.map((val, vIdx) => (
                                        <td key={vIdx} className={`p-3.5 sm:p-4 text-center border-r border-gray-300 ${packages[vIdx].speed === "200" || packages[vIdx].speed === "500" ? 'bg-yellow-50/40' : ''}`}>
                                            {typeof val === 'boolean' ? (
                                                val ? <Check className="mx-auto text-green-500" size={18} strokeWidth={3} /> : <Minus className="mx-auto text-gray-300" size={18} />
                                            ) : (
                                                <span className="font-bold text-secondary text-xs">{val}</span>
                                            )}
                                        </td>
                                    ))}
                                </tr>
                            ))}

                            {/* Bottom Action Row */}
                            <tr className="bg-surface">
                                <td className="sticky left-0 z-10 bg-[#F7F8FA] p-4 sm:p-6 font-bold text-secondary text-sm border-r border-gray-300">Actions</td>
                                {packages.map(p => (
                                    <td key={p.id} className={`p-3.5 sm:p-4 text-center border-r border-gray-300 ${p.speed === "200" || p.speed === "500" ? 'bg-yellow-50/70' : ''}`}>
                                        <a href="#booking" className={`inline-block px-3.5 sm:px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-colors ${p.speed === "200" || p.speed === "500" ? 'bg-primary text-secondary hover:bg-black hover:text-white' : 'bg-secondary text-white hover:bg-primary hover:text-secondary'}`}>
                                            Select
                                        </a>
                                    </td>
                                ))}
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    );
}
