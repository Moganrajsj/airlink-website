import type { Metadata } from 'next';
import SpeedTest from '@/components/sections/SpeedTest';
import { LightHeroBg } from '@/components/ui/AnimatedBackground';

export const metadata: Metadata = {
    title: 'Internet Speed Test | Airlink Broadband Real-Time Monitor',
    description: 'Test your fiber broadband speed in real-time. Measure Download, Upload, Ping, and Jitter on the official Airlink Broadband speed test tool for Tamil Nadu.',
    keywords: 'speed test, internet speed test, broadband speed test Tamil Nadu, download speed, upload speed, ping, jitter, Airlink Broadband speed test'
};

export default function SpeedTestPage() {
    return (
        <main className="min-h-screen pt-20">
            <section className="relative pt-14 sm:pt-20 pb-8 sm:pb-10 overflow-hidden bg-white">
                <LightHeroBg />
                <div className="container mx-auto px-4 sm:px-6 relative z-10 text-center">
                    <h1 className="text-3xl sm:text-4xl md:text-6xl font-black text-[#0A192F] mb-3 sm:mb-4 tracking-tighter uppercase">
                        Network{" "}
                        <span className="underline decoration-[#EAB308] decoration-4 sm:decoration-[6px] underline-offset-8">
                            Diagnostics
                        </span>
                    </h1>
                    <p className="text-[#0A192F]/70 text-base sm:text-xl max-w-2xl mx-auto font-medium">
                        Measure real download speed, upload speed, latency, and jitter to the nearest edge test server.
                    </p>
                </div>
            </section>

            <SpeedTest />

            <section className="py-14 md:py-20 bg-gray-50 border-t border-gray-100">
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
                        <div>
                            <h3 className="text-2xl font-black text-[#0A192F] mb-4">What do these results mean?</h3>
                            <div className="space-y-4 text-[#0A192F]/70 leading-relaxed text-sm sm:text-base">
                                <p>
                                    <strong className="text-[#0A192F]">Download Speed:</strong> How fast data reaches your device (measured across 4 parallel streams in standard decimal Mbps). Important for 4K streaming, browsing, and large downloads.
                                </p>
                                <p>
                                    <strong className="text-[#0A192F]">Upload Speed:</strong> How fast you can send data (measured across 3 parallel streams using completed transfers). Essential for video calls, cloud backups, and sending large files.
                                </p>
                                <p>
                                    <strong className="text-[#0A192F]">Ping &amp; Jitter:</strong> Ping is the median round-trip time to the test server; jitter measures how much that latency varies between packets. Lower values mean smoother calls and gaming.
                                </p>
                            </div>
                        </div>
                        <div>
                            <h3 className="text-2xl font-black text-[#0A192F] mb-4">Tips for accurate results</h3>
                            <ul className="space-y-3 text-[#0A192F]/70 text-sm sm:text-base">
                                <li className="flex items-start gap-3">
                                    <span className="w-2 h-2 bg-[#EAB308] rounded-full mt-2 shrink-0" />
                                    Use a wired Ethernet connection directly to your router for the most consistent measurement.
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="w-2 h-2 bg-[#EAB308] rounded-full mt-2 shrink-0" />
                                    Pause active downloads, cloud backups, and 4K streams on other devices while testing.
                                </li>
                                <li className="flex items-start gap-3">
                                    <span className="w-2 h-2 bg-[#EAB308] rounded-full mt-2 shrink-0" />
                                    Note that a browser speed test measures the path between your device and the nearest edge test server shown above, not only the last-mile link.
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </section>
        </main>
    );
}
