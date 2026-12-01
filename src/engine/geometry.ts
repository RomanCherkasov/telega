import { getProfileById } from './profiles';
import { BeamMember, BomItem, CartInput, ResolvedGeometry } from './types';

export interface GeometryDims {
  baseWidthMm: number;
  wheelFrontMm: number;
  wheelRearMm: number;
  wheelWidthMm: number;
  footFrontMm: number;
  footRearMm: number;
  footWidthMm: number;
  cwZMm: number;
}

function autoCabinetGrid(widthMm: number, heightMm: number): { cols: number; rows: number } {
  const cols = Math.max(1, Math.min(12, Math.round(widthMm / 640)));
  const rows = Math.max(1, Math.min(10, Math.round(heightMm / 640)));
  return { cols, rows };
}

function makeBeam(
  id: string,
  label: string,
  category: BeamMember['category'],
  start: [number, number, number],
  end: [number, number, number],
  sectionW: number,
  sectionD: number,
  linearMassKgPerM: number,
): BeamMember {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const dz = end[2] - start[2];
  const lengthMm = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const massKg = (lengthMm / 1000) * linearMassKgPerM;
  return {
    id,
    label,
    category,
    start,
    end,
    sectionW,
    sectionD,
    lengthMm,
    massKg,
  };
}

