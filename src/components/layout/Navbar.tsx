"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, ArrowUpRight, Phone, Mail, MapPin, UserRound } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);
  const navLinks = [
    { name: 'Home', href: '/' },
    { name: 'Plans', href: '/plans' },
    { name: 'Infrastructure', href: '/infrastructure' },
    { name: 'Speed Test', href: '/speed-test' },
    { name: 'Coverage', href: '/coverage' },
    { name: 'Shop', href: '/shop' },
    { name: 'About', href: '/about' },
    { name: 'Careers', href: '/careers' },
    { name: 'Contact', href: '/contact' }
  ];

  return (
    <header className={`fixed top-0 left-0 w-full z-[100] transition-all duration-500 navbar ${scrolled ? 'shadow-md' : ''}`}>
      {/* Top Thin Bar */}
      <div className={`w-full bg-secondary text-white/85 transition-all duration-300 overflow-hidden ${scrolled ? 'max-h-0 opacity-0 py-0' : 'max-h-12 opacity-100 py-1.5'}`}>
        <div className="container mx-auto px-4 sm:px-6 flex justify-between items-center gap-2 text-[11px] sm:text-xs font-medium tracking-wide">
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <a href="tel:+919344584000" className="flex items-center gap-1.5 sm:gap-2 hover:text-primary transition-colors whitespace-nowrap">
              <Phone size={12} className="text-primary shrink-0" />
              <span>+91 93445 84000</span>
              <span className="hidden sm:inline text-white/40">|</span>
              <span className="hidden sm:inline">+91 93452 17979</span>
            </a>
            <a href="mailto:info@srirambroadband.com" className="hidden md:flex items-center gap-2 hover:text-primary transition-colors whitespace-nowrap">
              <Mail size={12} className="text-primary shrink-0" /> info@srirambroadband.com
            </a>
          </div>
          <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
            <MapPin size={12} className="text-primary shrink-0" />
            <span>Dharmapuri <span className="text-white/30 mx-0.5 sm:mx-1">|</span> Chennai</span>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <nav className={`relative w-full transition-all duration-500 ${scrolled ? 'bg-white/95 backdrop-blur-xl py-2 border-b border-gray-100' : 'bg-white py-2.5 sm:py-3'}`}>
        <div className="container mx-auto px-4 sm:px-6 flex justify-between items-center gap-3">

          {/* Logo and Brand Line */}
          <Link href="/" className="group flex flex-col pt-0.5 shrink-0">
            <Image
              src="/airlink-logo.png"
              alt="Airlink Broadband"
              width={200}
              height={64}
              className="h-10 sm:h-12 md:h-16 w-auto object-contain"
              priority
            />
          </Link>

          {/* Desktop Nav */}
          <ul className="hidden xl:flex items-center gap-4 2xl:gap-6">
            {navLinks.map((link) => {
              const isActive = pathname === link.href || (pathname.startsWith('/plans') && link.name === 'Plans');
              return (
                <li key={link.name} className="shrink-0">
                  <Link
                    href={link.href}
                    className={`text-[12px] 2xl:text-[13px] font-black uppercase tracking-wider 2xl:tracking-widest whitespace-nowrap transition-all duration-300 relative group py-2 
                                            ${isActive ? 'text-primary' : 'text-secondary/70 hover:text-secondary'}`}
                  >
                    {link.name}
                    <span className={`absolute -bottom-1 left-0 h-[2px] rounded-full bg-primary transition-all duration-300 
                                            ${isActive ? 'w-full' : 'w-0 group-hover:w-full'}`}></span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Right Side Buttons */}
          <div className="hidden xl:flex items-center gap-5 shrink-0">
            <Link href="/contact" className="btn-primary py-2.5 px-5 2xl:px-6 text-xs whitespace-nowrap flex items-center gap-2">
              Get Connected <ArrowUpRight size={15} strokeWidth={3} />
            </Link>
          </div>

          {/* Mobile Quick Call + Menu Btn */}
          <div className="xl:hidden flex items-center gap-2">
            <a
              href="tel:+919345217979"
              aria-label="Call Airlink Broadband"
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#FACC15] text-[#0A192F] font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-transform"
            >
              <Phone size={15} strokeWidth={2.5} />
              <span className="hidden sm:inline">Call Now</span>
            </a>
            <button
              type="button"
              aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isOpen}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-surface border border-gray-200 text-secondary active:scale-95 transition-transform"
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? <X size={22} strokeWidth={2.5} /> : <Menu size={22} strokeWidth={2.5} />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Overlay */}
        <AnimatePresence>
          {isOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsOpen(false)}
                className="xl:hidden fixed inset-x-0 top-full h-screen bg-[#0A192F]/40 backdrop-blur-[2px] z-10"
                aria-hidden="true"
              />
              <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.24, ease: "easeOut" }}
                className="xl:hidden absolute top-full left-0 w-full z-20 bg-white border-t border-gray-100 shadow-[0_24px_48px_rgba(10,25,47,0.18)] overflow-hidden"
              >
                <div className="flex flex-col p-4 sm:p-6 gap-1 max-h-[calc(100dvh-88px)] overflow-y-auto">
                  {navLinks.map((link) => {
                    const isActive = pathname === link.href || (pathname.startsWith('/plans') && link.name === 'Plans');
                    return (
                      <Link
                        key={link.name}
                        href={link.href}
                        onClick={() => setIsOpen(false)}
                        className={`text-sm font-black px-4 py-3 rounded-xl flex items-center justify-between group transition-all duration-200 uppercase tracking-[0.14em]
                                                ${isActive ? 'bg-primary text-secondary shadow-sm' : 'text-secondary/85 hover:bg-surface hover:text-secondary'}`}
                      >
                        {link.name}
                        <ArrowUpRight className={`transition-opacity ${isActive ? 'opacity-100' : 'opacity-40 group-hover:opacity-100'}`} size={17} />
                      </Link>
                    );
                  })}

                  <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-2 gap-2.5">
                    <a
                      href="tel:+919345217979"
                      className="bg-[#FACC15] text-[#0A192F] py-3.5 px-3 rounded-xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Phone size={15} /> Call Now
                    </a>
                    <Link
                      href="/contact"
                      onClick={() => setIsOpen(false)}
                      className="bg-[#0A192F] text-white py-3.5 px-3 rounded-xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-md"
                    >
                      Get Connected <ArrowUpRight size={15} className="stroke-2" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </nav>
    </header>
  );
};

export default Navbar;
