import { describe, it, expect } from 'vitest';
import { defaultLayer, sanitizeFilename, TEMPLATE_NAMES, getDefaultLayersForTemplate } from './constants';

describe('netcard constants', () => {
  it('has 13 templates (4 jaib + 9 legacy)', () => {
    expect(TEMPLATE_NAMES).toHaveLength(13);
    expect(TEMPLATE_NAMES[0]).toBe('jaib-blue');
  });

  it('creates default text layer with size 48 and red color', () => {
    const l = defaultLayer('code', 1000, 800);
    expect(l.type).toBe('code');
    expect(l.fontSize).toBe(48);
    expect(l.color).toBe('#CC0000');
    expect(l.textAlign).toBe('center');
  });

  it('seeds jaib template layers', () => {
    const layers = getDefaultLayersForTemplate('jaib-red', 1200, 800);
    expect(layers).toHaveLength(3);
    expect(layers.every((l) => l.fontSize === 48 && l.color === '#CC0000')).toBe(true);
  });

  it('sanitizes export filename', () => {
    expect(sanitizeFilename('شبكة/تجريب')).toBe('شبكة_تجريب');
    expect(sanitizeFilename('')).toBe('بطاقة');
  });
});
