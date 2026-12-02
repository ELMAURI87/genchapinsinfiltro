'use client';

import {useState, useEffect} from 'react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import Image from 'next/image';
import {Sparkles, Smile, Goal, Sunrise, Moon, BookHeart, Star, Shuffle, Palette, Bot, ChefHat, Newspaper, Book, Globe, Flame, Heart, Map, Briefcase, Shirt, Activity, Clapperboard, Music, Brush, Leaf, Landmark, Brain, Atom, History, Lightbulb, Image as ImageIcon} from 'lucide-react';

import {generateText, generateOptionalImage} from '@/lib/gemini';
import {Button} from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {useToast} from '@/hooks/use-toast';
import {
  type GenerateFacebookPostWithImageOutput,
} from '@/ai/flows/generate-facebook-post-with-image';
import {OutputCard} from '@/components/output-card';
import {VideoStudioBox} from '@/components/video-studio-box';
import {Skeleton} from '@/components/ui/skeleton';
import {cn} from '@/lib/utils';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { Icon3D, getIcon3DVariantByIndex } from '@/components/icon-3d';

const formSchema = z.object({
  category: z.enum([
    'humor',
    'sports',
    'goodMorning',
    'goodNight',
    'religion',
    'hope',
    'random',
    'culture',
    'technology',
    'gastronomy',
    'currentEvents',
    'education',
    'international',
    'news',
    'lifestyle',
    'motivation',
    'travel',
    'business',
    'fashion',
    'health',
    'cinema',
    'music',
    'art',
    'environment',
    'politics',
    'philosophy',
    'science',
    'history',
    'curiosities',
    'memes',
  ]),
  context: z.string().optional(),
});

type Category = z.infer<typeof formSchema>['category'];

const categories: {
  value: Category;
  label: string;
  icon: React.ElementType;
}[] = [
  {value: 'humor', label: 'Humor', icon: Smile},
  {value: 'sports', label: 'Deportes', icon: Goal},
  {value: 'goodMorning', label: 'Buenos Días', icon: Sunrise},
  {value: 'goodNight', label: 'Buenas Noches', icon: Moon},
  {value: 'religion', label: 'Religión', icon: BookHeart},
  {value: 'hope', label: 'Esperanza', icon: Star},
  {value: 'random', label: 'Aleatorio', icon: Shuffle},
  {value: 'culture', label: 'Cultura', icon: Palette},
  {value: 'technology', label: 'Tecnología', icon: Bot},
  {value: 'gastronomy', label: 'Gastronomía', icon: ChefHat},
  {value: 'currentEvents', label: 'Actualidad', icon: Newspaper},
  {value: 'education', label: 'Educación', icon: Book},
  {value: 'international', label: 'Internacional', icon: Globe},
  {value: 'news', label: 'Noticias', icon: Newspaper},
  {value: 'lifestyle', label: 'Estilo de Vida', icon: Flame},
  {value: 'motivation', label: 'Motivación', icon: Heart},
  {value: 'travel', label: 'Viajes', icon: Map},
  {value: 'business', label: 'Negocios', icon: Briefcase},
  {value: 'fashion', label: 'Moda', icon: Shirt},
  {value: 'health', label: 'Salud', icon: Activity},
  {value: 'cinema', label: 'Cine', icon: Clapperboard},
  {value: 'music', label: 'Música', icon: Music},
  {value: 'art', label: 'Arte', icon: Brush},
  {value: 'environment', label: 'Medio Ambiente', icon: Leaf},
  {value: 'politics', label: 'Política', icon: Landmark},
  {value: 'philosophy', label: 'Filosofía', icon: Brain},
  {value: 'science', label: 'Ciencia', icon: Atom},
  {value: 'history', label: 'Historia', icon: History},
  {value: 'curiosities', label: 'Curiosidades', icon: Lightbulb},
  {value: 'memes', label: 'Memes', icon: ImageIcon},
];

import { motion } from "motion/react";

