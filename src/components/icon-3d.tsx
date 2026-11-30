'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export type Icon3DVariant =
  | 'blue'
  | 'orange'
  | 'emerald'
  | 'pink'
  | 'teal'
  | 'amber'
  | 'purple'
  | 'sky'
  | 'indigo'
  | 'rose'
  | 'cyan'
  | 'slate'
  | 'primary';

const variantStyles: Record<
  Icon3DVariant,
  {
    surface: string;
    rim: string;
    shadow: string;
    glow: string;
    iconColor: string;
  }
> = {
  blue: {
    surface: 'from-sky-400 via-blue-500 to-indigo-600',
    rim: 'border-b-indigo-800/80 border-t-white/40 border-x-white/20',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(37,99,235,0.65),inset_0_2px_3px_rgba(255,255,255,0.45),inset_0_-4px_8px_rgba(15,23,42,0.4)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(56,189,248,0.75),inset_0_2px_4px_rgba(255,255,255,0.55)]',
    iconColor: 'text-white',
  },
  orange: {
    surface: 'from-amber-300 via-orange-500 to-red-600',
    rim: 'border-b-red-900/80 border-t-amber-100/50 border-x-white/20',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(249,115,22,0.65),inset_0_2px_3px_rgba(255,255,255,0.5),inset_0_-4px_8px_rgba(124,45,18,0.45)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(251,146,60,0.75),inset_0_2px_4px_rgba(255,255,255,0.6)]',
    iconColor: 'text-white',
  },
  emerald: {
    surface: 'from-lime-300 via-emerald-500 to-teal-700',
    rim: 'border-b-teal-950/80 border-t-lime-100/50 border-x-white/20',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(16,185,129,0.6),inset_0_2px_3px_rgba(255,255,255,0.45),inset_0_-4px_8px_rgba(6,78,59,0.45)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(52,211,153,0.75),inset_0_2px_4px_rgba(255,255,255,0.55)]',
    iconColor: 'text-white',
  },
  pink: {
    surface: 'from-pink-300 via-rose-500 to-fuchsia-700',
    rim: 'border-b-fuchsia-950/80 border-t-pink-100/50 border-x-white/20',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(236,72,153,0.65),inset_0_2px_3px_rgba(255,255,255,0.45),inset_0_-4px_8px_rgba(131,24,67,0.45)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(244,114,182,0.75),inset_0_2px_4px_rgba(255,255,255,0.55)]',
    iconColor: 'text-white',
  },
  teal: {
    surface: 'from-cyan-300 via-teal-500 to-emerald-700',
    rim: 'border-b-emerald-950/80 border-t-cyan-100/50 border-x-white/20',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(20,184,166,0.65),inset_0_2px_3px_rgba(255,255,255,0.45),inset_0_-4px_8px_rgba(17,94,89,0.45)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(45,212,191,0.75),inset_0_2px_4px_rgba(255,255,255,0.55)]',
    iconColor: 'text-white',
  },
  amber: {
    surface: 'from-yellow-300 via-amber-500 to-orange-600',
    rim: 'border-b-orange-900/80 border-t-yellow-100/60 border-x-white/25',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(245,158,11,0.65),inset_0_2px_3px_rgba(255,255,255,0.55),inset_0_-4px_8px_rgba(146,64,14,0.45)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(251,191,36,0.75),inset_0_2px_4px_rgba(255,255,255,0.65)]',
    iconColor: 'text-white',
  },
  purple: {
    surface: 'from-violet-400 via-purple-600 to-indigo-800',
    rim: 'border-b-indigo-950/85 border-t-violet-200/50 border-x-white/20',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(147,51,234,0.65),inset_0_2px_3px_rgba(255,255,255,0.45),inset_0_-4px_8px_rgba(59,7,100,0.45)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(167,139,250,0.75),inset_0_2px_4px_rgba(255,255,255,0.55)]',
    iconColor: 'text-white',
  },
  sky: {
    surface: 'from-sky-300 via-cyan-500 to-blue-600',
    rim: 'border-b-blue-900/80 border-t-sky-100/50 border-x-white/20',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(14,165,233,0.65),inset_0_2px_3px_rgba(255,255,255,0.5),inset_0_-4px_8px_rgba(12,74,110,0.45)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(56,189,248,0.75),inset_0_2px_4px_rgba(255,255,255,0.6)]',
    iconColor: 'text-white',
  },
  indigo: {
    surface: 'from-indigo-400 via-indigo-600 to-slate-900',
    rim: 'border-b-slate-950/85 border-t-indigo-200/50 border-x-white/20',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(79,70,229,0.65),inset_0_2px_3px_rgba(255,255,255,0.45),inset_0_-4px_8px_rgba(30,27,75,0.5)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(129,140,248,0.75),inset_0_2px_4px_rgba(255,255,255,0.55)]',
    iconColor: 'text-white',
  },
  rose: {
    surface: 'from-rose-400 via-red-500 to-rose-800',
    rim: 'border-b-rose-950/85 border-t-rose-200/50 border-x-white/20',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(244,63,94,0.65),inset_0_2px_3px_rgba(255,255,255,0.45),inset_0_-4px_8px_rgba(136,19,55,0.45)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(251,113,133,0.75),inset_0_2px_4px_rgba(255,255,255,0.55)]',
    iconColor: 'text-white',
  },
  cyan: {
    surface: 'from-cyan-300 via-sky-500 to-indigo-700',
    rim: 'border-b-indigo-950/80 border-t-cyan-100/55 border-x-white/20',
    shadow: 'shadow-[0_10px_22px_-6px_rgba(6,182,212,0.65),inset_0_2px_3px_rgba(255,255,255,0.5),inset_0_-4px_8px_rgba(21,94,117,0.45)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(34,211,238,0.75),inset_0_2px_4px_rgba(255,255,255,0.6)]',
    iconColor: 'text-white',
  },
  slate: {
    surface: 'from-slate-600 via-slate-700 to-slate-900',
    rim: 'border-b-black/80 border-t-slate-300/35 border-x-white/10',
    shadow: 'shadow-[0_8px_18px_-6px_rgba(15,23,42,0.7),inset_0_1px_2px_rgba(255,255,255,0.28),inset_0_-4px_8px_rgba(2,6,23,0.55)]',
    glow: 'group-hover:shadow-[0_12px_24px_-6px_rgba(56,189,248,0.35),inset_0_1px_3px_rgba(255,255,255,0.35)]',
    iconColor: 'text-slate-100',
  },
  primary: {
    surface: 'from-sky-400 via-primary to-orange-500',
    rim: 'border-b-orange-900/80 border-t-white/50 border-x-white/20',
    shadow: 'shadow-[0_10px_24px_-6px_rgba(56,189,248,0.6),inset_0_2px_3px_rgba(255,255,255,0.45),inset_0_-4px_8px_rgba(15,23,42,0.45)]',
    glow: 'group-hover:shadow-[0_14px_28px_-6px_rgba(249,115,22,0.65),inset_0_2px_4px_rgba(255,255,255,0.6)]',
    iconColor: 'text-white',
  },
};

