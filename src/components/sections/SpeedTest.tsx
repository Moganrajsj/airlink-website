"use client";

import React, { useEffect, useRef, useState } from "react";
import {
    Activity,
    AlertTriangle,
    Check,
    Clock,
    Copy,
    Download,
    Headphones,
    Info,
    RefreshCw,
    Server,
    Square,
    Upload,
    Zap,
} from "lucide-react";
import SpeedGauge, { type GaugePhase } from "./SpeedGauge";
import {
    runSpeedTest,
    type SpeedTestErrors,
    type SpeedTestSnapshot,
} from "@/lib/speedtest/engine";
import { formatMbps, verdict } from "@/lib/speedtest/math";

const DEFAULT_SERVER_LABEL = (() => {
    const raw = (process.env.NEXT_PUBLIC_SPEEDTEST_BASE_URL ?? "").trim();
    if (!raw) return "Auto (nearest edge)";
    try {
        return new URL(raw).host;
    } catch {
        return raw;
    }
})();

function formatLatency(ms: number | null): string {
    if (ms === null || !Number.isFinite(ms)) return "—";
    return ms < 10 ? ms.toFixed(1) : String(Math.round(ms));
}

function formatCompletedTime(iso: string | null): string {
    if (!iso) return "—";
    try {
        return new Intl.DateTimeFormat(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
        }).format(new Date(iso));
    } catch {
        return iso;
    }
}

