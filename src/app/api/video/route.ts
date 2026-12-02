import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Readable } from 'node:stream';
import {
  generateImageWithCloudflareAI,
  generateSpeechWithCloudflareAI,
  generateTextWithGroq,
  getCloudflareConfig,
  getGroqApiKey,
} from '@/lib/ai-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const execFileAsync = promisify(execFile);

const VIDEO_SPEAKERS = [
  'aquila',
  'sirio',
  'nestor',
  'carina',
  'celeste',
  'alvaro',
  'diana',
  'selena',
  'estrella',
  'javier',
] as const;

const CreateVideoSchema = z.object({
  title: z.string().trim().max(300).optional(),
  text: z
    .string()
    .trim()
    .min(10, 'El texto es demasiado corto para generar un video narrado.')
    .max(12000),
  sourceType: z.enum(['story', 'facebook', 'ugc']),
  aspectRatio: z.enum(['9:16', '16:9']).default('9:16'),
  speaker: z.enum(VIDEO_SPEAKERS).default('aquila'),
  scenesHint: z
    .array(
      z.object({
        narration: z.string().trim().min(1).max(2500),
        visualContext: z.string().trim().max(1500).optional(),
      })
    )
    .max(8)
    .optional(),
});

type JobStatus =
  | 'queued'
  | 'planning'
  | 'generating_media'
  | 'rendering'
  | 'ready'
  | 'error';

interface VideoJob {
  jobId: string;
  status: JobStatus;
  progress: number;
  stageLabel: string;
  sceneCount?: number;
  completedScenes?: number;
  durationSec?: number;
  workDir: string;
  videoPath?: string;
  error?: string;
  createdAt: number;
}

