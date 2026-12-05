'use client';

import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useApp } from '@/context/AppContext';
import { useSmoothScroll } from '@/components/motion/SmoothScrollProvider';
import Header from '@/components/ui/Header';
import ImmersiveHero from '@/components/hero/ImmersiveHero';
import ProductCard from '@/components/storefront/ProductCard';
import BrandStory from '@/components/storefront/BrandStory';
import FitStudioSpotlight from '@/components/landing/FitStudioSpotlight';
import LocalVaultSpotlight from '@/components/landing/LocalVaultSpotlight';
import FitStudioModal from '@/components/storefront/FitStudioModal';
import CheckoutDrawer from '@/components/checkout/CheckoutDrawer';
import WhatsAppNotification from '@/components/checkout/WhatsAppNotification';
import AuthModal from '@/components/ui/AuthModal';
import LocalVaultSection from '@/components/vault/LocalVaultSection';
import OrdersSection from '@/components/orders/OrdersSection';
import MerchantConsole from '@/components/merchant/MerchantConsole';
import Footer from '@/components/ui/Footer';
import { Search, Layers } from 'lucide-react';
import { formatINR } from '@/lib/domain/formatters';

const CATEGORIES = [
  { id: 'all', label: 'All Drops' },
  { id: 't-shirts', label: 'T-Shirts' },
  { id: 'hoodies', label: 'Hoodies' },
  { id: 'shirts', label: 'Shirts' },
  { id: 'denim', label: 'Denim' },
  { id: 'sneakers', label: 'Sneakers' },
];

