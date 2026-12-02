export function cleanSecret(val?: string): string | null {
  const cleaned = val?.trim().replace(/^["']|["']$/g, '');
  return cleaned ? cleaned : null;
}

export function getGroqApiKey(): string | null {
  return cleanSecret(process.env.GROQ_API_KEY);
}

export function getCloudflareConfig(): { accountId: string; apiToken: string } | null {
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

export function isSafeCloudflareModel(model: string): boolean {
  return /^@cf\/[a-z0-9._-]+\/[a-z0-9._-]+$/i.test(model);
}

export function detectImageMimeType(base64Data: string): string {
  if (base64Data.startsWith('/9j/')) return 'image/jpeg';
  if (base64Data.startsWith('iVBOR')) return 'image/png';
  if (base64Data.startsWith('UklGR')) return 'image/webp';
  return 'image/png';
}

export function sanitizeErrorMessage(raw: string, fallback: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, 300);
}

async function fetchAvailableGroqTextModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return [];
    const json = await res.json();
    if (!Array.isArray(json?.data)) return [];
    const ids = json.data
      .map((m: { id?: string }) => m?.id)
      .filter((id: unknown): id is string => typeof id === 'string')
      .filter(
        (id: string) =>
          !/whisper|distil-whisper|guard|tts|playai|orpheus|safeguard/i.test(id)
      );
    const priority = [
      'llama-3.3-70b-versatile',
      'meta-llama/llama-4-maverick-17b-128e-instruct',
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'qwen/qwen3.8-27b',
      'qwen/qwen3-32b',
      'llama-3.1-8b-instant',
    ];
    return [
      ...priority.filter((p) => ids.includes(p)),
      ...ids.filter((id: string) => !priority.includes(id)),
    ];
  } catch {
    return [];
  }
}

export async function generateTextWithGroq(
  prompt: string,
  requestedModel?: string,
  systemInstruction?: string
): Promise<{ text?: string; error?: string; status?: number }> {
  const apiKey = getGroqApiKey();
  if (!apiKey) {
    return {
      status: 500,
      error: 'No se encontró GROQ_API_KEY. Configúrala en Settings > Secrets.',
    };
  }

  const configuredModel = cleanSecret(process.env.GROQ_MODEL);
  const explicitGroqModel =
    requestedModel && !requestedModel.startsWith('gemini-') && /^[a-z0-9._/-]+$/i.test(requestedModel)
      ? requestedModel
      : null;

  const initialCandidates = Array.from(
    new Set(
      [
        configuredModel,
        explicitGroqModel,
        'llama-3.3-70b-versatile',
        'openai/gpt-oss-120b',
        'openai/gpt-oss-20b',
        'qwen/qwen3.8-27b',
        'llama-3.1-8b-instant',
      ].filter((m): m is string => Boolean(m))
    )
  );

  const expectsJson = /\bjson\b/i.test(prompt);
  const defaultSystem =
    'Eres un asistente creativo experto en cultura guatemalteca y marketing digital. Cuando se solicite JSON, responde exclusivamente con un objeto JSON válido y bien formado.';
  const messages =
    systemInstruction || expectsJson
      ? [
          {
            role: 'system',
            content: systemInstruction || defaultSystem,
          },
          { role: 'user', content: prompt },
        ]
      : [{ role: 'user', content: prompt }];

  let lastStatus = 500;
  let lastError = 'No se pudo generar texto con Groq.';
  const triedModels = new Set<string>();

  const runCandidates = async (
    models: string[]
  ): Promise<{ text?: string; error?: string; status?: number } | null> => {
    for (const model of models) {
      if (triedModels.has(model)) continue;
      triedModels.add(model);

      for (const useJsonMode of expectsJson ? [true, false] : [false]) {
        const body: Record<string, unknown> = {
          model,
          messages,
          temperature: 0.72,
          max_tokens: 4096,
        };
        if (useJsonMode) {
          body.response_format = { type: 'json_object' };
        }

        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });

        if (res.ok) {
          const data = await res.json();
          const content = data?.choices?.[0]?.message?.content;
          if (typeof content === 'string' && content.trim()) {
            return { text: content };
          }
          lastStatus = 502;
          lastError = 'Groq devolvió una respuesta vacía.';
          continue;
        }

        lastStatus = res.status;
        let upstreamMsg = '';
        try {
          const errJson = await res.json();
          upstreamMsg = errJson?.error?.message || '';
        } catch {
          // ignore JSON parse failure
        }

        if (res.status === 401 || res.status === 403) {
          return {
            status: res.status,
            error:
              'La clave GROQ_API_KEY no es válida o no tiene permisos. Verifica Settings > Secrets.',
          };
        }

        if (res.status === 429) {
          lastError =
            'Se excedió el límite de solicitudes de Groq. Intenta de nuevo en unos segundos.';
          continue;
        }

        if (useJsonMode && res.status === 400) {
          lastError = sanitizeErrorMessage(upstreamMsg, 'Error al solicitar JSON a Groq.');
          continue;
        }

        if (res.status === 404 || res.status >= 500) {
          lastError = sanitizeErrorMessage(upstreamMsg, `Error de Groq (${res.status}).`);
          break;
        }

        return {
          status: res.status,
          error: sanitizeErrorMessage(upstreamMsg, `Error al conectar con Groq (${res.status}).`),
        };
      }
    }
    return null;
  };

  const firstPass = await runCandidates(initialCandidates);
  if (firstPass) return firstPass;

  const discoveredModels = await fetchAvailableGroqTextModels(apiKey);
  if (discoveredModels.length > 0) {
    const secondPass = await runCandidates(discoveredModels);
    if (secondPass) return secondPass;
  }

  return { status: lastStatus, error: lastError };
}

