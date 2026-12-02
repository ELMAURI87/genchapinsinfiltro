// Client-side wrapper for the /api/gemini server route (Groq for text, Cloudflare Workers AI for images).

async function parseErrorResponse(response: Response, fallback: string) {
  try {
    const data = await response.json();
    return data?.error || fallback;
  } catch {
    return fallback;
  }
}

export async function generateText(prompt: string, model: string = 'llama-3.3-70b-versatile') {
  const response = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'generateText', payload: { prompt, model } }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response, 'Error al generar texto'));
  }

  const data = await response.json();
  return data.text;
}

export async function generateOptionalImage(
  prompt: string,
  model: string = '@cf/black-forest-labs/flux-1-schnell'
): Promise<{ imageUrl?: string; warning?: string }> {
  try {
    const response = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'generateImage',
        payload: { prompt, model, optional: true },
      }),
    });

    const data = await response.json();
    return {
      imageUrl: data?.imageUrl || undefined,
      warning: data?.warning,
    };
  } catch {
    return {
      imageUrl: undefined,
      warning: 'No se pudo generar la imagen de acompañamiento, pero el texto está listo.',
    };
  }
}

export async function generateImage(prompt: string, model: string = '@cf/black-forest-labs/flux-1-schnell') {
  const response = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'generateImage', payload: { prompt, model } }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response, 'Error al generar la imagen'));
  }

  const data = await response.json();
  return data.imageUrl;
}

export async function generateImageMultimodal(
  prompt: string,
  imageUris: string[],
  model: string = '@cf/runwayml/stable-diffusion-v1-5-img2img'
) {
  const response = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'generateImageMultimodal', payload: { prompt, imageUris, model } }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response, 'Error al generar la imagen'));
  }

  const data = await response.json();
  return data.imageUrl;
}
