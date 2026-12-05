'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import AnimatedMascot from '@/components/mascot/AnimatedMascot';
import { useSmoothScroll } from '@/components/motion/SmoothScrollProvider';
import { useApp } from '@/context/AppContext';
import { ArrowDown, Box, Flame, Lock, Sparkles, ShieldCheck, Truck, ChevronRight } from 'lucide-react';
import { formatINR } from '@/lib/domain/formatters';

const HeroGridBackground = dynamic(
  () => import('@/components/hero/HeroGridBackground'),
  { ssr: false }
);

interface ImmersiveHeroProps {
  onExplore: () => void;
}

export default function ImmersiveHero({ onExplore }: ImmersiveHeroProps) {
  const { products, openFitStudio } = useApp();
  const { scrollYRef } = useSmoothScroll();

  const heroRef = useRef<HTMLElement>(null);
  const leftColRef = useRef<HTMLDivElement>(null);
  const rightColRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0, isInside: false });

  // Showcase up to 3 flagship live fits in the interactive lookbook deck
  const showcaseFits = products
    .filter((p) => p.stockCount > 0)
    .slice(0, 3);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeFit = showcaseFits[activeIndex] ?? products[0];

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    pointerRef.current = {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((e.clientY - rect.top) / rect.height) * 2 - 1),
      isInside: true,
    };
  };

  const handlePointerLeave = () => {
    pointerRef.current.isInside = false;
  };

  // Auto-cycle lookbook spotlight every 5s unless user interacts
  useEffect(() => {
    if (showcaseFits.length <= 1) return;
    const id = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % showcaseFits.length);
    }, 5000);
    return () => clearInterval(id);
  }, [showcaseFits.length]);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero || typeof window === 'undefined') return;
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia(hero);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      if (leftColRef.current) {
        const items = leftColRef.current.querySelectorAll<HTMLElement>('[data-hero-stagger]');
        gsap.from(items, {
          y: 26,
          opacity: 0,
          duration: 0.7,
          stagger: 0.08,
          ease: 'power3.out',
        });

        gsap.to(leftColRef.current, {
          y: -36,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      if (rightColRef.current) {
        gsap.from(rightColRef.current, {
          x: 32,
          opacity: 0,
          duration: 0.85,
          delay: 0.12,
          ease: 'power3.out',
        });

        gsap.to(rightColRef.current, {
          y: -55,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={heroRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full min-h-[100svh] flex flex-col justify-between bg-[#08080C] text-white overflow-hidden select-none"
    >
      {/* 0. SUBTLE WEBGL GRID + D2C BERRY/PLUM ATMOSPHERIC GLOW */}
      <div className="opacity-55 pointer-events-none">
        <HeroGridBackground scrollYRef={scrollYRef} pointerRef={pointerRef} />
      </div>
      <div
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          background:
            'radial-gradient(circle at 18% 28%, rgba(114, 17, 51, 0.48) 0%, transparent 52%), radial-gradient(circle at 82% 35%, rgba(255, 77, 0, 0.22) 0%, transparent 48%), linear-gradient(180deg, rgba(8,8,12,0.35) 0%, rgba(8,8,12,0.88) 100%)',
        }}
        aria-hidden="true"
      />

      {/* 1. MAIN EDITORIAL 12-COLUMN STAGE */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-8 flex-1 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center w-full">
          {/* LEFT COLUMN: BOLD D2C HEADLINE, METRICS & CTAS */}
          <div ref={leftColRef} className="lg:col-span-7 space-y-6 text-left">
            {/* Live Drop Pill */}
            <div
              data-hero-stagger
              className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#3B091C]/80 border border-[#FF4D00]/40 backdrop-blur-md text-xs font-mono"
            >
              <span className="w-2 h-2 rounded-full bg-[#CCFF00] animate-pulse" />
              <span className="text-[#FDF8F9] font-bold tracking-wider uppercase">
                DROP 04 LIVE • ZERO-OVERSELL ENGINE
              </span>
            </div>

            {/* Big Fredoka Editorial Headline */}
            <h1
              data-hero-stagger
              className="font-heading font-semibold text-4xl sm:text-6xl lg:text-[66px] text-[#FDF8F9] tracking-tight leading-[1.03]"
            >
              WEAR THE DROP.{' '}
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#CCFF00] via-[#FF8A3D] to-[#FF4D00]">
                LOCK YOUR FIT.
              </span>
            </h1>

            {/* Value Prop */}
            <p
              data-hero-stagger
              className="text-sm sm:text-lg text-zinc-300 font-sans max-w-xl leading-relaxed"
            >
              Limited streetwear drops backed by real-time{' '}
              <strong className="text-white">3D volumetric fit biometrics</strong>,{' '}
              <strong className="text-[#CCFF00]">10-minute atomic stock locks</strong>, and{' '}
              <strong className="text-[#FF4D00]">24-hour Local Vault</strong> city hub returns.
            </p>

            {/* Primary & Secondary Action Buttons */}
            <div data-hero-stagger className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onExplore}
                className="px-7 py-3.5 rounded-full bg-[#CCFF00] hover:bg-[#b8e600] active:scale-95 text-black font-heading font-bold text-sm sm:text-base shadow-[0_0_32px_rgba(204,255,0,0.35)] transition-all inline-flex items-center gap-2 group"
              >
                <span>Shop Live Drops</span>
                <ArrowDown className="w-4 h-4 group-hover:translate-y-0.5 transition-transform" />
              </button>

              {activeFit && (
                <button
                  type="button"
                  onClick={() => openFitStudio(activeFit)}
                  className="px-6 py-3.5 rounded-full bg-[#181822]/90 hover:bg-[#232332] border border-white/20 text-white font-mono text-xs sm:text-sm font-semibold transition-all inline-flex items-center gap-2"
                >
                  <Box className="w-4 h-4 text-[#FF4D00]" />
                  <span>Try 3D Fit Studio</span>
                </button>
              )}
            </div>

            {/* 3 Neo-Brutalist Proof Pills */}
            <div
              data-hero-stagger
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 max-w-2xl"
            >
              <div className="p-3 rounded-2xl bg-[#14141D]/85 backdrop-blur-md border border-white/10 flex items-center gap-3">
                <div className="p-2 rounded-xl bg-[#CCFF00]/15 text-[#CCFF00]">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-mono font-bold text-white">10-Min Lock</div>
                  <div className="text-[10px] font-mono text-zinc-400">ACID Zero-Oversell</div>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#14141D]/85 backdrop-blur-md border border-white/10 flex items-center gap-3">
                <div className="p-2 rounded-xl bg-[#FF4D00]/15 text-[#FF4D00]">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-mono font-bold text-white">3D Fit Check</div>
                  <div className="text-[10px] font-mono text-zinc-400">Live Tension Mesh</div>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#14141D]/85 backdrop-blur-md border border-white/10 flex items-center gap-3">
                <div className="p-2 rounded-xl bg-[#721133]/50 text-pink-300">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-mono font-bold text-white">Local Vault</div>
                  <div className="text-[10px] font-mono text-zinc-400">24h Hubs • -10% Off</div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: POLAROID LOOKBOOK SHOWCASE + MASCOT COMPANION */}
          <div ref={rightColRef} className="lg:col-span-5 relative flex flex-col items-center">
            {activeFit && (
              <div className="relative w-full max-w-md">
                {/* Back Accent Polaroid Layer */}
                <div
                  className="hidden sm:block absolute -inset-2 rounded-[32px] bg-gradient-to-br from-[#721133] via-[#3B091C] to-[#FF4D00]/60 rotate-3 opacity-80 pointer-events-none"
                  aria-hidden="true"
                />

                {/* Main Polaroid Fit Card */}
                <div
                  onClick={() => openFitStudio(activeFit)}
                  className="relative bg-[#15151E] border-2 border-white/15 hover:border-[#CCFF00]/70 rounded-[28px] p-4 shadow-[0_28px_70px_rgba(0,0,0,0.85)] cursor-pointer transition-all group"
                >
                  {/* Image Stage */}
                  <div className="relative w-full aspect-[4/4.2] rounded-[20px] overflow-hidden bg-black border border-white/10">
                    <img
                      src={activeFit.image}
                      alt={activeFit.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />

                    {/* Top Urgency Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-full bg-black/85 backdrop-blur-md border border-[#CCFF00]/50 text-[#CCFF00] font-mono text-[10px] font-bold flex items-center gap-1.5">
                        <Flame className="w-3 h-3" />
                        ONLY {activeFit.stockCount} LEFT
                      </span>
                      <span className="px-3 py-1 rounded-full bg-[#FF4D00] text-white font-mono text-[10px] font-bold">
                        {activeFit.batchCode || 'LIVE DROP'}
                      </span>
                    </div>

                    {/* Bottom Overlay Bar */}
                    <div className="absolute bottom-3 left-3 right-3 p-3 rounded-2xl bg-black/80 backdrop-blur-md border border-white/15 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono text-zinc-400 uppercase block">
                          {activeFit.brand}
                        </span>
                        <h2 className="font-heading font-semibold text-base sm:text-lg text-white truncate">
                          {activeFit.title}
                        </h2>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-heading font-bold text-lg text-[#CCFF00]">
                          {formatINR(activeFit.price)}
                        </div>
                        <span className="text-[10px] font-mono text-zinc-300 flex items-center justify-end gap-0.5">
                          <span>3D Fit</span>
                          <ChevronRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Fit Switcher Strip */}
                  <div
                    className="mt-3 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1.5">
                      {showcaseFits.map((fit, idx) => (
                        <button
                          key={fit.id}
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          aria-label={`Preview ${fit.title}`}
                          className={`flex items-center gap-1.5 p-1 pr-2.5 rounded-full border text-[10px] font-mono transition-all ${
                            idx === activeIndex
                              ? 'bg-[#CCFF00] text-black border-[#CCFF00] font-bold'
                              : 'bg-white/5 text-zinc-400 border-white/10 hover:text-white'
                          }`}
                        >
                          <img
                            src={fit.image}
                            alt=""
                            className="w-5 h-5 rounded-full object-cover"
                          />
                          <span className="hidden sm:inline max-w-[78px] truncate">
                            {fit.title.split(' ')[0]}
                          </span>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => openFitStudio(activeFit)}
                      className="text-[11px] font-mono text-[#FF4D00] hover:text-white font-bold flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Lock Size</span>
                    </button>
                  </div>
                </div>

                {/* Floating Jumping Mascot Companion Badge */}
                <div className="hidden sm:block absolute -bottom-10 -left-12 z-20 pointer-events-none">
                  <AnimatedMascot size={130} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. KINETIC ATELIER MARQUEE TICKER */}
      <div className="relative z-20 w-full border-t border-white/10 bg-[#0D0D14]/90 backdrop-blur-md py-2.5 overflow-hidden">
        <div className="flex items-center gap-8 whitespace-nowrap animate-marquee text-[11px] font-mono tracking-widest uppercase text-zinc-400">
          <span>DROP. FIT. LOCK.</span>
          <span className="text-[#CCFF00]">•</span>
          <span>ACID-TRANSACTIONAL RESERVATIONS</span>
          <span className="text-[#FF4D00]">•</span>
          <span>3D VOLUMETRIC FIT STUDIO</span>
          <span className="text-[#CCFF00]">•</span>
          <span>BENGALURU • MUMBAI • DELHI NCR HUBS</span>
          <span className="text-[#FF4D00]">•</span>
          <span>10% LOCAL VAULT INSTANT DEALS</span>
          <span className="text-[#CCFF00]">•</span>
          <span>DROP. FIT. LOCK.</span>
          <span className="text-[#FF4D00]">•</span>
          <span>ACID-TRANSACTIONAL RESERVATIONS</span>
          <span className="text-[#CCFF00]">•</span>
          <span>3D VOLUMETRIC FIT STUDIO</span>
        </div>
      </div>
    </section>
  );
}
