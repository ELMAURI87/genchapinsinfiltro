"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Image from "next/image";
import {
  Sparkles,
  Ghost,
  BookHeart,
  Wand2,
  Mountain,
  Search,
  Heart,
  Clapperboard,
  Rocket,
  Landmark,
  TrendingUp,
  Scale,
  Laugh,
  Sofa,
  Map,
  Cpu,
  Cog,
  Globe2,
  Sun,
  Stars,
  Zap,
  User,
  Shield,
  Gamepad,
  Music,
  Tent,
  Plane,
  Camera,
  Coins,
  Medal,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {generateText, generateOptionalImage} from "@/lib/gemini";
import {
  type GenerateShortStoryOutput,
} from "@/ai/flows/generate-short-story";
import { OutputCard } from "@/components/output-card";
import { VideoStudioBox } from "@/components/video-studio-box";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Icon3D, getIcon3DVariantByIndex } from "@/components/icon-3d";

const formSchema = z.object({
  genre: z.string().min(1, "El género es requerido."),
  context: z.string().optional(),
});

type Genre = z.infer<typeof formSchema>["genre"];

const genres: {
  value: Genre;
  label: string;
  icon: React.ElementType;
}[] = [
  { value: "terror", label: "Terror", icon: Ghost },
  { value: "fantasy", label: "Fantasía", icon: Wand2 },
  { value: "adventure", label: "Aventura", icon: Mountain },
  { value: "romance", label: "Romance", icon: Heart },
  { value: "comedy", label: "Comedia", icon: Laugh },
  { value: "science fiction", label: "Ciencia Ficción", icon: Rocket },
  { value: "mystery", label: "Misterio", icon: Search },
  { value: "drama", label: "Drama", icon: Clapperboard },
  { value: "historical", label: "Histórica", icon: Landmark },
  { value: "biblical", label: "Bíblica", icon: BookHeart },
  { value: "motivational", label: "Motivacional", icon: TrendingUp },
  { value: "morality", label: "Moraleja", icon: Scale },
  { value: "noir", label: "Noir", icon: Sofa },
  { value: "western", label: "Western", icon: Map },
  { value: "cyberpunk", label: "Cyberpunk", icon: Cpu },
  { value: "steampunk", label: "Steampunk", icon: Cog },
  { value: "dystopian", label: "Distópico", icon: Globe2 },
  { value: "utopian", label: "Utópico", icon: Sun },
  { value: "fairy tale", label: "Cuento de Hadas", icon: Stars },
  { value: "mythology", label: "Mitología", icon: Zap },
  { value: "biography", label: "Biografía", icon: User },
  { value: "superhero", label: "Superhéroes", icon: Shield },
  { value: "videogame", label: "Videojuegos", icon: Gamepad },
  { value: "musical", label: "Musical", icon: Music },
  { value: "survival", label: "Supervivencia", icon: Tent },
  { value: "travel", label: "Viajes", icon: Plane },
  { value: "photography", label: "Fotografía", icon: Camera },
  { value: "economy", label: "Económica", icon: Coins },
  { value: "epic", label: "Épica", icon: Medal },
];

import { motion } from "motion/react";

export default function StoryGeneratorPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GenerateShortStoryOutput | null>(null);
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      genre: "fantasy",
      context: "",
    },
  });
  
  const selectedGenre = form.watch("genre");

  const handleSelectGenre = (genre: Genre) => {
    form.setValue("genre", genre);
  };


  async function onSubmit(values: z.infer<typeof formSchema>) {
    setLoading(true);
    setResult(null);
    try {
      // 1. Generar la historia
      const textPrompt = `Eres un escritor de historias creativo. Por favor, genera una historia corta basada en el siguiente género: ${values.genre}.
${values.context ? `Utiliza el siguiente contexto o idea para la historia: ${values.context}.` : ''}

Asegúrate de que la historia sea cautivadora y bien escrita.
Responde en formato JSON con los campos: "title", "story", "imagePrompt".
El campo "imagePrompt" debe ser un prompt corto y descriptivo en inglés para generar una imagen que represente la historia.`;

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
          title: 'Historia lista (ilustración omitida)',
          description: warning,
        });
      }

      setResult({
        title: textOutput.title,
        story: textOutput.story,
        image: imageUrl,
      });
    } catch (error: any) {
      const errorMessage = error?.message || "No se pudo generar la historia. Inténtalo de nuevo.";

      toast({
        variant: "destructive",
        title: "Error de Generación",
        description: errorMessage,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-8"
    >
      <Card className="max-w-4xl mx-auto border-primary/20 shadow-xl shadow-primary/5 overflow-hidden">
        <CardHeader className="space-y-4 pb-8">
          <CardTitle className="font-headline text-3xl md:text-5xl bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent leading-tight">
            Generador de Historias
          </CardTitle>
          <CardDescription className="text-lg md:text-xl">
            Crea historias cortas y originales. Elige un género, añade tu idea y desata tu
            creatividad.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <div className="space-y-6">
                <h3 className="text-xl font-bold flex items-center gap-3">
                  <Icon3D icon={Sparkles} variant="orange" size="sm" />
                  1. Elige un Género
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {genres.map((g, idx) => (
                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      key={g.value}
                      onClick={() => handleSelectGenre(g.value)}
                      className={cn(
                        "group flex flex-col items-center justify-center gap-3 p-4 rounded-2xl border-2 transition-all shadow-sm min-h-[116px]",
                        selectedGenre === g.value
                          ? "border-primary bg-primary/15 text-primary ring-2 ring-primary/25 shadow-lg shadow-primary/15"
                          : "border-border/80 bg-card/40 hover:border-primary/50 hover:bg-muted/60"
                      )}
                    >
                      <Icon3D
                        icon={g.icon}
                        variant={getIcon3DVariantByIndex(idx)}
                        size="md"
                        active={selectedGenre === g.value}
                      />
                      <span className="text-sm font-bold text-center leading-tight">{g.label}</span>
                    </motion.button>
                  ))}
                </div>
              </div>

              <FormField
                control={form.control}
                name="context"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xl font-bold flex items-center gap-3">
                      <Icon3D icon={Wand2} variant="purple" size="sm" />
                      2. Añade tu idea (Opcional)
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Ej: Un dragón que en lugar de fuego, escupe helado de fresa."
                        className="min-h-[150px] text-lg bg-muted/30 focus:bg-background transition-colors"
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
                    Generar Historia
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
          <Card className="w-full max-w-4xl mx-auto border-dashed">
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
          className="max-w-4xl mx-auto space-y-6"
        >
          <OutputCard
            title={result.title}
            text={result.story}
            imageUrl={result.image}
          />
          <VideoStudioBox
            title={result.title}
            text={`${result.title}. ${result.story}`}
            sourceType="story"
            defaultAspectRatio="9:16"
          />
        </motion.div>
      )}
    </motion.div>
  );
}
