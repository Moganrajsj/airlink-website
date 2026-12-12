"use client";

import React, { useEffect, useRef, useState } from "react";
import {
    formatMbps,
    fractionToAngle,
    GAUGE_START_ANGLE,
    GAUGE_SWEEP,
    GAUGE_TICKS,
    gaugeFraction,
    polarToCartesian,
} from "@/lib/speedtest/math";

export type GaugePhase = "idle" | "ping" | "download" | "upload" | "done" | "stopped";

export interface SpeedGaugeProps {
    /** Speed in decimal Mbps to display on the arc and needle. */
    value: number;
    phase: GaugePhase;
    /** Optional live latency shown in the dial readout during the ping phase. */
    pingMs?: number | null;
    /** Label shown beneath the final reading when phase === "done". */
    finalMetricLabel?: "DOWNLOAD" | "UPLOAD";
}

const CX = 110;
const CY = 110;
const ARC_R = 72;
const TICK_INNER_R = 80;
const MAJOR_TICK_OUTER_R = 85;
const MINOR_TICK_OUTER_R = 83;
const LABEL_R = 98;

const ARC_START = polarToCartesian(CX, CY, ARC_R, GAUGE_START_ANGLE);
const ARC_END = polarToCartesian(CX, CY, ARC_R, GAUGE_START_ANGLE + GAUGE_SWEEP);
/** Single SVG arc path shared by both track and progress fill so they always align. */
const ARC_PATH = `M ${ARC_START.x.toFixed(3)} ${ARC_START.y.toFixed(3)} A ${ARC_R} ${ARC_R} 0 1 1 ${ARC_END.x.toFixed(3)} ${ARC_END.y.toFixed(3)}`;

const SEGMENTS = GAUGE_TICKS.length - 1;

const MAJOR_TICKS = GAUGE_TICKS.map((mbps, idx) => {
    const fraction = idx / SEGMENTS;
    const angle = fractionToAngle(fraction);
    const inner = polarToCartesian(CX, CY, TICK_INNER_R, angle);
    const outer = polarToCartesian(CX, CY, MAJOR_TICK_OUTER_R, angle);
    const label = polarToCartesian(CX, CY, LABEL_R, angle);
    return { mbps, fraction, inner, outer, label };
});

const MINOR_TICKS = Array.from({ length: SEGMENTS }, (_, idx) => {
    const fraction = (idx + 0.5) / SEGMENTS;
    const angle = fractionToAngle(fraction);
    const inner = polarToCartesian(CX, CY, TICK_INNER_R, angle);
    const outer = polarToCartesian(CX, CY, MINOR_TICK_OUTER_R, angle);
    return { fraction, inner, outer };
});

const SPRING_STIFFNESS = 115;
const SPRING_DAMPING = 19;

