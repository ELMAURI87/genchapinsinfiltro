"use server";

import {ai} from '@/ai/genkit';
import {z} from 'zod';
import {Part} from '@genkit-ai/google-genai';

const ModifyExistingImageInputSchema = z.object({
  imageDataUri: z
    .string()
    .optional()
    .describe(
      "Una imagen opcional para modificar, como un URI de datos que debe incluir un tipo MIME y usar codificación Base64. Formato esperado: 'data:<mimetype>;base64,<encoded_data>'. Si no se proporciona, se generará una nueva imagen a partir del prompt."
    ),
  prompt: z
    .string()
    .min(3, 'El prompt debe tener al menos 3 caracteres.')
    .describe('El prompt a usar para modificar la imagen o generar una nueva.'),
});
export type ModifyExistingImageInput = z.infer<
  typeof ModifyExistingImageInputSchema
>;

const ModifyExistingImageOutputSchema = z.object({
  modifiedImageDataUri: z
    .string()
    .optional()
    .describe('La imagen modificada, como un URI de datos.'),
  text: z.string().optional().describe('El texto generado si aplica.'),
});
export type ModifyExistingImageOutput = z.infer<
  typeof ModifyExistingImageOutputSchema
>;

export async function modifyExistingImage(
  input: ModifyExistingImageInput
): Promise<ModifyExistingImageOutput> {
  try {
    let media;
    let responseText;
    const hasImage = !!input.imageDataUri;

    if (hasImage) {
      // Caso multimodal/imagen-a-imagen
      const requestPrompt: Part[] = [
        {media: {url: input.imageDataUri!}},
        {text: input.prompt},
      ];
      
      const { media: generatedMedia, text } = await ai.generate({
        model: 'googleai/gemini-2.5-flash-image',
        prompt: requestPrompt,
        config: { responseModalities: ['TEXT', 'IMAGE'] as const },
      });
      media = generatedMedia;
      responseText = text;
    } else {
      // Caso texto-a-imagen
      const { media: generatedMedia, text } = await ai.generate({
        model: 'googleai/gemini-2.5-flash-image',
        prompt: input.prompt,
      });
      media = generatedMedia;
      responseText = text;
    }

    if (!media?.url) {
      console.error('Genkit output media url is null in modifyExistingImage', { input });
      throw new Error(JSON.stringify({
        error: 'La IA no devolvió una imagen.',
        details: 'Esto puede ocurrir si el contenido solicitado infringe las políticas de seguridad o por problemas con la clave de API.'
      }));
    }
    return {modifiedImageDataUri: media.url, text: responseText};
  } catch (e: any) {
      if (e.message && e.message.includes('filtered')) {
        throw new Error(
          'La imagen generada fue bloqueada por políticas de seguridad. Intenta con un prompt diferente.'
        );
      }
      if (
        e.message &&
        (e.message.includes('billed') ||
          e.message.includes('401'))
      ) {
        throw new Error(
          'Se ha excedido la cuota de uso o la clave no es válida. Por favor, verifica tu plan y detalles de facturación en Google AI Studio.'
        );
      }
      if (e.message && e.message.includes('404')) {
        throw new Error(
          'El modelo de IA no se encuentra (Error 404). Esto casi siempre significa que el modelo no está habilitado para tu clave de API o en tu región. Por favor, verifica la configuración de tu proyecto en Google AI Studio.'
        );
      }
    // Re-lanza el error original si no es uno de los casos manejados.
    throw e;
  }
}
