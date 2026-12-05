'use client';

import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

interface AnimatedMascotProps {
  className?: string;
  size?: number;
}

export default function AnimatedMascot({
  className = '',
  size = 380,
}: AnimatedMascotProps) {
  const [isBlinking, setIsBlinking] = useState(false);
  const outerRef = useRef<HTMLDivElement>(null);

  // Natural blink loop: blinks every 3.5 to 5.5 seconds
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    let blinkTimeout: NodeJS.Timeout;
    let unblinkTimeout: NodeJS.Timeout;
    const scheduleNextBlink = () => {
      const delay = 3500 + Math.random() * 2000;
      blinkTimeout = setTimeout(() => {
        setIsBlinking(true);
        unblinkTimeout = setTimeout(() => {
          setIsBlinking(false);
          scheduleNextBlink();
        }, 160);
      }, delay);
    };

    scheduleNextBlink();
    return () => {
      clearTimeout(blinkTimeout);
      clearTimeout(unblinkTimeout);
    };
  }, []);

  // GSAP ScrollTrigger outer parallax (separate from inner jump keyframes)
  useEffect(() => {
    const el = outerRef.current;
    if (!el || typeof window === 'undefined') return;
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.to(el, {
        y: 110,
        scale: 0.88,
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top 25%',
          end: 'bottom top',
          scrub: true,
        },
      });
    });

    return () => mm.revert();
  }, []);

  return (
    <div
      ref={outerRef}
      className={`relative flex flex-col items-center justify-center select-none ${className}`}
    >
      {/* Immersive Mascot Character Stage with Spring Jump Loop */}
      <div className="relative group cursor-pointer">
        {/* Soft atmospheric backlight against pure black */}
        <div
          className="absolute inset-0 rounded-full blur-[80px] opacity-40 bg-gradient-to-b from-[#FF5A1F]/35 via-[#721133]/20 to-transparent pointer-events-none"
          style={{ transform: 'scale(1.25)' }}
        />

        {/* Mascot Character with Jump Animation */}
        <div className="relative z-10 animate-mascot-jump-smooth">
          <img
            src="/logo.png"
            alt="Fit&Flash Mascot"
            style={{ width: size, height: size }}
            className="object-contain drop-shadow-[0_25px_50px_rgba(0,0,0,0.9)] max-w-full h-auto"
            draggable={false}
          />

          {/* Natural Blink Overlay */}
          {isBlinking && (
            <div
              className="absolute pointer-events-none flex items-center justify-between"
              style={{
                top: `${size * 0.285}px`,
                left: `${size * 0.40}px`,
                width: `${size * 0.22}px`,
              }}
            >
              <div className="w-3 h-1 bg-[#0c0c12] rounded-full" />
              <div className="w-3 h-1 bg-[#0c0c12] rounded-full" />
            </div>
          )}
        </div>

        {/* Dynamic Contact Shadow on 3D Grid Floor with subtle orange rim glow */}
        <div className="relative mx-auto -mt-2 flex items-center justify-center pointer-events-none">
          <div
            className="w-48 h-3.5 rounded-full blur-sm animate-mascot-shadow-jump"
            style={{
              backgroundColor: 'rgba(0, 0, 0, 0.92)',
              boxShadow: '0 0 18px 4px rgba(255, 122, 26, 0.38), 0 0 32px 6px rgba(26, 163, 255, 0.20)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