async function translateEditPromptToEnglish(prompt: string): Promise<string> {
  const result = await generateTextWithGroq(
    `Translate the following image editing instruction into a concise, descriptive English prompt for Stable Diffusion img2img. Return ONLY the English prompt with no quotes or explanation:\n\n${prompt.slice(0, 1000)}`
  );
  return result.text?.trim() || prompt;
}

async function callCloudflareImageModel(
  cf: { accountId: string; apiToken: string },
  model: string,
  payload: Record<string, unknown>
): Promise<{ imageUrl?: string; buffer?: Buffer; mimeType?: string; error?: string; status: number }> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cf.accountId)}/ai/run/${model}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cf.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const contentType = res.headers.get('content-type') || '';

  if (res.ok && contentType.startsWith('image/')) {
    const buffer = Buffer.from(await res.arrayBuffer());
    const base64 = buffer.toString('base64');
    return {
      status: 200,
      buffer,
      mimeType: contentType,
      imageUrl: `data:${contentType};base64,${base64}`,
    };
  }

  try {
    const json = await res.json();
    const b64Image = json?.result?.image;
    if (res.ok && typeof b64Image === 'string' && b64Image.length > 0) {
      const mimeType = detectImageMimeType(b64Image);
      return {
        status: 200,
        buffer: Buffer.from(b64Image, 'base64'),
        mimeType,
        imageUrl: `data:${mimeType};base64,${b64Image}`,
      };
    }
    const firstErr = json?.errors?.[0]?.message;
    return {
      status: res.status || 502,
      error: firstErr
        ? `Cloudflare Workers AI: ${sanitizeErrorMessage(firstErr, 'Error al generar imagen.')}`
        : `No se pudo generar la imagen con Cloudflare Workers AI (${res.status}).`,
    };
  } catch {
    return {
      status: res.status || 502,
      error: `Error al comunicarse con Cloudflare Workers AI (${res.status}).`,
    };
  }
}

