
'use server';
/**
 * @fileOverview Genera una publicación de Facebook con una imagen de acompañamiento basada en una categoría elegida.
 *
 * - generateFacebookPostWithImage - Una función que maneja el proceso de generación de publicaciones de Facebook.
 * - GenerateFacebookPostWithImageInput - El tipo de entrada para la función generateFacebookPostWithImage.
 * - GenerateFacebookPostWithImageOutput - El tipo de retorno para la función generateFacebookPostWithImage.
 */

import {z} from 'zod';
import {ai, getGenAI} from '@/ai/genkit';

const GenerateFacebookPostWithImageInputSchema = z.object({
  category: z
    .enum([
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
    ])
    .describe('La categoría de la publicación de Facebook.'),
  context: z
    .string()
    .optional()
    .describe('Una idea o contexto opcional para guiar la generación.'),
});
export type GenerateFacebookPostWithImageInput = z.infer<
  typeof GenerateFacebookPostWithImageInputSchema
>;

const GenerateFacebookPostWithImageOutputSchema = z.object({
  title: z.string().describe('El título de la publicación de Facebook.'),
  postText: z
    .string()
    .describe('El texto de la publicación de Facebook generado.'),
  imageUrl: z
    .string()
    .optional()
    .describe(
      'La imagen generada para la publicación, como un URI de datos. Formato: data:image/png;base64,...'
    ),
});
export type GenerateFacebookPostWithImageOutput = z.infer<
  typeof GenerateFacebookPostWithImageOutputSchema
>;

export async function generateFacebookPostWithImage(
  input: GenerateFacebookPostWithImageInput
): Promise<GenerateFacebookPostWithImageOutput> {
  return generateFacebookPostWithImageFlow(input);
}

const postTextSchema = z.object({
  title: z
    .string()
    .describe('Un título corto y atractivo para la publicación de Facebook.'),
  postText: z
    .string()
    .describe('El texto generado para la publicación de Facebook.'),
  imagePrompt: z
    .string()
    .describe('Un prompt para generar una imagen basada en el post.'),
});

const postPrompt = ai.definePrompt({
  name: 'facebookPostTextPrompt',
  input: {schema: GenerateFacebookPostWithImageInputSchema},
  output: {schema: postTextSchema},
  prompt: `Eres un gestor de redes sociales para una página de Facebook llamada Chapin Sin Filtro.
Genera una publicación de Facebook basada en la siguiente categoría, adaptada a la cultura guatemalteca.

Categoría: {{{category}}}

{{#if context}}
Utiliza la siguiente idea o contexto para la publicación: {{{context}}}
{{/if}}

Asegúrate de que la publicación sea atractiva, apropiada para la audiencia de Chapin Sin Filtro e incluya emojis relevantes para hacerla más visual.

Primero, crea un título corto y atractivo.
Luego, escribe el cuerpo de la publicación.
Finalmente, crea un prompt corto y descriptivo en inglés para generar una imagen que acompañe a la publicación.

Salida en formato JSON.
`,
});

const generateFacebookPostWithImageFlow = ai.defineFlow(
  {
    name: 'generateFacebookPostWithImageFlow',
    inputSchema: GenerateFacebookPostWithImageInputSchema,
    outputSchema: GenerateFacebookPostWithImageOutputSchema,
  },
  async input => {
    try {
      const genAI = getGenAI();

      const prompt = `Eres un gestor de redes sociales para una página de Facebook llamada Chapin Sin Filtro.
Genera una publicación de Facebook basada en la siguiente categoría, adaptada a la cultura guatemalteca.

Categoría: ${input.category}
${input.context ? `Utiliza la siguiente idea o contexto para la publicación: ${input.context}` : ''}

Asegúrate de que la publicación sea atractiva, apropiada para la audiencia de Chapin Sin Filtro e incluya emojis relevantes para hacerla más visual.

Primero, crea un título corto y atractivo.
Luego, escribe el cuerpo de la publicación.
Finalmente, crea un prompt corto y descriptivo en inglés para generar una imagen que acompañe a la publicación.

Responde en formato JSON con los campos: "title", "postText", "imagePrompt".`;

      const response = await genAI.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
      });
      const text = response.text;
      
      // Intentar extraer JSON del texto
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
        postText: textOutput.postText,
        imageUrl: media?.url,
      };
    } catch (error) {
      console.error('Error in generateFacebookPostWithImageFlow:', error);
      throw error;
    }
  }
);
