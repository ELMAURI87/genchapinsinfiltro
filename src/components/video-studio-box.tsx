'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Film,
  Loader2,
  RefreshCw,
  Video,
  Volume2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export interface VideoSceneHint {
  narration: string;
  visualContext?: string;
}

interface VideoStudioBoxProps {
  title?: string;
  text: string;
  sourceType: 'story' | 'facebook' | 'ugc';
  defaultAspectRatio?: '9:16' | '16:9';
  scenesHint?: VideoSceneHint[];
  resetKey?: string | number;
}

type VideoJobStatus =
  | 'idle'
  | 'queued'
  | 'planning'
  | 'generating_media'
  | 'rendering'
  | 'ready'
  | 'error';

const SPANISH_VOICES = [
  { value: 'aquila', label: 'Aquila (Natural)' },
  { value: 'javier', label: 'Javier (Narrador)' },
  { value: 'carina', label: 'Carina (Expresiva)' },
  { value: 'nestor', label: 'Néstor (Serio)' },
  { value: 'estrella', label: 'Estrella (Clara)' },
  { value: 'alvaro', label: 'Álvaro (Dinámico)' },
  { value: 'celeste', label: 'Celeste (Suave)' },
  { value: 'diana', label: 'Diana (Firme)' },
] as const;

export function VideoStudioBox({
  title,
  text,
  sourceType,
  defaultAspectRatio = '9:16',
  scenesHint,
  resetKey,
}: VideoStudioBoxProps) {
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9'>(defaultAspectRatio);
  const [speaker, setSpeaker] = useState<string>('aquila');
  const [status, setStatus] = useState<VideoJobStatus>('idle');
  const [progress, setProgress] = useState<number>(0);
  const [stageLabel, setStageLabel] = useState<string>('');
  const [sceneCount, setSceneCount] = useState<number | undefined>(undefined);
  const [completedScenes, setCompletedScenes] = useState<number | undefined>(undefined);
  const [durationSec, setDurationSec] = useState<number | undefined>(undefined);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeJobIdRef = useRef<string | null>(null);
  const { toast } = useToast();

  const stopPolling = () => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const effectiveResetKey = resetKey ?? text;

  // Reset video state when newly generated content arrives
  useEffect(() => {
    stopPolling();
    activeJobIdRef.current = null;
    setStatus('idle');
    setProgress(0);
    setStageLabel('');
    setSceneCount(undefined);
    setCompletedScenes(undefined);
    setDurationSec(undefined);
    setVideoUrl(null);
    setDownloadUrl(null);
    setErrorMsg(null);
  }, [effectiveResetKey, sourceType]);

  useEffect(() => {
    return () => {
      stopPolling();
    };
  }, []);

  const pollJobStatus = async (jobId: string) => {
    if (activeJobIdRef.current !== jobId) return;

    try {
      const res = await fetch(`/api/video?jobId=${encodeURIComponent(jobId)}`, {
        cache: 'no-store',
      });
      const data = await res.json();

      if (activeJobIdRef.current !== jobId) return;

      if (!res.ok) {
        throw new Error(data?.error || 'No se pudo consultar el estado del video.');
      }

      setStatus(data.status);
      setProgress(typeof data.progress === 'number' ? data.progress : 0);
      setStageLabel(data.stageLabel || '');
      setSceneCount(data.sceneCount);
      setCompletedScenes(data.completedScenes);

      if (data.status === 'ready' && data.videoUrl) {
        setVideoUrl(data.videoUrl);
        setDownloadUrl(data.downloadUrl || data.videoUrl);
        setDurationSec(data.durationSec);
        stopPolling();
        toast({
          title: 'Video MP4 listo',
          description: 'Ya puedes reproducirlo y descargarlo.',
        });
        return;
      }

      if (data.status === 'error') {
        const msg = data.error || 'No se pudo generar el video MP4.';
        setErrorMsg(msg);
        stopPolling();
        toast({
          variant: 'destructive',
          title: 'Error al generar MP4',
          description: msg,
        });
        return;
      }

      pollTimerRef.current = setTimeout(() => {
        void pollJobStatus(jobId);
      }, 1500);
    } catch (err: unknown) {
      if (activeJobIdRef.current !== jobId) return;
      const msg =
        err instanceof Error ? err.message : 'Error de conexión al verificar el video.';
      setStatus('error');
      setErrorMsg(msg);
      stopPolling();
    }
  };

  const handleGenerateVideo = async () => {
    stopPolling();
    setStatus('queued');
    setProgress(4);
    setStageLabel('Iniciando generación en segundo plano...');
    setSceneCount(undefined);
    setCompletedScenes(undefined);
    setDurationSec(undefined);
    setVideoUrl(null);
    setDownloadUrl(null);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          text,
          sourceType,
          aspectRatio,
          speaker,
          scenesHint: scenesHint && scenesHint.length > 0 ? scenesHint : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.jobId) {
        throw new Error(data?.error || 'No se pudo iniciar la creación del video.');
      }

      activeJobIdRef.current = data.jobId;
      pollTimerRef.current = setTimeout(() => {
        void pollJobStatus(data.jobId);
      }, 1000);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo iniciar el video MP4.';
      setStatus('error');
      setErrorMsg(msg);
      toast({
        variant: 'destructive',
        title: 'Error al iniciar MP4',
        description: msg,
      });
    }
  };

  const isRunning =
    status === 'queued' ||
    status === 'planning' ||
    status === 'generating_media' ||
    status === 'rendering';

  return (
    <Card className="w-full border-primary/30 bg-card/85 backdrop-blur-md shadow-xl overflow-hidden">
      <CardHeader className="border-b border-border/60 bg-muted/25 pb-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="font-headline text-xl sm:text-2xl text-primary flex items-center gap-2.5 text-balance">
              <Film className="h-5 w-5 shrink-0" />
              Video Narrado MP4 (Escenas Surrealistas)
            </CardTitle>
            <CardDescription className="text-sm sm:text-base">
              Convierte este contenido en un video MP4 en segundo plano con imágenes surrealistas sincronizadas y narración completa en español.
            </CardDescription>
          </div>

          <Button
            type="button"
            onClick={handleGenerateVideo}
            disabled={isRunning}
            className="min-h-[44px] px-5 bg-accent text-accent-foreground hover:bg-accent/90 font-semibold whitespace-nowrap shrink-0 gap-2 shadow-md"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generando MP4...
              </>
            ) : status === 'ready' ? (
              <>
                <RefreshCw className="h-4 w-4" />
                Regenerar MP4
              </>
            ) : (
              <>
                <Video className="h-4 w-4" />
                Generar Video MP4
              </>
            )}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-4">
          <div className="inline-flex items-center p-1 rounded-xl bg-muted/60 border border-border/60">
            <button
              type="button"
              disabled={isRunning}
              onClick={() => setAspectRatio('9:16')}
              className={cn(
                'px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0',
                aspectRatio === '9:16'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Vertical 9:16
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => setAspectRatio('16:9')}
              className={cn(
                'px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0',
                aspectRatio === '16:9'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Horizontal 16:9
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-muted-foreground shrink-0" />
            <Select
              value={speaker}
              onValueChange={setSpeaker}
              disabled={isRunning}
            >
              <SelectTrigger className="h-9 w-[190px] text-xs sm:text-sm bg-background/70">
                <SelectValue placeholder="Selecciona una voz" />
              </SelectTrigger>
              <SelectContent>
                {SPANISH_VOICES.map((v) => (
                  <SelectItem key={v.value} value={v.value}>
                    {v.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-5">
        {/* Preview Frame */}
        <div
          className={cn(
            'relative mx-auto rounded-2xl border border-border/80 bg-slate-950/95 overflow-hidden flex flex-col items-center justify-center',
            aspectRatio === '9:16'
              ? 'w-full max-w-[340px] aspect-[9/16]'
              : 'w-full aspect-video'
          )}
        >
          {status === 'idle' && (
            <div className="p-6 text-center space-y-3 text-slate-300">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                <Video className="h-6 w-6 text-primary" />
              </div>
              <p className="text-sm sm:text-base font-medium text-slate-100">
                Vista previa del video MP4
              </p>
              <p className="text-xs sm:text-sm text-slate-400 max-w-xs mx-auto leading-relaxed">
                Presiona <span className="text-slate-200 font-semibold">Generar Video MP4</span> para crear en segundo plano las escenas surrealistas con narración completa.
              </p>
            </div>
          )}

          {isRunning && (
            <div className="w-full h-full p-6 flex flex-col items-center justify-center text-center space-y-5">
              <div className="h-12 w-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center">
                <Loader2 className="h-6 w-6 text-primary animate-spin" />
              </div>
              <div className="w-full max-w-xs space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-300 font-medium">
                  <span>Procesando en segundo plano</span>
                  <span className="font-mono tabular-nums text-slate-100">
                    {progress}%
                  </span>
                </div>
                <Progress value={progress} className="h-2 bg-slate-800" />
                <p className="text-xs sm:text-sm text-slate-300 pt-1 leading-snug">
                  {stageLabel || 'Preparando escenas surrealistas y audio...'}
                </p>
                {typeof sceneCount === 'number' && (
                  <p className="text-xs text-slate-400 font-mono tabular-nums">
                    Escenas: {completedScenes ?? 0} / {sceneCount}
                  </p>
                )}
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="p-5 w-full max-w-sm">
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>No se pudo generar el video</AlertTitle>
                <AlertDescription className="text-xs sm:text-sm mt-1">
                  {errorMsg || 'Inténtalo de nuevo en unos segundos.'}
                </AlertDescription>
              </Alert>
            </div>
          )}

          {status === 'ready' && videoUrl && (
            <video
              key={videoUrl}
              src={videoUrl}
              controls
              playsInline
              preload="metadata"
              className="w-full h-full object-contain bg-black"
            />
          )}
        </div>

        {/* Download & Video Metadata Bar when Ready */}
        {status === 'ready' && downloadUrl && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-border/50">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground font-mono tabular-nums">
              <span>MP4 H.264 / AAC</span>
              <span aria-hidden="true">·</span>
              <span>{aspectRatio}</span>
              {typeof durationSec === 'number' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{durationSec.toFixed(1)} s</span>
                </>
              )}
              {typeof sceneCount === 'number' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{sceneCount} escenas</span>
                </>
              )}
            </div>

            <Button
              asChild
              className="min-h-[44px] px-5 font-semibold whitespace-nowrap shrink-0 gap-2 w-full sm:w-auto"
            >
              <a href={downloadUrl} download={`chapin-video-${sourceType}.mp4`}>
                <Download className="h-4 w-4" />
                Descargar MP4
              </a>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
