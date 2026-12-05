'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useApp } from '@/context/AppContext';
import { Box, Sliders, Sparkles, ArrowRight } from 'lucide-react';
import { formatINR } from '@/lib/domain/formatters';

export default function FitStudioSpotlight() {
  const { products, openFitStudio } = useApp();
  const sectionRef = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const featured =
    products.find((p) => p.modelType === 'hoodie' && p.stockCount > 0) ??
    products.find((p) => p.stockCount > 0) ??
    products[0];

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof window === 'undefined') return;
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia(el);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const reveals = el.querySelectorAll<HTMLElement>('[data-reveal]');
      gsap.from(reveals, {
        y: 26,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 80%',
          once: true,
        },
      });

      if (imageRef.current) {
        gsap.fromTo(
          imageRef.current,
          { scale: 1.06, yPercent: -3 },
          {
            scale: 1,
            yPercent: 3,
            ease: 'none',
            scrollTrigger: {
              trigger: el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          }
        );
      }
    });

    return () => mm.revert();
  }, []);

  if (!featured) return null;

  return (
    <section
      ref={sectionRef}
      className="relative w-full py-20 bg-[#0A0A0D] border-t border-white/10 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left: Editorial Copy */}
        <div className="lg:col-span-6 space-y-6">
          <div
            data-reveal
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF5A1F]/15 border border-[#FF5A1F]/30 text-[#FF5A1F] text-xs font-mono font-bold uppercase"
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D Volumetric Fit Studio</span>
          </div>

          <h2
            data-reveal
            className="font-heading font-semibold text-3xl sm:text-5xl text-white tracking-tight leading-tight"
          >
            Dial your exact drape before you lock a single unit.
          </h2>

          <p data-reveal className="text-sm sm:text-base text-zinc-400 font-sans leading-relaxed max-w-xl">
            Adjust chest, waist, height, or footwear dimensions against each garment&apos;s real size chart. Our live wireframe highlights snug, ideal, and relaxed tension zones in real time so you pick the right SKU first try.
          </p>

          <div data-reveal className="grid grid-cols-3 gap-3 pt-2">
            {[
              { color: 'bg-[#CCFF00]', label: 'Ideal Fit', desc: 'True to size' },
              { color: 'bg-[#FF4D00]', label: 'Snug Zone', desc: 'Size up hint' },
              { color: 'bg-[#38BDF8]', label: 'Relaxed', desc: 'Boxy drape' },
            ].map((zone) => (
              <div
                key={zone.label}
                className="p-3 rounded-2xl bg-[#14141B] border border-white/10 space-y-1"
              >
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${zone.color}`} />
                  <span className="text-xs font-mono font-bold text-white">{zone.label}</span>
                </div>
                <span className="text-[11px] font-mono text-zinc-400 block">{zone.desc}</span>
              </div>
            ))}
          </div>

          <div data-reveal className="pt-2">
            <button
              type="button"
              onClick={() => openFitStudio(featured)}
              className="px-6 py-3 rounded-full bg-[#CCFF00] hover:bg-[#b8e600] text-black font-heading font-bold text-sm inline-flex items-center gap-2 shadow-[0_0_24px_rgba(204,255,0,0.25)] transition-all group"
            >
              <Sliders className="w-4 h-4" />
              <span>Try 3D Fit on {featured.title}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {/* Right: Clipped Parallax Garment Frame */}
        <div data-reveal className="lg:col-span-6">
          <div
            onClick={() => openFitStudio(featured)}
            className="relative rounded-[32px] overflow-hidden border border-white/15 bg-[#121218] aspect-[4/3] cursor-pointer group shadow-2xl"
          >
            <img
              ref={imageRef}
              src={featured.image}
              alt={featured.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />

            <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-[#CCFF00]/40 text-[#CCFF00] font-mono text-[11px] font-bold flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" />
                Live Interactive Wireframe
              </span>
              <span className="px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-white/15 text-white font-mono text-[11px] font-bold">
                {formatINR(featured.price)}
              </span>
            </div>

            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
              <div>
                <span className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
                  {featured.brand} • {featured.fabricSpec || 'Heavyweight Drop'}
                </span>
                <h3 className="font-heading text-2xl font-semibold text-white">
                  {featured.title}
                </h3>
              </div>
              <span className="px-4 py-2 rounded-full bg-white text-black font-mono text-xs font-bold shrink-0 group-hover:bg-[#CCFF00] transition-colors">
                Open Studio
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
