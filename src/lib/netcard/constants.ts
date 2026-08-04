import type { LayerType, DesignLayer } from './types';

export const STORAGE_KEY = 'cs-netcard-layers-v1';
export const CUSTOM_TEMPLATES_LS_KEY = 'mahfazat-jeeb-custom-templates-v1';
export const MAX_CUSTOM_TEMPLATE_BYTES = 8 * 1024 * 1024;

export const DEFAULT_FONT = 'Arial';
export const DEFAULT_FONT_SIZE = 48;
export const DEFAULT_FONT_COLOR = '#CC0000';

export interface TemplatePosition {
  xRatio: number;
  yRatio: number;
}

export interface BuiltinTemplate {
  id: string;
  label: string;
  source: 'png' | 'js';
  featured?: boolean;
  positions?: Partial<Record<'name' | 'code' | 'phone', TemplatePosition>>;
}

/** قوالب محفظة جيب — الأربعة الجديدة أولاً */
export const BUILTIN_TEMPLATES: BuiltinTemplate[] = [
  {
    id: 'jaib-blue',
    label: 'محفظة جيب — أزرق',
    source: 'png',
    featured: true,
    positions: {
      name: { xRatio: 0.58, yRatio: 0.36 },
      code: { xRatio: 0.58, yRatio: 0.46 },
      phone: { xRatio: 0.58, yRatio: 0.56 },
    },
  },
  {
    id: 'jaib-red',
    label: 'محفظة جيب — أحمر',
    source: 'png',
    featured: true,
    positions: {
      name: { xRatio: 0.72, yRatio: 0.2 },
      code: { xRatio: 0.72, yRatio: 0.38 },
      phone: { xRatio: 0.55, yRatio: 0.88 },
    },
  },
  {
    id: 'jaib-dark',
    label: 'محفظة جيب — داكن',
    source: 'png',
    featured: true,
    positions: {
      name: { xRatio: 0.72, yRatio: 0.18 },
      code: { xRatio: 0.72, yRatio: 0.42 },
      phone: { xRatio: 0.55, yRatio: 0.9 },
    },
  },
  {
    id: 'jaib-gold',
    label: 'محفظة جيب — ذهبي',
    source: 'png',
    featured: true,
    positions: {
      name: { xRatio: 0.72, yRatio: 0.18 },
      code: { xRatio: 0.72, yRatio: 0.42 },
      phone: { xRatio: 0.55, yRatio: 0.9 },
    },
  },
  { id: 'template1', label: 'قالب 1', source: 'js' },
  { id: 'template2', label: 'قالب 2', source: 'js' },
  { id: 'template3', label: 'قالب 3', source: 'js' },
  { id: 'template4', label: 'قالب 4', source: 'js' },
  { id: 'template5', label: 'قالب 5', source: 'js' },
  { id: 'template6', label: 'قالب 6', source: 'js' },
  { id: 'template7', label: 'قالب 7', source: 'js' },
  { id: 'template8', label: 'قالب 8', source: 'js' },
  { id: 'template9', label: 'قالب 9', source: 'js' },
];

export const TEMPLATE_NAMES = BUILTIN_TEMPLATES.map((t) => t.id);
export const DEFAULT_TEMPLATE = 'jaib-blue';

export const TEMPLATE_LABELS: Record<string, string> = Object.fromEntries(
  BUILTIN_TEMPLATES.map((t) => [t.id, t.label])
);

export const TYPE_LABELS: Record<LayerType, string> = {
  name: 'اسم الشبكة',
  code: 'رقم الكود',
  phone: 'رقم الهاتف',
  image: 'صورة',
};

export const TYPE_COLORS: Record<LayerType, string> = {
  name: '#CC0000',
  code: '#CC0000',
  phone: '#CC0000',
  image: '#8b5cf6',
};

export const PLACEHOLDERS: Record<Exclude<LayerType, 'image'>, string> = {
  name: '[اسم الشبكة]',
  code: '[رقم الكود]',
  phone: '[رقم الهاتف]',
};

export const FONT_OPTIONS = [
  { value: 'Arial', label: 'Arial (افتراضي)' },
  { value: 'Tahoma', label: 'Tahoma' },
  { value: 'Segoe UI', label: 'Segoe UI' },
  { value: 'Cairo', label: 'كايرو' },
  { value: 'Tajawal', label: 'تجوال' },
  { value: 'Almarai', label: 'المراعي' },
];

export function layerUid(): string {
  return 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function getTemplateMeta(id: string): BuiltinTemplate | undefined {
  return BUILTIN_TEMPLATES.find((t) => t.id === id);
}

export function defaultLayer(
  type: LayerType,
  w: number,
  h: number,
  templateId?: string
): DesignLayer {
  const meta = templateId ? getTemplateMeta(templateId) : undefined;
  const positions: Record<Exclude<LayerType, 'image'>, { x: number; y: number }> = {
    name: { x: w * 0.5, y: h * 0.32 },
    code: { x: w * 0.5, y: h * 0.52 },
    phone: { x: w * 0.5, y: h * 0.72 },
  };

  if (type !== 'image' && meta?.positions?.[type]) {
    positions[type] = {
      x: w * meta.positions[type]!.xRatio,
      y: h * meta.positions[type]!.yRatio,
    };
  }

  const p = type === 'image' ? { x: w * 0.5, y: h * 0.5 } : positions[type];

  return {
    id: layerUid(),
    type,
    x: p.x,
    y: p.y,
    fontSize: DEFAULT_FONT_SIZE,
    color: DEFAULT_FONT_COLOR,
    fontFamily: DEFAULT_FONT,
    fontWeight: 'bold',
    textAlign: 'center',
    rotation: 0,
    opacity: 1,
    visible: true,
    shadowOn: false,
    shadowColor: '#000000',
    shadowBlur: 6,
    shadowOffsetX: 3,
    shadowOffsetY: 3,
    width: 120,
    height: 120,
    imageSrc: null,
  };
}

/** طبقات جاهزة للقوالب الجديدة — اسم + كود + هاتف باللون الأحمر حجم 48 */
export function getDefaultLayersForTemplate(templateId: string, w: number, h: number): DesignLayer[] {
  const meta = getTemplateMeta(templateId);
  if (!meta?.positions) return [];
  return (['name', 'code', 'phone'] as const).map((type) => defaultLayer(type, w, h, templateId));
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'بطاقة';
}
