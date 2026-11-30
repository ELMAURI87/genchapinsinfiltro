import {GoogleGenAI} from '@google/genai';
import {NextRequest, NextResponse} from 'next/server';

function cleanSecret(val?: string): string | null {
  const cleaned = val?.trim().replace(/^["']|["']$/g, '');
  return cleaned ? cleaned : null;
}

function getApiKeys(task: 'text' | 'image'): string[] {
  const rawList =
    task === 'image'
      ? [
          process.env.GEMINI_IMAGE_API_KEY,
          process.env.GEMINI_PAID_API_KEY,
          process.env.GEMINI_API_KEY,
          process.env.GEMINI_API_KEY_2,
          process.env.GEMINI_API_KEY_3,
        ]
      : [
          process.env.GEMINI_TEXT_API_KEY,
          process.env.GEMINI_API_KEY,
          process.env.GEMINI_API_KEY_2,
          process.env.GEMINI_API_KEY_3,
        ];

  const seen = new Set<string>();
  const keys: string[] = [];
  for (const item of rawList) {
    const k = cleanSecret(item);
    if (k && !seen.has(k)) {
      seen.add(k);
      keys.push(k);
    }
  }
  return keys;
}

function getCloudflareConfig(): { accountId: string; apiToken: string } | null {
  const accountId =
    cleanSecret(process.env.CLOUDFLARE_ACCOUNT_ID) ||
    cleanSecret(process.env.CF_ACCOUNT_ID) ||
    cleanSecret(process.env.CLOUDFLARE_ID);
  const apiToken =
    cleanSecret(process.env.CLOUDFLARE_API_TOKEN) ||
    cleanSecret(process.env.CLOUDFLARE_API_KEY) ||
    cleanSecret(process.env.CF_API_TOKEN) ||
    cleanSecret(process.env.CLOUDFLARE_TOKEN);
  if (accountId && apiToken) {
    return { accountId, apiToken };
  }
  return null;
}

export async function GET() {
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
  const hasGemini = getApiKeys('text').length > 0;
  return NextResponse.json({
    geminiConfigured: hasGemini,
    cloudflareConfigured: hasAccountId && hasApiToken,
    hasCloudflareAccountId: hasAccountId,
    hasCloudflareApiToken: hasApiToken,
  });
}

async function generateWithCloudflareAI(
  prompt: string,
  imageUris: string[] = []
): Promise<{ imageUrl?: string; error?: string }> {
  const cf = getCloudflareConfig();
  if (!cf) {
    return { error: 'Cloudflare Workers AI no está configurado.' };
  }

  // Image-to-Image when reference image is provided
  if (imageUris.length > 0) {
    const firstUri = imageUris[0];
    const base64Data = firstUri.includes(';base64,')
      ? firstUri.split(';base64,')[1]
      : firstUri;

    const img2imgUrl = `https://api.cloudflare.com/client/v4/accounts/${cf.accountId}/ai/run/@cf/runwayml/stable-diffusion-v1-5-img2img`;
    const res = await fetch(img2imgUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cf.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: prompt.slice(0, 1000),
        image_b64: base64Data,
        strength: 0.7,
        num_steps: 20,
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.startsWith('image/')) {
      const buffer = await res.arrayBuffer();
      const base64 = Buffer.from(buffer).toString('base64');
      return { imageUrl: `data:${contentType};base64,${base64}` };
    }

    if (res.ok && contentType.includes('application/json')) {
      const json = await res.json();
      if (json?.result?.image) {
        return { imageUrl: `data:image/png;base64,${json.result.image}` };
      }
    }

    let errMsg = `Error de Cloudflare Workers AI (${res.status})`;
    try {
      const errJson = await res.json();
      const firstErr = errJson?.errors?.[0]?.message;
      if (firstErr) errMsg = `Cloudflare AI: ${firstErr}`;
    } catch {
      // ignore parse failure
    }
    return { error: errMsg };
  }

  // Text-to-Image with FLUX.1 [schnell]
  const txt2imgUrl = `https://api.cloudflare.com/client/v4/accounts/${cf.accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`;
  const res = await fetch(txt2imgUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cf.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: prompt.slice(0, 2000),
      steps: 4,
    }),
  });

  const contentType = res.headers.get('content-type') || '';
  if (res.ok && contentType.startsWith('image/')) {
    const buffer = await res.arrayBuffer();
    const base64 = Buffer.from(buffer).toString('base64');
    return { imageUrl: `data:${contentType};base64,${base64}` };
  }

  try {
    const json = await res.json();
    if (res.ok && json?.result?.image) {
      return { imageUrl: `data:image/jpeg;base64,${json.result.image}` };
    }
    const firstErr = json?.errors?.[0]?.message;
    return {
      error: firstErr
        ? `Cloudflare AI: ${firstErr}`
        : `No se pudo generar la imagen con Cloudflare Workers AI (${res.status}).`,
    };
  } catch {
    return {
      error: `Error al comunicarse con Cloudflare Workers AI (${res.status}).`,
    };
  }
}

