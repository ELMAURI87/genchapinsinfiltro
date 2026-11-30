
'use server';

/**
 * @fileOverview Este archivo define un flujo de Genkit para generar historias cortas basadas en un género y contexto seleccionados.
 *
 * El flujo toma un género como entrada y devuelve una historia corta generada.
 * Funciones exportadas:
 * - generateShortStory: La función principal para llamar a generar una historia corta.
 * - GenerateShortStoryInput: El tipo de entrada para la función generateShortStory.
 * - GenerateShortStoryOutput: El tipo de salida para la función generateShortStory.
 */

import {z} from 'zod';
import {ai, getGenAI} from '@/ai/genkit';

const GenerateShortStoryInputSchema = z.object({
  genre: z
    .string()
    .describe(
      'El género de la historia corta a generar. Las opciones incluyen terror, bíblica, fantasía, aventura, misterio, romance, comedia, ciencia ficción, drama, histórica, motivacional o moraleja.'
    ),
  context: z
    .string()
    .optional()
    .describe('El contexto o idea principal para la historia.'),
});
export type GenerateShortStoryInput = z.infer<
  typeof GenerateShortStoryInputSchema
>;

const GenerateShortStoryOutputSchema = z.object({
  title: z.string().describe('El título de la historia.'),
  story: z.string().describe('La historia corta generada.'),
  image: z
    .string()
    .optional()
    .describe('El URI de datos de la imagen generada basada en la historia.'),
});
export type GenerateShortStoryOutput = z.infer<
  typeof GenerateShortStoryOutputSchema
>;

export async function generateShortStory(
  input: GenerateShortStoryInput
): Promise<GenerateShortStoryOutput> {
  return generateShortStoryFlow(input);
}

const generateShortStoryFlow = ai.defineFlow(
  {
    name: 'generateShortStoryFlow',
    inputSchema: GenerateShortStoryInputSchema,
    outputSchema: GenerateShortStoryOutputSchema,
  },
  async input => {
    try {
      const genAI = getGenAI();

      const prompt = `Eres un escritor de historias creativo. Por favor, genera una historia corta basada en el siguiente género: ${input.genre}.
${input.context ? `Utiliza el siguiente contexto o idea para la historia: ${input.context}.` : ''}

Primero, crea un título creativo y atractivo para la historia.
Luego, escribe la historia. La historia debe ser atractiva y capturar la esencia del género seleccionado. Incorpora emojis relevantes de forma sutil para enriquecer la narrativa y hacerla más visual.
Finalmente, crea un prompt corto y descriptivo en inglés para generar una imagen que ilustre una escena clave de la historia.

Responde en formato JSON con los campos: "title", "story", "imagePrompt".`;

      const response = await genAI.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
      });
      const text = response.text;
      
      if (!text) {
        throw new Error('La respuesta de la IA está vacía.');
      }
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No se pudo parsear la respuesta de la IA como JSON: ' + text);
      }
      const textOutput = JSON.parse(jsonMatch[0]);

      const {media} = await ai.generate({
        model: 'googleai/gemini-3-flash-preview',
        prompt: textOutput.imagePrompt,
      });

      return {
        title: textOutput.title,
        story: textOutput.story,
        image: media?.url,
      };
    } catch (error) {
      console.error('Error in generateShortStoryFlow:', error);
      throw error;
    }
  }
);
