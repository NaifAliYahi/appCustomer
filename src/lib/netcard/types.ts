export type LayerType = 'name' | 'code' | 'phone' | 'image';

export interface DesignLayer {
  id: string;
  type: LayerType;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  fontFamily: string;
  fontWeight: string;
  textAlign: CanvasTextAlign;
  rotation: number;
  opacity: number;
  visible: boolean;
  shadowOn: boolean;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  width: number;
  height: number;
  imageSrc: string | null;
}

export interface TemplateThumb {
  name: string;
  thumb: string;
}

export interface NetworkFields {
  name: string;
  code: string;
  phone: string;
}

export interface TemplateStoreEntry {
  layers: DesignLayer[];
  background?: string;
  updatedAt?: number;
}

export interface CustomTemplate {
  id: string;
  label: string;
  base64: string;
  thumb: string;
  createdAt: number;
}

export interface TemplatePreview {
  id: string;
  label: string;
  src: string;
  isCustom?: boolean;
}