function classifyGeminiError(error: any): { status: number; message: string; retryable: boolean; isUnavailable?: boolean } {
  const raw = error?.message || String(error);

  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return {
      status: 400,
      message: 'La clave de API de Gemini no es válida. Verifica GEMINI_API_KEY en Settings > Secrets.',
      retryable: true,
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Permiso denegado para esta clave de API. Revisa Settings > Secrets.',
      retryable: true,
    };
  }
  if (raw.includes('402') || raw.includes('prepayment credits are depleted')) {
    return {
      status: 402,
      message: 'Los créditos prepagados del proyecto se agotaron. Revisa https://ai.studio/projects o actualiza tu clave en Settings > Secrets.',
      retryable: true,
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'El modelo tiene alta demanda temporal. Reintentando automáticamente...',
      retryable: true,
      isUnavailable: true,
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    const isFreeTierImageLimit = raw.includes('limit: 0') || raw.includes('free_tier');
    return {
      status: 429,
      message: isFreeTierImageLimit
        ? 'Para generar imágenes gratis configura CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_API_TOKEN (o una clave Gemini con facturación activa) en Settings > Secrets.'
        : 'Se excedió la cuota de Gemini. Espera un momento o configura una clave adicional en Settings > Secrets.',
      retryable: true,
    };
  }
  if (raw.includes('404') || raw.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'El modelo solicitado no está disponible para esta clave de API o región.',
      retryable: false,
    };
  }
  return {
    status: 500,
    message: raw || 'Error interno del servidor',
    retryable: false,
  };
}

export async function POST(req: NextRequest) {
  let isOptionalImage = false;

  try {
    const { action, payload } = await req.json();
    isOptionalImage = Boolean(payload?.optional);

    // Route image actions through Cloudflare Workers AI first when configured
    if (action === 'generateImage' || action === 'generateImageMultimodal') {
      const { prompt, imageUris = [] } = payload || {};
      const cfConfig = getCloudflareConfig();

      if (cfConfig) {
        const cfResult = await generateWithCloudflareAI(prompt, imageUris);
        if (cfResult.imageUrl) {
          return NextResponse.json({ imageUrl: cfResult.imageUrl, provider: 'cloudflare' });
        }
        // Check if Gemini paid image key exists as fallback; otherwise return Cloudflare error cleanly
        const hasDedicatedImageKey = Boolean(
          cleanSecret(process.env.GEMINI_IMAGE_API_KEY) ||
          cleanSecret(process.env.GEMINI_PAID_API_KEY)
        );
        if (!hasDedicatedImageKey) {
          const cfErr = cfResult.error || 'No se pudo generar la imagen con Cloudflare Workers AI.';
          console.warn(`Cloudflare AI (${action}): ${cfErr}`);
          if (isOptionalImage) {
            return NextResponse.json({ imageUrl: null, warning: cfErr }, { status: 200 });
          }
          return NextResponse.json({ error: cfErr }, { status: 502 });
        }
      }
    }

    const task: 'text' | 'image' =
      action === 'generateText' ? 'text' : 'image';
    const keys = getApiKeys(task);

    if (keys.length === 0) {
      const msg = 'No se encontró GEMINI_API_KEY. Configúrala en Settings > Secrets.';
      if (isOptionalImage) {
        return NextResponse.json({ imageUrl: null, warning: msg }, { status: 200 });
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    let lastClassified: { status: number; message: string; retryable: boolean; isUnavailable?: boolean } = {
      status: 500,
      message: 'Error al conectar con Gemini.',
      retryable: false,
    };

    for (let i = 0; i < keys.length; i++) {
      const ai = new GoogleGenAI({
        apiKey: keys[i],
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      try {
        if (action === 'generateText') {
          const { prompt, model = 'gemini-4-hydrogen' } = payload;
          const textModels = Array.from(
            new Set([model, 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'])
          );
          let lastModelErr: any = null;
          for (const candidateModel of textModels) {
            try {
              const response = await ai.models.generateContent({
                model: candidateModel,
                contents: prompt,
              });
              return NextResponse.json({ text: response.text });
            } catch (mErr: any) {
              lastModelErr = mErr;
              const info = classifyGeminiError(mErr);
              if (info.isUnavailable || info.status === 404) {
                continue;
              }
              throw mErr;
            }
          }
          throw lastModelErr;
        }

        if (action === 'generateImage' || action === 'generateImageMultimodal') {
          const {
            prompt,
            imageUris = [],
            model = 'gemini-3.1-flash-lite-image',
          } = payload;

          const parts = [
            ...imageUris.map((uri: string) => {
              const [header, data] = uri.split(';base64,');
              const mimeType = header.split(':')[1];
              return {
                inlineData: {
                  mimeType,
                  data,
                },
              };
            }),
            { text: prompt },
          ];

          const response = await ai.models.generateContent({
            model,
            contents: { parts },
          });

          const imagePart = response.candidates?.[0]?.content?.parts?.find(
            (p) => p.inlineData
          );
          if (imagePart?.inlineData) {
            return NextResponse.json({
              imageUrl: `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`,
              provider: 'gemini',
            });
          }

          if (isOptionalImage) {
            return NextResponse.json(
              {
                imageUrl: null,
                warning: 'No se pudo generar la imagen de acompañamiento, pero el texto está listo.',
              },
              { status: 200 }
            );
          }
          return NextResponse.json(
            { error: 'No se pudo generar la imagen.' },
            { status: 500 }
          );
        }

        return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });
      } catch (err: any) {
        lastClassified = classifyGeminiError(err);
        if (lastClassified.retryable && i < keys.length - 1) {
          continue;
        }
        break;
      }
    }

    console.warn(`Gemini API (${action}) status ${lastClassified.status}: ${lastClassified.message}`);

    if (isOptionalImage) {
      return NextResponse.json(
        {
          imageUrl: null,
          warning: lastClassified.message,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { error: lastClassified.message },
      { status: lastClassified.status }
    );
  } catch (error: any) {
    const classified = classifyGeminiError(error);
    console.warn(`Gemini route error ${classified.status}: ${classified.message}`);
    if (isOptionalImage) {
      return NextResponse.json(
        { imageUrl: null, warning: classified.message },
        { status: 200 }
      );
    }
    return NextResponse.json(
      { error: classified.message },
      { status: classified.status }
    );
  }
}
