'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Icon3D } from '@/components/icon-3d';
import { motion, AnimatePresence } from 'motion/react';

const navItems = [
  { href: '/facebook-post', label: 'Generador de Contenido' },
  { href: '/story-generator', label: 'Generador de Historias' },
  { href: '/webapp-prompt', label: 'Prompts para Web App' },
  { href: '/image-editor', label: 'Editor de Imágenes' },
  { href: '/whatsapp-response', label: 'Respuestas de WhatsApp' },
  { href: '/ugc-video', label: 'Videos UGC' },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const currentPage = pathname
    ? navItems.find((item) => pathname.startsWith(item.href))
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <motion.header
        initial={{ y: -12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="flex min-h-[4.5rem] items-center justify-between gap-4 border-b border-border/60 bg-card/60 backdrop-blur-md px-4 md:px-6 sticky top-0 z-20"
      >
        <Button
          asChild
          className="group justify-start bg-gradient-to-b from-primary to-blue-600 hover:brightness-110 text-white shadow-md border-b-[3px] border-b-blue-900/80 transition-all active:scale-95 shrink-0 min-h-[44px] px-3 sm:px-4 rounded-xl whitespace-nowrap"
        >
          <Link href="/">
            <Icon3D icon={ArrowLeft} variant="sky" size="xs" className="mr-2" />
            <span className="font-semibold">Volver</span>
          </Link>
        </Button>

        <div className="flex-1 flex justify-center items-center px-2 min-w-0">
          <h1 className="text-sm sm:text-lg md:text-xl font-headline font-bold bg-clip-text text-transparent bg-gradient-to-r from-sky-400 via-primary to-accent tracking-wide leading-tight text-center truncate">
            {currentPage?.label ?? 'Chapín Sin Filtro'}
          </h1>
        </div>

        <div className="w-24 sm:w-28 shrink-0 hidden md:block" />
      </motion.header>

      <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="max-w-5xl mx-auto"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
