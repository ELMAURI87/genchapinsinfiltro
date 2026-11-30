import Image from 'next/image';
import { motion } from 'motion/react';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ShareButtons } from '@/components/share-buttons';

interface OutputCardProps {
  title: string;
  imageUrl?: string | null;
  imageAlt?: string;
  text: string;
}

export function OutputCard({
  title,
  imageUrl,
  imageAlt = 'Imagen generada',
  text,
}: OutputCardProps) {
  const textToShare = `${title}\n\n${text}`;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="w-full border-primary/35 shadow-xl shadow-primary/10 overflow-hidden bg-card/85 backdrop-blur-md">
        <CardHeader className="bg-muted/30 border-b border-border/60">
          <CardTitle className="font-headline text-2xl text-primary text-balance">
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 p-6">
          {imageUrl && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="space-y-4"
            >
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-primary/20 bg-muted/50 group shadow-inner">
                <Image
                  src={imageUrl}
                  alt={imageAlt}
                  fill
                  unoptimized
                  referrerPolicy="no-referrer"
                  className="object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                />
              </div>
            </motion.div>
          )}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-base md:text-lg whitespace-pre-wrap font-body bg-muted/30 p-6 rounded-2xl border border-primary/10 selection-auto"
          >
            {text.split('\n').map((paragraph, index) => (
              <p key={index} className="mb-4 last:mb-0 leading-relaxed">
                {paragraph}
              </p>
            ))}
          </motion.div>
        </CardContent>
        <CardFooter className="bg-muted/15 border-t border-border/60 p-4 sm:p-5">
          <ShareButtons
            textToCopy={textToShare}
            imageUrl={imageUrl}
            shareTitle={title}
          />
        </CardFooter>
      </Card>
    </motion.div>
  );
}
