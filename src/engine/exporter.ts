import { BeamMember, CartCalculation } from './types';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function appendBox(
  lines: string[],
  vertexOffset: number,
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
): number {
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const verts: Vec3[] = [
    { x: cx - hx, y: cy - hy, z: cz - hz },
    { x: cx + hx, y: cy - hy, z: cz - hz },
    { x: cx + hx, y: cy + hy, z: cz - hz },
    { x: cx - hx, y: cy + hy, z: cz - hz },
    { x: cx - hx, y: cy - hy, z: cz + hz },
    { x: cx + hx, y: cy - hy, z: cz + hz },
    { x: cx + hx, y: cy + hy, z: cz + hz },
    { x: cx - hx, y: cy + hy, z: cz + hz },
  ];

  for (const v of verts) {
    lines.push(`v ${(v.x / 1000).toFixed(4)} ${(v.y / 1000).toFixed(4)} ${(-v.z / 1000).toFixed(4)}`);
  }

  const faces = [
    [1, 2, 3, 4],
    [5, 8, 7, 6],
    [1, 5, 6, 2],
    [2, 6, 7, 3],
    [3, 7, 8, 4],
    [4, 8, 5, 1],
  ];

  for (const f of faces) {
    lines.push(
      `f ${f[0] + vertexOffset} ${f[1] + vertexOffset} ${f[2] + vertexOffset} ${f[3] + vertexOffset}`,
    );
  }
  return vertexOffset + 8;
}

function appendOrientedBeam(
  lines: string[],
  vertexOffset: number,
  beam: BeamMember,
): number {
  const [x1, y1, z1] = beam.start;
  const [x2, y2, z2] = beam.end;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (len < 1e-3) return vertexOffset;

  // Orthonormal basis along beam axis
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;

  // Pick a non-collinear up vector
  const ref: Vec3 = Math.abs(uy) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  // cross(ref, u)
  let vx = ref.y * uz - ref.z * uy;
  let vy = ref.z * ux - ref.x * uz;
  let vz = ref.x * uy - ref.y * ux;
  const vLen = Math.sqrt(vx * vx + vy * vy + vz * vz);
  vx /= vLen;
  vy /= vLen;
  vz /= vLen;

  // w = cross(u, v)
  const wx = uy * vz - uz * vy;
  const wy = uz * vx - ux * vz;
  const wz = ux * vy - uy * vx;

  const hw = beam.sectionW / 2;
  const hd = beam.sectionD / 2;
  const hl = len / 2;
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const cz = (z1 + z2) / 2;

  const corners: Array<[number, number, number]> = [
    [-hl, -hw, -hd],
    [hl, -hw, -hd],
    [hl, hw, -hd],
    [-hl, hw, -hd],
    [-hl, -hw, hd],
    [hl, -hw, hd],
    [hl, hw, hd],
    [-hl, hw, hd],
  ];

  for (const [lu, lv, lw] of corners) {
    const px = cx + lu * ux + lv * vx + lw * wx;
    const py = cy + lu * uy + lv * vy + lw * wy;
    const pz = cz + lu * uz + lv * vz + lw * wz;
    lines.push(`v ${(px / 1000).toFixed(4)} ${(py / 1000).toFixed(4)} ${(-pz / 1000).toFixed(4)}`);
  }

  const faces = [
    [1, 2, 3, 4],
    [5, 8, 7, 6],
    [1, 5, 6, 2],
    [2, 6, 7, 3],
    [3, 7, 8, 4],
    [4, 8, 5, 1],
  ];
  for (const f of faces) {
    lines.push(
      `f ${f[0] + vertexOffset} ${f[1] + vertexOffset} ${f[2] + vertexOffset} ${f[3] + vertexOffset}`,
    );
  }
  return vertexOffset + 8;
}

export function exportCartToOBJ(calc: CartCalculation): string {
  const { input, geometry, operating } = calc;
  const lines: string[] = [
    '# LED Screen Cart 3D Model (units: meters)',
    `# Screen: ${input.screenWidthMm}x${input.screenHeightMm}x${input.screenDepthMm} mm, ${input.screenMassKg} kg`,
  ];
  let vOffset = 0;

  // Screen
  lines.push('g LED_Screen');
  vOffset = appendBox(
    lines,
    vOffset,
    0,
    input.screenBottomMm + input.screenHeightMm / 2,
    input.screenDepthMm / 2,
    input.screenWidthMm,
    input.screenHeightMm,
    input.screenDepthMm,
  );

  // Frame
  lines.push('g Frame');
  for (const beam of geometry.beams) {
    vOffset = appendOrientedBeam(lines, vOffset, beam);
  }

  // Counterweight cassette & blocks
  lines.push('g Counterweight');
  const trayY = geometry.baseCenterYMm + geometry.profile.sectionD / 2 + 12;
  vOffset = appendBox(
    lines,
    vOffset,
    0,
    trayY,
    geometry.cwZMm,
    geometry.cwCassetteWidthMm,
    24,
    geometry.cwCassetteDepthMm,
  );
  if (operating.cwBlocksCount > 0) {
    const cols = Math.min(8, Math.max(1, operating.cwBlocksCount));
    const blockW = (geometry.cwCassetteWidthMm - 40) / cols;
    const blockH = 190;
    const blockD = geometry.cwCassetteDepthMm - 40;
    for (let i = 0; i < operating.cwBlocksCount; i++) {
      const col = i % cols;
      const layer = Math.floor(i / cols);
      const bx = -((cols - 1) * blockW) / 2 + col * blockW;
      const by = trayY + 12 + blockH / 2 + layer * (blockH + 6);
      vOffset = appendBox(lines, vOffset, bx, by, geometry.cwZMm, blockW - 6, blockH, blockD);
    }
  }

  // Casters & feet
  lines.push('g Casters_And_Feet');
  const wheelPts: Array<[number, number]> = [
    [-geometry.wheelWidthMm / 2, geometry.wheelFrontMm],
    [geometry.wheelWidthMm / 2, geometry.wheelFrontMm],
    [-geometry.wheelWidthMm / 2, geometry.wheelRearMm],
    [geometry.wheelWidthMm / 2, geometry.wheelRearMm],
  ];
  for (const [wx, wz] of wheelPts) {
    vOffset = appendBox(lines, vOffset, wx, input.casterHeightMm / 2, wz, 60, input.casterHeightMm, 120);
  }

  if (input.useLevelingFeet) {
    const footPts: Array<[number, number]> = [
      [-geometry.footWidthMm / 2, geometry.footFrontMm],
      [geometry.footWidthMm / 2, geometry.footFrontMm],
      [-geometry.footWidthMm / 2, geometry.footRearMm],
      [geometry.footWidthMm / 2, geometry.footRearMm],
    ];
    for (const [fx, fz] of footPts) {
      vOffset = appendBox(lines, vOffset, fx, 50, fz, 70, 100, 70);
    }
  }

  return lines.join('\n') + '\n';
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
