"use client";

import React from "react";
import Hero, { type HeroSlide } from "@/components/sections/Hero";

interface BannerCarouselProps {
    banners: HeroSlide[];
}

export default function BannerCarousel({ banners }: BannerCarouselProps) {
    return <Hero banners={banners} />;
}