const sizeMap = {
  xs: {
    box: 'w-7 h-7 rounded-lg border-b-[2px] border-t border-x',
    icon: 'w-3.5 h-3.5',
    gloss: 'rounded-t-[6px]',
  },
  sm: {
    box: 'w-9 h-9 rounded-xl border-b-[2.5px] border-t border-x',
    icon: 'w-4 h-4',
    gloss: 'rounded-t-[9px]',
  },
  md: {
    box: 'w-12 h-12 rounded-2xl border-b-[3px] border-t border-x',
    icon: 'w-6 h-6',
    gloss: 'rounded-t-[13px]',
  },
  lg: {
    box: 'w-14 h-14 rounded-2xl border-b-[4px] border-t border-x',
    icon: 'w-7 h-7',
    gloss: 'rounded-t-[13px]',
  },
  xl: {
    box: 'w-16 h-16 rounded-[20px] border-b-[4px] border-t border-x',
    icon: 'w-8 h-8',
    gloss: 'rounded-t-[16px]',
  },
};

interface Icon3DProps {
  icon: React.ElementType;
  variant?: Icon3DVariant;
  size?: keyof typeof sizeMap;
  active?: boolean;
  className?: string;
  iconClassName?: string;
}

export function Icon3D({
  icon: Icon,
  variant = 'blue',
  size = 'md',
  active = false,
  className,
  iconClassName,
}: Icon3DProps) {
  const palette = variantStyles[variant];
  const dims = sizeMap[size];

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center bg-gradient-to-br transform-gpu transition-all duration-200 ease-out select-none',
        'group-hover:-translate-y-0.5 group-hover:scale-105 group-active:translate-y-0.5 group-active:scale-95',
        palette.surface,
        palette.rim,
        palette.shadow,
        palette.glow,
        dims.box,
        active && 'ring-2 ring-white/40 ring-offset-2 ring-offset-background -translate-y-0.5 scale-105',
        className
      )}
    >
      {/* Top specular studio highlight */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0.5 top-0.5 h-1/2 bg-gradient-to-b from-white/40 via-white/10 to-transparent',
          dims.gloss
        )}
      />
      {/* Subtle bottom bounce light */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-2 bottom-1 h-1 rounded-full bg-white/15 blur-[1px]"
      />
      {/* Foreground floating icon with physical 3D shadow */}
      <Icon
        strokeWidth={2.25}
        className={cn(
          'relative z-10 transform-gpu transition-transform duration-200 group-hover:scale-105',
          'drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]',
          palette.iconColor,
          dims.icon,
          iconClassName
        )}
      />
    </span>
  );
}

const categoryCycle: Icon3DVariant[] = [
  'blue',
  'orange',
  'emerald',
  'pink',
  'purple',
  'amber',
  'teal',
  'sky',
  'rose',
  'indigo',
  'cyan',
];

export function getIcon3DVariantByIndex(index: number): Icon3DVariant {
  return categoryCycle[index % categoryCycle.length];
}
