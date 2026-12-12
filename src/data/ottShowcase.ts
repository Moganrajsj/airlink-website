import { packages } from "./packages";

/**
 * Data for the home page OTT showcase section.
 *
 * "Which OTTs come with which plan" is never hard-coded here: it is derived
 * from the live plans (Prisma) when available, falling back to `packages.ts`.
 */

export interface OttApp {
    name: string;
    logo: string;
}

/** Every OTT app Airlink bundles, in display order. */
export const ALL_OTTS: OttApp[] = [
    { name: "Jio Hotstar", logo: "/images/ott-logos/jio-hotstar-logo.webp" },
    { name: "Amazon Prime", logo: "/images/ott-logos/amazon-prime-logo.webp" },
    { name: "Sun NXT", logo: "/images/ott-logos/sun-nxt-logo.webp" },
    { name: "Zee5", logo: "/images/ott-logos/zee5-logo.webp" },
    { name: "Sony Liv", logo: "/images/ott-logos/sony-liv-logo.webp" },
    { name: "Aha", logo: "/images/ott-logos/aha-logo.webp" },
    { name: "Fancode", logo: "/images/ott-logos/fancode-logo.webp" },
    { name: "Dollywood Play", logo: "/images/ott-logos/Dollywood-Play-logo.webp" },
    { name: "OM TV", logo: "/images/ott-logos/om-tv-logo.webp" },
    { name: "Distro TV", logo: "/images/ott-logos/distro-tv-logo.webp" },
    { name: "PlayFlix", logo: "/images/ott-logos/playflix-logo.webp" },
    { name: "Hubhopper", logo: "/images/ott-logos/hubhopper-logo.webp" },
    { name: "Friday", logo: "/images/ott-logos/fiday-logo.webp" },
];

export interface OttGenreCard {
    id: string;
    title: string;
    category: string;
    ott: string;
    image: string;
    /** Hex colour for the gradient shown under the artwork (and if the image fails to load). */
    accent: string;
}

/** Genre cards for the carousel. Artwork is original — no real posters/actors. */
export const OTT_GENRE_CARDS: OttGenreCard[] = [
    { id: "cricket", title: "Live Cricket & IPL", category: "Sports", ott: "Jio Hotstar", image: "/images/ott-showcase/live-cricket.webp", accent: "#1B1464" },
    { id: "tamil", title: "Tamil Blockbusters", category: "Movies", ott: "Sun NXT", image: "/images/ott-showcase/tamil-blockbuster.webp", accent: "#B45309" },
    { id: "telugu", title: "Telugu Superhits", category: "Movies", ott: "Aha", image: "/images/ott-showcase/telugu-superhits.webp", accent: "#BE185D" },
    { id: "series", title: "Binge-worthy Web Series", category: "Originals", ott: "Zee5", image: "/images/ott-showcase/web-series.webp", accent: "#0F766E" },
    { id: "sports", title: "Live Sports & Football", category: "Sports", ott: "Sony Liv", image: "/images/ott-showcase/live-sports.webp", accent: "#15803D" },
    { id: "dubbed", title: "Hollywood Dubbed", category: "Movies", ott: "Dollywood Play", image: "/images/ott-showcase/hollywood-dubbed.webp", accent: "#6D28D9" },
    { id: "devotional", title: "Devotional & Regional", category: "Family", ott: "OM TV", image: "/images/ott-showcase/devotional-regional.webp", accent: "#CA8A04" },
    { id: "prime", title: "Prime Originals", category: "Premium", ott: "Amazon Prime", image: "/images/ott-showcase/prime-originals.webp", accent: "#0369A1" },
    { id: "fansports", title: "Live Fan Sports", category: "Sports", ott: "Fancode", image: "/images/ott-showcase/fan-sports.webp", accent: "#B91C1C" },
];

/** Minimal plan shape shared by Prisma plans and the static fallback. */
export interface PlanLike {
    speed: number;
    price: number;
    features: string;
    tag: string | null;
    isBusiness: boolean;
}

export interface PlanOttEntry {
    speed: number;
    price: number;
    isPopular: boolean;
    ottApps: string[];
}

const ALIASES: Record<string, string> = {
    fridaay: "friday",
    sonyliv: "sonyliv",
    sunnext: "sunnxt",
    jiohotstar: "jiohotstar",
    disneyhotstar: "jiohotstar",
    primevideo: "amazonprime",
};

/** Normalises OTT names so "Sony Liv", "SonyLIV" and "sonyliv" all match. */
export function normalizeOtt(name: string): string {
    const key = name.toLowerCase().replace(/[^a-z0-9]/g, "");
    return ALIASES[key] ?? key;
}

function fromStaticPackages(): PlanOttEntry[] {
    return packages.map((p) => ({
        speed: parseInt(p.speed, 10),
        price: p.price,
        isPopular: Boolean(p.isPopular),
        ottApps: p.ottApps ?? [],
    }));
}

/**
 * Builds a speed → OTT apps map for residential plans that include OTTs.
 * Uses live DB plans when they carry OTT data, otherwise `packages.ts`.
 */
export function buildPlanOttMap(plans?: PlanLike[]): PlanOttEntry[] {
    let entries: PlanOttEntry[] = [];

    if (plans && plans.length > 0) {
        entries = plans
            .filter((p) => !p.isBusiness)
            .map((p) => {
                let features: { ottApps?: unknown; isPopular?: unknown } = {};
                try {
                    features = JSON.parse(p.features);
                } catch {
                    features = {};
                }
                const ottApps = Array.isArray(features.ottApps)
                    ? features.ottApps.filter((a): a is string => typeof a === "string")
                    : [];
                return {
                    speed: p.speed,
                    price: p.price,
                    isPopular: p.tag === "Most Popular" || features.isPopular === true,
                    ottApps,
                };
            });
    }

    if (!entries.some((e) => e.ottApps.length > 0)) {
        entries = fromStaticPackages();
    }

    return entries
        .filter((e) => e.ottApps.length > 0)
        .sort((a, b) => a.speed - b.speed);
}

/** Returns true when the plan entry includes the given OTT. */
export function planIncludesOtt(entry: PlanOttEntry | undefined, ott: string): boolean {
    if (!entry) return false;
    const target = normalizeOtt(ott);
    return entry.ottApps.some((a) => normalizeOtt(a) === target);
}

/** Cheapest plan that includes the given OTT. */
export function getMinPlanForOtt(map: PlanOttEntry[], ott: string): PlanOttEntry | undefined {
    return map.find((entry) => planIncludesOtt(entry, ott));
}