export async function generateImageWithCloudflareAI(
  prompt: string,
  imageUris: string[] = []
): Promise<{ imageUrl?: string; buffer?: Buffer; mimeType?: string; error?: string; status?: number }> {
  const cf = getCloudflareConfig();
  if (!cf) {
    return {
      status: 500,
      error:
        'Configura CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_API_TOKEN en Settings > Secrets para generar imágenes con Cloudflare Workers AI.',
    };
  }

  if (imageUris.length > 0) {
    const firstUri = imageUris[0];
    const base64Data = firstUri.includes(';base64,')
      ? firstUri.split(';base64,')[1]
      : firstUri;

    const configuredImg2Img = cleanSecret(process.env.CLOUDFLARE_IMG2IMG_MODEL);
    const img2imgModel =
      configuredImg2Img && isSafeCloudflareModel(configuredImg2Img)
        ? configuredImg2Img
        : '@cf/runwayml/stable-diffusion-v1-5-img2img';

    const englishPrompt = await translateEditPromptToEnglish(prompt);

    return callCloudflareImageModel(cf, img2imgModel, {
      prompt: englishPrompt.slice(0, 1000),
      image_b64: base64Data,
      strength: 0.7,
      num_steps: 20,
    });
  }

  const configuredTxt2Img = cleanSecret(process.env.CLOUDFLARE_IMAGE_MODEL);
  const primaryModel =
    configuredTxt2Img && isSafeCloudflareModel(configuredTxt2Img)
      ? configuredTxt2Img
      : '@cf/black-forest-labs/flux-1-schnell';

  const primaryRes = await callCloudflareImageModel(cf, primaryModel, {
    prompt: prompt.slice(0, 2000),
    steps: 4,
  });

  if (primaryRes.imageUrl) {
    return primaryRes;
  }

  if (primaryRes.status === 404 || primaryRes.status >= 500) {
    const fallbackRes = await callCloudflareImageModel(
      cf,
      '@cf/bytedance/stable-diffusion-xl-lightning',
      {
        prompt: prompt.slice(0, 1500),
        num_steps: 6,
      }
    );
    if (fallbackRes.imageUrl) {
      return fallbackRes;
    }
  }

  return primaryRes;
}

export async function generateSpeechWithCloudflareAI(
  text: string,
  speaker: string = 'aquila'
): Promise<{ buffer?: Buffer; extension?: 'mp3' | 'wav'; error?: string; status?: number }> {
  const cf = getCloudflareConfig();
  if (!cf) {
    return {
      status: 500,
      error: 'Configura CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_API_TOKEN para generar audio.',
    };
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cf.accountId)}/ai/run/@cf/deepgram/aura-2-es`;

  const attempts: Array<{ body: Record<string, unknown>; ext: 'mp3' | 'wav' }> = [
    { body: { text, speaker, encoding: 'mp3' }, ext: 'mp3' },
    { body: { text, speaker }, ext: 'mp3' },
    { body: { text, speaker, encoding: 'linear16', container: 'wav' }, ext: 'wav' },
  ];

  let lastError = 'No se pudo generar el audio con Cloudflare Workers AI.';
  let lastStatus = 502;

  for (const attempt of attempts) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cf.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(attempt.body),
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    if (
      res.ok &&
      (contentType.startsWith('audio/') ||
        contentType.includes('application/octet-stream'))
    ) {
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length > 100) {
        const isWav =
          contentType.includes('wav') ||
          buffer.subarray(0, 4).toString('ascii') === 'RIFF';
        return {
          status: 200,
          buffer,
          extension: isWav ? 'wav' : attempt.ext,
        };
      }
    }

    if (contentType.includes('application/json')) {
      try {
        const json = await res.json();
        const b64Audio = json?.result?.audio;
        if (res.ok && typeof b64Audio === 'string' && b64Audio.length > 0) {
          const buffer = Buffer.from(b64Audio, 'base64');
          const isWav = buffer.subarray(0, 4).toString('ascii') === 'RIFF';
          return {
            status: 200,
            buffer,
            extension: isWav ? 'wav' : attempt.ext,
          };
        }
        lastStatus = res.status || 502;
        const firstErr = json?.errors?.[0]?.message;
        if (firstErr) {
          lastError = `Cloudflare Audio: ${sanitizeErrorMessage(firstErr, lastError)}`;
        }
      } catch {
        lastStatus = res.status || 502;
      }
    } else {
      lastStatus = res.status || 502;
    }

    if (res.status === 401 || res.status === 403) {
      return {
        status: res.status,
        error: 'Token de Cloudflare inválido o sin permisos para Workers AI Audio.',
      };
    }
  }

  return { status: lastStatus, error: lastError };
}
