import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  cleanSecret,
  generateImageWithCloudflareAI,
  generateTextWithGroq,
  getGroqApiKey,
} from '@/lib/ai-server';

const RequestSchema = z.object({
  action: z.enum(['generateText', 'generateImage', 'generateImageMultimodal']),
  payload: z
    .object({
      prompt: z.string().trim().min(1, 'El prompt no puede estar vacío.').max(15000),
      model: z.string().max(120).optional(),
      optional: z.boolean().optional(),
      imageUris: z
        .array(
          z
            .string()
            .max(12_000_000, 'La imagen excede el tamaño máximo permitido.')
            .refine(
              (uri) => /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(uri),
              'Formato de imagen no válido.'
            )
        )
        .max(4)
        .optional(),
    })
    .strict(),
});

export async function GET() {
  const groqConfigured = Boolean(getGroqApiKey());
  const hasAccountId = Boolean(
    cleanSecret(process.env.CLOUDFLARE_ACCOUNT_ID) ||
      cleanSecret(process.env.CF_ACCOUNT_ID) ||
      cleanSecret(process.env.CLOUDFLARE_ID)
  );
  const hasApiToken = Boolean(
    cleanSecret(process.env.CLOUDFLARE_API_TOKEN) ||
      cleanSecret(process.env.CLOUDFLARE_API_KEY) ||
      cleanSecret(process.env.CF_API_TOKEN) ||
      cleanSecret(process.env.CLOUDFLARE_TOKEN)
  );

  return NextResponse.json({
    groqConfigured,
    cloudflareConfigured: hasAccountId && hasApiToken,
    hasCloudflareAccountId: hasAccountId,
    hasCloudflareApiToken: hasApiToken,
  });
}

export async function POST(req: NextRequest) {
  let isOptionalImage = false;

  try {
    const rawBody = await req.json();
    isOptionalImage = Boolean(rawBody?.payload?.optional);

    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Solicitud inválida.';
      if (isOptionalImage) {
        return NextResponse.json({ imageUrl: null, warning: firstIssue }, { status: 200 });
      }
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const { action, payload } = parsed.data;

    if (action === 'generateText') {
      const result = await generateTextWithGroq(payload.prompt, payload.model);
      if (result.text) {
        return NextResponse.json({ text: result.text, provider: 'groq' });
      }
      return NextResponse.json(
        { error: result.error || 'Error al generar texto con Groq.' },
        { status: result.status || 500 }
      );
    }

    if (action === 'generateImage' || action === 'generateImageMultimodal') {
      const cfResult = await generateImageWithCloudflareAI(
        payload.prompt,
        payload.imageUris || []
      );
      if (cfResult.imageUrl) {
        return NextResponse.json({ imageUrl: cfResult.imageUrl, provider: 'cloudflare' });
      }

      const cfErr =
        cfResult.error || 'No se pudo generar la imagen con Cloudflare Workers AI.';
      if (isOptionalImage) {
        return NextResponse.json({ imageUrl: null, warning: cfErr }, { status: 200 });
      }
      return NextResponse.json(
        { error: cfErr },
        { status: cfResult.status || 502 }
      );
    }

    return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message.slice(0, 300)
        : 'Error interno del servidor';
    if (isOptionalImage) {
      return NextResponse.json({ imageUrl: null, warning: message }, { status: 200 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
