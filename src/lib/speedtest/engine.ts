import {
    bytesToMbps,
    jitter,
    median,
    parseServerTimingMs,
    serverLabel,
    trimmedMean,
} from "./math";

export type ActivePhase = "ping" | "download" | "upload";
export type EnginePhase = ActivePhase | "done";

export interface SpeedTestErrors {
    ping?: string;
    download?: string;
    upload?: string;
}

export interface SpeedTestSnapshot {
    phase: EnginePhase;
    /** Progress within the active phase, 0..1. */
    phaseProgress: number;
    /** Value currently displayed on the dial (Mbps). */
    liveMbps: number;
    pingMs: number | null;
    jitterMs: number | null;
    downloadMbps: number | null;
    uploadMbps: number | null;
    serverRegion: string | null;
    serverLabel: string;
    errors: SpeedTestErrors;
    completedAt: string | null;
}

export interface SpeedTestResult extends SpeedTestSnapshot {
    aborted: boolean;
}

export interface RunSpeedTestOptions {
    signal?: AbortSignal;
    baseUrl?: string;
    onUpdate?: (snapshot: SpeedTestSnapshot) => void;
}

type ProviderMode = "cloudflare" | "custom" | "same-origin";

const CLOUDFLARE_HOST = "speed.cloudflare.com";
const CLOUDFLARE_BASE = `https://${CLOUDFLARE_HOST}`;

const PING_TOTAL_SAMPLES = 14;
const PING_WARMUP_SAMPLES = 2;
const PING_GAP_MS = 40;

const DOWNLOAD_STREAMS = 4;
const DOWNLOAD_DURATION_MS = 10_000;
const DOWNLOAD_WARMUP_MS = 2_000;
const CLOUDFLARE_DOWNLOAD_BYTES = 25_000_000;

const UPLOAD_DURATION_MS = 8_000;
const UPLOAD_WARMUP_MS = 2_000;
const SAME_ORIGIN_UPLOAD_BYTES = 1_000_000; // 1 MB decimal, safely within 1 MiB server cap

const UI_TICK_MS = 100;
const ROLLING_WINDOW_MS = 1_000;
const SLICE_MS = 500;

function normalizeBaseUrl(raw?: string): { base: string; host?: string } {
    const trimmed = (raw ?? process.env.NEXT_PUBLIC_SPEEDTEST_BASE_URL ?? "")
        .trim()
        .replace(/\/+$/, "");
    if (!trimmed) return { base: "" };
    try {
        const parsed = new URL(trimmed);
        return { base: trimmed, host: parsed.host };
    } catch {
        return { base: trimmed };
    }
}

function isLocalBrowserHost(): boolean {
    if (typeof window === "undefined") return false;
    const h = window.location.hostname.toLowerCase();
    return h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "[::1]";
}

function linkAbort(parent?: AbortSignal): { controller: AbortController; cleanup: () => void } {
    const controller = new AbortController();
    if (!parent) return { controller, cleanup: () => {} };
    if (parent.aborted) {
        controller.abort(parent.reason);
        return { controller, cleanup: () => {} };
    }
    const onAbort = () => controller.abort(parent.reason);
    parent.addEventListener("abort", onAbort, { once: true });
    return {
        controller,
        cleanup: () => parent.removeEventListener("abort", onAbort),
    };
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) return Promise.resolve();
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            signal?.removeEventListener("abort", onAbort);
            resolve();
        }, ms);
        const onAbort = () => {
            clearTimeout(timer);
            resolve();
        };
        signal?.addEventListener("abort", onAbort, { once: true });
    });
}

