// Client-side wrapper for the /api/gemini server route.

async function parseErrorResponse(response: Response, fallback: string) {
  try {
    const data = await response.json();
    return data?.error || fallback;
  } catch {
    return fallback;
  }
}

export async function generateText(prompt: string, model: string = 'gemini-4-hydrogen') {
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
  model: string = 'gemini-3.1-flash-lite-image'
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

export async function generateImage(prompt: string, model: string = 'gemini-3.1-flash-lite-image') {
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
  model: string = 'gemini-3.1-flash-lite-image'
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