export default function SpeedTest() {
    const [phase, setPhase] = useState<GaugePhase>("idle");
    const [phaseProgress, setPhaseProgress] = useState(0);
    const [gaugeValue, setGaugeValue] = useState(0);
    const [pingMs, setPingMs] = useState<number | null>(null);
    const [jitterMs, setJitterMs] = useState<number | null>(null);
    const [downloadMbps, setDownloadMbps] = useState<number | null>(null);
    const [uploadMbps, setUploadMbps] = useState<number | null>(null);
    const [serverLabel, setServerLabel] = useState<string>(DEFAULT_SERVER_LABEL);
    const [errors, setErrors] = useState<SpeedTestErrors>({});
    const [completedAt, setCompletedAt] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const abortRef = useRef<AbortController | null>(null);
    const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const isRunning = phase === "ping" || phase === "download" || phase === "upload";

    const applySnapshot = (snap: SpeedTestSnapshot) => {
        setPhase(snap.phase);
        setPhaseProgress(snap.phaseProgress);
        setGaugeValue(snap.liveMbps);
        setPingMs(snap.pingMs);
        setJitterMs(snap.jitterMs);
        setDownloadMbps(snap.downloadMbps);
        setUploadMbps(snap.uploadMbps);
        setServerLabel(snap.serverLabel);
        setErrors(snap.errors);
        setCompletedAt(snap.completedAt);
    };

    const handleStart = async () => {
        if (isRunning) return;

        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        setCopied(false);
        setErrors({});
        setCompletedAt(null);
        setPingMs(null);
        setJitterMs(null);
        setDownloadMbps(null);
        setUploadMbps(null);
        setGaugeValue(0);
        setPhaseProgress(0);
        setPhase("ping");

        const result = await runSpeedTest({
            signal: controller.signal,
            onUpdate: applySnapshot,
        });

        if (abortRef.current === controller) {
            abortRef.current = null;
        }

        if (result.aborted) {
            return;
        }

        applySnapshot(result);
    };

    const handleStop = () => {
        if (!isRunning) return;
        abortRef.current?.abort();
        abortRef.current = null;
        setPhase("stopped");
        setPhaseProgress(0);
        setGaugeValue(0);
    };

    const handleCopyResult = async () => {
        const lines = [
            "Airlink Broadband — Speed Test Result",
            `Download: ${downloadMbps !== null ? `${formatMbps(downloadMbps)} Mbps` : "Failed"}`,
            `Upload: ${uploadMbps !== null ? `${formatMbps(uploadMbps)} Mbps` : "Failed"}`,
            `Ping: ${pingMs !== null ? `${formatLatency(pingMs)} ms` : "Failed"}`,
            `Jitter: ${jitterMs !== null ? `${formatLatency(jitterMs)} ms` : "Failed"}`,
            `Server: ${serverLabel}`,
            `Tested: ${formatCompletedTime(completedAt)}`,
        ];
        const summary = lines.join("\n");

        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(summary);
            } else {
                const area = document.createElement("textarea");
                area.value = summary;
                area.setAttribute("readonly", "");
                area.style.position = "fixed";
                area.style.opacity = "0";
                document.body.appendChild(area);
                area.select();
                document.execCommand("copy");
                document.body.removeChild(area);
            }
            setCopied(true);
            if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
            copyTimeoutRef.current = setTimeout(() => setCopied(false), 2500);
        } catch {
            setCopied(false);
        }
    };

    const handleRaiseTicket = () => {
        const downText = downloadMbps !== null ? downloadMbps.toFixed(1) : "N/A";
        const upText = uploadMbps !== null ? uploadMbps.toFixed(1) : "N/A";
        const pingText = pingMs !== null ? formatLatency(pingMs) : "N/A";
        const description =
            phase === "done"
                ? `Speed test: ${downText} Mbps down / ${upText} up, ping ${pingText} ms (server: ${serverLabel})`
                : `Slow speed complaint (server: ${serverLabel})`;

        window.dispatchEvent(
            new CustomEvent("airlink:open-assistant", {
                detail: {
                    view: "complaint",
                    category: "slow_speed",
                    priority: "medium",
                    description,
                },
            })
        );
    };

    useEffect(() => {
        return () => {
            abortRef.current?.abort();
            if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
        };
    }, []);

    const hasAnyError = Boolean(errors.ping || errors.download || errors.upload);
    const errorList = [
        errors.ping ? `Ping: ${errors.ping}` : null,
        errors.download ? `Download: ${errors.download}` : null,
        errors.upload ? `Upload: ${errors.upload}` : null,
    ].filter((item): item is string => item !== null);

    const statusBadge = (() => {
        switch (phase) {
            case "ping":
                return {
                    text: "Measuring Latency & Jitter",
                    pillClass: "bg-[#FEF9C3] text-[#713F12] border-[#EAB308]/50",
                    dotClass: "bg-[#CA8A04] animate-pulse",
                };
            case "download":
                return {
                    text: "Testing Download Speed",
                    pillClass: "bg-[#FEF9C3] text-[#713F12] border-[#EAB308]/50",
                    dotClass: "bg-[#CA8A04] animate-pulse",
                };
            case "upload":
                return {
                    text: "Testing Upload Speed",
                    pillClass: "bg-[#0A192F] text-white border-[#0A192F]",
                    dotClass: "bg-[#FACC15] animate-pulse",
                };
            case "done":
                return hasAnyError
                    ? {
                          text: "Test Completed with Partial Errors",
                          pillClass: "bg-amber-50 text-amber-900 border-amber-300",
                          dotClass: "bg-amber-600",
                      }
                    : {
                          text: "Diagnostic Complete",
                          pillClass: "bg-emerald-50 text-emerald-900 border-emerald-200",
                          dotClass: "bg-emerald-600",
                      };
            case "stopped":
                return {
                    text: "Test Cancelled",
                    pillClass: "bg-slate-100 text-[#0A192F] border-slate-200",
                    dotClass: "bg-slate-500",
                };
            default:
                return {
                    text: "Connection Ready",
                    pillClass: "bg-slate-100 text-[#0A192F] border-slate-200",
                    dotClass: "bg-[#EAB308]",
                };
        }
    })();

    const finalMetricLabel: "DOWNLOAD" | "UPLOAD" =
        downloadMbps !== null ? "DOWNLOAD" : "UPLOAD";

    const testVerdict =
        phase === "done"
            ? verdict(downloadMbps ?? 0, uploadMbps ?? 0, pingMs ?? 0)
            : null;

    return (
        <section
            id="speed-test"
            className="py-12 md:py-20 bg-white relative overflow-x-clip border-y border-slate-100"
        >
            <div className="container mx-auto px-4 sm:px-6 relative z-10">
                <div className="max-w-5xl mx-auto">
                    {/* Corporate section header */}
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
                        <div>
                            <div
                                data-testid="speedtest-status"
                                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider border mb-3 ${statusBadge.pillClass}`}
                            >
                                <span className={`w-2 h-2 rounded-full shrink-0 ${statusBadge.dotClass}`} />
                                <span>{statusBadge.text}</span>
                            </div>
                            <h2 className="text-2xl sm:text-4xl font-black text-[#0A192F] tracking-tight">
                                Live Network{" "}
                                <span className="underline decoration-[#EAB308] decoration-4 underline-offset-4">
                                    Diagnostics
                                </span>
                            </h2>
                        </div>

                        {/* Primary action bar */}
                        <div className="flex items-center gap-2.5">
                            {isRunning ? (
                                <button
                                    type="button"
                                    onClick={handleStop}
                                    data-testid="speedtest-stop"
                                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-[#0A192F] border-2 border-[#0A192F] font-bold text-sm hover:bg-slate-50 transition-colors w-full sm:w-auto"
                                >
                                    <Square size={15} className="fill-current" />
                                    Stop Test
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={handleStart}
                                    data-testid="speedtest-start"
                                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0A192F] text-white font-bold text-sm hover:bg-[#132B4C] transition-colors shadow-sm w-full sm:w-auto"
                                >
                                    {phase === "done" ? (
                                        <>
                                            <RefreshCw size={16} className="text-[#FACC15]" />
                                            Retest
                                        </>
                                    ) : (
                                        <>
                                            <Zap size={16} className="text-[#FACC15]" />
                                            Start Speed Test
                                        </>
                                    )}
                                </button>
                            )}

                            {phase === "done" && (
                                <button
                                    type="button"
                                    onClick={handleCopyResult}
                                    data-testid="speedtest-copy"
                                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-slate-100 text-[#0A192F] border border-slate-200 font-bold text-sm hover:bg-slate-200/70 transition-colors shrink-0"
                                >
                                    {copied ? (
                                        <>
                                            <Check size={15} className="text-emerald-700" />
                                            Copied
                                        </>
                                    ) : (
                                        <>
                                            <Copy size={15} />
                                            Copy Result
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Main diagnostic card */}
                    <div className="rounded-3xl bg-white border border-slate-200 shadow-[0_12px_40px_rgba(10,25,47,0.06)] p-5 sm:p-8 lg:p-10">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                            {/* LEFT: Corporate Gauge + Server / Test Time metadata */}
                            <div className="lg:col-span-5 flex flex-col items-center">
                                <SpeedGauge
                                    value={gaugeValue}
                                    phase={phase}
                                    pingMs={pingMs}
                                    finalMetricLabel={finalMetricLabel}
                                />

                                {/* Phase progress bar while running */}
                                <div className="w-full max-w-[290px] mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-[width] duration-150 ${
                                            phase === "upload" ? "bg-[#0A192F]" : "bg-[#EAB308]"
                                        }`}
                                        style={{
                                            width: isRunning
                                                ? `${Math.round(phaseProgress * 100)}%`
                                                : phase === "done"
                                                ? "100%"
                                                : "0%",
                                        }}
                                    />
                                </div>

                                {/* Real server & test timestamp */}
                                <div className="mt-5 w-full max-w-[330px] grid grid-cols-2 gap-3 pt-4 border-t border-slate-100">
                                    <div className="min-w-0">
                                        <p className="flex items-center gap-1 text-[10px] font-bold text-[#0A192F]/55 uppercase tracking-wider mb-1">
                                            <Server size={11} className="shrink-0" />
                                            Test Server
                                        </p>
                                        <p
                                            data-testid="speedtest-server"
                                            className="text-xs sm:text-sm font-bold text-[#0A192F] truncate"
                                            title={serverLabel}
                                        >
                                            {serverLabel}
                                        </p>
                                    </div>
                                    <div className="min-w-0">
                                        <p className="flex items-center gap-1 text-[10px] font-bold text-[#0A192F]/55 uppercase tracking-wider mb-1">
                                            <Clock size={11} className="shrink-0" />
                                            Tested At
                                        </p>
                                        <p
                                            data-testid="speedtest-time"
                                            className="text-xs sm:text-sm font-bold text-[#0A192F] truncate"
                                            title={formatCompletedTime(completedAt)}
                                        >
                                            {formatCompletedTime(completedAt)}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* RIGHT: Metrics grid, Verdict, Errors, Support CTA */}
                            <div className="lg:col-span-7 space-y-5 min-w-0">
                                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                                    {/* Download */}
                                    <div
                                        className={`p-4 sm:p-5 rounded-2xl border transition-colors ${
                                            phase === "download"
                                                ? "bg-[#FEFCE8] border-[#EAB308]"
                                                : "bg-slate-50/80 border-slate-200/80"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between mb-2.5">
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A192F]/70">
                                                <Download size={14} className="text-[#0A192F]" />
                                                Download
                                            </span>
                                            {phase === "download" && (
                                                <span className="w-2 h-2 rounded-full bg-[#CA8A04] animate-ping" />
                                            )}
                                        </div>
                                        <div className="flex items-baseline gap-1.5 flex-wrap">
                                            <span
                                                data-testid="metric-download"
                                                className="text-2xl sm:text-3xl font-black text-[#0A192F] tabular-nums"
                                            >
                                                {errors.download
                                                    ? "Failed"
                                                    : downloadMbps !== null
                                                    ? formatMbps(downloadMbps)
                                                    : "—"}
                                            </span>
                                            {!errors.download && (
                                                <span className="text-xs font-bold text-[#0A192F]/55 uppercase">
                                                    Mbps
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Upload */}
                                    <div
                                        className={`p-4 sm:p-5 rounded-2xl border transition-colors ${
                                            phase === "upload"
                                                ? "bg-[#0A192F]/[0.05] border-[#0A192F]"
                                                : "bg-slate-50/80 border-slate-200/80"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between mb-2.5">
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A192F]/70">
                                                <Upload size={14} className="text-[#0A192F]" />
                                                Upload
                                            </span>
                                            {phase === "upload" && (
                                                <span className="w-2 h-2 rounded-full bg-[#0A192F] animate-ping" />
                                            )}
                                        </div>
                                        <div className="flex items-baseline gap-1.5 flex-wrap">
                                            <span
                                                data-testid="metric-upload"
                                                className="text-2xl sm:text-3xl font-black text-[#0A192F] tabular-nums"
                                            >
                                                {errors.upload
                                                    ? "Failed"
                                                    : uploadMbps !== null
                                                    ? formatMbps(uploadMbps)
                                                    : "—"}
                                            </span>
                                            {!errors.upload && (
                                                <span className="text-xs font-bold text-[#0A192F]/55 uppercase">
                                                    Mbps
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Ping */}
                                    <div
                                        className={`p-4 sm:p-5 rounded-2xl border transition-colors ${
                                            phase === "ping"
                                                ? "bg-[#FEFCE8] border-[#EAB308]"
                                                : "bg-slate-50/80 border-slate-200/80"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between mb-2.5">
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A192F]/70">
                                                <Activity size={14} className="text-[#0A192F]" />
                                                Ping (Median)
                                            </span>
                                            {phase === "ping" && (
                                                <span className="w-2 h-2 rounded-full bg-[#CA8A04] animate-ping" />
                                            )}
                                        </div>
                                        <div className="flex items-baseline gap-1.5 flex-wrap">
                                            <span
                                                data-testid="metric-ping"
                                                className="text-2xl sm:text-3xl font-black text-[#0A192F] tabular-nums"
                                            >
                                                {errors.ping ? "Failed" : formatLatency(pingMs)}
                                            </span>
                                            {!errors.ping && (
                                                <span className="text-xs font-bold text-[#0A192F]/55 uppercase">
                                                    ms
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Jitter */}
                                    <div
                                        className={`p-4 sm:p-5 rounded-2xl border transition-colors ${
                                            phase === "ping"
                                                ? "bg-[#FEFCE8] border-[#EAB308]"
                                                : "bg-slate-50/80 border-slate-200/80"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between mb-2.5">
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0A192F]/70">
                                                <Activity size={14} className="text-[#0A192F]" />
                                                Jitter
                                            </span>
                                        </div>
                                        <div className="flex items-baseline gap-1.5 flex-wrap">
                                            <span
                                                data-testid="metric-jitter"
                                                className="text-2xl sm:text-3xl font-black text-[#0A192F] tabular-nums"
                                            >
                                                {errors.ping ? "Failed" : formatLatency(jitterMs)}
                                            </span>
                                            {!errors.ping && (
                                                <span className="text-xs font-bold text-[#0A192F]/55 uppercase">
                                                    ms
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Honest per-phase errors, if any */}
                                {errorList.length > 0 && (
                                    <div
                                        role="alert"
                                        className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs sm:text-sm space-y-1"
                                    >
                                        <p className="font-bold flex items-center gap-2">
                                            <AlertTriangle size={15} className="text-amber-700 shrink-0" />
                                            Some phases could not be measured
                                        </p>
                                        <ul className="list-disc pl-5 space-y-0.5 text-amber-900">
                                            {errorList.map((msg) => (
                                                <li key={msg}>{msg}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {/* Plain-English Verdict once complete */}
                                {testVerdict && (
                                    <div
                                        data-testid="speedtest-verdict"
                                        className="p-4 sm:p-5 rounded-2xl bg-[#0A192F] text-white space-y-1.5"
                                    >
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#FACC15]">
                                            Connection Assessment
                                        </p>
                                        <p className="text-sm sm:text-base font-bold leading-snug">
                                            {testVerdict.headline}
                                        </p>
                                        {testVerdict.detail && (
                                            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                                                {testVerdict.detail}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* Slow-speed support CTA — dispatches shared contract event to AI assistant */}
                                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-[#0A192F]">
                                            Getting less than your plan speed?
                                        </p>
                                        <p className="text-xs text-[#0A192F]/65 mt-0.5">
                                            Our technical support desk can check your line and attach these readings automatically.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleRaiseTicket}
                                        data-testid="speedtest-raise-ticket"
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FACC15] text-[#0A192F] font-bold text-xs sm:text-sm hover:bg-[#EAB308] transition-colors shrink-0 w-full sm:w-auto"
                                    >
                                        <Headphones size={15} />
                                        Raise a slow-speed ticket
                                    </button>
                                </div>

                                {/* Transparent methodology note */}
                                <div className="flex items-start gap-3 text-xs text-[#0A192F]/65 leading-relaxed pt-1">
                                    <Info size={15} className="text-[#0A192F]/50 shrink-0 mt-0.5" />
                                    <p>
                                        Measures throughput in standard decimal Mbps between your device and the test server shown above. For best accuracy, use a wired Ethernet connection and pause large downloads or streams.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
