'use client';

import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { Icon3D } from '@/components/icon-3d';

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/85 backdrop-blur-md shadow-sm">
      <div className="container mx-auto px-4 py-2.5 min-h-[4rem] flex items-center justify-center text-center">
        <Link href="/" className="group inline-flex items-center gap-3 shrink-0">
          <Icon3D icon={Sparkles} variant="primary" size="sm" />
          <span className="font-headline text-base sm:text-lg md:text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-sky-400 via-primary to-accent group-hover:opacity-85 transition-opacity leading-tight tracking-wide whitespace-nowrap">
            Chapín Sin Filtro
          </span>
        </Link>
      </div>
    </header>
  );
}
