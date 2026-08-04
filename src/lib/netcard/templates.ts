import { BUILTIN_TEMPLATES, TEMPLATE_NAMES } from './constants';
import type { TemplateThumb } from './types';

const chunkCache = new Map<string, string>();
const thumbCache = new Map<string, string>();

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`failed: ${src}`));
    document.head.appendChild(s);
  });
}

function loadImageAsDataUrl(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('canvas'));
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error(`failed: ${url}`));
    img.src = url;
  });
}

async function loadJsTemplate(name: string): Promise<string> {
  (window as unknown as { __tplChunk?: string }).__tplChunk = undefined;
  await loadScript(`/netcard/templates-data/${name}.js`);
  const data = (window as unknown as { __tplChunk?: string }).__tplChunk;
  (window as unknown as { __tplChunk?: string }).__tplChunk = undefined;
  if (!data) throw new Error(`تعذر تحميل ${name}`);
  return data;
}

/** تحميل صورة القالب — PNG أو JS حسب النوع */
export async function loadTemplateImage(name: string): Promise<string> {
  const cached = chunkCache.get(name);
  if (cached) return cached;

  const meta = BUILTIN_TEMPLATES.find((t) => t.id === name);
  let data: string;

  if (meta?.source === 'png') {
    data = await loadImageAsDataUrl(`/netcard/templates/${name}.png`);
  } else {
    data = await loadJsTemplate(name);
  }

  chunkCache.set(name, data);
  return data;
}

export async function loadTemplateThumb(name: string): Promise<string> {
  const cached = thumbCache.get(name);
  if (cached) return cached;
  const img = await loadTemplateImage(name);
  thumbCache.set(name, img);
  return img;
}

export async function loadAllTemplateThumbs(): Promise<TemplateThumb[]> {
  const results = await Promise.all(
    TEMPLATE_NAMES.map(async (name) => {
      try {
        const thumb = await loadTemplateThumb(name);
        return { name, thumb };
      } catch {
        return { name, thumb: '' };
      }
    })
  );
  return results.filter((t) => t.thumb);
}

export function preloadTemplates(): void {
  loadTemplateImage('jaib-blue').catch(() => {});
}
