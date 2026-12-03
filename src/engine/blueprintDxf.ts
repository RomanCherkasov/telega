import { DxfWriter, LWPolylineFlags, TextHorizontalAlignment, Units, point3d } from '@tarikjabiri/dxf';

// Convert the primitives used by BlueprintSheet, not arbitrary SVG artwork.
export function exportBlueprintToDxf(svg: SVGSVGElement): string {
  const mmPerUnit = Number(svg.getAttribute('data-mm-per-unit'));
  const sheetHeight = Number(svg.getAttribute('viewBox')!.split(' ')[3]);
  const dxf = new DxfWriter();
  dxf.setUnits(Units.Millimeters);
  dxf.setVariable('$MEASUREMENT', { 70: 1 });
  for (const layer of ['Geometry', 'Dimensions', 'Annotations']) {
    dxf.addLayer(layer, 7, 'Continuous');
  }
  const textStyle = dxf.tables.addStyle('Blueprint');
  textStyle.fontFileName = 'arial.ttf';
  const lineTypes = new Map<string, string>();

  function visit(element: Element, offsetX: number, offsetY: number, dimension: boolean) {
    const attr = (name: string) => Number(element.getAttribute(name));
    const transform = element.getAttribute('transform');
    const translate = transform?.match(/^translate\(([^)]+)\)$/);
    if (translate) {
      const [x, y = 0] = translate[1].split(/[,\s]+/).map(Number);
      offsetX += x;
      offsetY += y;
    }
    dimension ||= element.getAttribute('class') === 'dim-line';

    // CAD model space has an upward Y axis; the SVG sheet has a downward Y axis.
    const point = (x: number, y: number) => point3d(
      (x + offsetX) * mmPerUnit,
      (sheetHeight - y - offsetY) * mmPerUnit,
    );
    const layerName = dimension ? 'Dimensions' : element.localName === 'text' ? 'Annotations' : 'Geometry';
    const dash = element.getAttribute('stroke-dasharray');
    if (dash && !lineTypes.has(dash)) {
      const name = `SKETCH_DASH_${lineTypes.size + 1}`;
      const lengths = dash.split(/[,\s]+/).map((length, i) => Number(length) * mmPerUnit * (i % 2 ? -1 : 1));
      dxf.addLType(name, 'Sketch dashes', lengths);
      lineTypes.set(dash, name);
    }
    const options = { layerName, lineType: dash ? lineTypes.get(dash) : undefined };
    const closed = { ...options, flags: LWPolylineFlags.Closed };

    switch (element.localName) {
      case 'svg':
      case 'g':
        for (const child of element.children) visit(child, offsetX, offsetY, dimension);
        break;
      case 'line': {
        const start = point(attr('x1'), attr('y1'));
        const end = point(attr('x2'), attr('y2'));
        const width = attr('stroke-width');
        // Thick SVG lines represent beam widths, rather than pen widths.
        if (width > 2) {
          dxf.addLWPolyline([{ point: start }, { point: end }], { ...options, constantWidth: width * mmPerUnit });
        } else {
          dxf.addLine(start, end, options);
        }
        break;
      }
      case 'rect': {
        // The sheet background and label masks are not CAD geometry.
        const stroke = element.getAttribute('stroke');
        if (element.getAttribute('fill') === '#ffffff' && (!stroke || stroke === 'none')) break;
        const x = attr('x');
        const y = attr('y');
        // Use the screen depth even when its SVG footprint is enlarged for legibility.
        const right = x + attr(element.hasAttribute('data-dxf-width') ? 'data-dxf-width' : 'width');
        const bottom = y + attr(element.hasAttribute('data-dxf-height') ? 'data-dxf-height' : 'height');
        dxf.addLWPolyline([
          { point: point(x, y) }, { point: point(right, y) },
          { point: point(right, bottom) }, { point: point(x, bottom) },
        ], closed);
        break;
      }
      case 'circle':
        dxf.addCircle(point(attr('cx'), attr('cy')), attr('r') * mmPerUnit, options);
        break;
      case 'polygon': {
        const coords = element.getAttribute('points')!.trim().split(/[,\s]+/).map(Number);
        const vertices = [];
        for (let i = 0; i < coords.length; i += 2) vertices.push({ point: point(coords[i], coords[i + 1]) });
        dxf.addLWPolyline(vertices, closed);
        break;
      }
      case 'text': {
        const value = element.textContent?.trim().replace(/\s+/g, ' ');
        if (!value) break;
        const position = point(attr('x'), attr('y'));
        const anchor = element.getAttribute('text-anchor');
        const alignment = anchor === 'middle' ? TextHorizontalAlignment.Center :
          anchor === 'end' ? TextHorizontalAlignment.Right : undefined;
        const rotation = transform?.match(/^rotate\(([^,\s)]+)/);
        // SVG specifies em size; DXF specifies the height of capital letters.
        const text = dxf.addText(position, attr('font-size') * mmPerUnit * 0.73, value, {
          ...options,
          rotation: rotation ? -Number(rotation[1]) : undefined,
          horizontalAlignment: alignment,
          secondAlignmentPoint: alignment === undefined ? undefined : position,
        });
        text.textStyle = textStyle.name;
        break;
      }
    }
  }

  visit(svg, 0, 0, false);
  return dxf.stringify() + '\n';
}
