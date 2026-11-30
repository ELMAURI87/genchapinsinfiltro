'use client';

import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Share2,
  Loader2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useToast } from '@/hooks/use-toast';
import { Icon3D } from '@/components/icon-3d';
import { cn } from '@/lib/utils';

interface ShareButtonsProps {
  textToCopy: string;
  imageUrl?: string | null;
  imageUrls?: string[];
  files?: File[];
  shareTitle?: string;
}

function getExtensionFromMime(mime: string) {
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('webp')) return 'webp';
  return 'png';
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function ShareButtons({
  textToCopy,
  imageUrl,
  imageUrls,
  files: initialFiles,
  shareTitle,
}: ShareButtonsProps) {
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const { toast } = useToast();

  const resolvedImages = imageUrls && imageUrls.length > 0
    ? imageUrls
    : imageUrl
    ? [imageUrl]
    : [];

  const hasDownloadableImages =
    resolvedImages.length > 0 || (initialFiles && initialFiles.length > 0);

  const imageCount =
    initialFiles && initialFiles.length > 0
      ? initialFiles.length
      : resolvedImages.length;

  const buildShareFiles = async (): Promise<File[]> => {
    if (initialFiles && initialFiles.length > 0) {
      return initialFiles;
    }
    if (resolvedImages.length === 0) {
      return [];
    }

    const converted: File[] = [];
    for (let idx = 0; idx < resolvedImages.length; idx++) {
      const src = resolvedImages[idx];
      try {
        const response = await fetch(src);
        const blob = await response.blob();
        const mime = blob.type || 'image/png';
        const ext = getExtensionFromMime(mime);
        const name =
          resolvedImages.length > 1
            ? `chapin-sin-filtro-${idx + 1}.${ext}`
            : `chapin-sin-filtro.${ext}`;
        converted.push(new File([blob], name, { type: mime }));
      } catch {
        // Ignore single image conversion failure
      }
    }
    return converted;
  };

  const handleCopy = async () => {
    const ok = await copyTextSafely(textToCopy);
    if (ok) {
      setCopied(true);
      toast({
        title: '¡Texto copiado!',
        description: 'El contenido está listo en tu portapapeles.',
      });
      setTimeout(() => setCopied(false), 2200);
    } else {
      toast({
        variant: 'destructive',
        title: 'No se pudo copiar',
        description: 'Selecciona el texto manualmente para copiarlo.',
      });
    }
  };

  const handleNativeShare = async () => {
    setSharing(true);
    try {
      const title = shareTitle || 'Chapín Sin Filtro';
      const filesToShare = await buildShareFiles();

      // Always keep text ready in clipboard as an extra convenience
      await copyTextSafely(textToCopy);

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const shareWithFiles: ShareData = {
          title,
          text: textToCopy,
        };

        const supportsFiles =
          filesToShare.length > 0 &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: filesToShare });

        if (supportsFiles) {
          shareWithFiles.files = filesToShare;
        }

        try {
          await navigator.share(shareWithFiles);
          if (filesToShare.length > 0 && !supportsFiles) {
            toast({
              title: 'Texto compartido',
              description:
                'Este navegador no permite adjuntar imágenes directo en el menú compartir. Usa "Descargar" para adjuntarla.',
            });
          }
          return;
        } catch (err: any) {
          if (err?.name === 'AbortError') {
            return;
          }
          // Retry text-only share if combined share failed (common on desktop/some WebViews)
          if (supportsFiles) {
            try {
              await navigator.share({ title, text: textToCopy });
              toast({
                title: 'Texto compartido y copiado',
                description:
                  'Si la app destino no recibió la imagen adjunta, descárgala con el botón "Descargar".',
              });
              return;
            } catch (retryErr: any) {
              if (retryErr?.name === 'AbortError') return;
            }
          }
        }
      }

      // Fallback when navigator.share is blocked (e.g., iframe or unsupported desktop browser)
      toast({
        title: 'Texto copiado para compartir',
        description: hasDownloadableImages
          ? 'Tu navegador bloquea el menú compartir nativo aquí; el texto ya está copiado y puedes descargar la imagen al lado.'
          : 'Tu navegador no soporta el menú compartir nativo; el texto ya está copiado en tu portapapeles.',
      });
    } finally {
      setSharing(false);
    }
  };

  const triggerDownload = (href: string, filename: string) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadImages = async () => {
    if (!hasDownloadableImages) return;
    setDownloading(true);
    try {
      const stamp = Date.now();
      if (initialFiles && initialFiles.length > 0) {
        for (let i = 0; i < initialFiles.length; i++) {
          const file = initialFiles[i];
          const url = URL.createObjectURL(file);
          triggerDownload(url, file.name || `chapin-imagen-${i + 1}-${stamp}.png`);
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          if (i < initialFiles.length - 1) {
            await new Promise((r) => setTimeout(r, 220));
          }
        }
      } else {
        for (let i = 0; i < resolvedImages.length; i++) {
          const src = resolvedImages[i];
          const ext = src.includes('image/jpeg') ? 'jpg' : 'png';
          const name =
            resolvedImages.length > 1
              ? `chapin-imagen-${i + 1}-${stamp}.${ext}`
              : `chapin-imagen-${stamp}.${ext}`;
          triggerDownload(src, name);
          if (i < resolvedImages.length - 1) {
            await new Promise((r) => setTimeout(r, 220));
          }
        }
      }

      toast({
        title: imageCount > 1 ? '¡Imágenes descargadas!' : '¡Imagen descargada!',
        description:
          imageCount > 1
            ? `Se iniciaron ${imageCount} descargas.`
            : 'La imagen se guardó en tu dispositivo.',
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="w-full flex flex-wrap items-center justify-end gap-3">
      {/* Native Share Button (Text + Images together) */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        disabled={sharing}
        onClick={handleNativeShare}
        className={cn(
          'group inline-flex items-center justify-center gap-2.5 min-h-[46px] px-4 py-2 rounded-2xl',
          'bg-gradient-to-b from-primary/95 to-blue-600 text-white font-semibold text-sm sm:text-base whitespace-nowrap shrink-0',
          'border border-white/20 border-b-[3px] border-b-blue-900/80',
          'shadow-[0_10px_24px_-8px_rgba(37,99,235,0.65),inset_0_1px_1px_rgba(255,255,255,0.4)]',
          'hover:brightness-110 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60'
        )}
      >
        <Icon3D
          icon={sharing ? Loader2 : Share2}
          variant="sky"
          size="xs"
          iconClassName={sharing ? 'animate-spin' : undefined}
        />
        <span>{sharing ? 'Compartiendo...' : 'Compartir'}</span>
      </motion.button>

      {/* Download Image(s) Button */}
      {hasDownloadableImages && (
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          disabled={downloading}
          onClick={handleDownloadImages}
          className={cn(
            'group inline-flex items-center justify-center gap-2.5 min-h-[46px] px-4 py-2 rounded-2xl',
            'bg-gradient-to-b from-emerald-500 to-teal-700 text-white font-semibold text-sm sm:text-base whitespace-nowrap shrink-0',
            'border border-white/20 border-b-[3px] border-b-emerald-950/80',
            'shadow-[0_10px_24px_-8px_rgba(16,185,129,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)]',
            'hover:brightness-110 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-60'
          )}
        >
          <Icon3D
            icon={downloading ? Loader2 : Download}
            variant="emerald"
            size="xs"
            iconClassName={downloading ? 'animate-spin' : undefined}
          />
          <span>
            {imageCount > 1 ? `Descargar (${imageCount})` : 'Descargar imagen'}
          </span>
        </motion.button>
      )}

      {/* Copy Text Button */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        onClick={handleCopy}
        className={cn(
          'group inline-flex items-center justify-center gap-2.5 min-h-[46px] px-4 py-2 rounded-2xl',
          'bg-gradient-to-b from-slate-700 to-slate-900 text-slate-100 font-semibold text-sm sm:text-base whitespace-nowrap shrink-0',
          'border border-white/15 border-b-[3px] border-b-black/80',
          'shadow-[0_10px_20px_-8px_rgba(2,6,23,0.7),inset_0_1px_1px_rgba(255,255,255,0.2)]',
          'hover:from-slate-600 hover:to-slate-800 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary'
        )}
      >
        <Icon3D
          icon={copied ? Check : Copy}
          variant={copied ? 'emerald' : 'slate'}
          size="xs"
        />
        <span>{copied ? '¡Copiado!' : 'Copiar texto'}</span>
      </motion.button>
    </div>
  );
}
