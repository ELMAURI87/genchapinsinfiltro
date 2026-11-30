
'use server';

/**
 * @fileOverview Un agente de IA para generar prompts para aplicaciones web.
 *
 * - generateWebAppPrompt - Una función que maneja el proceso de generación de prompts para aplicaciones web.
 * - GenerateWebAppPromptInput - El tipo de entrada para la función generateWebAppPrompt.
 * - GenerateWebAppPromptOutput - El tipo de retorno para la función generateWebAppPrompt.
 */

import {z} from 'zod';
import {ai, getGenAI} from '@/ai/genkit';

const GenerateWebAppPromptInputSchema = z.object({
  topic: z.string().describe('El tema o idea para la aplicación web.'),
  features: z
    .string()
    .describe('Una lista de características que la aplicación web debería tener.'),
  style: z
    .string()
    .describe('El estilo o estética deseada de la aplicación web.'),
});
export type GenerateWebAppPromptInput = z.infer<
  typeof GenerateWebAppPromptInputSchema
>;

const GenerateWebAppPromptOutputSchema = z.object({
  prompt: z
    .string()
    .describe('Un prompt para generar una aplicación web basada en la entrada.'),
  logoUrl: z
    .string()
    .optional()
    .describe('El logo generado para la app, como un URI de datos.'),
});
export type GenerateWebAppPromptOutput = z.infer<
  typeof GenerateWebAppPromptOutputSchema
>;

export async function generateWebAppPrompt(
  input: GenerateWebAppPromptInput
): Promise<GenerateWebAppPromptOutput> {
  return generateWebAppPromptFlow(input);
}

const generateWebAppPromptFlow = ai.defineFlow(
  {
    name: 'generateWebAppPromptFlow',
    inputSchema: GenerateWebAppPromptInputSchema,
    outputSchema: GenerateWebAppPromptOutputSchema,
  },
  async input => {
    try {
      const genAI = getGenAI();

      const prompt = `Eres un experto ingeniero de prompts para aplicaciones web.

Basado en el tema, las características y el estilo proporcionados, genera un prompt que pueda ser usado para crear una aplicación web.
Además, genera un prompt de una sola línea en inglés para crear un logo minimalista y moderno para la aplicación.

Tema: ${input.topic}
Características: ${input.features}
Estilo: ${input.style}

Responde en formato JSON con los campos: "prompt", "logoPrompt".`;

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
      const promptOutput = JSON.parse(jsonMatch[0]);

      const {media} = await ai.generate({
        model: 'googleai/gemini-3-flash-preview',
        prompt: `a modern, minimalist logo for ${promptOutput.logoPrompt}`,
      });

      return {
        prompt: promptOutput.prompt,
        logoUrl: media?.url,
      };
    } catch (error) {
      console.error('Error in generateWebAppPromptFlow:', error);
      throw error;
    }
  }
);
