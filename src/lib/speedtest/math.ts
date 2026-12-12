/**
 * Pure maths for the speed test. No browser or Node APIs here, so it can be
 * unit-tested and shared by the engine and the UI.
 */

/** Gauge labels, like Ookla: equal spacing on the dial, non-linear in Mbps. */
export const GAUGE_TICKS = [0, 5, 10, 25, 50, 100, 250, 500, 1000] as const;

/** The dial sweeps 270 degrees: from -135 (bottom-left) to +135 (bottom-right). */
export const GAUGE_START_ANGLE = -135;
export const GAUGE_SWEEP = 270;

/** Decimal megabits per second (ISP standard): bits / 1,000,000 / seconds. */
export function bytesToMbps(bytes: number, seconds: number): number {
    if (!Number.isFinite(bytes) || !Number.isFinite(seconds) || bytes <= 0 || seconds <= 0) return 0;
    return (bytes * 8) / 1e6 / seconds;
}

export function median(values: readonly number[]): number {
    const clean = values.filter((v) => Number.isFinite(v));
    if (clean.length === 0) return 0;
    const sorted = [...clean].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/** Jitter = mean absolute difference between consecutive samples (RFC 3550 style, unsmoothed). */
export function jitter(samples: readonly number[]): number {
    const clean = samples.filter((v) => Number.isFinite(v));
    if (clean.length < 2) return 0;
    let sum = 0;
    for (let i = 1; i < clean.length; i++) sum += Math.abs(clean[i] - clean[i - 1]);
    return sum / (clean.length - 1);
}

/**
 * Trimmed mean (Ookla-style steady-state average): sorts samples, drops the
 * lowest `lowFraction` and highest `highFraction` outliers, and averages the rest.
 */
export function trimmedMean(
    values: readonly number[],
    lowFraction = 0.1,
    highFraction = 0.1
): number {
    const clean = values.filter((v) => Number.isFinite(v) && v >= 0).sort((a, b) => a - b);
    if (clean.length === 0) return 0;
    const dropLow = Math.floor(clean.length * Math.max(0, Math.min(0.45, lowFraction)));
    const dropHigh = Math.floor(clean.length * Math.max(0, Math.min(0.45, highFraction)));
    const slice = clean.slice(dropLow, clean.length - dropHigh);
    const target = slice.length > 0 ? slice : clean;
    return target.reduce((sum, v) => sum + v, 0) / target.length;
}

/**
 * Parses Cloudflare's `Server-Timing` header (`cfSpeedEdge;dur=X, cfSpeedWorker;dur=Y`)
 * and returns total server-side processing time in milliseconds so network RTT
 * excludes edge/worker execution overhead.
 */
export function parseServerTimingMs(header: string | null | undefined): number {
    if (!header) return 0;
    let total = 0;
    const regex = /cfSpeed(?:Edge|Worker)\s*;\s*dur=([\d.]+)/gi;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(header)) !== null) {
        const val = Number.parseFloat(match[1]);
        if (Number.isFinite(val) && val > 0) total += val;
    }
    return total;
}

/**
 * Position of a speed on the dial, 0..1. Each gap between ticks gets an equal
 * share of the dial and values are interpolated linearly inside a gap.
 */
export function gaugeFraction(mbps: number): number {
    if (!Number.isFinite(mbps) || mbps <= 0) return 0;
    const last = GAUGE_TICKS[GAUGE_TICKS.length - 1];
    if (mbps >= last) return 1;
    const segments = GAUGE_TICKS.length - 1;
    for (let i = 1; i < GAUGE_TICKS.length; i++) {
        const lo = GAUGE_TICKS[i - 1];
        const hi = GAUGE_TICKS[i];
        if (mbps <= hi) return (i - 1 + (mbps - lo) / (hi - lo)) / segments;
    }
    return 1;
}

/** Inverse of gaugeFraction: dial position (0..1) back to Mbps. */
export function fractionToMbps(fraction: number): number {
    if (!Number.isFinite(fraction) || fraction <= 0) return 0;
    if (fraction >= 1) return GAUGE_TICKS[GAUGE_TICKS.length - 1];
    const segments = GAUGE_TICKS.length - 1;
    const pos = fraction * segments;
    const i = Math.floor(pos);
    const lo = GAUGE_TICKS[i];
    const hi = GAUGE_TICKS[i + 1];
    return lo + (pos - i) * (hi - lo);
}

/** Needle angle in degrees (0 = 12 o'clock, clockwise positive). */
export function fractionToAngle(fraction: number): number {
    const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
    return GAUGE_START_ANGLE + f * GAUGE_SWEEP;
}

export function gaugeAngle(mbps: number): number {
    return fractionToAngle(gaugeFraction(mbps));
}

