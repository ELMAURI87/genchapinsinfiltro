'use client';

import { useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  Clapperboard,
  Sparkles,
  Target,
  TrendingUp,
  Eye,
  PackageCheck,
  Smartphone,
  Clock,
  Smile,
  Microscope,
  Sun,
  MessageSquareQuote,
  Box,
  Flame,
  Lightbulb,
  Camera,
  Scissors,
  Music,
  Volume2,
  FlaskConical,
  FileJson,
  Copy,
  Check,
  Download,
  Play,
  Square,
  RefreshCw,
  ShieldAlert,
  Globe2,
  CheckCircle2,
  Edit3,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { generateText, generateOptionalImage } from '@/lib/gemini';
import { ShareButtons } from '@/components/share-buttons';
import { VideoStudioBox } from '@/components/video-studio-box';
import { Icon3D, getIcon3DVariantByIndex, type Icon3DVariant } from '@/components/icon-3d';
import { cn } from '@/lib/utils';

const formSchema = z.object({
  product: z.string().optional(),
  audience: z.string().optional(),
  campaignGoal: z.enum(['reconocimiento', 'trafico', 'conversion', 'prueba']),
  duration: z.enum(['15s', '30s', '45s']),
  creatorStyle: z.enum([
    'cercano',
    'experto',
    'grwm',
    'testimonio',
    'unboxing',
    'pas',
  ]),
  languageRegion: z.enum(['neutro', 'espana', 'latinoamerica']),
  restrictions: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;
type CampaignGoal = FormValues['campaignGoal'];
type DurationOption = FormValues['duration'];
type CreatorStyle = FormValues['creatorStyle'];
type LanguageRegion = FormValues['languageRegion'];

const campaignGoals: {
  value: CampaignGoal;
  label: string;
  subtitle: string;
  icon: React.ElementType;
  variant: Icon3DVariant;
}[] = [
  {
    value: 'reconocimiento',
    label: 'Reconocimiento',
    subtitle: 'Alcance y descubrimiento',
    icon: Eye,
    variant: 'sky',
  },
  {
    value: 'trafico',
    label: 'Tráfico',
    subtitle: 'Clics al perfil o web',
    icon: TrendingUp,
    variant: 'blue',
  },
  {
    value: 'conversion',
    label: 'Conversión',
    subtitle: 'Ventas y registros directos',
    icon: Target,
    variant: 'rose',
  },
  {
    value: 'prueba',
    label: 'Prueba de producto',
    subtitle: 'Demo visual y confianza',
    icon: PackageCheck,
    variant: 'emerald',
  },
];

const durations: { value: DurationOption; label: string; detail: string }[] = [
  { value: '15s', label: '15 seg', detail: 'Impulso rápido / Retargeting' },
  { value: '30s', label: '30 seg', detail: 'Estándar óptimo UGC' },
  { value: '45s', label: '45 seg', detail: 'Storytelling y objeciones' },
];

const creatorStyles: {
  value: CreatorStyle;
  label: string;
  icon: React.ElementType;
}[] = [
  { value: 'cercano', label: 'Cercano y casual', icon: Smile },
  { value: 'experto', label: 'Experto analítico', icon: Microscope },
  { value: 'grwm', label: 'Estilo "GRWM"', icon: Sun },
  { value: 'testimonio', label: 'Testimonio real', icon: MessageSquareQuote },
  { value: 'unboxing', label: 'Unboxing', icon: Box },
  { value: 'pas', label: 'Problema-Agitación-Solución', icon: Flame },
];

const languageRegions: { value: LanguageRegion; label: string }[] = [
  { value: 'latinoamerica', label: 'Español Latinoamérica' },
  { value: 'neutro', label: 'Español Neutro' },
  { value: 'espana', label: 'Español España' },
];

interface UgcScene {
  timestamp: string;
  phase?: string;
  spoken_line: string;
  visual_direction: string;
  on_screen_text: string;
}

interface UgcHookOption {
  label?: string;
  angle_type?: string;
  spoken_line: string;
  visual_direction: string;
  on_screen_text: string;
}

interface UgcResult {
  assumed_inputs: string[];
  concept: {
    summary: string;
    why_it_connects: string;
    objection_addressed: string;
  };
  scenes: UgcScene[];
  art_and_sound: {
    lighting: string;
    framing: string;
    cut_pace: string;
    music: string;
    sfx: string;
  };
  hooks_ab: UgcHookOption[];
  cta: string;
  coverImagePrompt?: string;
  imageUrl?: string;
}

function formatPackageAsText(data: UgcResult): string {
  const lines: string[] = [];
  lines.push('=== PAQUETE DE PRODUCCIÓN UGC (9:16 VERTICAL) ===\n');

  if (data.assumed_inputs.length > 0) {
    lines.push('SUPUESTOS ÓPTIMOS APLICADOS:');
    data.assumed_inputs.forEach((item) => lines.push(`• ${item}`));
    lines.push('');
  }

  lines.push('1. CONCEPTO Y ÁNGULO CREATIVO');
  lines.push(`Concepto: ${data.concept.summary}`);
  lines.push(`Conexión con audiencia: ${data.concept.why_it_connects}`);
  lines.push(`Objeción que derriba: ${data.concept.objection_addressed}\n`);

  lines.push('2. GUION POR ESCENAS');
  data.scenes.forEach((s, idx) => {
    lines.push(
      `[Escena ${idx + 1} | ${s.timestamp}${s.phase ? ` - ${s.phase}` : ''}]`
    );
    lines.push(`Locución: "${s.spoken_line}"`);
    lines.push(`Acción / B-Roll: ${s.visual_direction}`);
    lines.push(`Texto en pantalla: ${s.on_screen_text}\n`);
  });

  lines.push('3. DIRECCIÓN DE ARTE Y SONIDO');
  lines.push(`• Iluminación: ${data.art_and_sound.lighting}`);
  lines.push(`• Encuadre: ${data.art_and_sound.framing}`);
  lines.push(`• Ritmo de cortes: ${data.art_and_sound.cut_pace}`);
  lines.push(`• Música de fondo: ${data.art_and_sound.music}`);
  lines.push(`• Efectos sutiles: ${data.art_and_sound.sfx}\n`);

  lines.push('4. VARIANTES DE GANCHO (TEST A/B - PRIMEROS 3s)');
  data.hooks_ab.forEach((h, i) => {
    lines.push(
      `Opción ${i + 1}${h.angle_type ? ` (${h.angle_type})` : ''}: "${h.spoken_line}" | Visual: ${h.visual_direction} | Texto: ${h.on_screen_text}`
    );
  });

  lines.push(`\nCTA FINAL: ${data.cta}`);
  return lines.join('\n');
}

export default function UgcVideoPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<UgcResult | null>(null);
  const [activeHookIndex, setActiveHookIndex] = useState<number | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const { toast } = useToast();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      product: '',
      audience: '',
      campaignGoal: 'conversion',
      duration: '30s',
      creatorStyle: 'cercano',
      languageRegion: 'latinoamerica',
      restrictions: '',
    },
  });

  const selectedGoal = form.watch('campaignGoal');
  const selectedDuration = form.watch('duration');
  const selectedStyle = form.watch('creatorStyle');
  const selectedLanguage = form.watch('languageRegion');

  // Clean structured JSON payload matching exact spec requested by the user
  const structuredPayload = useMemo(() => {
    if (!result) return null;
    return {
      concept: result.concept.summary,
      scenes: result.scenes.map((s) => ({
        timestamp: s.timestamp,
        spoken_line: s.spoken_line,
        visual_direction: s.visual_direction,
        on_screen_text: s.on_screen_text,
      })),
      hooks_ab: result.hooks_ab.map(
        (h) =>
          `${h.spoken_line} [Pantalla: ${h.on_screen_text}] [Visual: ${h.visual_direction}]`
      ),
      cta: result.cta,
    };
  }, [result]);

  const jsonString = useMemo(
    () => (structuredPayload ? JSON.stringify(structuredPayload, null, 2) : ''),
    [structuredPayload]
  );

  const formattedShareText = useMemo(
    () => (result ? formatPackageAsText(result) : ''),
    [result]
  );

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const handleToggleSpeech = () => {
    if (!result) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      toast({
        variant: 'destructive',
        title: 'Audio no disponible',
        description: 'Tu navegador no soporta lectura de voz integrada.',
      });
      return;
    }

    if (isSpeaking) {
      stopSpeech();
      return;
    }

    const fullVoiceScript = result.scenes.map((s) => s.spoken_line).join('. ');
    const utterance = new SpeechSynthesisUtterance(fullVoiceScript);
    utterance.lang =
      selectedLanguage === 'espana' ? 'es-ES' : 'es-419';
    utterance.rate = 1.05;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.cancel();
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleUpdateScene = (
    index: number,
    field: keyof UgcScene,
    value: string
  ) => {
    setResult((prev) => {
      if (!prev) return prev;
      const updatedScenes = prev.scenes.map((scene, idx) =>
        idx === index ? { ...scene, [field]: value } : scene
      );
      return { ...prev, scenes: updatedScenes };
    });
  };

  const handleApplyHook = (hookIdx: number) => {
    if (!result || !result.hooks_ab[hookIdx] || result.scenes.length === 0) {
      return;
    }
    const chosen = result.hooks_ab[hookIdx];
    setResult((prev) => {
      if (!prev) return prev;
      const updatedScenes = prev.scenes.map((scene, idx) =>
        idx === 0
          ? {
              ...scene,
              spoken_line: chosen.spoken_line,
              visual_direction: chosen.visual_direction,
              on_screen_text: chosen.on_screen_text,
            }
          : scene
      );
      return { ...prev, scenes: updatedScenes };
    });
    setActiveHookIndex(hookIdx);
    toast({
      title: `Gancho ${hookIdx + 1} aplicado`,
      description: 'La escena 1 y el payload JSON se actualizaron automáticamente.',
    });
  };

  const handleCopyJson = async () => {
    if (!jsonString) return;
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopiedJson(true);
      toast({
        title: 'JSON copiado',
        description: 'El payload estructurado está listo para enviar a tu flujo o API.',
      });
      setTimeout(() => setCopiedJson(false), 2200);
    } catch {
      toast({
        variant: 'destructive',
        title: 'No se pudo copiar',
        description: 'Selecciona el bloque JSON manualmente.',
      });
    }
  };

  const handleDownloadJson = () => {
    if (!jsonString) return;
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ugc-video-payload-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast({
      title: 'JSON descargado',
      description: 'Archivo listo para automatización de video, avatar o TTS.',
    });
  };

  async function onSubmit(values: FormValues) {
    stopSpeech();
    setLoading(true);
    setResult(null);
    setActiveHookIndex(null);

    try {
      const goalLabel =
        campaignGoals.find((g) => g.value === values.campaignGoal)?.label ??
        values.campaignGoal;
      const styleLabel =
        creatorStyles.find((s) => s.value === values.creatorStyle)?.label ??
        values.creatorStyle;
      const langLabel =
        languageRegions.find((l) => l.value === values.languageRegion)?.label ??
        values.languageRegion;

      const prompt = `Actúa como un Director Creativo especializado en rendimiento (Performance Creative Director), guionista de formatos cortos (TikTok, Reels, YouTube Shorts) y arquitecto de producto para creación de video UGC.

Genera un paquete completo y profesional para crear un video UGC auténtico, persuasivo y nativo de la plataforma, listo para ser producido, grabado o enviado a un motor de generación de video/avatar/voz.

### Entradas del usuario (si algún campo dice "No especificado", asume valores óptimos de alto rendimiento y decláralos en "assumed_inputs"):
- Producto o servicio: ${values.product?.trim() || 'No especificado (asume un producto/servicio de consumo masivo atractivo y decláralo)'}
- Público objetivo: ${values.audience?.trim() || 'No especificado (asume edad, dolor principal, objeción común y nivel de conciencia óptimos y decláralos)'}
- Objetivo de campaña: ${goalLabel}
- Formato y duración: 9:16 vertical, ${values.duration}
- Estilo del creador: ${styleLabel}
- Idioma y tono: ${langLabel}; natural, conversacional, sin sonar a anuncio corporativo
- Restricciones legales o de marca: ${values.restrictions?.trim() || 'No especificadas (asume buenas prácticas sin afirmaciones médicas/engañosas y un CTA natural)'}

### Reglas de autenticidad UGC (OBLIGATORIAS):
1. Cero guion robótico: escribe exactamente como habla una persona real en cámara frontal; ritmo natural y frases cortas. PROHIBIDO usar clichés publicitarios ("revolucionario", "la solución definitiva", "no te lo pierdas", "cambia tu vida hoy").
2. Retención en los primeros 3 segundos: el gancho debe atacar una situación reconocible, una contradicción, una prueba visual inmediata o una objeción real.
3. Show, don't just tell: cada bloque hablado DEBE ir acompañado de una acción física concreta, cambio de plano o elemento visual en pantalla que valide lo que se dice.
4. Estructura probada adaptada a ${values.duration}:
   - Gancho (0–3s)
   - Problema/Contexto
   - Descubrimiento y demostración
   - Prueba/Beneficio tangible
   - CTA natural (últimos segundos)

### Responde ÚNICAMENTE con un JSON válido (sin texto adicional fuera del JSON) con esta estructura exacta:
{
  "assumed_inputs": ["Lista clara de valores asumidos si faltó algún dato; si el usuario dio todos, deja []"],
  "concept": {
    "summary": "Resumen claro del concepto y ángulo creativo en 2-3 líneas",
    "why_it_connects": "Por qué este enfoque conecta emocional y prácticamente con la audiencia",
    "objection_addressed": "Qué objeción real derriba este ángulo"
  },
  "scenes": [
    {
      "timestamp": "00:00 - 00:03",
      "phase": "Gancho",
      "spoken_line": "Locución exacta natural para voz/avatar",
      "visual_direction": "Acción física en cámara frontal o B-roll concreto",
      "on_screen_text": "Subtítulo o hook overlay nativo corto"
    }
  ],
  "art_and_sound": {
    "lighting": "Indicaciones prácticas de luz natural o aro suave",
    "framing": "Encuadre 9:16, distancia y altura de cámara",
    "cut_pace": "Ritmo de cortes (ej. cada 1.5-2.5s, jump cuts naturales)",
    "music": "Tipo de música de fondo, BPM/energía y volumen",
    "sfx": "Efectos de sonido sutiles nativos"
  },
  "hooks_ab": [
    {
      "angle_type": "Ej. Objeción directa",
      "spoken_line": "Frase de gancho alternativa para los primeros 3s",
      "visual_direction": "Acción visual inmediata del gancho",
      "on_screen_text": "Texto overlay nativo del gancho"
    },
    {
      "angle_type": "Ej. Prueba visual inmediata",
      "spoken_line": "Segunda alternativa de gancho",
      "visual_direction": "Acción visual",
      "on_screen_text": "Texto overlay"
    },
    {
      "angle_type": "Ej. Situación reconocible",
      "spoken_line": "Tercera alternativa de gancho",
      "visual_direction": "Acción visual",
      "on_screen_text": "Texto overlay"
    }
  ],
  "cta": "Llamado a la acción final natural y orgánico",
  "coverImagePrompt": "A candid vertical 9:16 realistic UGC smartphone frame of a relatable creator filming in natural window light, holding or demonstrating the product naturally, authentic TikTok/Reels aesthetic, sharp focus, no text overlay"
}`;

      const rawText = await generateText(prompt);
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No se pudo interpretar el paquete UGC en formato estructurado.');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      const normalized: UgcResult = {
        assumed_inputs: Array.isArray(parsed.assumed_inputs)
          ? parsed.assumed_inputs.map(String)
          : [],
        concept: {
          summary: parsed.concept?.summary || 'Ángulo UGC directo y auténtico.',
          why_it_connects:
            parsed.concept?.why_it_connects ||
            'Conecta desde una situación cotidiana real.',
          objection_addressed:
            parsed.concept?.objection_addressed ||
            'Reduce la fricción y desconfianza inicial.',
        },
        scenes: Array.isArray(parsed.scenes)
          ? parsed.scenes.map((s: any, i: number) => ({
              timestamp: s?.timestamp || `Escena ${i + 1}`,
              phase: s?.phase || '',
              spoken_line: s?.spoken_line || '',
              visual_direction: s?.visual_direction || '',
              on_screen_text: s?.on_screen_text || '',
            }))
          : [],
        art_and_sound: {
          lighting: parsed.art_and_sound?.lighting || 'Luz natural frontal de ventana.',
          framing:
            parsed.art_and_sound?.framing ||
            'Plano medio-corto 9:16 a la altura de los ojos.',
          cut_pace:
            parsed.art_and_sound?.cut_pace ||
            'Cortes dinámicos cada 2 segundos eliminando silencios.',
          music:
            parsed.art_and_sound?.music ||
            'Beat lo-fi o pop acústico suave al 12% de volumen.',
          sfx:
            parsed.art_and_sound?.sfx ||
            'Pop sutil en textos en pantalla y whoosh suave en transiciones.',
        },
        hooks_ab: Array.isArray(parsed.hooks_ab)
          ? parsed.hooks_ab.slice(0, 3).map((h: any, i: number) => ({
              angle_type: h?.angle_type || `Variante ${i + 1}`,
              spoken_line: h?.spoken_line || '',
              visual_direction: h?.visual_direction || '',
              on_screen_text: h?.on_screen_text || '',
            }))
          : [],
        cta: parsed.cta || 'Si quieres probarlo, te dejo el enlace aquí abajo.',
        coverImagePrompt: parsed.coverImagePrompt,
      };

      // Optional visual storyboard reference frame
      if (normalized.coverImagePrompt) {
        const { imageUrl } = await generateOptionalImage(
          normalized.coverImagePrompt
        );
        if (imageUrl) {
          normalized.imageUrl = imageUrl;
        }
      }

      setResult(normalized);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error al generar el paquete UGC',
        description:
          error?.message || 'No se pudo completar la generación. Inténtalo de nuevo.',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-8 pb-12"
    >
      {/* Main Form Card */}
      <Card className="max-w-5xl mx-auto border-primary/25 shadow-xl shadow-primary/5 overflow-hidden bg-card/85 backdrop-blur-md">
        <CardHeader className="space-y-3 pb-6 border-b border-border/50 bg-muted/20">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <Icon3D icon={Clapperboard} variant="rose" size="lg" />
            <div className="space-y-1">
              <CardTitle className="font-headline text-2xl sm:text-4xl bg-clip-text text-transparent bg-gradient-to-r from-rose-400 via-primary to-accent leading-tight">
                Estudio de Videos UGC
              </CardTitle>
              <CardDescription className="text-base sm:text-lg">
                Paquetes completos de rendimiento para TikTok, Reels y Shorts: guion por escenas, dirección de arte, test A/B de ganchos y JSON listo para producción.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-6 sm:pt-8">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              {/* Product & Audience */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="product"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-bold">
                        Producto o servicio
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          rows={3}
                          placeholder="Ej: Sérum facial con vitamina C que reduce manchas en 14 días sin irritar piel sensible..."
                          className="text-base bg-muted/30 focus:bg-background transition-colors resize-none"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Nombre, categoría y propuesta de valor. Si lo dejas vacío, asumiremos un caso óptimo.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="audience"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-bold">
                        Público objetivo
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          rows={3}
                          placeholder="Ej: Mujeres de 25-40 años cansadas de probar cremas caras que dejan sensación grasosa..."
                          className="text-base bg-muted/30 focus:bg-background transition-colors resize-none"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Edad, dolor principal, objeción común y nivel de conciencia.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Campaign Goal */}
              <div className="space-y-3">
                <FormLabel className="text-base font-bold block">
                  Objetivo de campaña
                </FormLabel>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {campaignGoals.map((goal) => {
                    const isSelected = selectedGoal === goal.value;
                    return (
                      <motion.button
                        key={goal.value}
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => form.setValue('campaignGoal', goal.value)}
                        className={cn(
                          'group flex items-center gap-3.5 p-3.5 rounded-2xl border-2 text-left transition-all min-h-[72px]',
                          isSelected
                            ? 'border-primary bg-primary/15 ring-2 ring-primary/25 shadow-lg shadow-primary/10'
                            : 'border-border/80 bg-card/40 hover:border-primary/50 hover:bg-muted/50'
                        )}
                      >
                        <Icon3D
                          icon={goal.icon}
                          variant={goal.variant}
                          size="sm"
                          active={isSelected}
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-sm sm:text-base leading-tight">
                            {goal.label}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                            {goal.subtitle}
                          </p>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Format & Duration + Language */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <FormLabel className="text-base font-bold flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-primary" />
                    Formato 9:16 Vertical y Duración
                  </FormLabel>
                  <div className="grid grid-cols-3 gap-3">
                    {durations.map((dur) => {
                      const isSelected = selectedDuration === dur.value;
                      return (
                        <button
                          key={dur.value}
                          type="button"
                          onClick={() => form.setValue('duration', dur.value)}
                          className={cn(
                            'group flex flex-col items-center justify-center p-3 rounded-2xl border-2 transition-all min-h-[76px] text-center',
                            isSelected
                              ? 'border-primary bg-primary/15 ring-2 ring-primary/20 text-primary'
                              : 'border-border/80 bg-card/40 hover:border-primary/50'
                          )}
                        >
                          <div className="flex items-center gap-1.5 font-extrabold text-base">
                            <Clock className="w-4 h-4" />
                            <span>{dur.label}</span>
                          </div>
                          <span className="text-[11px] text-muted-foreground mt-1 leading-tight">
                            {dur.detail}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <FormLabel className="text-base font-bold flex items-center gap-2">
                    <Globe2 className="w-4 h-4 text-primary" />
                    Idioma y tono conversacional
                  </FormLabel>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {languageRegions.map((lang) => {
                      const isSelected = selectedLanguage === lang.value;
                      return (
                        <button
                          key={lang.value}
                          type="button"
                          onClick={() =>
                            form.setValue('languageRegion', lang.value)
                          }
                          className={cn(
                            'flex items-center justify-center px-3 py-3 rounded-2xl border-2 text-sm font-bold transition-all min-h-[76px] text-center',
                            isSelected
                              ? 'border-primary bg-primary/15 ring-2 ring-primary/20 text-primary'
                              : 'border-border/80 bg-card/40 hover:border-primary/50'
                          )}
                        >
                          {lang.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Creator Style */}
              <div className="space-y-3">
                <FormLabel className="text-base font-bold block">
                  Estilo del creador
                </FormLabel>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                  {creatorStyles.map((style, idx) => {
                    const isSelected = selectedStyle === style.value;
                    return (
                      <motion.button
                        key={style.value}
                        type="button"
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => form.setValue('creatorStyle', style.value)}
                        className={cn(
                          'group flex flex-col items-center justify-center gap-2.5 p-3.5 rounded-2xl border-2 transition-all min-h-[112px]',
                          isSelected
                            ? 'border-primary bg-primary/15 text-primary ring-2 ring-primary/25 shadow-lg shadow-primary/15'
                            : 'border-border/80 bg-card/40 hover:border-primary/50 hover:bg-muted/60'
                        )}
                      >
                        <Icon3D
                          icon={style.icon}
                          variant={getIcon3DVariantByIndex(idx)}
                          size="md"
                          active={isSelected}
                        />
                        <span className="text-xs sm:text-sm font-bold text-center leading-tight">
                          {style.label}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Legal or Brand Restrictions */}
              <FormField
                control={form.control}
                name="restrictions"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-bold flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-amber-400" />
                      Restricciones legales o de marca (opcional)
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ej: No prometer cura médica, mencionar envío gratis en 24h, cerrar pidiendo que comenten 'INFO'..."
                        className="text-base h-12 bg-muted/30 focus:bg-background transition-colors"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                disabled={loading}
                size="lg"
                className="w-full bg-gradient-to-r from-rose-500 via-primary to-blue-600 hover:brightness-110 text-white font-bold text-lg sm:text-xl h-14 rounded-2xl shadow-lg shadow-primary/25 border-b-[3px] border-b-blue-950/70 transition-all active:scale-[0.99]"
              >
                {loading ? (
                  <span className="flex items-center gap-2.5">
                    <Sparkles className="animate-spin h-5 w-5" />
                    Diseñando Paquete UGC...
                  </span>
                ) : (
                  <span className="flex items-center gap-2.5">
                    <Clapperboard className="h-6 w-6" />
                    Generar Paquete de Video UGC
                  </span>
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Loading Skeleton */}
      {loading && (
        <Card className="max-w-5xl mx-auto border-dashed border-primary/30 bg-card/60">
          <CardHeader>
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-96 mt-2" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Skeleton className="h-40 w-full rounded-2xl" />
              <Skeleton className="h-40 w-full rounded-2xl" />
            </div>
            <Skeleton className="h-48 w-full rounded-2xl" />
          </CardContent>
        </Card>
      )}

      {/* Results Studio */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-5xl mx-auto space-y-6"
        >
          {/* Assumed Inputs Banner if any */}
          {result.assumed_inputs.length > 0 && (
            <Card className="border-amber-500/40 bg-amber-500/10">
              <CardHeader className="pb-2">
                <CardTitle className="text-base sm:text-lg flex items-center gap-2.5 text-amber-300">
                  <Icon3D icon={Lightbulb} variant="amber" size="xs" />
                  Valores óptimos asumidos para completar el brief
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm sm:text-base text-foreground/90">
                  {result.assumed_inputs.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* 1. Concepto y ángulo creativo + optional visual frame */}
          <Card className="border-primary/30 bg-card/85 backdrop-blur-md shadow-xl">
            <CardHeader className="border-b border-border/50 bg-muted/20">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <Icon3D icon={Target} variant="blue" size="md" />
                  <div>
                    <CardTitle className="font-headline text-xl sm:text-2xl text-primary">
                      1. Concepto y Ángulo Creativo
                    </CardTitle>
                    <CardDescription>
                      Enfoque estratégico y objeción principal que derriba
                    </CardDescription>
                  </div>
                </div>

                <Button
                  type="button"
                  variant={isSpeaking ? 'destructive' : 'secondary'}
                  onClick={handleToggleSpeech}
                  className="min-h-[44px] rounded-xl gap-2 font-semibold"
                >
                  {isSpeaking ? (
                    <>
                      <Square className="w-4 h-4 fill-current" />
                      Detener voz
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      Escuchar guion (Voz)
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div
                className={cn(
                  'grid gap-6',
                  result.imageUrl ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1'
                )}
              >
                <div className={cn('space-y-4', result.imageUrl && 'lg:col-span-2')}>
                  <div className="p-4 rounded-2xl bg-muted/35 border border-border/60">
                    <p className="text-xs font-bold uppercase tracking-wider text-sky-400 mb-1">
                      Concepto central
                    </p>
                    <p className="text-base sm:text-lg leading-relaxed font-medium">
                      {result.concept.summary}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1">
                        Por qué conecta
                      </p>
                      <p className="text-sm sm:text-base leading-relaxed">
                        {result.concept.why_it_connects}
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25">
                      <p className="text-xs font-bold uppercase tracking-wider text-rose-400 mb-1">
                        Objeción que derriba
                      </p>
                      <p className="text-sm sm:text-base leading-relaxed">
                        {result.concept.objection_addressed}
                      </p>
                    </div>
                  </div>
                </div>

                {result.imageUrl && (
                  <div className="relative aspect-[9/16] max-h-[340px] w-full mx-auto overflow-hidden rounded-2xl border border-primary/25 bg-muted/50 shadow-inner">
                    <Image
                      src={result.imageUrl}
                      alt="Referencia visual del video UGC"
                      fill
                      unoptimized
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 2. Guion por escenas (editable live) */}
          <Card className="border-primary/30 bg-card/85 backdrop-blur-md shadow-xl">
            <CardHeader className="border-b border-border/50 bg-muted/20">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <Icon3D icon={Clapperboard} variant="orange" size="md" />
                  <div>
                    <CardTitle className="font-headline text-xl sm:text-2xl text-primary">
                      2. Guion por Escenas (Editable)
                    </CardTitle>
                    <CardDescription>
                      Edita cualquier línea en tiempo real; el JSON de producción se actualiza automáticamente.
                    </CardDescription>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground bg-muted/60 px-3 py-1.5 rounded-lg border border-border/60">
                  <Edit3 className="w-3.5 h-3.5 text-primary" />
                  Edición directa activa
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-4 sm:p-6 space-y-4">
              {result.scenes.map((scene, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-border/70 bg-muted/25 p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/40">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-primary/20 text-primary font-bold text-sm">
                        {idx + 1}
                      </span>
                      <Input
                        value={scene.timestamp}
                        onChange={(e) =>
                          handleUpdateScene(idx, 'timestamp', e.target.value)
                        }
                        aria-label={`Marca de tiempo escena ${idx + 1}`}
                        className="w-36 h-9 text-sm font-mono font-bold bg-background/60"
                      />
                    </div>
                    {scene.phase && (
                      <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-primary/15 text-primary border border-primary/25">
                        {scene.phase}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-sky-400 block">
                        Locución exacta (voz / avatar)
                      </label>
                      <Textarea
                        rows={3}
                        value={scene.spoken_line}
                        onChange={(e) =>
                          handleUpdateScene(idx, 'spoken_line', e.target.value)
                        }
                        className="text-sm sm:text-base bg-background/60 resize-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-emerald-400 block">
                        Acción en cámara / B-Roll
                      </label>
                      <Textarea
                        rows={3}
                        value={scene.visual_direction}
                        onChange={(e) =>
                          handleUpdateScene(
                            idx,
                            'visual_direction',
                            e.target.value
                          )
                        }
                        className="text-sm sm:text-base bg-background/60 resize-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-amber-400 block">
                        Texto en pantalla (overlay nativo)
                      </label>
                      <Textarea
                        rows={3}
                        value={scene.on_screen_text}
                        onChange={(e) =>
                          handleUpdateScene(
                            idx,
                            'on_screen_text',
                            e.target.value
                          )
                        }
                        className="text-sm sm:text-base bg-background/60 resize-none"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {/* Editable CTA */}
              <div className="rounded-2xl border border-primary/30 bg-primary/10 p-4 space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-primary block">
                  CTA Final (Editable)
                </label>
                <Input
                  value={result.cta}
                  onChange={(e) =>
                    setResult((prev) =>
                      prev ? { ...prev, cta: e.target.value } : prev
                    )
                  }
                  className="text-base font-medium bg-background/70 h-11"
                />
              </div>
            </CardContent>
          </Card>

          {/* 3. Dirección de arte y sonido */}
          <Card className="border-primary/30 bg-card/85 backdrop-blur-md shadow-xl">
            <CardHeader className="border-b border-border/50 bg-muted/20">
              <div className="flex items-center gap-3.5">
                <Icon3D icon={Camera} variant="purple" size="md" />
                <div>
                  <CardTitle className="font-headline text-xl sm:text-2xl text-primary">
                    3. Dirección de Arte y Sonido
                  </CardTitle>
                  <CardDescription>
                    Guía práctica de grabación, ritmo y audio nativo
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  {
                    label: 'Iluminación',
                    value: result.art_and_sound.lighting,
                    icon: Sun,
                    variant: 'amber' as Icon3DVariant,
                  },
                  {
                    label: 'Encuadre 9:16',
                    value: result.art_and_sound.framing,
                    icon: Camera,
                    variant: 'sky' as Icon3DVariant,
                  },
                  {
                    label: 'Ritmo de cortes',
                    value: result.art_and_sound.cut_pace,
                    icon: Scissors,
                    variant: 'rose' as Icon3DVariant,
                  },
                  {
                    label: 'Música de fondo',
                    value: result.art_and_sound.music,
                    icon: Music,
                    variant: 'purple' as Icon3DVariant,
                  },
                  {
                    label: 'Efectos sutiles',
                    value: result.art_and_sound.sfx,
                    icon: Volume2,
                    variant: 'teal' as Icon3DVariant,
                  },
                ].map((spec) => (
                  <div
                    key={spec.label}
                    className="group p-4 rounded-2xl border border-border/70 bg-muted/25 space-y-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <Icon3D icon={spec.icon} variant={spec.variant} size="sm" />
                      <h4 className="font-bold text-sm sm:text-base">{spec.label}</h4>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {spec.value}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* 4 & 5: Tabs for Hooks A/B and JSON Payload */}
          <Card className="border-primary/30 bg-card/85 backdrop-blur-md shadow-xl overflow-hidden">
            <Tabs defaultValue="hooks" className="w-full">
              <CardHeader className="border-b border-border/50 bg-muted/20 pb-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <Icon3D icon={FlaskConical} variant="teal" size="md" />
                    <div>
                      <CardTitle className="font-headline text-xl sm:text-2xl text-primary">
                        4. Test A/B de Ganchos y 5. Payload JSON
                      </CardTitle>
                      <CardDescription>
                        Prueba ganchos en los primeros 3s o exporta el JSON estructurado
                      </CardDescription>
                    </div>
                  </div>
                  <TabsList className="grid grid-cols-2 w-full sm:w-auto min-h-[44px]">
                    <TabsTrigger value="hooks" className="font-semibold gap-1.5">
                      <FlaskConical className="w-4 h-4" />
                      Ganchos A/B (3)
                    </TabsTrigger>
                    <TabsTrigger value="json" className="font-semibold gap-1.5">
                      <FileJson className="w-4 h-4" />
                      Payload JSON
                    </TabsTrigger>
                  </TabsList>
                </div>
              </CardHeader>

              <TabsContent value="hooks" className="p-6 space-y-4 mt-0">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {result.hooks_ab.map((hook, idx) => {
                    const isApplied = activeHookIndex === idx;
                    return (
                      <div
                        key={idx}
                        className={cn(
                          'flex flex-col justify-between p-4 rounded-2xl border-2 transition-all space-y-4',
                          isApplied
                            ? 'border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-500/10'
                            : 'border-border/70 bg-muted/25'
                        )}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-primary/15 text-primary">
                              Opción {idx + 1}
                            </span>
                            {hook.angle_type && (
                              <span className="text-xs text-muted-foreground font-medium truncate">
                                {hook.angle_type}
                              </span>
                            )}
                          </div>

                          <div>
                            <p className="text-[11px] font-bold uppercase text-sky-400">
                              Locución (0–3s)
                            </p>
                            <p className="text-sm sm:text-base font-medium mt-0.5 leading-snug">
                              “{hook.spoken_line}”
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] font-bold uppercase text-emerald-400">
                              Acción visual
                            </p>
                            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                              {hook.visual_direction}
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] font-bold uppercase text-amber-400">
                              Texto en pantalla
                            </p>
                            <p className="text-xs sm:text-sm font-semibold mt-0.5">
                              {hook.on_screen_text}
                            </p>
                          </div>
                        </div>

                        <Button
                          type="button"
                          onClick={() => handleApplyHook(idx)}
                          variant={isApplied ? 'secondary' : 'default'}
                          className="w-full min-h-[44px] rounded-xl font-semibold gap-2"
                        >
                          <RefreshCw className="w-4 h-4" />
                          {isApplied
                            ? 'Gancho activo en Escena 1'
                            : 'Usar en Escena 1'}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </TabsContent>

              <TabsContent value="json" className="p-6 space-y-4 mt-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">
                    Objeto sincronizado con tus ediciones y listo para motores de video, avatares o TTS.
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleCopyJson}
                      className="min-h-[44px] rounded-xl gap-2 font-semibold"
                    >
                      {copiedJson ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-400" />
                          JSON copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          Copiar JSON
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      onClick={handleDownloadJson}
                      className="min-h-[44px] rounded-xl gap-2 font-semibold"
                    >
                      <Download className="w-4 h-4" />
                      Descargar .json
                    </Button>
                  </div>
                </div>
                <pre className="p-4 sm:p-5 rounded-2xl bg-slate-950 text-sky-100 border border-border/70 overflow-x-auto text-xs sm:text-sm font-mono leading-relaxed max-h-[460px]">
                  {jsonString}
                </pre>
              </TabsContent>
            </Tabs>

            {/* Unified Share & Download Footer */}
            <div className="bg-muted/15 border-t border-border/60 p-4 sm:p-5">
              <ShareButtons
                textToCopy={formattedShareText}
                imageUrl={result.imageUrl}
                shareTitle="Paquete de Video UGC - Chapín Sin Filtro"
              />
            </div>
          </Card>

          <VideoStudioBox
            title={result.concept.summary}
            text={`${result.scenes.map((s) => s.spoken_line).join(' ')} ${result.cta}`.trim()}
            sourceType="ugc"
            defaultAspectRatio="9:16"
            resetKey={`${result.concept.summary}|${result.coverImagePrompt || ''}`}
            scenesHint={result.scenes.map((s) => ({
              narration: s.spoken_line,
              visualContext: s.visual_direction,
            }))}
          />
        </motion.div>
      )}
    </motion.div>
  );
}