function randomNonce(): string {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const payloadCache = new Map<number, Blob>();

function getUploadPayload(byteSize: number, contentType: string): Blob {
    const cached = payloadCache.get(byteSize);
    if (cached && cached.type === contentType) return cached;
    const buffer = new ArrayBuffer(byteSize);
    const view = new Uint8Array(buffer);
    const step = 65_536; // Web Crypto getRandomValues quota is 64 KiB per call
    for (let offset = 0; offset < view.length; offset += step) {
        crypto.getRandomValues(view.subarray(offset, Math.min(offset + step, view.length)));
    }
    const blob = new Blob([buffer], { type: contentType });
    payloadCache.set(byteSize, blob);
    return blob;
}

function chooseUploadProfile(
    mode: ProviderMode,
    measuredDownloadMbps: number | null
): { chunkBytes: number; streams: number } {
    if (mode !== "cloudflare") {
        return { chunkBytes: SAME_ORIGIN_UPLOAD_BYTES, streams: 3 };
    }
    const dl = measuredDownloadMbps ?? 50;
    if (dl < 15) return { chunkBytes: 500_000, streams: 2 };
    if (dl < 60) return { chunkBytes: 2_000_000, streams: 3 };
    if (dl < 200) return { chunkBytes: 4_000_000, streams: 4 };
    return { chunkBytes: 8_000_000, streams: 4 };
}

function describeError(err: unknown, fallback: string): string {
    if (err instanceof Error && err.message && err.name !== "AbortError") {
        return err.message;
    }
    return fallback;
}

function measureResourceRttMs(url: string, wallFallbackMs: number, serverProcessingMs: number): number {
    let rtt = wallFallbackMs;
    if (typeof performance !== "undefined" && typeof performance.getEntriesByName === "function") {
        const entries = performance.getEntriesByName(url, "resource");
        const entry = entries[entries.length - 1] as PerformanceResourceTiming | undefined;
        if (entry && entry.responseStart > entry.requestStart) {
            rtt = entry.responseStart - entry.requestStart;
        }
    }
    return Math.max(0.5, rtt - serverProcessingMs);
}

/**
 * Slices fine-grained timestamped byte records after `warmupEnd` into uniform
 * `SLICE_MS` intervals and computes Ookla-style trimmed-mean Mbps.
 */
function computeSteadyStateMbps(
    records: ReadonlyArray<{ t: number; bytes: number }>,
    warmupEnd: number,
    endTime: number,
    postWarmupBytes: number,
    totalBytes: number,
    startTime: number
): number | null {
    const steadySpanMs = endTime - warmupEnd;
    if (steadySpanMs >= SLICE_MS * 4 && postWarmupBytes > 0) {
        const sliceCount = Math.floor(steadySpanMs / SLICE_MS);
        const sliceBytes = new Array<number>(sliceCount).fill(0);
        for (const rec of records) {
            if (rec.t < warmupEnd || rec.t >= warmupEnd + sliceCount * SLICE_MS) continue;
            const idx = Math.floor((rec.t - warmupEnd) / SLICE_MS);
            if (idx >= 0 && idx < sliceCount) sliceBytes[idx] += rec.bytes;
        }
        const sliceSec = SLICE_MS / 1000;
        const sliceSpeeds = sliceBytes.map((b) => bytesToMbps(b, sliceSec));
        const activeSlices = sliceSpeeds.filter((v) => v > 0);
        if (activeSlices.length >= 4) {
            return Number(trimmedMean(sliceSpeeds, 0.1, 0.1).toFixed(1));
        }
    }

    const postWarmupSec = steadySpanMs / 1000;
    if (postWarmupBytes > 0 && postWarmupSec >= 0.25) {
        return Number(bytesToMbps(postWarmupBytes, postWarmupSec).toFixed(1));
    }

    const totalSec = (endTime - startTime) / 1000;
    if (totalBytes > 0 && totalSec >= 0.25) {
        return Number(bytesToMbps(totalBytes, totalSec).toFixed(1));
    }

    return null;
}

export async function runSpeedTest(options: RunSpeedTestOptions = {}): Promise<SpeedTestResult> {
    const { signal, onUpdate } = options;
    const { base: customBase, host: customHost } = normalizeBaseUrl(options.baseUrl);

    let mode: ProviderMode = customBase ? "custom" : "cloudflare";
    let activeBase = customBase || CLOUDFLARE_BASE;
    let activeHost = customHost || CLOUDFLARE_HOST;

    const state: SpeedTestSnapshot = {
        phase: "ping",
        phaseProgress: 0,
        liveMbps: 0,
        pingMs: null,
        jitterMs: null,
        downloadMbps: null,
        uploadMbps: null,
        serverRegion: null,
        serverLabel: customHost ?? "Selecting nearest edge…",
        errors: {},
        completedAt: null,
    };

    const emit = () => {
        if (signal?.aborted) return;
        onUpdate?.({
            ...state,
            errors: { ...state.errors },
        });
    };

    const abortedResult = (): SpeedTestResult => ({
        ...state,
        errors: { ...state.errors },
        aborted: true,
    });

    if (signal?.aborted) return abortedResult();

    // --- 0. CLOUDFLARE EDGE PROBE (detects real IATA PoP e.g. MAA = Chennai; falls back if blocked) ---
    emit();
    if (mode === "cloudflare") {
        try {
            const probeUrl = `${CLOUDFLARE_BASE}/__up?probe=1&r=${randomNonce()}`;
            const probeRes = await fetch(probeUrl, {
                method: "POST",
                headers: { "Content-Type": "text/plain" },
                body: "0",
                cache: "no-store",
                signal,
            });
            if (!probeRes.ok) throw new Error(`Edge returned HTTP ${probeRes.status}`);
            const colo = probeRes.headers.get("cf-meta-colo")?.trim() || null;
            state.serverRegion = colo;
            state.serverLabel = colo
                ? serverLabel(colo, CLOUDFLARE_HOST)
                : "Cloudflare Global Edge";
            emit();
        } catch (err) {
            if (signal?.aborted) return abortedResult();
            // Never fall back to localhost loopback (would report fake multi-gigabit RAM speed)
            if (!isLocalBrowserHost()) {
                mode = "same-origin";
                activeBase = "";
                activeHost = "";
                state.serverLabel = "Detecting server…";
                emit();
            } else {
                const msg = describeError(err, "Unable to reach Cloudflare speed-test server");
                state.errors.ping = msg;
                state.errors.download = msg;
                state.errors.upload = msg;
                state.serverLabel = "Unavailable";
                state.phase = "done";
                state.phaseProgress = 1;
                state.completedAt = new Date().toISOString();
                emit();
                return { ...state, errors: { ...state.errors }, aborted: false };
            }
        }
    }

    // --- 1. PING PHASE (14 samples, discard first 2 warm-ups, subtract server processing time) ---
    {
        const samples: number[] = [];
        let lastError: string | undefined;

        for (let i = 0; i < PING_TOTAL_SAMPLES; i++) {
            if (signal?.aborted) return abortedResult();
            const url =
                mode === "cloudflare"
                    ? `${CLOUDFLARE_BASE}/__down?bytes=0&r=${randomNonce()}`
                    : `${activeBase}/api/speedtest/ping?r=${randomNonce()}`;

            const start = performance.now();
            try {
                const res = await fetch(url, {
                    method: "GET",
                    cache: "no-store",
                    signal,
                });
                if (!res.ok) {
                    lastError = `Ping server returned HTTP ${res.status}`;
                } else {
                    if (mode === "cloudflare") {
                        await res.arrayBuffer();
                        const wall = performance.now() - start;
                        const serverMs = parseServerTimingMs(res.headers.get("server-timing"));
                        const rtt = measureResourceRttMs(url, wall, serverMs);

                        if (i >= PING_WARMUP_SAMPLES) {
                            samples.push(rtt);
                            state.pingMs = Number(median(samples).toFixed(1));
                            state.jitterMs =
                                samples.length >= 2 ? Number(jitter(samples).toFixed(1)) : 0;
                        }
                    } else {
                        const body = (await res.json().catch(() => null)) as {
                            region?: string;
                            label?: string;
                        } | null;
                        const wall = performance.now() - start;
                        const rtt = measureResourceRttMs(url, wall, 0);

                        if (state.serverRegion === null && body) {
                            const region = typeof body.region === "string" ? body.region : null;
                            state.serverRegion = region;
                            if (typeof body.label === "string" && body.label.trim()) {
                                state.serverLabel = body.label.trim();
                            } else if (activeHost && (!region || region.toLowerCase() === "local")) {
                                state.serverLabel = activeHost;
                            } else {
                                state.serverLabel = serverLabel(region, activeHost || undefined);
                            }
                        }

                        if (i >= PING_WARMUP_SAMPLES) {
                            samples.push(rtt);
                            state.pingMs = Number(median(samples).toFixed(1));
                            state.jitterMs =
                                samples.length >= 2 ? Number(jitter(samples).toFixed(1)) : 0;
                        }
                    }
                }
            } catch (err) {
                if (signal?.aborted) return abortedResult();
                lastError = describeError(err, "Unable to reach ping endpoint");
            }

            state.phaseProgress = (i + 1) / PING_TOTAL_SAMPLES;
            emit();

            if (i < PING_TOTAL_SAMPLES - 1) {
                await sleepAbortable(PING_GAP_MS, signal);
            }
        }

        if (signal?.aborted) return abortedResult();

        if (samples.length === 0) {
            state.pingMs = null;
            state.jitterMs = null;
            state.errors.ping = lastError ?? "Ping measurement failed";
            if (state.serverRegion === null) {
                state.serverLabel = activeHost || "Unavailable";
            }
        } else {
            const med = median(samples);
            state.pingMs = Number(med.toFixed(1));
            // Filter single-sample browser GC/event-loop pauses (>3x median and >50ms above median)
            // before computing jitter so one tab hiccup does not distort line stability.
            const steadyPings = samples.filter((s) => s <= Math.max(med * 3, med + 50));
            const jitterInput = steadyPings.length >= 2 ? steadyPings : samples;
            state.jitterMs =
                jitterInput.length >= 2 ? Number(jitter(jitterInput).toFixed(1)) : 0;
        }
        emit();
    }

    // --- 2. DOWNLOAD PHASE (4 parallel streams, 10 s, 2 s warm-up, trimmed-mean steady-state) ---
    if (signal?.aborted) return abortedResult();
    state.phase = "download";
    state.phaseProgress = 0;
    state.liveMbps = 0;
    emit();

    {
        const { controller: phaseAbort, cleanup } = linkAbort(signal);
        const startTime = performance.now();
        const warmupEnd = startTime + DOWNLOAD_WARMUP_MS;

        let totalBytes = 0;
        let postWarmupBytes = 0;
        let firstError: string | undefined;

        const allRecords: Array<{ t: number; bytes: number }> = [];
        const recordChunk = (now: number, byteLen: number) => {
            totalBytes += byteLen;
            if (now >= warmupEnd) {
                postWarmupBytes += byteLen;
            }
            const last = allRecords[allRecords.length - 1];
            if (last && now - last.t < 50) {
                last.bytes += byteLen;
            } else {
                allRecords.push({ t: now, bytes: byteLen });
            }
        };

        const endTimer = setTimeout(() => {
            phaseAbort.abort("download-window-elapsed");
        }, DOWNLOAD_DURATION_MS);

        const uiInterval = setInterval(() => {
            if (signal?.aborted) return;
            const now = performance.now();
            const elapsedMs = now - startTime;
            state.phaseProgress = Math.min(1, elapsedMs / DOWNLOAD_DURATION_MS);

            const windowStart = now - ROLLING_WINDOW_MS;
            let windowBytes = 0;
            for (let i = allRecords.length - 1; i >= 0; i--) {
                if (allRecords[i].t < windowStart) break;
                windowBytes += allRecords[i].bytes;
            }
            const windowSec = Math.min(ROLLING_WINDOW_MS, elapsedMs) / 1000;
            if (elapsedMs >= 200 && windowBytes > 0 && windowSec > 0) {
                const live = bytesToMbps(windowBytes, windowSec);
                state.liveMbps = Number(live.toFixed(1));
                state.downloadMbps = state.liveMbps;
            }
            emit();
        }, UI_TICK_MS);

        const runStream = async (streamIndex: number) => {
            let iter = 0;
            let consecutiveErrors = 0;
            while (!phaseAbort.signal.aborted) {
                iter += 1;
                try {
                    const url =
                        mode === "cloudflare"
                            ? `${CLOUDFLARE_BASE}/__down?bytes=${CLOUDFLARE_DOWNLOAD_BYTES}&s=${streamIndex}&k=${iter}&r=${randomNonce()}`
                            : `${activeBase}/speedtest/blob-25mb.bin?s=${streamIndex}&k=${iter}&r=${randomNonce()}`;

                    const res = await fetch(url, {
                        method: "GET",
                        cache: "no-store",
                        signal: phaseAbort.signal,
                    });
                    if (!res.ok) {
                        firstError ??= `Download server returned HTTP ${res.status}`;
                        consecutiveErrors += 1;
                        if (consecutiveErrors >= 2) break;
                        continue;
                    }
                    if (!res.body) {
                        const buf = await res.arrayBuffer();
                        recordChunk(performance.now(), buf.byteLength);
                        consecutiveErrors = 0;
                        continue;
                    }
                    consecutiveErrors = 0;
                    const reader = res.body.getReader();
                    try {
                        while (!phaseAbort.signal.aborted) {
                            const { done, value } = await reader.read();
                            if (done) break;
                            if (value && value.byteLength > 0) {
                                recordChunk(performance.now(), value.byteLength);
                            }
                        }
                    } finally {
                        reader.releaseLock();
                    }
                } catch (err) {
                    if (phaseAbort.signal.aborted) break;
                    firstError ??= describeError(err, "Download stream interrupted");
                    consecutiveErrors += 1;
                    if (consecutiveErrors >= 2) break;
                }
            }
        };

        try {
            await Promise.all(
                Array.from({ length: DOWNLOAD_STREAMS }, (_, idx) => runStream(idx))
            );
        } finally {
            clearTimeout(endTimer);
            clearInterval(uiInterval);
            cleanup();
        }

        if (signal?.aborted) return abortedResult();

        const endTime = performance.now();
        const finalDown = computeSteadyStateMbps(
            allRecords,
            warmupEnd,
            endTime,
            postWarmupBytes,
            totalBytes,
            startTime
        );

        if (finalDown !== null) {
            state.downloadMbps = finalDown;
        } else {
            state.downloadMbps = null;
            state.errors.download = firstError ?? "Download test failed — no data received";
        }

        state.liveMbps = state.downloadMbps ?? 0;
        state.phaseProgress = 1;
        emit();
    }

    // --- 3. UPLOAD PHASE (adaptive parallel XHR streams, 8 s, 2 s warm-up, trimmed-mean) ---
    if (signal?.aborted) return abortedResult();
    state.phase = "upload";
    state.phaseProgress = 0;
    state.liveMbps = 0;
    emit();

    {
        const { chunkBytes, streams } = chooseUploadProfile(mode, state.downloadMbps);
        const contentType = mode === "cloudflare" ? "text/plain" : "application/octet-stream";
        const payload = getUploadPayload(chunkBytes, contentType);

        const startTime = performance.now();
        const warmupEnd = startTime + UPLOAD_WARMUP_MS;
        const hardEnd = startTime + UPLOAD_DURATION_MS;

        let stopped = false;
        const activeXhrs = new Set<XMLHttpRequest>();

        let totalProgressBytes = 0;
        let postWarmupProgressBytes = 0;
        let confirmedChunks = 0;
        let confirmedBytes = 0;
        let lastConfirmedAt = 0;
        let firstError: string | undefined;

        const progressRecords: Array<{ t: number; bytes: number }> = [];
        const recordUploadDelta = (now: number, delta: number) => {
            if (delta <= 0) return;
            totalProgressBytes += delta;
            if (now >= warmupEnd && now <= hardEnd) {
                postWarmupProgressBytes += delta;
            }
            const last = progressRecords[progressRecords.length - 1];
            if (last && now - last.t < 50) {
                last.bytes += delta;
            } else {
                progressRecords.push({ t: now, bytes: delta });
            }
        };

        const abortAll = () => {
            stopped = true;
            activeXhrs.forEach((xhr) => {
                try {
                    xhr.abort();
                } catch {
                    // ignore
                }
            });
            activeXhrs.clear();
        };

        const onParentAbort = () => abortAll();
        signal?.addEventListener("abort", onParentAbort, { once: true });

        const endTimer = setTimeout(() => {
            abortAll();
        }, UPLOAD_DURATION_MS);

        const uiInterval = setInterval(() => {
            if (signal?.aborted) return;
            const now = performance.now();
            const elapsedMs = now - startTime;
            state.phaseProgress = Math.min(1, elapsedMs / UPLOAD_DURATION_MS);

            // Wait until the initial TCP send-buffer spike settles (~700 ms) before animating live upload
            if (elapsedMs >= 700) {
                const windowStart = Math.max(startTime + 400, now - ROLLING_WINDOW_MS);
                let windowBytes = 0;
                for (let i = progressRecords.length - 1; i >= 0; i--) {
                    if (progressRecords[i].t < windowStart) break;
                    windowBytes += progressRecords[i].bytes;
                }
                const windowSec = (now - windowStart) / 1000;
                if (windowBytes > 0 && windowSec >= 0.25) {
                    const live = bytesToMbps(windowBytes, windowSec);
                    state.liveMbps = Number(live.toFixed(1));
                    state.uploadMbps = state.liveMbps;
                }
            }
            emit();
        }, UI_TICK_MS);

        const runUploadStream = (streamIndex: number) =>
            new Promise<void>((resolve) => {
                let iter = 0;
                let consecutiveErrors = 0;

                const sendNext = () => {
                    if (stopped || signal?.aborted) {
                        resolve();
                        return;
                    }
                    iter += 1;
                    const xhr = new XMLHttpRequest();
                    activeXhrs.add(xhr);

                    let prevLoaded = 0;
                    const url =
                        mode === "cloudflare"
                            ? `${CLOUDFLARE_BASE}/__up?s=${streamIndex}&k=${iter}&r=${randomNonce()}`
                            : `${activeBase}/api/speedtest/upload?s=${streamIndex}&k=${iter}&r=${randomNonce()}`;

                    xhr.open("POST", url, true);
                    xhr.setRequestHeader("Content-Type", contentType);

                    xhr.upload.onprogress = (ev) => {
                        if (stopped || signal?.aborted) return;
                        const delta = ev.loaded - prevLoaded;
                        prevLoaded = ev.loaded;
                        if (delta > 0) {
                            recordUploadDelta(performance.now(), delta);
                        }
                    };

                    xhr.onload = () => {
                        activeXhrs.delete(xhr);
                        const now = performance.now();
                        if (xhr.status >= 200 && xhr.status < 300) {
                            // Capture any trailing bytes if final progress event didn't fire
                            if (chunkBytes > prevLoaded) {
                                recordUploadDelta(now, chunkBytes - prevLoaded);
                                prevLoaded = chunkBytes;
                            }
                            consecutiveErrors = 0;
                            confirmedChunks += 1;
                            confirmedBytes += chunkBytes;
                            lastConfirmedAt = now;
                            sendNext();
                        } else {
                            firstError ??= `Upload server returned HTTP ${xhr.status}`;
                            consecutiveErrors += 1;
                            if (consecutiveErrors >= 2) resolve();
                            else sendNext();
                        }
                    };

                    xhr.onerror = () => {
                        activeXhrs.delete(xhr);
                        if (stopped || signal?.aborted) {
                            resolve();
                            return;
                        }
                        firstError ??= "Upload connection failed";
                        consecutiveErrors += 1;
                        if (consecutiveErrors >= 2) resolve();
                        else sendNext();
                    };

                    xhr.onabort = () => {
                        activeXhrs.delete(xhr);
                        resolve();
                    };

                    try {
                        xhr.send(payload);
                    } catch (err) {
                        activeXhrs.delete(xhr);
                        firstError ??= describeError(err, "Upload stream could not start");
                        resolve();
                    }
                };

                sendNext();
            });

        try {
            await Promise.all(
                Array.from({ length: streams }, (_, idx) => runUploadStream(idx))
            );
        } finally {
            clearTimeout(endTimer);
            clearInterval(uiInterval);
            signal?.removeEventListener("abort", onParentAbort);
            abortAll();
        }

        if (signal?.aborted) return abortedResult();

        const endTime = Math.min(performance.now(), hardEnd);

        if (confirmedChunks === 0) {
            state.uploadMbps = null;
            state.errors.upload = firstError ?? "Upload test failed — server did not confirm data";
        } else {
            const steadyUp = computeSteadyStateMbps(
                progressRecords,
                warmupEnd,
                endTime,
                postWarmupProgressBytes,
                totalProgressBytes,
                startTime
            );
            const confirmedSec = Math.max(0.25, (lastConfirmedAt - startTime) / 1000);
            const confirmedMbps = Number(bytesToMbps(confirmedBytes, confirmedSec).toFixed(1));
            state.uploadMbps = steadyUp ?? confirmedMbps;
        }
    }

    // --- 4. DONE (keep the final measured value on the dial — never reset to 0) ---
    if (signal?.aborted) return abortedResult();

    state.phase = "done";
    state.phaseProgress = 1;
    state.liveMbps = state.downloadMbps ?? state.uploadMbps ?? 0;
    state.completedAt = new Date().toISOString();
    emit();

    return {
        ...state,
        errors: { ...state.errors },
        aborted: false,
    };
}
