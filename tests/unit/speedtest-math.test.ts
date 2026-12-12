import { describe, expect, it } from "vitest";
import {
    bytesToMbps,
    formatMbps,
    fractionToAngle,
    fractionToMbps,
    GAUGE_START_ANGLE,
    GAUGE_SWEEP,
    GAUGE_TICKS,
    gaugeAngle,
    gaugeFraction,
    jitter,
    median,
    parseServerTimingMs,
    polarToCartesian,
    serverLabel,
    trimmedMean,
    verdict,
} from "@/lib/speedtest/math";

describe("bytesToMbps", () => {
    it("uses decimal megabits (bits / 1e6), not mebibits", () => {
        // 12,500,000 bytes in 1 second = 100,000,000 bits/s = 100 Mbps exactly
        expect(bytesToMbps(12_500_000, 1)).toBeCloseTo(100, 6);
        // 1,000,000 bytes in 8 seconds = 1 Mbps exactly
        expect(bytesToMbps(1_000_000, 8)).toBeCloseTo(1, 6);
        // Confirm it is NOT dividing by 1024*1024 (~95.367)
        expect(bytesToMbps(12_500_000, 1)).toBeGreaterThan(99.9);
    });

    it("returns 0 for invalid, zero, or negative inputs", () => {
        expect(bytesToMbps(0, 5)).toBe(0);
        expect(bytesToMbps(1_000_000, 0)).toBe(0);
        expect(bytesToMbps(-500, 2)).toBe(0);
        expect(bytesToMbps(1000, -1)).toBe(0);
        expect(bytesToMbps(Number.NaN, 1)).toBe(0);
        expect(bytesToMbps(1000, Number.POSITIVE_INFINITY)).toBe(0);
    });
});

describe("median", () => {
    it("computes exact median for odd and even arrays without mutating input", () => {
        const odd = [35, 12, 19, 100, 14];
        expect(median(odd)).toBe(19);
        expect(odd).toEqual([35, 12, 19, 100, 14]);

        expect(median([40, 10, 20, 30])).toBe(25);
        expect(median([18.5])).toBe(18.5);
    });

    it("ignores non-finite values and returns 0 when empty", () => {
        expect(median([])).toBe(0);
        expect(median([Number.NaN, Number.POSITIVE_INFINITY])).toBe(0);
        expect(median([10, Number.NaN, 30, 20])).toBe(20);
    });
});

describe("jitter", () => {
    it("computes mean absolute difference between consecutive samples", () => {
        // |14-10| = 4, |12-14| = 2, |18-12| = 6 => (4+2+6)/3 = 4
        expect(jitter([10, 14, 12, 18])).toBeCloseTo(4, 6);
        expect(jitter([20, 20, 20])).toBe(0);
    });

    it("returns 0 when fewer than two finite samples exist", () => {
        expect(jitter([])).toBe(0);
        expect(jitter([15])).toBe(0);
        expect(jitter([15, Number.NaN])).toBe(0);
    });
});

describe("non-linear gauge mapping", () => {
    it("maps every scale tick evenly across 0..1 and -135..+135 degrees", () => {
        const segments = GAUGE_TICKS.length - 1;
        GAUGE_TICKS.forEach((tick, idx) => {
            const expectedFraction = idx / segments;
            const expectedAngle = GAUGE_START_ANGLE + expectedFraction * GAUGE_SWEEP;
            expect(gaugeFraction(tick)).toBeCloseTo(expectedFraction, 6);
            expect(gaugeAngle(tick)).toBeCloseTo(expectedAngle, 6);
        });
    });

    it("gives 100 Mbps generous needle travel (62.5% of dial, not 10%)", () => {
        expect(gaugeFraction(50)).toBeCloseTo(0.5, 6);
        expect(gaugeAngle(50)).toBeCloseTo(0, 6);
        expect(gaugeFraction(100)).toBeCloseTo(5 / 8, 6);
        expect(gaugeAngle(100)).toBeCloseTo(33.75, 6);
    });

    it("interpolates linearly within each segment and clamps out-of-range inputs", () => {
        // 75 Mbps is halfway between 50 (index 4) and 100 (index 5)
        expect(gaugeFraction(75)).toBeCloseTo(4.5 / 8, 6);
        expect(gaugeFraction(-10)).toBe(0);
        expect(gaugeFraction(Number.NaN)).toBe(0);
        expect(gaugeFraction(2500)).toBe(1);
        expect(gaugeAngle(2500)).toBe(135);
        expect(fractionToAngle(-0.5)).toBe(-135);
        expect(fractionToAngle(1.5)).toBe(135);
    });

    it("round-trips between Mbps and fraction", () => {
        for (const mbps of [0, 2.5, 5, 17.5, 50, 100, 175, 500, 1000]) {
            expect(fractionToMbps(gaugeFraction(mbps))).toBeCloseTo(mbps, 6);
        }
        expect(fractionToMbps(-1)).toBe(0);
        expect(fractionToMbps(2)).toBe(1000);
    });
});