export default function SpeedGauge({
    value,
    phase,
    pingMs,
    finalMetricLabel = "DOWNLOAD",
}: SpeedGaugeProps) {
    const targetFraction =
        phase === "idle" || phase === "ping" || phase === "stopped" ? 0 : gaugeFraction(value);

    const [visualFraction, setVisualFraction] = useState<number>(targetFraction);
    const currentRef = useRef<number>(targetFraction);
    const velocityRef = useRef<number>(0);
    const targetRef = useRef<number>(targetFraction);
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
        targetRef.current = targetFraction;

        if (rafRef.current !== null) return;

        const prefersReduced =
            typeof window !== "undefined" &&
            window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

        let lastTime = performance.now();

        const step = (now: number) => {
            if (prefersReduced) {
                currentRef.current = targetRef.current;
                velocityRef.current = 0;
                setVisualFraction(Math.min(1, Math.max(0, currentRef.current)));
                rafRef.current = null;
                return;
            }

            const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
            lastTime = now;

            const displacement = targetRef.current - currentRef.current;
            const accel = SPRING_STIFFNESS * displacement - SPRING_DAMPING * velocityRef.current;
            velocityRef.current += accel * dt;
            currentRef.current += velocityRef.current * dt;

            if (
                Math.abs(targetRef.current - currentRef.current) < 0.0006 &&
                Math.abs(velocityRef.current) < 0.0006
            ) {
                currentRef.current = targetRef.current;
                velocityRef.current = 0;
                setVisualFraction(Math.min(1, Math.max(0, currentRef.current)));
                rafRef.current = null;
                return;
            }

            setVisualFraction(Math.min(1, Math.max(0, currentRef.current)));
            rafRef.current = requestAnimationFrame(step);
        };

        rafRef.current = requestAnimationFrame(step);
    }, [targetFraction]);

    useEffect(() => {
        return () => {
            if (rafRef.current !== null) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
        };
    }, []);

    const needleAngle = fractionToAngle(visualFraction);
    const dashOffset = 1000 * (1 - visualFraction);
    const isUpload = phase === "upload";
    const fillStroke = isUpload ? "url(#speedGaugeUploadGrad)" : "url(#speedGaugeDownloadGrad)";
    const activeTickStroke = isUpload ? "#0A192F" : "#CA8A04";

    let readoutValue = "0";
    let readoutUnit = "Mbps";
    let readoutLabel = "READY";

    if (phase === "ping") {
        readoutValue = pingMs !== null && pingMs !== undefined ? String(Math.round(pingMs)) : "…";
        readoutUnit = "ms";
        readoutLabel = "PING";
    } else if (phase === "download") {
        readoutValue = formatMbps(value);
        readoutUnit = "Mbps";
        readoutLabel = "DOWNLOAD";
    } else if (phase === "upload") {
        readoutValue = formatMbps(value);
        readoutUnit = "Mbps";
        readoutLabel = "UPLOAD";
    } else if (phase === "done") {
        readoutValue = value > 0 ? formatMbps(value) : "—";
        readoutUnit = "Mbps";
        readoutLabel = value > 0 ? finalMetricLabel : "INCOMPLETE";
    } else if (phase === "stopped") {
        readoutValue = "—";
        readoutUnit = "Mbps";
        readoutLabel = "STOPPED";
    }

    const ariaLabel =
        phase === "ping"
            ? `Measuring ping: ${readoutValue} milliseconds`
            : `Speed gauge showing ${readoutValue} ${readoutUnit} (${readoutLabel.toLowerCase()})`;

    return (
        <div className="relative mx-auto w-full max-w-[290px] sm:max-w-[330px] select-none">
            <svg
                viewBox="0 0 220 220"
                role="img"
                aria-label={ariaLabel}
                className="block w-full h-auto overflow-visible"
            >
                <defs>
                    <linearGradient id="speedGaugeDownloadGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#EAB308" />
                        <stop offset="100%" stopColor="#FACC15" />
                    </linearGradient>
                    <linearGradient id="speedGaugeUploadGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#1E3A5F" />
                        <stop offset="100%" stopColor="#0A192F" />
                    </linearGradient>
                </defs>

                {/* Subtle instrument backing circle */}
                <circle
                    cx={CX}
                    cy={CY}
                    r={61}
                    fill="#F8FAFC"
                    stroke="rgba(10, 25, 47, 0.06)"
                    strokeWidth={1}
                />

                {/* Background track — shares exact ARC_PATH and pathLength with progress fill */}
                <path
                    data-testid="gauge-track"
                    d={ARC_PATH}
                    pathLength={1000}
                    fill="none"
                    stroke="rgba(10, 25, 47, 0.12)"
                    strokeWidth={11}
                    strokeLinecap="round"
                />

                {/* Progress arc */}
                <path
                    data-testid="gauge-fill"
                    d={ARC_PATH}
                    pathLength={1000}
                    fill="none"
                    stroke={fillStroke}
                    strokeWidth={11}
                    strokeLinecap="round"
                    strokeDasharray="1000 1000"
                    strokeDashoffset={dashOffset}
                    strokeOpacity={visualFraction > 0.002 ? 1 : 0}
                />

                {/* Minor ticks */}
                {MINOR_TICKS.map((tick, idx) => (
                    <line
                        key={`minor-${idx}`}
                        x1={tick.inner.x}
                        y1={tick.inner.y}
                        x2={tick.outer.x}
                        y2={tick.outer.y}
                        stroke={
                            visualFraction >= tick.fraction && visualFraction > 0.002
                                ? activeTickStroke
                                : "rgba(10, 25, 47, 0.18)"
                        }
                        strokeWidth={1.25}
                        strokeLinecap="round"
                    />
                ))}

                {/* Major ticks + non-linear scale labels */}
                {MAJOR_TICKS.map((tick) => {
                    const reached = visualFraction >= tick.fraction - 0.004 && visualFraction > 0.002;
                    return (
                        <g key={tick.mbps}>
                            <line
                                x1={tick.inner.x}
                                y1={tick.inner.y}
                                x2={tick.outer.x}
                                y2={tick.outer.y}
                                stroke={reached ? activeTickStroke : "rgba(10, 25, 47, 0.32)"}
                                strokeWidth={1.75}
                                strokeLinecap="round"
                            />
                            <text
                                x={tick.label.x}
                                y={tick.label.y}
                                textAnchor="middle"
                                dominantBaseline="central"
                                fill={reached ? "#0A192F" : "rgba(10, 25, 47, 0.58)"}
                                fontSize={8.25}
                                fontWeight={reached ? 800 : 600}
                                style={{ fontVariantNumeric: "tabular-nums" }}
                            >
                                {tick.mbps}
                            </text>
                        </g>
                    );
                })}

                {/* Needle — pure SVG rotation around true dial centre (110, 110) */}
                <g
                    data-testid="speed-needle"
                    data-angle={needleAngle.toFixed(2)}
                    transform={`rotate(${needleAngle.toFixed(2)} 110 110)`}
                >
                    <polygon points="107.6,118 110,46 112.4,118" fill="#0A192F" />
                    <circle cx={CX} cy={CY} r={7.5} fill="#0A192F" />
                    <circle cx={CX} cy={CY} r={3.2} fill="#FACC15" />
                </g>

                {/* Central numeric readout anchored cleanly in the open lower bay */}
                <text
                    data-testid="gauge-value"
                    x={CX}
                    y={164}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#0A192F"
                    fontSize={30}
                    fontWeight={900}
                    letterSpacing="-0.03em"
                    style={{ fontVariantNumeric: "tabular-nums" }}
                >
                    {readoutValue}
                </text>
                <text
                    x={CX}
                    y={184}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="rgba(10, 25, 47, 0.65)"
                    fontSize={9.5}
                    fontWeight={800}
                    letterSpacing="0.14em"
                >
                    {readoutUnit.toUpperCase()}
                </text>
                <text
                    x={CX}
                    y={199}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#0A192F"
                    fontSize={7.5}
                    fontWeight={800}
                    letterSpacing="0.18em"
                >
                    {readoutLabel}
                </text>
            </svg>
        </div>
    );
}
