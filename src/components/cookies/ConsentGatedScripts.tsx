"use client";

import React, { useSyncExternalStore } from "react";
import Script from "next/script";
import {
    getCookieConsentSnapshot,
    getServerCookieConsentSnapshot,
    subscribeCookieConsent,
} from "@/lib/cookie-consent";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID?.trim() || "";
const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || "";

/**
 * Loads optional third-party Analytics (GA4) or Marketing (Meta Pixel) scripts
 * ONLY when configured via public env vars AND the visitor has explicitly opted
 * into that category via Cookie Consent.
 */
export default function ConsentGatedScripts() {
    const consent = useSyncExternalStore(
        subscribeCookieConsent,
        getCookieConsentSnapshot,
        getServerCookieConsentSnapshot
    );

    const allowGa = Boolean(GA_ID && consent?.analytics);
    const allowMeta = Boolean(META_PIXEL_ID && consent?.marketing);

    if (!allowGa && !allowMeta) return null;

    return (
        <>
            {allowGa && (
                <>
                    <Script
                        id="airlink-ga-src"
                        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`}
                        strategy="afterInteractive"
                    />
                    <Script id="airlink-ga-init" strategy="afterInteractive">
                        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${JSON.stringify(GA_ID)}, { anonymize_ip: true });`}
                    </Script>
                </>
            )}

            {allowMeta && (
                <Script id="airlink-meta-pixel" strategy="afterInteractive">
                    {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', ${JSON.stringify(META_PIXEL_ID)});
fbq('track', 'PageView');`}
                </Script>
            )}
        </>
    );
}
