'use client';

import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  BookOpen,
  Code,
  Sparkles,
  Image as ImageIcon,
  MessageCircle,
  ArrowRight,
  Clapperboard,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Icon3D, type Icon3DVariant } from '@/components/icon-3d';

const tools: {
  href: string;
  label: string;
  description: string;
  icon: React.ElementType;
  variant: Icon3DVariant;
}[] = [
  {
    href: '/facebook-post',
    label: 'Generador de Contenido',
    description: 'Crea publicaciones creativas y visuales para tus redes.',
    icon: Sparkles,
    variant: 'blue',
  },
  {
    href: '/story-generator',
    label: 'Generador de Historias',
    description: 'Crea historias cortas y atrapantes.',
    icon: BookOpen,
    variant: 'orange',
  },
  {
    href: '/webapp-prompt',
    label: 'Prompts para Web App',
    description: 'Genera ideas y estructuras para tu próxima aplicación.',
    icon: Code,
    variant: 'emerald',
  },
  {
    href: '/image-editor',
    label: 'Editor de Imágenes',
    description: 'Modifica o crea imágenes con inteligencia artificial.',
    icon: ImageIcon,
    variant: 'pink',
  },
  {
    href: '/whatsapp-response',
    label: 'Respuestas de WhatsApp',
    description: 'Genera respuestas automáticas para tus chats.',
    icon: MessageCircle,
    variant: 'teal',
  },
  {
    href: '/ugc-video',
    label: 'Videos UGC',
    description: 'Genera paquetes completos para videos UGC de alto rendimiento y JSON listo para producción.',
    icon: Clapperboard,
    variant: 'rose',
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
    },
  },
};

const itemVariants = {
  hidden: { y: 18, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: {
      type: 'spring' as const,
      stiffness: 120,
      damping: 16,
    },
  },
};

export default function DashboardPage() {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className="max-w-6xl mx-auto"
    >
      <header className="mb-12 text-center flex flex-col items-center">
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.45 }}
          className="relative w-40 h-40 sm:w-44 sm:h-44 mb-6"
        >
          <Image
            src="/logo.jpg"
            alt="Logo de Chapín Sin Filtro"
            fill
            className="rounded-full border-4 border-primary/50 shadow-[0_18px_40px_-10px_rgba(56,189,248,0.45)] object-cover"
            unoptimized
          />
        </motion.div>
        <motion.h1
          variants={itemVariants}
          className="text-3xl sm:text-5xl md:text-6xl font-extrabold font-headline tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-sky-400 via-primary to-accent text-balance px-4"
        >
          Chapín Sin Filtro
        </motion.h1>
        <motion.p
          variants={itemVariants}
          className="text-muted-foreground text-lg sm:text-xl mt-3 max-w-2xl text-balance"
        >
          Tu centro de creación de contenido con IA. Potencia tu creatividad con herramientas diseñadas para creadores.
        </motion.p>
      </header>

      <motion.main
        variants={containerVariants}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        {tools.map((tool) => (
          <motion.div key={tool.href} variants={itemVariants}>
            <Link href={tool.href} className="group block h-full">
              <Card className="h-full transition-all duration-300 ease-out hover:border-primary/60 hover:shadow-2xl hover:shadow-primary/10 hover:-translate-y-1.5 bg-card/65 backdrop-blur-md">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 gap-3">
                  <div className="flex items-center gap-4 min-w-0">
                    <Icon3D icon={tool.icon} variant={tool.variant} size="lg" />
                    <CardTitle className="text-xl font-bold font-headline leading-snug">
                      {tool.label}
                    </CardTitle>
                  </div>
                  <Icon3D
                    icon={ArrowRight}
                    variant="slate"
                    size="xs"
                    className="opacity-70 group-hover:opacity-100 group-hover:translate-x-1"
                  />
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground text-base leading-relaxed">
                    {tool.description}
                  </p>
                </CardContent>
              </Card>
            </Link>
          </motion.div>
        ))}
      </motion.main>

      <motion.footer
        variants={itemVariants}
        className="text-center p-10 text-sm text-muted-foreground mt-12 border-t border-border/50"
      >
        Creado por Mauricio Flores • 2026
      </motion.footer>
    </motion.div>
  );
}