export function buildGeometry(input: CartInput, dims: GeometryDims): ResolvedGeometry {
  const profile = getProfileById(input.profileId);
  const sw = profile.sectionW;
  const sd = profile.sectionD;
  const lm = profile.linearMassKgPerM;

  const autoGrid = autoCabinetGrid(input.screenWidthMm, input.screenHeightMm);
  const cabinetCols = input.cabinetCols > 0 ? input.cabinetCols : autoGrid.cols;
  const cabinetRows = input.cabinetRows > 0 ? input.cabinetRows : autoGrid.rows;

  const halfW = dims.baseWidthMm / 2;
  const baseCenterYMm = input.casterHeightMm + sd / 2;
  const uprightZMm = input.screenDepthMm + sd / 2;

  const zRailFront = Math.min(dims.wheelFrontMm, dims.footFrontMm) - 30;
  const zRailRear = Math.max(dims.wheelRearMm, dims.footRearMm) + 30;

  // Upright X positions
  const maxSpan = Math.max(400, Math.min(halfW - sw / 2, input.screenWidthMm / 2 - sw));
  let uprightXPositions: number[];
  if (input.screenWidthMm <= 2500) {
    uprightXPositions = [-maxSpan, maxSpan];
  } else if (input.screenWidthMm <= 4500) {
    uprightXPositions = [-maxSpan, 0, maxSpan];
  } else {
    uprightXPositions = [-maxSpan, -maxSpan / 3, maxSpan / 3, maxSpan];
  }
  const outerUprightX = uprightXPositions[uprightXPositions.length - 1];

  const beams: BeamMember[] = [];

  // 1. Base side rails
  beams.push(
    makeBeam(
      'base-left',
      'Продольная балка основания (левая)',
      'base',
      [-halfW, baseCenterYMm, zRailFront],
      [-halfW, baseCenterYMm, zRailRear],
      sw,
      sd,
      lm,
    ),
    makeBeam(
      'base-right',
      'Продольная балка основания (правая)',
      'base',
      [halfW, baseCenterYMm, zRailFront],
      [halfW, baseCenterYMm, zRailRear],
      sw,
      sd,
      lm,
    ),
  );

  // 2. Base crossbeams
  const crossZList: Array<{ id: string; label: string; z: number }> = [
    { id: 'base-cross-front', label: 'Передняя поперечина основания', z: zRailFront + sw / 2 },
    { id: 'base-cross-rear', label: 'Задняя поперечина основания', z: zRailRear - sw / 2 },
  ];

  if (uprightZMm > zRailFront + 120 && uprightZMm < zRailRear - 120) {
    crossZList.push({
      id: 'base-cross-upright',
      label: 'Поперечина под стойки',
      z: uprightZMm,
    });
  }

  const cwCassetteWidthMm = Math.min(1000, Math.max(420, dims.baseWidthMm - 240));
  const cwCassetteDepthMm = 300;
  const cwCassetteHeightMm = 250;

  const cwFrontBeamZ = Math.max(zRailFront + 120, dims.cwZMm - cwCassetteDepthMm / 2);
  const cwRearBeamZ = Math.min(zRailRear - 120, dims.cwZMm + cwCassetteDepthMm / 2);

  if (Math.abs(cwFrontBeamZ - uprightZMm) > 90 && cwFrontBeamZ > zRailFront + 90) {
    crossZList.push({
      id: 'base-cross-cw-front',
      label: 'Поперечина кассеты противовеса (перед.)',
      z: cwFrontBeamZ,
    });
  }
  if (cwRearBeamZ < zRailRear - 90 && Math.abs(cwRearBeamZ - cwFrontBeamZ) > 90) {
    crossZList.push({
      id: 'base-cross-cw-rear',
      label: 'Поперечина кассеты противовеса (задн.)',
      z: cwRearBeamZ,
    });
  }

  for (const cz of crossZList) {
    beams.push(
      makeBeam(
        cz.id,
        cz.label,
        'base',
        [-halfW + sw / 2, baseCenterYMm, cz.z],
        [halfW - sw / 2, baseCenterYMm, cz.z],
        sw,
        sd,
        lm,
      ),
    );
  }

  // 3. Vertical uprights
  const uprightTopY = input.screenBottomMm + input.screenHeightMm - 80;
  uprightXPositions.forEach((ux, idx) => {
    beams.push(
      makeBeam(
        `upright-${idx}`,
        `Вертикальная стойка №${idx + 1}`,
        'upright',
        [ux, baseCenterYMm + sd / 2, uprightZMm],
        [ux, uprightTopY, uprightZMm],
        sw,
        sd,
        lm,
      ),
    );
  });

  // 4. Rear screen mounting crossbars + load crossbar at screenBottomMm
  const crossbarSpanHalf = Math.max(outerUprightX + sw / 2, input.screenWidthMm / 2 - 60);
  const botCrossY = Math.max(baseCenterYMm + 180, input.screenBottomMm);
  const mountLowY = input.screenBottomMm + Math.min(180, input.screenHeightMm * 0.16);
  const mountHighY = input.screenBottomMm + input.screenHeightMm - Math.min(180, input.screenHeightMm * 0.16);

  beams.push(
    makeBeam(
      'crossbar-load',
      'Силовая поперечина на отметке низа экрана',
      'crossbar',
      [-outerUprightX, botCrossY, uprightZMm],
      [outerUprightX, botCrossY, uprightZMm],
      sw,
      sd,
      lm,
    ),
    makeBeam(
      'crossbar-mount-low',
      'Нижняя монтажная поперечина экрана',
      'crossbar',
      [-crossbarSpanHalf, mountLowY, uprightZMm],
      [crossbarSpanHalf, mountLowY, uprightZMm],
      sw,
      sd,
      lm,
    ),
    makeBeam(
      'crossbar-mount-high',
      'Верхняя монтажная поперечина экрана',
      'crossbar',
      [-crossbarSpanHalf, mountHighY, uprightZMm],
      [crossbarSpanHalf, mountHighY, uprightZMm],
      sw,
      sd,
      lm,
    ),
  );

  // 5. Front-plane chevron / V-braces (visible in front view)
  if (botCrossY > baseCenterYMm + 240) {
    beams.push(
      makeBeam(
        'brace-chevron-left',
        'Фронтальный раскос (левый)',
        'brace_chevron',
        [-outerUprightX, baseCenterYMm + sd / 2, uprightZMm],
        [0, botCrossY, uprightZMm],
        sw,
        sd,
        lm,
      ),
      makeBeam(
        'brace-chevron-right',
        'Фронтальный раскос (правый)',
        'brace_chevron',
        [outerUprightX, baseCenterYMm + sd / 2, uprightZMm],
        [0, botCrossY, uprightZMm],
        sw,
        sd,
        lm,
      ),
    );
  }

  // 6. Rear diagonal braces (uprights -> rear base)
  const rearBraceTopY = Math.max(baseCenterYMm + 350, botCrossY);
  beams.push(
    makeBeam(
      'brace-rear-left',
      'Задний силовой раскос (левый)',
      'brace_rear',
      [-outerUprightX, rearBraceTopY, uprightZMm],
      [-halfW, baseCenterYMm + sd / 2, zRailRear - 40],
      sw,
      sd,
      lm,
    ),
    makeBeam(
      'brace-rear-right',
      'Задний силовой раскос (правый)',
      'brace_rear',
      [outerUprightX, rearBraceTopY, uprightZMm],
      [halfW, baseCenterYMm + sd / 2, zRailRear - 40],
      sw,
      sd,
      lm,
    ),
  );

  // 7. Front diagonal braces (only when front outriggers extend significantly ahead of uprights)
  if (zRailFront < uprightZMm - 220) {
    const frontBraceTopY = Math.min(botCrossY, baseCenterYMm + 480);
    if (frontBraceTopY > baseCenterYMm + 180) {
      beams.push(
        makeBeam(
          'brace-front-left',
          'Передний раскос аутригера (левый)',
          'brace_front',
          [-outerUprightX, frontBraceTopY, uprightZMm],
          [-halfW, baseCenterYMm + sd / 2, zRailFront + 40],
          sw,
          sd,
          lm,
        ),
        makeBeam(
          'brace-front-right',
          'Передний раскос аутригера (правый)',
          'brace_front',
          [outerUprightX, frontBraceTopY, uprightZMm],
          [halfW, baseCenterYMm + sd / 2, zRailFront + 40],
          sw,
          sd,
          lm,
        ),
      );
    }
  }

  // Aggregate frame mass and CG
  let sumM = 0;
  let sumMX = 0;
  let sumMY = 0;
  let sumMZ = 0;
  let totalProfileLengthM = 0;

  for (const b of beams) {
    totalProfileLengthM += b.lengthMm / 1000;
    const cx = (b.start[0] + b.end[0]) / 2;
    const cy = (b.start[1] + b.end[1]) / 2;
    const cz = (b.start[2] + b.end[2]) / 2;
    sumM += b.massKg;
    sumMX += b.massKg * cx;
    sumMY += b.massKg * cy;
    sumMZ += b.massKg * cz;
  }

  // Add realistic hardware masses (4 casters, 4 leveling feet, empty steel counterweight tray)
  const casterMassEach = 3.5;
  const footMassEach = input.useLevelingFeet ? 1.2 : 0;
  const cassetteTrayMass = 12.0;

  const hwPositions: Array<{ m: number; x: number; y: number; z: number }> = [
    { m: casterMassEach, x: -dims.wheelWidthMm / 2, y: input.casterHeightMm / 2, z: dims.wheelFrontMm },
    { m: casterMassEach, x: dims.wheelWidthMm / 2, y: input.casterHeightMm / 2, z: dims.wheelFrontMm },
    { m: casterMassEach, x: -dims.wheelWidthMm / 2, y: input.casterHeightMm / 2, z: dims.wheelRearMm },
    { m: casterMassEach, x: dims.wheelWidthMm / 2, y: input.casterHeightMm / 2, z: dims.wheelRearMm },
    { m: cassetteTrayMass, x: 0, y: baseCenterYMm + sd / 2 + 40, z: dims.cwZMm },
  ];

  if (input.useLevelingFeet) {
    hwPositions.push(
      { m: footMassEach, x: -dims.footWidthMm / 2, y: 80, z: dims.footFrontMm },
      { m: footMassEach, x: dims.footWidthMm / 2, y: 80, z: dims.footFrontMm },
      { m: footMassEach, x: -dims.footWidthMm / 2, y: 80, z: dims.footRearMm },
      { m: footMassEach, x: dims.footWidthMm / 2, y: 80, z: dims.footRearMm },
    );
  }

  for (const hw of hwPositions) {
    sumM += hw.m;
    sumMX += hw.m * hw.x;
    sumMY += hw.m * hw.y;
    sumMZ += hw.m * hw.z;
  }

  const frameMassKg = sumM;
  const frameCgMm: [number, number, number] = [
    sumMX / sumM,
    sumMY / sumM,
    sumMZ / sumM,
  ];

  // Overall bounding box including swivel caster radius
  const halfWheelSpan = dims.wheelWidthMm / 2 + input.casterRadiusMm;
  const halfScreenW = input.screenWidthMm / 2;
  const totalWidthMm = Math.round(2 * Math.max(halfWheelSpan, halfScreenW));

  const frontMostMm = Math.min(0, dims.wheelFrontMm - input.casterRadiusMm, zRailFront);
  const rearMostMm = Math.max(
    input.screenDepthMm + sd,
    dims.wheelRearMm + input.casterRadiusMm,
    zRailRear,
  );
  const totalDepthMm = Math.round(rearMostMm - frontMostMm);
  const totalHeightMm = Math.round(input.screenBottomMm + input.screenHeightMm);

  // BOM aggregation
  const bomItems: BomItem[] = [
    {
      name: profile.name,
      qty: beams.length,
      totalLengthM: totalProfileLengthM,
      massKg: beams.reduce((acc, b) => acc + b.massKg, 0),
    },
    {
      name: `Поворотное колесо с двойным тормозом (R пов. ${input.casterRadiusMm} мм)`,
      qty: 4,
      massKg: casterMassEach * 4,
    },
  ];
  if (input.useLevelingFeet) {
    bomItems.push({
      name: 'Винтовая опора с нескользящей пятой',
      qty: 4,
      massKg: footMassEach * 4,
    });
  }
  bomItems.push({
    name: `Стальная кассета противовеса ${cwCassetteWidthMm}×${cwCassetteDepthMm} мм`,
    qty: 1,
    massKg: cassetteTrayMass,
  });

  return {
    profile,
    cabinetCols,
    cabinetRows,
    baseWidthMm: dims.baseWidthMm,
    wheelFrontMm: dims.wheelFrontMm,
    wheelRearMm: dims.wheelRearMm,
    wheelWidthMm: dims.wheelWidthMm,
    footFrontMm: dims.footFrontMm,
    footRearMm: dims.footRearMm,
    footWidthMm: dims.footWidthMm,
    cwZMm: dims.cwZMm,
    cwCassetteWidthMm,
    cwCassetteDepthMm,
    cwCassetteHeightMm,
    uprightXPositions,
    uprightZMm,
    baseCenterYMm,
    totalWidthMm,
    totalDepthMm,
    totalHeightMm,
    frontMostMm,
    rearMostMm,
    beams,
    frameMassKg,
    frameCgMm,
    totalProfileLengthM,
    bomItems,
  };
}