export default function FacebookPostGeneratorPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] =
    useState<GenerateFacebookPostWithImageOutput | null>(null);
  const {toast} = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      category: 'humor',
      context: '',
    },
  });

  const selectedCategory = form.watch('category');

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setLoading(true);
    setResult(null);
    try {
      // 1. Generar el texto del post
      const textPrompt = `Eres un gestor de redes sociales para una página llamada Chapin Sin Filtro.
Genera una publicación basada en la siguiente categoría, adaptada a la cultura guatemalteca.

Categoría: ${values.category}
${values.context ? `Utiliza la siguiente idea o contexto para la publicación: ${values.context}` : ''}

Asegúrate de que la publicación sea atractiva, apropiada para la audiencia e incluya emojis relevantes para hacerla más visual.

Primero, crea un título corto y atractivo.
Luego, escribe el cuerpo de la publicación.
Finalmente, crea un prompt corto y descriptivo en inglés para generar una imagen que acompañe a la publicación.

Responde en formato JSON con los campos: "title", "postText", "imagePrompt".`;

      const text = await generateText(textPrompt);

      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No se pudo parsear la respuesta de la IA como JSON.');
      }
      const textOutput = JSON.parse(jsonMatch[0]);

      // 2. Generar la imagen (opcional)
      const { imageUrl, warning } = await generateOptionalImage(textOutput.imagePrompt);
      if (warning) {
        toast({
          title: 'Texto listo (imagen omitida)',
          description: warning,
        });
      }

      setResult({
        title: textOutput.title,
        postText: textOutput.postText,
        imageUrl: imageUrl,
      });
    } catch (error: any) {
      const errorMessage = error?.message || 'No se pudo generar la publicación. Inténtalo de nuevo.';

      toast({
        variant: 'destructive',
        title: 'Error de Generación',
        description: errorMessage,
      });
    } finally {
      setLoading(false);
    }
  }

  if (loading && !result) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <Card className="w-full border-dashed">
          <CardHeader>
            <Skeleton className="h-10 w-1/2" />
          </CardHeader>
          <CardContent className="space-y-6">
            <Skeleton className="aspect-video w-full rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-3/4" />
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-8"
    >
      <Card className="border-primary/20 shadow-xl shadow-primary/5 overflow-hidden">
        <CardHeader className="space-y-4 pb-8">
          <CardTitle className="font-headline text-3xl md:text-5xl bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent leading-tight">
            Generador de Contenido Creativo
          </CardTitle>
          <CardDescription className="text-lg md:text-xl max-w-3xl">
            Crea contenido atractivo para tus redes sociales. Elige
            una categoría y deja que la magia suceda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <div>
                <h3 className="text-xl font-bold mb-6 flex items-center gap-3">
                  <Icon3D icon={Palette} variant="primary" size="sm" />
                  Elige una Categoría
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {categories.map((cat, idx) => (
                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      key={cat.value}
                      onClick={() => form.setValue('category', cat.value)}
                      className={cn(
                        'group flex flex-col items-center justify-center gap-3 p-4 rounded-2xl border-2 transition-all shadow-sm min-h-[116px]',
                        selectedCategory === cat.value
                          ? 'border-primary bg-primary/15 text-primary ring-2 ring-primary/25 shadow-lg shadow-primary/15'
                          : 'border-border/80 bg-card/40 hover:border-primary/50 hover:bg-muted/60'
                      )}
                    >
                      <Icon3D
                        icon={cat.icon}
                        variant={getIcon3DVariantByIndex(idx)}
                        size="md"
                        active={selectedCategory === cat.value}
                      />
                      <span className="text-sm font-bold text-center leading-tight">
                        {cat.label}
                      </span>
                    </motion.button>
                  ))}
                </div>
              </div>

              <FormField
                control={form.control}
                name="context"
                render={({field}) => (
                  <FormItem>
                    <FormLabel className="text-lg font-bold">
                      Idea o Contexto (Opcional)
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Ej: Un chiste sobre el tráfico en la ciudad de Guatemala..."
                        className="min-h-[120px] text-lg bg-muted/30 focus:bg-background transition-colors"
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
                className="w-full bg-accent text-accent-foreground hover:bg-accent/90 text-xl h-14 shadow-lg shadow-accent/20"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <Sparkles className="animate-spin h-5 w-5" />
                    Generando...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Generar Contenido
                    <Sparkles className="h-6 w-6" />
                  </span>
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {loading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <Card className="w-full border-dashed">
            <CardHeader>
              <Skeleton className="h-10 w-1/2" />
            </CardHeader>
            <CardContent className="space-y-6">
              <Skeleton className="aspect-video w-full rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-3/4" />
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {result && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", damping: 20 }}
          className="space-y-6"
        >
          <OutputCard
            title={result.title}
            text={result.postText}
            imageUrl={result.imageUrl}
          />
          <VideoStudioBox
            title={result.title}
            text={`${result.title}. ${result.postText}`}
            sourceType="facebook"
            defaultAspectRatio="9:16"
          />
        </motion.div>
      )}
    </motion.div>
  );
}
