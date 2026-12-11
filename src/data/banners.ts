export interface Banner {
    id: string;
    title: string;
    subtitle: string | null;
    offerHighlight: string | null;
    imageUrl: string | null;
    ctaText: string | null;
    ctaLink: string | null;
    bannerType: string;
    status: boolean;
    createdAt: Date;
}

export interface HeroImagePreset {
    id: string;
    label: string;
    imageUrl: string;
    defaultTitle: string;
    defaultSubtitle: string;
    defaultHighlight: string;
    defaultCtaText: string;
    defaultCtaLink: string;
    isPrimarySignature?: boolean;
}

export const HERO_IMAGE_PRESETS: HeroImagePreset[] = [
    {
        id: "hero-primary",
        label: "Primary Brand Hero",
        imageUrl: "/images/home_hero_new.webp",
        defaultTitle: "FUTURE-READY Fiber for Homes",
        defaultSubtitle:
            "Experience lightning-fast fiber internet with reliable connectivity. Delivering high-speed broadband across Tamil Nadu with consistent performance.",
        defaultHighlight: "High-Speed Fiber Across Tamil Nadu",
        defaultCtaText: "Check Availability",
        defaultCtaLink: "/coverage",
        isPrimarySignature: true,
    },
    {
        id: "family-wifi",
        label: "Family Home Wi-Fi",
        imageUrl: "/images/hero/hero-family-wifi.webp",
        defaultTitle: "Fast Home Wi-Fi For Every Moment",
        defaultSubtitle:
            "Keep the whole family connected at once — online classes, video calls, and HD streaming across every room without slowdowns.",
        defaultHighlight: "Unlimited Family Fiber • Zero Data Caps",
        defaultCtaText: "Explore Family Plans",
        defaultCtaLink: "/plans",
    },
    {
        id: "router-setup",
        label: "Plug & Play Router",
        imageUrl: "/images/hero/hero-router-setup.webp",
        defaultTitle: "Plug & Play High-Speed Fiber",
        defaultSubtitle:
            "Get quick doorstep fiber installation with a pre-configured dual-band Wi-Fi router across Dharmapuri, Chennai & Tamil Nadu.",
        defaultHighlight: "Free Dual-Band Router • ₹0 Installation",
        defaultCtaText: "Book Free Installation",
        defaultCtaLink: "/coverage",
    },
    {
        id: "ott-smart-tv",
        label: "4K Smart TV & OTT Box",
        imageUrl: "/images/hero/hero-ott-smart-tv.webp",
        defaultTitle: "Non-Stop 4K TV Entertainment",
        defaultSubtitle:
            "Turn your living room into a smart cinema with Disney+ Hotstar, SonyLIV, Zee5, Sun NXT, and 4K OTT streaming on your TV.",
        defaultHighlight: "20+ OTT Apps • 4K Smart Box Ready",
        defaultCtaText: "View OTT Bundles",
        defaultCtaLink: "/plans",
    },
    {
        id: "couple-wfh",
        label: "Work & Stream Seamlessly",
        imageUrl: "/images/hero/hero-couple-wfh.webp",
        defaultTitle: "Work, Stream & Browse Seamlessly",
        defaultSubtitle:
            "Move in and get connected fast — crystal-clear video meetings by day and buffer-free movies by evening on rock-solid fiber.",
        defaultHighlight: "99.9% Reliable Uptime • Symmetric Speeds",
        defaultCtaText: "Check Availability",
        defaultCtaLink: "/coverage",
    },
];

export const staticHeroBanners: Banner[] = HERO_IMAGE_PRESETS.map((preset) => ({
    id: preset.id,
    title: preset.defaultTitle,
    subtitle: preset.defaultSubtitle,
    offerHighlight: preset.defaultHighlight,
    imageUrl: preset.imageUrl,
    ctaText: preset.defaultCtaText,
    ctaLink: preset.defaultCtaLink,
    bannerType: "hero",
    status: true,
    createdAt: new Date("2026-05-16T00:00:00Z"),
}));

export const staticAnnouncementBanners: Banner[] = [
    {
        id: "ann-1",
        title: "Flash Sale: Zero Installation Cost on All Premium Fiber Plans!",
        subtitle: "Valid for limited time only",
        offerHighlight: "Free Installation",
        imageUrl: null,
        ctaText: "Check Plans",
        ctaLink: "/plans",
        bannerType: "announcement",
        status: true,
        createdAt: new Date("2026-05-16T00:00:00Z"),
    },
];

export const staticPromoBanners: Banner[] = [
    {
        id: "promo-ipl",
        title: "IPL Season Special",
        subtitle: "Stream every live match in buffer-free 4K UHD — JioHotstar included free with 200 Mbps & above fiber plans.",
        offerHighlight: "JioHotstar 4K Included",
        imageUrl: "/images/banners/promo-ipl-cricket.webp",
        ctaText: "Claim IPL Offer",
        ctaLink: "/plans",
        bannerType: "promo",
        status: true,
        createdAt: new Date("2026-05-16T00:00:00Z"),
    },
    {
        id: "promo-ott",
        title: "Unlimited 4K OTT Mega Bundle",
        subtitle: "Get Amazon Prime, JioHotstar, Sun NXT, Zee5 & SonyLIV bundled into one high-speed home fiber plan.",
        offerHighlight: "₹2,000+ OTT Value Included",
        imageUrl: "/images/banners/promo-ott-cinema.webp",
        ctaText: "Explore OTT Plans",
        ctaLink: "/plans",
        bannerType: "promo",
        status: true,
        createdAt: new Date("2026-05-16T00:00:00Z"),
    },
    {
        id: "promo-zero-install",
        title: "Zero Installation Flash Offer",
        subtitle: "Switch to Airlink Fiber in Dharmapuri or Chennai with free doorstep setup, dual-band Wi-Fi router & 24-hour activation.",
        offerHighlight: "₹0 Setup + Free Wi-Fi Router",
        imageUrl: "/images/banners/promo-zero-install.webp",
        ctaText: "Book Free Install",
        ctaLink: "/contact",
        bannerType: "promo",
        status: true,
        createdAt: new Date("2026-05-16T00:00:00Z"),
    },
];
