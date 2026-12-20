import { useEffect, useState } from 'react';
import { useChristmas } from '@/contexts/ChristmasContext';

interface SnowflakeSpec {
  id: number;
  left: number;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  drift: number;
  isStar: boolean;
}

interface ShootingStar {
  id: number;
  top: number;
  left: number;
  angle: number;
}

interface SleighRun {
  id: number;
  top: number;
}

// Deterministic, balanced set of subtle flakes so there is no layout jitter
// and the UI stays calm and completely legible.
const SNOWFLAKES: SnowflakeSpec[] = Array.from({ length: 22 }, (_, i) => {
  const left = ((i * 37 + 11) % 98) + 1;
  const size = i % 5 === 0 ? 10 : 3 + (i % 4);
  const opacity = i % 5 === 0 ? 0.34 : 0.24 + ((i * 7) % 30) / 100;
  const duration = 12 + ((i * 5) % 11);
  const delay = -((i * 3.1) % 18);
  const drift = i % 2 === 0 ? 18 + (i % 14) : -(18 + (i % 14));
  return { id: i, left, size, opacity, duration, delay, drift, isStar: i % 5 === 0 };
});

function SantaSleighSvg() {
  return (
    <svg
      width="176"
      height="46"
      viewBox="0 0 176 46"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="drop-shadow-[0_2px_6px_rgba(255,255,255,0.28)]"
    >
      {/* Subtle stardust trail behind sleigh */}
      <circle cx="10" cy="30" r="1.5" fill="rgba(254,240,138,0.85)" />
      <circle cx="18" cy="24" r="1.1" fill="rgba(255,255,255,0.75)" />
      <circle cx="24" cy="33" r="1.3" fill="rgba(254,240,138,0.65)" />
      <circle cx="31" cy="21" r="0.9" fill="rgba(255,255,255,0.7)" />

      {/* Sleigh runners & body */}
      <g fill="currentColor">
        <path
          d="M36 36 C41 38, 66 38, 72 34 C74 32, 74 28, 70 28"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M40 31 L40 36 M63 31 L63 36" stroke="currentColor" strokeWidth="1.8" />
        <path d="M36 22 C37 29, 43 32, 52 32 L66 32 C70 32, 71 27, 68 24 L61 24 C58 27, 46 27, 42 22 Z" />

        {/* Gift sack */}
        <circle cx="44" cy="20" r="4.5" />

        {/* Santa silhouette */}
        <circle cx="54" cy="17" r="4.8" />
        <circle cx="55.5" cy="11.2" r="3" />
        {/* Hat */}
        <path d="M52.5 10 C53 6, 56 4.5, 59.5 6.5 L57.5 10 Z" />
        <circle cx="60" cy="6.6" r="1.1" />
        {/* Raised waving arm */}
        <path d="M57 15 L63 11" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />

        {/* Reins */}
        <path
          d="M66 25 Q88 21, 108 24 Q124 22, 146 22"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeOpacity="0.7"
          fill="none"
        />

        {/* Back reindeer */}
        <g transform="translate(96, 12)">
          <ellipse cx="14" cy="14" rx="9" ry="4.5" />
          <path d="M21 12 L25 5 L29 6 L26 14 Z" />
          <ellipse cx="27" cy="5.5" rx="3.5" ry="2.4" />
          {/* Antlers */}
          <path d="M25.5 3.5 L24 0.5 M26.5 3.2 L28.5 0.5 M24 1.8 L22.5 2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
          {/* Legs */}
          <path d="M8 17 L4 24 M11 17.5 L10 25 M18 17.5 L21 24 M21 16 L26 21" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          {/* Tail */}
          <path d="M5 12 L2.5 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </g>

        {/* Lead reindeer (Rudolph) */}
        <g transform="translate(132, 9)">
          <ellipse cx="14" cy="14" rx="9.2" ry="4.5" />
          <path d="M21 12 L25.5 4.5 L29.5 5.5 L26 14 Z" />
          <ellipse cx="27.5" cy="5" rx="3.6" ry="2.4" />
          {/* Antlers */}
          <path d="M26 3 L24.5 0 M27 2.8 L29.2 0 M24.5 1.4 L23 1.7" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
          {/* Legs */}
          <path d="M8 17 L3.5 23 M11 17.5 L9.5 24.5 M18 17.5 L22 23.5 M21 16 L27 20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M5 12 L2.5 10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          {/* Warm glowing Rudolph nose */}
          <circle cx="31.5" cy="5.4" r="1.8" fill="#ef4444" />
          <circle cx="31.5" cy="5.4" r="3.4" fill="rgba(239,68,68,0.35)" />
        </g>
      </g>
    </svg>
  );
}

