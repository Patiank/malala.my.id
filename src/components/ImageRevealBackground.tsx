import React, { useEffect, useRef, useState } from 'react';
import { BG_IMAGE_1, BG_IMAGE_2 } from '../data/mediaConfig';
import { optimizeImageUrl } from '../utils/imageOptimizer';

interface ImageRevealBackgroundProps {
  bgMediaType?: 'image' | 'video';
  baseImage?: string;
  revealImage?: string;
  baseVideo?: string;
}

function getMobileHeroVariant(url: string): string | null {
  if (url === '/images/bg-cover-1.webp') return '/images/bg-cover-1-mobile.webp';
  if (url === '/images/bg-cover-2.webp') return '/images/bg-cover-2-mobile.webp';
  return null;
}

export const ImageRevealBackground: React.FC<ImageRevealBackgroundProps> = ({
  bgMediaType = 'image',
  baseImage = BG_IMAGE_1,
  revealImage = BG_IMAGE_2,
  baseVideo = '',
}) => {
  const isVideo = bgMediaType === 'video' && Boolean(baseVideo && baseVideo.trim());
  const [videoReady, setVideoReady] = useState(false);
  const [revealReady, setRevealReady] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const revealRef = useRef<HTMLDivElement>(null);
  const patternRef = useRef<SVGPatternElement>(null);

  const mouseRef = useRef<{ x: number; y: number }>({
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 500,
    y: typeof window !== 'undefined' ? window.innerHeight / 2 : 500,
  });

  const smoothRef = useRef<{ x: number; y: number }>({
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 500,
    y: typeof window !== 'undefined' ? window.innerHeight / 2 : 500,
  });

  const gridOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [gridCellSize, setGridCellSize] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      return Math.round(Math.min(64, Math.max(36, window.innerWidth * 0.028)));
    }
    return 48;
  });

  useEffect(() => {
    const handleResize = () => {
      setGridCellSize(Math.round(Math.min(64, Math.max(36, window.innerWidth * 0.028))));
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    // Defer secondary reveal layer & background video loading until first interaction or idle after LCP
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let idleId: number | null = null;

    const activateMedia = () => {
      if (cancelled) return;
      if (isVideo) {
        setVideoReady(true);
      } else {
        setRevealReady(true);
      }
    };

    const handleFirstInteraction = () => {
      setIsInteracting(true);
      activateMedia();
    };

    window.addEventListener('pointermove', handleFirstInteraction, { passive: true, once: true });
    window.addEventListener('touchstart', handleFirstInteraction, { passive: true, once: true });

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      idleId = (window as any).requestIdleCallback(() => {
        timer = setTimeout(activateMedia, isVideo ? 1200 : 1800);
      }, { timeout: isVideo ? 1800 : 2500 });
    } else {
      timer = setTimeout(activateMedia, isVideo ? 1200 : 1800);
    }

    return () => {
      cancelled = true;
      window.removeEventListener('pointermove', handleFirstInteraction);
      window.removeEventListener('touchstart', handleFirstInteraction);
      if (timer) clearTimeout(timer);
      if (idleId !== null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        (window as any).cancelIdleCallback(idleId);
      }
    };
  }, [isVideo]);

  useEffect(() => {
    if (isVideo || !revealReady) return; // Wait until reveal layer is ready

    let lastUserTouch = isInteracting ? Date.now() : 0;
    let animId: number | null = null;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let autoAngle = 0;

    const applySpotlight = (cx: number, cy: number) => {
      const radius = Math.round(Math.min(750, Math.max(240, width * 0.36)));
      if (revealRef.current) {
        const maskStr = `radial-gradient(circle ${radius}px at ${cx}px ${cy}px, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 40%, rgba(0,0,0,0.75) 60%, rgba(0,0,0,0.4) 75%, rgba(0,0,0,0.12) 88%, rgba(0,0,0,0) 100%)`;
        revealRef.current.style.maskImage = maskStr;
        revealRef.current.style.webkitMaskImage = maskStr;
      }

      const normX = (cx / (width || 1)) - 0.5;
      const normY = (cy / (height || 1)) - 0.5;

      gridOffsetRef.current.x += (normX * 16 - gridOffsetRef.current.x) * 0.06;
      gridOffsetRef.current.y += (normY * 16 - gridOffsetRef.current.y) * 0.06;

      if (patternRef.current) {
        patternRef.current.setAttribute('x', gridOffsetRef.current.x.toFixed(2));
        patternRef.current.setAttribute('y', gridOffsetRef.current.y.toFixed(2));
      }
    };

    const startLoop = () => {
      if (animId !== null) return;
      const loop = () => {
        const now = Date.now();
        // Auto-orbit smoothly once active if not touched for 2 seconds
        if (now - lastUserTouch > 2000) {
          autoAngle += 0.008;
          const isMobile = width < 768;
          const orbitRadiusX = isMobile ? width * 0.28 : width * 0.22;
          const orbitRadiusY = isMobile ? height * 0.14 : height * 0.16;
          const centerY = isMobile ? height * 0.46 : height * 0.38;
          mouseRef.current = {
            x: width / 2 + Math.cos(autoAngle) * orbitRadiusX,
            y: centerY + Math.sin(autoAngle * 1.3) * orbitRadiusY,
          };
        }

        smoothRef.current.x += (mouseRef.current.x - smoothRef.current.x) * 0.1;
        smoothRef.current.y += (mouseRef.current.y - smoothRef.current.y) * 0.1;
        applySpotlight(smoothRef.current.x, smoothRef.current.y);
        animId = requestAnimationFrame(loop);
      };
      animId = requestAnimationFrame(loop);
    };

    const handleMouseMove = (e: MouseEvent) => {
      lastUserTouch = Date.now();
      mouseRef.current = { x: e.clientX, y: e.clientY };
      startLoop();
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches[0]) {
        lastUserTouch = Date.now();
        mouseRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        startLoop();
      }
    };

    const updateSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
    };

    // Paint initial static centered spotlight without blocking CPU loop until user interacts
    const isMobileInit = width < 768;
    const initX = width / 2;
    const initY = isMobileInit ? height * 0.46 : height * 0.38;
    smoothRef.current = { x: initX, y: initY };
    mouseRef.current = { x: initX, y: initY };
    applySpotlight(initX, initY);

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchstart', handleTouchMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('resize', updateSize);

    // Only auto-start continuous orbit immediately if user already interacted
    if (isInteracting) {
      startLoop();
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchstart', handleTouchMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('resize', updateSize);
      if (animId !== null) cancelAnimationFrame(animId);
    };
  }, [isVideo, revealReady, isInteracting]);

  // Determine high-definition width for Retina mobile (~1440px) and 2K/Full-HD desktop (~2200px)
  const isMobileScreen = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
  const screenWidth = isMobileScreen ? 1440 : 2200;
  const optimizedBaseDesktop = optimizeImageUrl(baseImage, 2200);
  const optimizedBaseMobile = getMobileHeroVariant(baseImage) || optimizeImageUrl(baseImage, screenWidth);
  const optimizedBase = isMobileScreen ? optimizedBaseMobile : optimizedBaseDesktop;
  const optimizedRevealDesktop = optimizeImageUrl(revealImage, 2200);
  const optimizedRevealMobile = getMobileHeroVariant(revealImage) || optimizeImageUrl(revealImage, screenWidth);
  const optimizedReveal = isMobileScreen ? optimizedRevealMobile : optimizedRevealDesktop;

  if (isVideo) {
    return (
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-black">
        {/* Lightweight WebP Poster for instant LCP paint before video streams */}
        <picture>
          {getMobileHeroVariant(baseImage) && (
            <source media="(max-width: 767px)" srcSet={optimizedBaseMobile} type="image/webp" />
          )}
          <img
            src={optimizedBaseDesktop}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="sync"
            className="absolute inset-0 w-full h-full object-cover object-[center_10%] sm:object-center pointer-events-none"
          />
        </picture>

        {/* Background Video MP4 (Deferred until after initial paint, preserves full sharpness) */}
        {videoReady && (
          <video
            src={baseVideo}
            poster={optimizedBase}
            preload="none"
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover opacity-90 transition-opacity duration-700"
          />
        )}

        {/* Subtle Parallax SVG Grid Overlay */}
        <svg className="absolute inset-0 w-full h-full opacity-10 pointer-events-none">
          <defs>
            <pattern
              id="lgpsm-grid-pattern-video"
              width={gridCellSize}
              height={gridCellSize}
              patternUnits="userSpaceOnUse"
              x="0"
              y="0"
            >
              <path
                d={`M ${gridCellSize} 0 L 0 0 0 ${gridCellSize}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#lgpsm-grid-pattern-video)" />
        </svg>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-white">
      {/* 1. Base Layer rendered as priority <img> for fastest LCP detection */}
      <picture className="absolute inset-0 w-full h-full pointer-events-none">
        {getMobileHeroVariant(baseImage) && (
          <source media="(max-width: 767px)" srcSet={optimizedBaseMobile} type="image/webp" />
        )}
        <img
          src={optimizedBaseDesktop}
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-[center_10%] sm:object-center pointer-events-none"
        />
      </picture>

      {/* 2. Reveal Layer clipped by spotlight mask (deferred until idle / first interaction) */}
      {revealReady && (
        <div
          ref={revealRef}
          className="absolute inset-0 w-full h-full bg-cover bg-[center_top_10%] sm:bg-center bg-no-repeat pointer-events-none transition-opacity duration-500"
          style={{
            backgroundImage: `url(${optimizedReveal})`,
            willChange: 'mask-image, -webkit-mask-image',
          }}
        />
      )}

      {/* 3. Subtle Parallax SVG Grid Overlay */}
      <svg className="absolute inset-0 w-full h-full opacity-10 pointer-events-none">
        <defs>
          <pattern
            id="lgpsm-grid-pattern"
            ref={patternRef}
            width={gridCellSize}
            height={gridCellSize}
            patternUnits="userSpaceOnUse"
            x="0"
            y="0"
          >
            <path
              d={`M ${gridCellSize} 0 L 0 0 0 ${gridCellSize}`}
              fill="none"
              stroke="#64748b"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#lgpsm-grid-pattern)" />
      </svg>
    </div>
  );
};
