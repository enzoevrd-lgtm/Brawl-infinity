import type { EngineSettings, MangaStyle } from '../../shared/types.js';

export interface ImageRequest {
  prompt: string;
  negative: string;
  seed: number;
  style: MangaStyle;
  settings: EngineSettings;
}

const STYLE_PROMPT: Record<MangaStyle, string> = {
  'manga-bw': 'manga panel, black and white ink, screentone, high contrast, detailed lineart',
  'manga-color': 'manga panel, full color, vibrant, clean lineart',
  shonen: 'shonen manga panel, dynamic action, energetic lineart, dramatic lighting',
  shojo: 'shojo manga panel, soft colors, delicate lineart, expressive eyes',
  seinen: 'seinen manga panel, mature tone, realistic proportions, moody lighting',
  anime: 'anime key visual, cel shading, soft lighting, detailed background',
  fantasy: 'fantasy manga panel, magical atmosphere, epic scale, glowing effects',
  scifi: 'sci-fi manga panel, neon lights, futuristic city, cyberpunk',
  comedy: 'comedy manga panel, expressive faces, exaggerated motion',
};

export async function sdWebuiStatus(settings: EngineSettings): Promise<{ available: boolean; detail: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${settings.sdWebuiUrl.replace(/\/$/, '')}/sdapi/v1/sd-models`, { signal: controller.signal });
    if (!res.ok) return { available: false, detail: `HTTP ${res.status}` };
    const models = (await res.json()) as { title?: string }[];
    return { available: true, detail: `${models.length} modèle(s) Stable Diffusion chargé(s)` };
  } catch {
    return { available: false, detail: 'Serveur Stable Diffusion injoignable' };
  } finally {
    clearTimeout(timer);
  }
}

export function buildPanelPrompt(req: Omit<ImageRequest, 'settings'>): string {
  return `${STYLE_PROMPT[req.style]}, ${req.prompt}`;
}

/** Appelle Stable Diffusion WebUI (A1111 / Forge / SD.Next) en local. Retourne un PNG. */
async function sdTxt2Img(req: ImageRequest): Promise<Buffer> {
  const res = await fetch(`${req.settings.sdWebuiUrl.replace(/\/$/, '')}/sdapi/v1/txt2img`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: buildPanelPrompt(req),
      negative_prompt: `${req.negative}, text, watermark, signature, lowres, bad anatomy, extra limbs`,
      steps: req.settings.sdSteps,
      cfg_scale: req.settings.sdCfg,
      width: 768,
      height: 768,
      sampler_name: 'DPM++ 2M Karras',
      seed: req.seed,
      ...(req.settings.sdModel ? { override_settings: { sd_model_checkpoint: req.settings.sdModel } } : {}),
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new Error(`Stable Diffusion a répondu ${res.status}`);
  const json = (await res.json()) as { images?: string[] };
  const b64 = json.images?.[0];
  if (!b64) throw new Error('Stable Diffusion n’a renvoyé aucune image');
  return Buffer.from(b64, 'base64');
}

/** Appelle une API compatible OpenAI /v1/images/generations (LM Studio, vLLM, serveur SD…). */
async function openaiImage(req: ImageRequest): Promise<Buffer> {
  const base = req.settings.imageApiBaseUrl.replace(/\/$/, '');
  const res = await fetch(`${base}/v1/images/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(req.settings.imageApiKey ? { Authorization: `Bearer ${req.settings.imageApiKey}` } : {}),
    },
    body: JSON.stringify({
      model: req.settings.imageApiModel || undefined,
      prompt: buildPanelPrompt(req),
      n: 1,
      size: '1024x1024',
      response_format: 'b64_json',
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new Error(`API image a répondu ${res.status}`);
  const json = (await res.json()) as { data?: { b64_json?: string; url?: string }[] };
  const first = json.data?.[0];
  if (first?.b64_json) return Buffer.from(first.b64_json, 'base64');
  if (first?.url) {
    const img = await fetch(first.url);
    return Buffer.from(await img.arrayBuffer());
  }
  throw new Error('API image : réponse vide');
}

export async function generateImage(req: ImageRequest): Promise<Buffer> {
  if (req.settings.imageEngine === 'sdwebui') return sdTxt2Img(req);
  if (req.settings.imageEngine === 'openai-image') return openaiImage(req);
  throw new Error('Moteur d’image procédural : aucune génération externe demandée');
}