/** Point on a circle for an angle measured from 12 o'clock, clockwise. */
export function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
    const rad = (angleDeg * Math.PI) / 180;
    return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

/** Human-friendly Mbps: 1 decimal below 100, whole numbers above. */
export function formatMbps(mbps: number): string {
    if (!Number.isFinite(mbps) || mbps <= 0) return "0";
    return mbps < 100 ? mbps.toFixed(1) : Math.round(mbps).toString();
}

export interface Verdict {
    /** Short plain-English summary, e.g. "Suitable for 4K streaming on 3–4 devices". */
    headline: string;
    /** One supporting sentence about latency / upload. */
    detail: string;
}

export function verdict(downloadMbps: number, uploadMbps: number, pingMs: number): Verdict {
    let headline: string;
    if (!(downloadMbps > 0)) headline = "We could not measure your download speed";
    else if (downloadMbps < 5) headline = "Suitable for browsing, email and SD video on one device";
    else if (downloadMbps < 10) headline = "Suitable for HD streaming on one device";
    else if (downloadMbps < 25) headline = "Suitable for HD streaming and video calls on 1–2 devices";
    else if (downloadMbps < 50) headline = "Suitable for 4K streaming on 1–2 devices";
    else if (downloadMbps < 100) headline = "Suitable for 4K streaming on 3–4 devices";
    else if (downloadMbps < 250) headline = "Suitable for a busy home: several 4K streams, gaming and calls together";
    else if (downloadMbps < 500) headline = "Suitable for large households and small offices";
    else headline = "Gigabit-class: suitable for heavy multi-user and office workloads";

    const parts: string[] = [];
    if (pingMs > 0) {
        if (pingMs < 30) parts.push("Latency is excellent for gaming and video calls.");
        else if (pingMs < 60) parts.push("Latency is good for video calls and most online games.");
        else if (pingMs < 100) parts.push("Latency is acceptable; fast-paced games may feel slightly delayed.");
        else parts.push("Latency is high; video calls and games may lag.");
    }
    if (uploadMbps > 0) {
        if (uploadMbps < 5) parts.push("Upload is limited for HD video calls and large file sharing.");
        else if (uploadMbps < 20) parts.push("Upload is fine for HD video calls.");
        else parts.push("Upload is strong for video calls, cloud backup and live streaming.");
    }
    return { headline, detail: parts.join(" ") };
}

const VERCEL_REGIONS: Record<string, string> = {
    bom1: "Mumbai",
    sin1: "Singapore",
    hnd1: "Tokyo",
    kix1: "Osaka",
    icn1: "Seoul",
    hkg1: "Hong Kong",
    syd1: "Sydney",
    dxb1: "Dubai",
    fra1: "Frankfurt",
    cdg1: "Paris",
    lhr1: "London",
    dub1: "Dublin",
    arn1: "Stockholm",
    iad1: "Washington, D.C.",
    cle1: "Cleveland",
    pdx1: "Portland",
    sfo1: "San Francisco",
    gru1: "São Paulo",
    cpt1: "Cape Town",
};

const CLOUDFLARE_COLOS: Record<string, string> = {
    MAA: "Chennai",
    BLR: "Bengaluru",
    BOM: "Mumbai",
    HYD: "Hyderabad",
    DEL: "New Delhi",
    CCU: "Kolkata",
    COK: "Kochi",
    AMD: "Ahmedabad",
    PNQ: "Pune",
    NAG: "Nagpur",
    PAT: "Patna",
    CNN: "Kannur",
    IXC: "Chandigarh",
    SIN: "Singapore",
    DXB: "Dubai",
    CMB: "Colombo",
    FRA: "Frankfurt",
    LHR: "London",
    NRT: "Tokyo",
    HKG: "Hong Kong",
    SYD: "Sydney",
    SJC: "San Jose",
    IAD: "Ashburn",
};

/**
 * Label for the server that answered the ping. Handles Cloudflare IATA colo
 * codes (`MAA`, `BLR`, `BOM`), Vercel edge regions (`bom1`, `sin1`), local dev,
 * and custom NOC hosts.
 */
export function serverLabel(region: string | null | undefined, host?: string): string {
    const trimmed = (region ?? "").trim();
    const code = trimmed.toLowerCase();
    if (!code) return host ? host : "Unknown server";
    if (code === "local" || code === "dev1") return "Local dev server";

    if (host === "speed.cloudflare.com" || /^[A-Z]{3}$/.test(trimmed)) {
        const iata = trimmed.toUpperCase();
        const cfCity = CLOUDFLARE_COLOS[iata];
        if (cfCity) return `${cfCity} (${iata})`;
        if (/^[A-Z]{3}$/.test(iata)) return `Edge (${iata})`;
    }

    const city = VERCEL_REGIONS[code];
    if (city) return `${city} (Vercel edge)`;
    return host ? `${host} (${code})` : code;
}