/**
 * Subtle seasonal Christmas atmosphere:
 * - Soft snowflakes drifting across the viewport
 * - Occasional shooting stars (Sternschnuppen)
 * - Occasional Santa & reindeer sleigh gliding across the top sky
 */
export function ChristmasOverlay() {
  const { isChristmasMode } = useChristmas();
  const [shootingStar, setShootingStar] = useState<ShootingStar | null>(null);
  const [sleighRun, setSleighRun] = useState<SleighRun | null>(null);

  useEffect(() => {
    if (!isChristmasMode) {
      setShootingStar(null);
      setSleighRun(null);
      return;
    }

    let active = true;
    const timeouts: ReturnType<typeof setTimeout>[] = [];

    const trackTimeout = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        if (active) fn();
      }, ms);
      timeouts.push(id);
      return id;
    };

    const scheduleStar = (initialDelay: number) => {
      trackTimeout(() => {
        if (!document.hidden) {
          const star: ShootingStar = {
            id: Date.now(),
            top: 6 + Math.random() * 26,
            left: 18 + Math.random() * 62,
            angle: 18 + Math.random() * 14,
          };
          setShootingStar(star);
          trackTimeout(() => setShootingStar(null), 1600);
        }
        scheduleStar(18_000 + Math.random() * 14_000);
      }, initialDelay);
    };

    const scheduleSleigh = (initialDelay: number) => {
      trackTimeout(() => {
        if (!document.hidden) {
          setSleighRun({ id: Date.now(), top: 8 + Math.random() * 13 });
          trackTimeout(() => setSleighRun(null), 14_500);
        }
        scheduleSleigh(45_000 + Math.random() * 30_000);
      }, initialDelay);
    };

    // Welcoming first star & sleigh flyby shortly after mode activates.
    scheduleStar(4_000);
    scheduleSleigh(6_000);

    return () => {
      active = false;
      for (const id of timeouts) clearTimeout(id);
    };
  }, [isChristmasMode]);

  if (!isChristmasMode) return null;

  return (
    <div
      className="christmas-overlay fixed inset-0 pointer-events-none overflow-hidden z-40"
      aria-hidden="true"
    >
      {/* Layer 1: Gentle Snowflakes */}
      {SNOWFLAKES.map((flake) => (
        <span
          key={flake.id}
          className="christmas-snowflake absolute -top-6 select-none"
          style={
            {
              left: `${flake.left}%`,
              width: flake.isStar ? undefined : `${flake.size}px`,
              height: flake.isStar ? undefined : `${flake.size}px`,
              fontSize: flake.isStar ? `${flake.size}px` : undefined,
              opacity: flake.opacity,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              '--snow-drift': `${flake.drift}px`,
            } as React.CSSProperties
          }
        >
          {flake.isStar ? '❄' : ''}
        </span>
      ))}

      {/* Layer 2: Occasional Shooting Star */}
      {shootingStar && (
        <span
          key={shootingStar.id}
          className="absolute"
          style={{
            top: `${shootingStar.top}%`,
            left: `${shootingStar.left}%`,
            transform: `rotate(${shootingStar.angle}deg)`,
          }}
        >
          <span className="christmas-shooting-star block" />
        </span>
      )}

      {/* Layer 3: Occasional Santa & Reindeer Sleigh */}
      {sleighRun && (
        <div
          key={sleighRun.id}
          className="christmas-sleigh absolute text-slate-100/80 dark:text-slate-100/80 light:text-slate-700/75"
          style={{ top: `${sleighRun.top}%` }}
        >
          <SantaSleighSvg />
        </div>
      )}
    </div>
  );
}
