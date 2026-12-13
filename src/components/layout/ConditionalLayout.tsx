"use client";

import { usePathname } from "next/navigation";
import dynamic from 'next/dynamic';
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

const FloatingWhatsApp = dynamic(() => import("@/components/ui/FloatingWhatsApp"), { ssr: false });
const StickyCallBar = dynamic(() => import("@/components/ui/StickyCallBar"), { ssr: false });
const LeadCapturePopup = dynamic(() => import("@/components/popup/LeadCapturePopup"), { ssr: false });
const AiAssistant = dynamic(() => import("@/components/ai/AiAssistant"), { ssr: false });
const CookieConsentBanner = dynamic(() => import("@/components/cookies/CookieConsentBanner"), { ssr: false });
const ConsentGatedScripts = dynamic(() => import("@/components/cookies/ConsentGatedScripts"), { ssr: false });

export default function ConditionalLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isRestricted = pathname?.startsWith("/admin") || pathname?.startsWith("/auth") || pathname?.startsWith("/portal");

    return (
        <>
            {!isRestricted && <Navbar />}
            <main>
                {children}
            </main>
            {!isRestricted && <Footer />}
            {!isRestricted && <FloatingWhatsApp />}
            {!isRestricted && <StickyCallBar />}
            {!isRestricted && <LeadCapturePopup />}
            {!isRestricted && <AiAssistant />}
            {!isRestricted && <CookieConsentBanner />}
            {!isRestricted && <ConsentGatedScripts />}
        </>
    );
}