export default function HomePage() {
  const {
    products,
    isLoadingProducts,
    activeSection,
    user,
    isFitStudioOpen,
    isCheckoutOpen,
    isAuthModalOpen,
    isReturnModalOpen,
    isWhatsAppOpen,
    setIsAuthModalOpen,
  } = useApp();

  const { scrollTo, acquireScrollLock, refreshScrollTriggers } = useSmoothScroll();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const catalogGridRef = useRef<HTMLDivElement>(null);

  const anyModalOpen =
    isFitStudioOpen || isCheckoutOpen || isAuthModalOpen || isReturnModalOpen || isWhatsAppOpen;

  // Reference-counted background scroll lock when modals/drawers open
  useEffect(() => {
    if (!anyModalOpen) return;
    return acquireScrollLock();
  }, [anyModalOpen, acquireScrollLock]);

  // Refresh ScrollTrigger positions when section changes
  useEffect(() => {
    const id = setTimeout(() => refreshScrollTriggers(), 120);
    return () => clearTimeout(id);
  }, [activeSection, refreshScrollTriggers]);

  // One-time staggered reveal on initial catalog load
  useEffect(() => {
    const grid = catalogGridRef.current;
    if (!grid || activeSection !== 'storefront' || products.length === 0) return;
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia(grid);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const cards = grid.querySelectorAll<HTMLElement>('[data-catalog-card]');
      if (cards.length === 0) return;
      ScrollTrigger.batch(cards, {
        start: 'top 90%',
        once: true,
        onEnter: (batch) => {
          gsap.from(batch, {
            y: 22,
            opacity: 0,
            duration: 0.55,
            stagger: 0.06,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          });
        },
      });
    });

    return () => mm.revert();
  }, [activeSection, products.length > 0]);

  const handleScrollToProducts = () => {
    scrollTo('#products-catalog-section');
  };

  // Filter products for storefront view
  const filteredProducts = products.filter((p) => {
    if (selectedCategory !== 'all' && p.category !== selectedCategory) {
      return false;
    }
    if (statusFilter !== 'all') {
      if (statusFilter === 'live' && (p.status !== 'live' || p.stockCount <= 0)) return false;
      if (statusFilter === 'sold-out' && (p.status !== 'sold-out' && p.stockCount > 0)) return false;
      if (statusFilter === 'local-vault' && p.status !== 'local-vault') return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = p.title.toLowerCase().includes(q);
      const matchBrand = p.brand.toLowerCase().includes(q);
      const matchDesc = p.description.toLowerCase().includes(q);
      if (!matchTitle && !matchBrand && !matchDesc) return false;
    }
    return true;
  });

  // Dynamic derived price range (FIT-06)
  const prices = filteredProducts.map((p) => p.price).filter((n) => Number.isFinite(n));
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

  return (
    <main
      id="main-content"
      className="min-h-screen flex flex-col bg-[#000000] text-[#f5f5f7] selection:bg-[#CCFF00] selection:text-black"
    >
      {/* Global Navigation */}
      <Header />

      {/* Screen Routing */}
      <div className="flex-1">
        {/* SCREEN 1: Storefront & Kinetic Streetwear Atelier Landing */}
        {activeSection === 'storefront' && (
          <>
            <ImmersiveHero onExplore={handleScrollToProducts} />

            {/* Products Exhibition Bays Section */}
            <section
              id="products-catalog-section"
              className="w-full bg-[#111111] border-t border-white/10 py-16 px-4 sm:px-6 lg:px-8 space-y-8"
            >
              <div className="max-w-7xl mx-auto space-y-8">
                {/* Section Title */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <span className="text-[11px] font-mono text-[#86868b] uppercase tracking-widest block mb-1">
                      Architectural Drops • Curated Exhibition
                    </span>
                    <h2 className="font-heading font-semibold text-3xl sm:text-4xl text-[#f5f5f7] tracking-tight">
                      Flash Drops &amp; Archival Collection
                    </h2>
                  </div>

                  <div className="text-xs font-mono text-[#86868b]">
                    {filteredProducts.length > 0 ? (
                      <>
                        Showing <strong className="text-white">{filteredProducts.length}</strong> limited pieces (
                        {formatINR(minPrice)} – {formatINR(maxPrice)})
                      </>
                    ) : (
                      <span>No matching drops</span>
                    )}
                  </div>
                </div>

                {/* Pill Filters & Search Bar */}
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-[#1d1d1f] p-3 sm:p-4 rounded-[28px] border border-white/5">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#86868b]" />
                    <input
                      type="text"
                      aria-label="Search drops"
                      placeholder="Search drops, denim, sneakers..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-full pl-9 pr-4 py-2 text-xs font-mono text-[#f5f5f7] placeholder-[#86868b] focus:outline-none focus:border-[#CCFF00] transition-colors"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`px-3.5 py-1.5 rounded-full font-mono text-xs transition-all shrink-0 border ${
                          selectedCategory === cat.id
                            ? 'bg-[#FF5A1F] text-white border-[#FF5A1F] font-semibold'
                            : 'bg-white/5 text-[#86868b] border-white/10 hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'live', label: 'Live Drops' },
                      { id: 'local-vault', label: 'Vault (10% Off)' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStatusFilter(s.id)}
                        className={`px-3 py-1.5 rounded-full font-mono text-xs border ${
                          statusFilter === s.id
                            ? 'bg-white text-black border-white font-semibold'
                            : 'bg-white/5 text-[#86868b] border-white/10'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Product Grid */}
                {isLoadingProducts ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-96 rounded-[28px] bg-[#16161C] border border-white/5 animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredProducts.length > 0 ? (
                  <div
                    ref={catalogGridRef}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
                  >
                    {filteredProducts.map((product) => (
                      <div key={product.id} data-catalog-card>
                        <ProductCard product={product} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-[#161616] rounded-[28px] p-12 text-center space-y-3 border border-white/10">
                    <Layers className="w-10 h-10 text-zinc-500 mx-auto" />
                    <h3 className="font-heading text-lg text-white">No drops match your filters</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setStatusFilter('all');
                        setSearchQuery('');
                      }}
                      className="px-4 py-2 rounded-full bg-[#CCFF00] text-black font-sans text-xs font-bold"
                    >
                      Reset Filters
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Section 03: 3D Fit Studio Spotlight */}
            <FitStudioSpotlight />

            {/* Section 04: How Fit&Flash Works */}
            <BrandStory />

            {/* Section 05: Local Vault Spotlight */}
            <LocalVaultSpotlight />
          </>
        )}

        {/* SCREEN 5: Local Vault */}
        {activeSection === 'vault' && <LocalVaultSection />}

        {/* SCREEN 6: My Orders */}
        {activeSection === 'orders' && <OrdersSection />}

        {/* SCREEN 7: Merchant Console (RBAC Protected) */}
        {activeSection === 'merchant' &&
          (user.role === 'merchant' ? (
            <MerchantConsole />
          ) : (
            <section className="max-w-xl mx-auto py-20 px-4 text-center space-y-4">
              <h2 className="font-heading text-2xl text-white">Merchant Authorization Required</h2>
              <p className="text-xs font-mono text-zinc-400">
                Sign in with a Merchant session to access live inventory controls, return approvals, and the HTTP Traffic Simulator.
              </p>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(true)}
                className="px-5 py-2.5 rounded-full bg-[#CCFF00] text-black font-heading font-bold text-sm"
              >
                Sign In as Merchant
              </button>
            </section>
          ))}
      </div>

      {/* Global Modals & Drawers */}
      <FitStudioModal />
      <CheckoutDrawer />
      <WhatsAppNotification />
      <AuthModal />

      {/* Global Footer */}
      <Footer />
    </main>
  );
}
