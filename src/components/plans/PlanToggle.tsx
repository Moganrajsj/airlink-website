"use client";
import React from 'react';
import { Building2, Home } from 'lucide-react';

interface PlanToggleProps {
    activeTab: 'home' | 'business';
    setActiveTab: (tab: 'home' | 'business') => void;
}

export default function PlanToggle({ activeTab, setActiveTab }: PlanToggleProps) {
    return (
        <div className="flex items-center justify-center bg-white py-5 px-4 relative z-20">
            <div className="bg-secondary/10 p-1.5 rounded-full inline-flex max-w-full relative shadow-inner">
                <button
                    type="button"
                    onClick={() => setActiveTab('home')}
                    className={`relative z-10 flex items-center gap-1.5 sm:gap-2 px-4 sm:px-8 py-3 sm:py-3.5 rounded-full text-xs sm:text-base font-bold tracking-wide transition-all whitespace-nowrap ${activeTab === 'home' ? 'bg-white text-secondary shadow-md' : 'text-secondary/60 hover:text-secondary'}`}
                >
                    <Home size={16} className="shrink-0" /> Home Plans
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('business')}
                    className={`relative z-10 flex items-center gap-1.5 sm:gap-2 px-4 sm:px-8 py-3 sm:py-3.5 rounded-full text-xs sm:text-base font-bold tracking-wide transition-all whitespace-nowrap ${activeTab === 'business' ? 'bg-white text-secondary shadow-md' : 'text-secondary/60 hover:text-secondary'}`}
                >
                    <Building2 size={16} className="shrink-0" /> Business Plans
                </button>
            </div>
        </div>
    );
}
