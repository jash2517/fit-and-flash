'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useApp } from '@/context/AppContext';
import { Truck, Tag, ShieldCheck, ArrowRight, MapPin } from 'lucide-react';
import { formatINR } from '@/lib/domain/formatters';

export default function LocalVaultSpotlight() {
  const { products, setActiveSection, openFitStudio } = useApp();
  const sectionRef = useRef<HTMLElement>(null);

  const liveVaultItems = products.filter((p) => p.status === 'local-vault' && p.stockCount > 0);
  const vaultItems = (liveVaultItems.length > 0
    ? liveVaultItems
    : products.filter((p) => p.stockCount > 0)
  ).slice(0, 2);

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
          start: 'top 82%',
          once: true,
        },
      });
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative w-full py-20 bg-gradient-to-b from-[#121217] via-[#1A0912] to-[#0A0A0A] border-t border-white/10 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div
              data-reveal
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#721133]/40 border border-[#FF5A1F]/40 text-[#FF5A1F] text-xs font-mono font-bold uppercase"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Local Vault • Hyperlocal Reverse Logistics</span>
            </div>

            <h2
              data-reveal
              className="font-heading font-semibold text-3xl sm:text-4xl text-white tracking-tight"
            >
              Verified Neighborhood Returns at 10% Off.
            </h2>

            <p data-reveal className="text-sm text-zinc-300 font-sans leading-relaxed">
              A hyperlocal returns and redistribution workflow prototype—keeping tag-verified returns in your city hub (Bengaluru, Mumbai, Delhi NCR) with a proposed 24-hour express dispatch target and a 10% hub discount.
            </p>
          </div>

          <button
            data-reveal
            type="button"
            onClick={() => {
              setActiveSection('vault');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-6 py-3 rounded-full bg-white text-black hover:bg-[#CCFF00] font-heading font-bold text-sm inline-flex items-center gap-2 shrink-0 transition-colors self-start md:self-auto"
          >
            <span>Explore Local Vault</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {vaultItems.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {vaultItems.map((item) => (
              <div
                key={item.id}
                data-reveal
                onClick={() => openFitStudio(item)}
                className="group bg-[#14141C]/90 hover:bg-[#1B1B26] border border-white/10 hover:border-[#FF5A1F]/50 rounded-[28px] p-4 flex flex-col sm:flex-row gap-4 items-center cursor-pointer transition-all"
              >
                <div className="relative w-full sm:w-44 aspect-square rounded-[20px] overflow-hidden bg-black shrink-0 border border-white/10">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#FF5A1F] text-white font-mono text-[10px] font-bold">
                    -10% HUB DEAL
                  </span>
                </div>

                <div className="flex-1 min-w-0 space-y-2.5 w-full">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#FF5A1F]">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.hubLocation || 'Local City Hub'}</span>
                  </div>

                  <h3 className="font-heading text-xl font-semibold text-white truncate">
                    {item.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400">
                    <span className="inline-flex items-center gap-1 text-[#CCFF00]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Mint Unworn
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-[#FF5A1F]" />
                      Size {item.availableSizes.join(', ')}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="font-heading text-2xl font-bold text-white">
                        {formatINR(item.price)}
                      </span>
                      {item.originalPrice && (
                        <span className="text-xs font-mono text-zinc-500 line-through">
                          {formatINR(item.originalPrice)}
                        </span>
                      )}
                    </div>
                    <span className="px-3.5 py-1.5 rounded-full bg-white/10 group-hover:bg-[#CCFF00] group-hover:text-black text-white font-mono text-xs font-bold transition-colors">
                      Check Fit &amp; Lock
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