describe("polarToCartesian", () => {
    it("measures angles clockwise from 12 o'clock", () => {
        const top = polarToCartesian(110, 110, 75, 0);
        expect(top.x).toBeCloseTo(110, 5);
        expect(top.y).toBeCloseTo(35, 5);

        const right = polarToCartesian(110, 110, 75, 90);
        expect(right.x).toBeCloseTo(185, 5);
        expect(right.y).toBeCloseTo(110, 5);

        const left = polarToCartesian(110, 110, 75, -90);
        expect(left.x).toBeCloseTo(35, 5);
        expect(left.y).toBeCloseTo(110, 5);
    });
});

describe("formatMbps", () => {
    it("formats sub-100 with one decimal and 100+ as whole numbers", () => {
        expect(formatMbps(0)).toBe("0");
        expect(formatMbps(-5)).toBe("0");
        expect(formatMbps(38.24)).toBe("38.2");
        expect(formatMbps(99.9)).toBe("99.9");
        expect(formatMbps(100)).toBe("100");
        expect(formatMbps(248.7)).toBe("249");
    });
});

describe("verdict", () => {
    it("returns plain-English guidance across speed tiers", () => {
        expect(verdict(0, 0, 0).headline).toContain("could not measure");
        expect(verdict(75, 50, 18).headline).toContain("4K streaming on 3–4 devices");
        expect(verdict(75, 50, 18).detail).toContain("Latency is excellent");
        expect(verdict(75, 50, 18).detail).toContain("Upload is strong");
        expect(verdict(600, 400, 120).headline).toContain("Gigabit-class");
        expect(verdict(600, 400, 120).detail).toContain("Latency is high");
    });
});

describe("serverLabel", () => {
    it("formats Vercel regions, local dev, and custom hosts honestly", () => {
        expect(serverLabel("bom1")).toBe("Mumbai (Vercel edge)");
        expect(serverLabel("BOM1")).toBe("Mumbai (Vercel edge)");
        expect(serverLabel("sin1")).toBe("Singapore (Vercel edge)");
        expect(serverLabel("MAA", "speed.cloudflare.com")).toBe("Chennai (MAA)");
        expect(serverLabel("BLR", "speed.cloudflare.com")).toBe("Bengaluru (BLR)");
        expect(serverLabel("BOM")).toBe("Mumbai (BOM)");
        expect(serverLabel("XYZ", "speed.cloudflare.com")).toBe("Edge (XYZ)");
        expect(serverLabel("local")).toBe("Local dev server");
        expect(serverLabel("dev1")).toBe("Local dev server");
        expect(serverLabel("maa1", "speed.airlink.in")).toBe("speed.airlink.in (maa1)");
        expect(serverLabel(null, "speed.airlink.in")).toBe("speed.airlink.in");
        expect(serverLabel("")).toBe("Unknown server");
    });
});

describe("trimmedMean", () => {
    it("drops low and high outliers before averaging steady-state slices", () => {
        // 10 values: drop lowest 1 (2) and highest 1 (500) -> average eight 50s = 50
        expect(trimmedMean([2, 50, 50, 50, 50, 50, 50, 50, 50, 500], 0.1, 0.1)).toBeCloseTo(50, 6);
        expect(trimmedMean([])).toBe(0);
    });
});

describe("parseServerTimingMs", () => {
    it("sums cfSpeedEdge and cfSpeedWorker durations from Server-Timing header", () => {
        const header = 'cfSpeedEdge;dur=7, cfSpeedWorker;dur=23.5, cfL4;desc="?rtt=9859"';
        expect(parseServerTimingMs(header)).toBeCloseTo(30.5, 6);
        expect(parseServerTimingMs(null)).toBe(0);
        expect(parseServerTimingMs("")).toBe(0);
    });
});
