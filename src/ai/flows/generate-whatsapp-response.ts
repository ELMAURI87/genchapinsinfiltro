
'use server';

/**
 * @fileOverview Genera respuestas de WhatsApp conscientes del contexto basadas en el mensaje recibido, el contexto y el estilo deseado.
 *
 * - generateWhatsAppResponse - Una función que maneja la generación de respuestas de WhatsApp.
 * - GenerateWhatsAppResponseInput - El tipo de entrada para la función generateWhatsAppResponse.
 * - GenerateWhatsAppResponseOutput - El tipo de retorno para la función generateWhatsAppResponse.
 */

import {z} from 'zod';
import {ai, getGenAI} from '@/ai/genkit';

const GenerateWhatsAppResponseInputSchema = z.object({
  messageText: z
    .string()
    .describe('El texto del mensaje de WhatsApp recibido.'),
  context: z.string().describe('El contexto del mensaje recibido.'),
  responseStyle: z
    .enum([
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
    ])
    .describe('El estilo deseado de la respuesta generada.'),
});
export type GenerateWhatsAppResponseInput = z.infer<
  typeof GenerateWhatsAppResponseInputSchema
>;

const GenerateWhatsAppResponseOutputSchema = z.object({
  response: z.string().describe('La respuesta de WhatsApp generada.'),
  imageUrl: z
    .string()
    .optional()
    .describe('Una imagen relevante para la respuesta, como un URI de datos.'),
});
export type GenerateWhatsAppResponseOutput = z.infer<
  typeof GenerateWhatsAppResponseOutputSchema
>;

export async function generateWhatsAppResponse(
  input: GenerateWhatsAppResponseInput
): Promise<GenerateWhatsAppResponseOutput> {
  return generateWhatsAppResponseFlow(input);
}

const generateWhatsAppResponseFlow = ai.defineFlow(
  {
    name: 'generateWhatsAppResponseFlow',
    inputSchema: GenerateWhatsAppResponseInputSchema,
    outputSchema: GenerateWhatsAppResponseOutputSchema,
  },
  async input => {
    try {
      const genAI = getGenAI();

      const prompt = `Eres un asistente de IA especializado en generar respuestas para WhatsApp.

Genera una respuesta al siguiente mensaje, teniendo en cuenta el contexto proporcionado y el estilo deseado. La respuesta debe incluir emojis relevantes para hacerla más visual y amigable.
Además, crea un prompt corto y descriptivo en inglés para generar una imagen relevante para la respuesta.

Texto del Mensaje: ${input.messageText}
Contexto: ${input.context}
Estilo de Respuesta: ${input.responseStyle}

Responde en formato JSON con los campos: "response", "imagePrompt".`;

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
      const responseOutput = JSON.parse(jsonMatch[0]);

      const {media} = await ai.generate({
        model: 'googleai/gemini-3-flash-preview',
        prompt: responseOutput.imagePrompt,
      });

      return {
        response: responseOutput.response,
        imageUrl: media?.url,
      };
    } catch (error) {
      console.error('Error in generateWhatsAppResponseFlow:', error);
      throw error;
    }
  }
);
