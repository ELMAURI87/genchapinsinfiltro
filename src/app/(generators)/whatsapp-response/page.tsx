'use client';

import {useState} from 'react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import Image from 'next/image';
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
import {Textarea} from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
  type GenerateWhatsAppResponseOutput,
} from '@/ai/flows/generate-whatsapp-response';
import {OutputCard} from '@/components/output-card';
import {Skeleton} from '@/components/ui/skeleton';

const formSchema = z.object({
  messageText: z.string().min(1, 'El mensaje no puede estar vacío.'),
  context: z.string().min(1, 'El contexto es necesario.'),
  responseStyle: z.enum([
    'professional',
    'friendly',
    'formal',
    'casual',
    'empathetic',
    'concise',
    'detailed',
    'aggressive',
    'very aggressive',
    'simple',
    'sarcastic',
    'ironic',
    'romantic',
    'sad',
    'happy',
    'angry',
    'apologetic',
    'reproachful',
    'guatemaltecan',
    'funny',
    'threatening',
    'cold',
    'passionate',
    'indifferent',
    'scared',
    'surprised',
    'philosophical',
    'mysterious',
    'direct',
  ]),
});

const responseStyles = [
  {value: 'professional', label: 'Profesional'},
  {value: 'friendly', label: 'Amigable'},
  {value: 'formal', label: 'Formal'},
  {value: 'casual', label: 'Casual'},
  {value: 'empathetic', label: 'Empático'},
  {value: 'concise', label: 'Conciso'},
  {value: 'detailed', label: 'Detallado'},
  {value: 'aggressive', label: 'Agresivo'},
  {value: 'very aggressive', label: 'Muy Agresivo'},
  {value: 'simple', label: 'Sencillo'},
  {value: 'sarcastic', label: 'Sarcástico'},
  {value: 'ironic', label: 'Irónico'},
  {value: 'romantic', label: 'Romántico'},
  {value: 'sad', label: 'Triste'},
  {value: 'happy', label: 'Feliz'},
  {value: 'angry', label: 'Enojado'},
  {value: 'apologetic', label: 'Disculpándose'},
  {value: 'reproachful', label: 'Reprochador'},
  {value: 'guatemaltecan', label: 'Chapín (Guatemalteco)'},
  {value: 'funny', label: 'Divertido'},
  {value: 'threatening', label: 'Amenazante'},
  {value: 'cold', label: 'Frío'},
  {value: 'passionate', label: 'Apasionado'},
  {value: 'indifferent', label: 'Indiferente'},
  {value: 'scared', label: 'Asustado'},
  {value: 'surprised', label: 'Sorprendido'},
  {value: 'philosophical', label: 'Filosófico'},
  {value: 'mysterious', label: 'Misterioso'},
  {value: 'direct', label: 'Directo'},
];

import { motion } from "motion/react";

export default function WhatsAppResponsePage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] =
    useState<GenerateWhatsAppResponseOutput | null>(null);
  const {toast} = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      messageText: '',
      context: '',
      responseStyle: 'friendly',
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setLoading(true);
    setResult(null);
    try {
      // 1. Generar la respuesta
      const textPrompt = `Eres un asistente de IA especializado en generar respuestas para WhatsApp.
Mensaje recibido: ${values.messageText}
Contexto: ${values.context}
Estilo de respuesta: ${values.responseStyle}

Genera una respuesta apropiada y un prompt corto en inglés para una imagen que acompañe el mensaje.
Responde en formato JSON con los campos: "response", "imagePrompt".`;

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
          title: 'Respuesta lista (imagen omitida)',
          description: warning,
        });
      }

      setResult({
        response: textOutput.response,
        imageUrl: imageUrl,
      });
    } catch (error: any) {
      const errorMessage = error?.message || 'No se pudo generar la respuesta. Inténtalo de nuevo.';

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
            Generador de Respuestas para WhatsApp
          </CardTitle>
          <CardDescription className="text-lg md:text-xl">
            Pega un mensaje, añade contexto y elige un estilo para generar la
            respuesta perfecta con una imagen de acompañamiento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <FormField
                control={form.control}
                name="messageText"
                render={({field}) => (
                  <FormItem>
                    <FormLabel className="text-lg font-bold">Mensaje Recibido</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Pega aquí el mensaje de WhatsApp..."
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
                name="context"
                render={({field}) => (
                  <FormItem>
                    <FormLabel className="text-lg font-bold">Contexto del Mensaje</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Ej: Es un cliente preguntando por el precio de un producto."
                        className="min-h-[100px] text-lg bg-muted/30 focus:bg-background transition-colors"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="responseStyle"
                render={({field}) => (
                  <FormItem>
                    <FormLabel className="text-lg font-bold">Estilo de Respuesta</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger className="h-12 text-lg bg-muted/30">
                          <SelectValue placeholder="Elige un estilo" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {responseStyles.map(style => (
                          <SelectItem key={style.value} value={style.value} className="text-lg">
                            {style.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                    Generar Respuesta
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
        >
          <OutputCard title="Respuesta Sugerida" text={result.response} imageUrl={result.imageUrl} />
        </motion.div>
      )}
    </motion.div>
  );
}
