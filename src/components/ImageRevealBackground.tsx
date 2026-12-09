import React, { useEffect, useRef, useState } from 'react';
import { BG_IMAGE_1, BG_IMAGE_2 } from '../data/mediaConfig';
import { optimizeImageUrl } from '../utils/imageOptimizer';

interface ImageRevealBackgroundProps {
  bgMediaType?: 'image' | 'video';
  baseImage?: string;
  revealImage?: string;
  baseVideo?: string;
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
    // Defer secondary reveal layer & background video loading until after initial LCP paint
    let cancelled = false;
    const activateMedia = () => {
      if (cancelled) return;
      if (isVideo) {
        setVideoReady(true);
      } else {
        setRevealReady(true);
      }
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = (window as any).requestIdleCallback(activateMedia, { timeout: isVideo ? 1200 : 500 });
      return () => {
        cancelled = true;
        (window as any).cancelIdleCallback(idleId);
      };
    } else {
      const timer = setTimeout(activateMedia, isVideo ? 900 : 350);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }
  }, [isVideo]);

  useEffect(() => {
    if (isVideo) return; // Skip spotlight reveal animation loop if media is video

    let lastUserTouch = Date.now();

    const handleMouseMove = (e: MouseEvent) => {
      lastUserTouch = Date.now();
      mouseRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches[0]) {
        lastUserTouch = Date.now();
        mouseRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('touchstart', handleTouchMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    let width = window.innerWidth;
    let height = window.innerHeight;

    const updateSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
    };

    window.addEventListener('resize', updateSize);

    let animId: number;
    let autoAngle = 0;

    const loop = () => {
      const now = Date.now();
      // Auto-orbit smoothly on all devices if not touched for 2 seconds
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

      const cx = smoothRef.current.x;
      const cy = smoothRef.current.y;

      const radius = Math.round(Math.min(750, Math.max(240, window.innerWidth * 0.36)));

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

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchstart', handleTouchMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('resize', updateSize);
      cancelAnimationFrame(animId);
    };
  }, [isVideo]);

  // Determine high-definition width for Retina mobile (~1440px) and 2K/Full-HD desktop (~2200px)
  const screenWidth = typeof window !== 'undefined' ? (window.innerWidth < 768 ? 1440 : 2200) : 1920;
  const optimizedBase = optimizeImageUrl(baseImage, screenWidth);
  const optimizedReveal = optimizeImageUrl(revealImage, screenWidth);

  if (isVideo) {
    return (
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-black">
        {/* Lightweight WebP Poster for instant LCP paint before video streams */}
        <img
          src={optimizedBase}
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          decoding="sync"
          className="absolute inset-0 w-full h-full object-cover object-[center_10%] sm:object-center pointer-events-none"
        />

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
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      {/* 1. Base Layer (Optimized position on mobile to frame the Minang portrait naturally below the top action card) */}
      <div
        className="absolute inset-0 w-full h-full bg-cover bg-[center_top_10%] sm:bg-center bg-no-repeat pointer-events-none"
        style={{ backgroundImage: `url(${optimizedBase})` }}
      />

      {/* 2. Reveal Layer clipped by canvas gradient spotlight (deferred until after LCP paint) */}
      {revealReady && (
        <div
          ref={revealRef}
          className="absolute inset-0 w-full h-full bg-cover bg-[center_top_10%] sm:bg-center bg-no-repeat pointer-events-none"
          style={{ backgroundImage: `url(${optimizedReveal})` }}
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