interface PlannedScene {
  narration: string;
  imagePrompt: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const globalJobs = globalThis as typeof globalThis & {
  __chapinVideoJobs?: Map<string, VideoJob>;
};

function getJobStore(): Map<string, VideoJob> {
  if (!globalJobs.__chapinVideoJobs) {
    globalJobs.__chapinVideoJobs = new Map<string, VideoJob>();
  }
  return globalJobs.__chapinVideoJobs;
}

async function cleanupOldJobs() {
  const store = getJobStore();
  const now = Date.now();
  const maxAgeMs = 20 * 60 * 1000;

  for (const [id, job] of store.entries()) {
    if (now - job.createdAt > maxAgeMs) {
      store.delete(id);
      await fsp.rm(job.workDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  // Keep max 12 jobs in memory
  while (store.size > 12) {
    const oldestKey = store.keys().next().value;
    if (!oldestKey) break;
    const oldest = store.get(oldestKey);
    store.delete(oldestKey);
    if (oldest) {
      await fsp.rm(oldest.workDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

function sanitizeNarrationForTts(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/#([A-Za-z0-9ÁÉÍÓÚáéíóúÑñ_]+)/g, '')
    .replace(/[*_`~|>]/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitNarrationIntoTtsChunks(text: string, maxLen = 420): string[] {
  const clean = sanitizeNarrationForTts(text);
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.match(/[^.!?\n]+[.!?\n]*/g) || [clean];
  const chunks: string[] = [];
  let current = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if ((current + ' ' + sentence).trim().length <= maxLen) {
      current = (current + ' ' + sentence).trim();
    } else {
      if (current) chunks.push(current);
      if (sentence.length <= maxLen) {
        current = sentence;
      } else {
        // Split long sentence by words
        const words = sentence.split(/\s+/);
        let part = '';
        for (const w of words) {
          if ((part + ' ' + w).trim().length <= maxLen) {
            part = (part + ' ' + w).trim();
          } else {
            if (part) chunks.push(part);
            part = w;
          }
        }
        current = part;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function getAudioDurationSeconds(filePath: string, fallbackText: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    const parsed = parseFloat(stdout.trim());
    if (Number.isFinite(parsed) && parsed > 0.3) {
      return parsed;
    }
  } catch {
    // fallback below
  }
  const wordCount = fallbackText.split(/\s+/).filter(Boolean).length;
  return Math.max(2.2, wordCount / 2.4);
}

async function planSurrealistScenes(
  input: z.infer<typeof CreateVideoSchema>
): Promise<PlannedScene[]> {
  const cleanFullText = sanitizeNarrationForTts(input.text);
  const targetScenes =
    input.scenesHint && input.scenesHint.length > 0
      ? Math.min(6, Math.max(3, input.scenesHint.length))
      : cleanFullText.length < 360
      ? 3
      : cleanFullText.length < 900
      ? 4
      : 5;

  const framingPhrase =
    input.aspectRatio === '9:16'
      ? 'vertical 9:16 composition, balanced centered focal subject'
      : 'cinematic widescreen 16:9 composition, rich depth across the horizon';

  const sourceContext =
    input.sourceType === 'story'
      ? 'una historia narrativa completa'
      : input.sourceType === 'facebook'
      ? 'una publicación creativa para redes sociales (adaptada a cultura guatemalteca si aplica)'
      : 'un guion narrado estilo UGC dinámico';

  const scenesHintBlock =
    input.scenesHint && input.scenesHint.length > 0
      ? `\n\nESCENAS BASE PROPORCIONADAS (respeta la secuencia y locución):\n${input.scenesHint
          .map(
            (s, i) =>
              `Escena ${i + 1}: Locución="${sanitizeNarrationForTts(s.narration)}"${
                s.visualContext ? ` | Contexto visual="${s.visualContext}"` : ''
              }`
          )
          .join('\n')}`
      : '';

  const prompt = `Eres un director de arte surrealista y guionista experto en narración audiovisual.
Tu misión es transformar ${sourceContext} en exactamente ${targetScenes} escenas sincronizadas para un video MP4 narrado de principio a fin.

TÍTULO: ${input.title || 'Sin título'}
TEXTO COMPLETO A NARRAR:
"""
${cleanFullText}
"""
${scenesHintBlock}

INSTRUCCIONES OBLIGATORIAS PARA "narration" (Español):
1. La suma de los campos "narration" de las ${targetScenes} escenas debe narrar TODO el contenido completo de principio a fin de manera fluida, coherente y natural al hablarse en voz alta. No resumas ni omitas ideas clave.
2. No incluyas etiquetas como "Escena 1:", acotaciones entre paréntesis, hashtags ni emojis en "narration". Solo texto limpio listo para locución natural en español.

INSTRUCCIONES OBLIGATORIAS PARA "imagePrompt" (Inglés, ESTILO SURREALISTA DE ALTA PRECISIÓN):
1. Redacta cada "imagePrompt" exclusivamente en INGLÉS (65-110 palabras) con una descripción sumamente precisa y adaptada literalmente a las metáforas, objetos, emociones, personajes, ambiente y cultura de ESA escena específica.
2. Estilo visual obligatorio: Fine-art surrealism fused with dreamlike photorealistic cinema (inspired by Salvador Dalí, René Magritte, and Remedios Varo), impossible dream-logic physics, symbolic visual metaphors tied directly to the scene's events.
3. Describe con exactitud: sujeto surrealista principal, objetos simbólicos flotantes o transformados propios del relato, entorno arquitectónico o natural onírico (por ejemplo elementos chapines/latinoamericanos si el texto lo sugiere), iluminación volumétrica dramática (chiaroscuro / golden-hour / bioluminescent mist), texturas táctiles detalladas (liquid glass, antique brass, velvet clouds, stone, silk), paleta de colores coherente y "${framingPhrase}".
4. Termina cada imagePrompt con: "ultra detailed fine-art surrealism, sharp focus, no text, no letters, no words, no watermarks, no frames".

Responde ÚNICAMENTE con un objeto JSON válido con esta estructura exacta:
{
  "scenes": [
    {
      "narration": "Texto exacto que se narrará en esta escena...",
      "imagePrompt": "Dreamlike fine-art surrealist composition of..."
    }
  ]
}`;

  const groqRes = await generateTextWithGroq(
    prompt,
    undefined,
    'Eres un director de arte surrealista y guionista audiovisual. Responde exclusivamente con JSON válido sin texto adicional.'
  );

  if (!groqRes.text) {
    throw new Error(groqRes.error || 'No se pudo planificar las escenas del video.');
  }

  const jsonMatch = groqRes.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No se pudo interpretar la planificación de escenas como JSON.');
  }

  const parsed = JSON.parse(jsonMatch[0]);
  const rawScenes = Array.isArray(parsed?.scenes) ? parsed.scenes : [];
  const validScenes: PlannedScene[] = rawScenes
    .slice(0, 8)
    .map((s: { narration?: unknown; imagePrompt?: unknown }) => ({
      narration: sanitizeNarrationForTts(String(s?.narration || '')),
      imagePrompt: String(s?.imagePrompt || '').trim(),
    }))
    .filter((s: PlannedScene) => s.narration.length > 0 && s.imagePrompt.length > 10);

  if (validScenes.length === 0) {
    throw new Error('No se generaron escenas válidas para el video.');
  }

  return validScenes;
}

async function generateSceneAudioFile(
  narration: string,
  speaker: string,
  workDir: string,
  sceneIndex: number
): Promise<string> {
  const chunks = splitNarrationIntoTtsChunks(narration, 420);
  if (chunks.length === 0) {
    throw new Error(`La escena ${sceneIndex + 1} no tiene texto narrable.`);
  }

  const chunkPaths: string[] = [];

  for (let c = 0; c < chunks.length; c++) {
    const speech = await generateSpeechWithCloudflareAI(chunks[c], speaker);
    if (!speech.buffer) {
      throw new Error(
        speech.error || `No se pudo generar la narración de la escena ${sceneIndex + 1}.`
      );
    }
    const ext = speech.extension || 'mp3';
    const chunkPath = path.join(workDir, `scene_${sceneIndex}_part_${c}.${ext}`);
    await fsp.writeFile(chunkPath, speech.buffer);
    chunkPaths.push(chunkPath);
  }

  if (chunkPaths.length === 1) {
    return chunkPaths[0];
  }

  const concatAudioList = path.join(workDir, `audio_concat_${sceneIndex}.txt`);
  const listContent = chunkPaths
    .map((p) => `file '${p.replace(/'/g, "'\\''")}'`)
    .join('\n');
  await fsp.writeFile(concatAudioList, listContent, 'utf8');

  const mergedPath = path.join(workDir, `scene_${sceneIndex}_merged.wav`);
  await execFileAsync('ffmpeg', [
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatAudioList,
    '-c:a',
    'pcm_s16le',
    '-ar',
    '44100',
    '-ac',
    '2',
    mergedPath,
  ]);
  return mergedPath;
}

async function processVideoJob(
  jobId: string,
  input: z.infer<typeof CreateVideoSchema>
) {
  const store = getJobStore();
  const job = store.get(jobId);
  if (!job) return;

  try {
    await fsp.mkdir(job.workDir, { recursive: true });

    // 1. Plan surrealist scenes with Groq
    job.status = 'planning';
    job.progress = 10;
    job.stageLabel = 'Diseñando escenas y dirección surrealista...';

    const scenes = await planSurrealistScenes(input);
    job.sceneCount = scenes.length;
    job.completedScenes = 0;
    job.status = 'generating_media';
    job.progress = 22;
    job.stageLabel = `Generando imágenes surrealistas y narración (0/${scenes.length})...`;

    const isVertical = input.aspectRatio === '9:16';
    const outW = isVertical ? 720 : 1280;
    const outH = isVertical ? 1280 : 720;
    const preW = outW * 2;
    const preH = outH * 2;

    const segmentPaths: string[] = new Array(scenes.length);
    let totalDuration = 0;
    let completed = 0;

    // Process scenes in batches of 2 for speed without overwhelming Cloudflare limits
    const batchSize = 2;
    for (let start = 0; start < scenes.length; start += batchSize) {
      const batch = scenes.slice(start, start + batchSize);

      await Promise.all(
        batch.map(async (scene, offset) => {
          const idx = start + offset;

          const [imgResult, audioPath] = await Promise.all([
            generateImageWithCloudflareAI(scene.imagePrompt),
            generateSceneAudioFile(scene.narration, input.speaker, job.workDir, idx),
          ]);

          let imgBuffer = imgResult.buffer;
          let imgExt = imgResult.mimeType?.includes('jpeg') ? 'jpg' : 'png';

          if (!imgBuffer) {
            // Retry once with simplified surrealist prompt
            const retry = await generateImageWithCloudflareAI(
              `Fine-art surrealist dreamlike painting representing: ${scene.imagePrompt.slice(0, 400)}, dramatic volumetric light, ultra detailed, no text, no watermarks`
            );
            imgBuffer = retry.buffer;
            imgExt = retry.mimeType?.includes('jpeg') ? 'jpg' : 'png';
            if (!imgBuffer) {
              throw new Error(
                retry.error ||
                  imgResult.error ||
                  `No se pudo generar la imagen de la escena ${idx + 1}.`
              );
            }
          }

          const imagePath = path.join(job.workDir, `scene_${idx}.${imgExt}`);
          await fsp.writeFile(imagePath, imgBuffer);

          const rawDur = await getAudioDurationSeconds(audioPath, scene.narration);
          const padSec = 0.25;
          const sceneDur = rawDur + padSec;
          totalDuration += sceneDur;

          const frames = Math.max(45, Math.round(sceneDur * 30));
          const zoomExpr =
            idx % 2 === 0
              ? `1+0.10*on/${frames}`
              : `1.10-0.10*on/${frames}`;

          const segmentPath = path.join(job.workDir, `segment_${idx}.mp4`);
          const filterComplex = [
            `[0:v]scale=${preW}:${preH}:force_original_aspect_ratio=increase,crop=${preW}:${preH},zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${outW}x${outH}:fps=30,format=yuv420p[v]`,
            `[1:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=pad_dur=${padSec}[a]`,
          ].join(';');

          await execFileAsync(
            'ffmpeg',
            [
              '-y',
              '-i',
              imagePath,
              '-i',
              audioPath,
              '-filter_complex',
              filterComplex,
              '-map',
              '[v]',
              '-map',
              '[a]',
              '-t',
              sceneDur.toFixed(3),
              '-c:v',
              'libx264',
              '-preset',
              'veryfast',
              '-crf',
              '21',
              '-pix_fmt',
              'yuv420p',
              '-c:a',
              'aac',
              '-b:a',
              '128k',
              segmentPath,
            ],
            { maxBuffer: 10 * 1024 * 1024 }
          );

          segmentPaths[idx] = segmentPath;
          completed += 1;
          job.completedScenes = completed;
          job.progress = Math.min(88, 22 + Math.round((completed / scenes.length) * 64));
          job.stageLabel = `Generando escenas surrealistas y audio (${completed}/${scenes.length})...`;
        })
      );
    }

    // 3. Concatenate all scene segments into final MP4
    job.status = 'rendering';
    job.progress = 92;
    job.stageLabel = 'Ensamblando archivo MP4 final...';

    const concatListPath = path.join(job.workDir, 'segments.txt');
    await fsp.writeFile(
      concatListPath,
      segmentPaths
        .map((p) => `file '${p.replace(/'/g, "'\\''")}'`)
        .join('\n'),
      'utf8'
    );

    const finalVideoPath = path.join(job.workDir, 'final.mp4');
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        concatListPath,
        '-c',
        'copy',
        '-movflags',
        '+faststart',
        finalVideoPath,
      ],
      { maxBuffer: 10 * 1024 * 1024 }
    );

    job.videoPath = finalVideoPath;
    job.durationSec = Math.round(totalDuration * 10) / 10;
    job.status = 'ready';
    job.progress = 100;
    job.stageLabel = 'Video MP4 listo';
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message.slice(0, 300)
        : 'Ocurrió un error al generar el video MP4.';
    job.status = 'error';
    job.error = message;
    job.stageLabel = 'Error en la generación del video';
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!getGroqApiKey()) {
      return NextResponse.json(
        { error: 'No se encontró GROQ_API_KEY en Settings > Secrets.' },
        { status: 500 }
      );
    }
    if (!getCloudflareConfig()) {
      return NextResponse.json(
        {
          error:
            'Configura CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_API_TOKEN en Settings > Secrets para generar imágenes y voz.',
        },
        { status: 500 }
      );
    }

    const rawBody = await req.json();
    const parsed = CreateVideoSchema.safeParse(rawBody);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Datos inválidos para generar video.';
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    await cleanupOldJobs();

    const jobId = crypto.randomUUID();
    const workDir = path.join(os.tmpdir(), `chapin-video-${jobId}`);

    const job: VideoJob = {
      jobId,
      status: 'queued',
      progress: 4,
      stageLabel: 'Iniciando proceso en segundo plano...',
      workDir,
      createdAt: Date.now(),
    };

    getJobStore().set(jobId, job);

    // Fire-and-forget background processing
    void processVideoJob(jobId, parsed.data);

    return NextResponse.json({ jobId, status: job.status }, { status: 202 });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message.slice(0, 300)
        : 'No se pudo iniciar la generación del video.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const jobId = req.nextUrl.searchParams.get('jobId') || '';
  if (!UUID_REGEX.test(jobId)) {
    return NextResponse.json({ error: 'Identificador de video inválido.' }, { status: 400 });
  }

  const job = getJobStore().get(jobId);
  if (!job) {
    return NextResponse.json(
      { error: 'La sesión del video expiró o no existe.' },
      { status: 404 }
    );
  }

  const downloadMode = req.nextUrl.searchParams.get('download');
  if (downloadMode === 'inline' || downloadMode === 'attachment') {
    if (job.status !== 'ready' || !job.videoPath) {
      return NextResponse.json({ error: 'El video aún no está listo.' }, { status: 409 });
    }

    try {
      const stat = await fsp.stat(job.videoPath);
      const fileSize = stat.size;
      const rangeHeader = req.headers.get('range');
      const disposition =
        downloadMode === 'attachment'
          ? `attachment; filename="chapin-video-${jobId.slice(0, 8)}.mp4"`
          : 'inline';

      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (!match) {
          return new NextResponse(null, {
            status: 416,
            headers: { 'Content-Range': `bytes */${fileSize}` },
          });
        }

        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), fileSize - 1) : fileSize - 1;

        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
          return new NextResponse(null, {
            status: 416,
            headers: { 'Content-Range': `bytes */${fileSize}` },
          });
        }

        const stream = Readable.toWeb(
          fs.createReadStream(job.videoPath, { start, end })
        ) as ReadableStream;

        return new NextResponse(stream, {
          status: 206,
          headers: {
            'Content-Type': 'video/mp4',
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(end - start + 1),
            'Content-Disposition': disposition,
            'Cache-Control': 'no-store',
          },
        });
      }

      const fullStream = Readable.toWeb(fs.createReadStream(job.videoPath)) as ReadableStream;
      return new NextResponse(fullStream, {
        status: 200,
        headers: {
          'Content-Type': 'video/mp4',
          'Accept-Ranges': 'bytes',
          'Content-Length': String(fileSize),
          'Content-Disposition': disposition,
          'Cache-Control': 'no-store',
        },
      });
    } catch {
      return NextResponse.json(
        { error: 'No se pudo leer el archivo MP4 generado.' },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    jobId: job.jobId,
    status: job.status,
    progress: job.progress,
    stageLabel: job.stageLabel,
    sceneCount: job.sceneCount,
    completedScenes: job.completedScenes,
    durationSec: job.durationSec,
    videoUrl:
      job.status === 'ready'
        ? `/api/video?jobId=${encodeURIComponent(job.jobId)}&download=inline`
        : undefined,
    downloadUrl:
      job.status === 'ready'
        ? `/api/video?jobId=${encodeURIComponent(job.jobId)}&download=attachment`
        : undefined,
    error: job.error,
  });
}
