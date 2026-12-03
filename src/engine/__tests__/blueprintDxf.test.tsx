// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BlueprintSheet } from '../../components/BlueprintSheet';
import { calculateCart } from '../autosize';
import { exportBlueprintToDxf } from '../blueprintDxf';
import { CART_PRESETS } from '../presets';
import type { CartInput } from '../types';

function exportSheet(input: CartInput) {
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(<BlueprintSheet calc={calculateCart(input)} />);
  const svg = container.querySelector('svg')!;
  const dxf = exportBlueprintToDxf(svg);
  const lines = dxf.split('\n');
  const entities: { type: string; tags: Map<string, string[]> }[] = [];
  for (let i = lines.indexOf('ENTITIES') + 1; i + 1 < lines.length && lines[i + 1] !== 'ENDSEC'; i += 2) {
    const [code, value] = lines.slice(i, i + 2);
    if (code === '0') {
      entities.push({ type: value, tags: new Map() });
    } else {
      const tags = entities[entities.length - 1].tags;
      tags.set(code, [...(tags.get(code) ?? []), value]);
    }
  }
  return { dxf, entities, mmPerUnit: Number(svg.getAttribute('data-mm-per-unit')) };
}

describe('Blueprint DXF export', () => {
  const inputs = [
    ...CART_PRESETS,
    { id: 'thin-custom-screen', input: { ...CART_PRESETS[3].input, screenDepthMm: 30 } },
  ];

  it.each(inputs)('exports the three screen projections for $id', ({ input }) => {
    const { dxf, entities } = exportSheet(input);
    expect(dxf).toContain('9\n$INSUNITS\n70\n4\n');
    expect(dxf).toMatch(/0\nEOF\n$/);

    const sizes = entities.filter(({ type, tags }) => type === 'LWPOLYLINE' && tags.get('70')?.[0] === '1' && tags.get('90')?.[0] === '4')
      .map(({ tags }) => {
        const xs = tags.get('10')!.map(Number);
        const ys = tags.get('20')!.map(Number);
        return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
      });
    const hasSize = (width: number, height: number) => sizes.some(([w, h]) => Math.abs(w - width) < 1e-6 && Math.abs(h - height) < 1e-6);
    expect(hasSize(input.screenWidthMm, input.screenHeightMm)).toBe(true);
    expect(hasSize(input.screenDepthMm, input.screenHeightMm)).toBe(true);
    expect(hasSize(input.screenWidthMm, input.screenDepthMm)).toBe(true);
    expect(entities.some(({ type }) => type === 'CIRCLE')).toBe(true);
  });

  it('exports translated Cyrillic notes, rotated dimensions and dashed guides', () => {
    const { entities, mmPerUnit, dxf } = exportSheet(CART_PRESETS[2].input);
    const inset = entities.find(({ type, tags }) => type === 'TEXT' && tags.get('1')?.[0].includes('ПОДХОД К СТЕКЛУ (без масштаба)'));
    expect(Number(inset?.tags.get('10')?.[0])).toBeCloseTo((740 + 16) * mmPerUnit);
    expect(Number(inset?.tags.get('20')?.[0])).toBeCloseTo((1080 - 735 - 24) * mmPerUnit);
    expect(inset?.tags.get('7')).toEqual(['Blueprint']);
    const vertical = entities.find(({ type, tags }) => type === 'TEXT' && tags.get('1')?.[0] === '1280');
    expect(vertical?.tags.get('50')).toEqual(['90']);
    expect(vertical?.tags.get('72')).toEqual(['1']);
    expect(entities.some(({ tags }) => tags.get('6')?.[0].startsWith('SKETCH_DASH_'))).toBe(true);
    expect(dxf).toContain('3\narial.ttf\n');
  });
});
