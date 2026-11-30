'use client';

import {useState} from 'react';
import Image from 'next/image';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {Sparkles} from 'lucide-react';

import {Button} from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {useToast} from '@/hooks/use-toast';
import {generateText, generateOptionalImage} from '@/lib/gemini';
import {
  type GenerateWebAppPromptOutput,
} from '@/ai/flows/generate-web-app-prompt';
import {OutputCard} from '@/components/output-card';
import {Skeleton} from '@/components/ui/skeleton';

const formSchema = z.object({
  topic: z.string().min(3, 'El tema debe tener al menos 3 caracteres.'),
  features: z.string().min(10, 'Describe al menos una característica.'),
  style: z.string().min(3, 'El estilo debe tener al menos 3 caracteres.'),
});

import { motion } from "motion/react";

export default function WebAppPromptPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GenerateWebAppPromptOutput | null>(
    null
  );
  const {toast} = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      topic: '',
      features: '',
      style: '',
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setLoading(true);
    setResult(null);
    try {
      // 1. Generar el prompt
      const textPrompt = `Eres un experto ingeniero de prompts para aplicaciones web.
Tema: ${values.topic}
Características: ${values.features}
Estilo visual: ${values.style}

Genera un prompt detallado para crear esta aplicación web y un prompt corto en inglés para generar un logo.
Responde en formato JSON con los campos: "prompt", "logoPrompt".`;

      const text = await generateText(textPrompt);

      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No se pudo parsear la respuesta de la IA como JSON.');
      }
      const textOutput = JSON.parse(jsonMatch[0]);

      // 2. Generar el logo (opcional)
      const { imageUrl: logoUrl, warning } = await generateOptionalImage(textOutput.logoPrompt);
      if (warning) {
        toast({
          title: 'Prompt listo (logo omitido)',
          description: warning,
        });
      }

      setResult({
        prompt: textOutput.prompt,
        logoUrl: logoUrl,
      });
    } catch (error: any) {
      const errorMessage = error?.message || 'No se pudo generar el prompt. Inténtalo de nuevo.';

      toast({
        variant: 'destructive',
        title: 'Error de Generación',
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
            Generador de Prompts para Web App
          </CardTitle>
          <CardDescription className="text-lg md:text-xl">
            Describe tu idea y obtén un prompt detallado y un logo para comenzar
            a desarrollar tu aplicación web.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <FormField
                control={form.control}
                name="topic"
                render={({field}) => (
                  <FormItem>
                    <FormLabel className="text-lg font-bold">Tema o Idea</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ej: Una red social para viajeros"
                        className="text-lg h-12 bg-muted/30 focus:bg-background transition-colors"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="features"
                render={({field}) => (
                  <FormItem>
                    <FormLabel className="text-lg font-bold">Características Principales</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Ej: Perfiles de usuario, mapa interactivo, subir fotos..."
                        className="min-h-[120px] text-lg bg-muted/30 focus:bg-background transition-colors"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="style"
                render={({field}) => (
                  <FormItem>
                    <FormLabel className="text-lg font-bold">Estilo Visual</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ej: Moderno, minimalista, colores vibrantes"
                        className="text-lg h-12 bg-muted/30 focus:bg-background transition-colors"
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
                    Generar Prompt y Logo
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
          <Card className="w-full max-w-2xl mx-auto border-dashed">
            <CardHeader>
              <Skeleton className="h-10 w-1/2" />
            </CardHeader>
            <CardContent className="space-y-6">
              <Skeleton className="aspect-square w-48 h-48 mx-auto rounded-2xl" />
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
          className="max-w-2xl mx-auto"
        >
          <OutputCard title="Prompt Generado" text={result.prompt} imageUrl={result.logoUrl} imageAlt='Logo generado'/>
        </motion.div>
      )}
    </motion.div>
  );
}
