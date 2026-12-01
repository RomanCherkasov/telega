import {
  CartInput,
  DirectionTippingDetail,
  OperatingStabilityResult,
  ResolvedGeometry,
  RollingStabilityResult,
} from './types';

export const GRAVITY = 9.81;
export const AIR_DENSITY = 1.225;

export function evaluateRollingStability(
  input: CartInput,
  geometry: ResolvedGeometry,
): RollingStabilityResult {
  const mScreen = input.screenMassKg;
  const screenCgY = input.screenBottomMm + input.screenHeightMm / 2;
  const screenCgZ = input.screenDepthMm / 2;

  const mFrame = geometry.frameMassKg;
  const [fx, fy, fz] = geometry.frameCgMm;

  const totalMass = mScreen + mFrame;
  const cgX = (mFrame * fx) / totalMass;
  const cgY = (mScreen * screenCgY + mFrame * fy) / totalMass;
  const cgZ = (mScreen * screenCgZ + mFrame * fz) / totalMass;

  // Effective rolling polygon shrunk by caster trail (worst-case swivel orientation)
  const supportZFrontMm = geometry.wheelFrontMm + input.casterTrailMm;
  const supportZRearMm = geometry.wheelRearMm - input.casterTrailMm;
  const supportHalfWidthMm = Math.max(50, geometry.wheelWidthMm / 2 - input.casterTrailMm);

  const leverFwdMm = cgZ - supportZFrontMm;
  const leverBwdMm = supportZRearMm - cgZ;
  const leverSideMm = supportHalfWidthMm - Math.abs(cgX);

  const fwdDeg = (Math.atan2(leverFwdMm, cgY) * 180) / Math.PI;
  const bwdDeg = (Math.atan2(leverBwdMm, cgY) * 180) / Math.PI;
  const sideDeg = (Math.atan2(leverSideMm, cgY) * 180) / Math.PI;
  const minDeg = Math.min(fwdDeg, bwdDeg, sideDeg);

  // Max horizontal push at pushHeightMm before lifting wheels while rolling
  const pushH = Math.max(0.2, input.pushHeightMm / 1000);
  const maxPushRollFwdN = Math.max(0, (totalMass * GRAVITY * (leverFwdMm / 1000)) / pushH);
  const maxPushRollBwdN = Math.max(0, (totalMass * GRAVITY * (leverBwdMm / 1000)) / pushH);

  const warnings: string[] = [];
  if (leverFwdMm <= 0) {
    warnings.push(
      'Без противовеса ЦТ экрана с рамой выходит вперёд передней линии колёс — тележка падает вперёд при перекатывании!',
    );
  } else if (fwdDeg < input.reqRollingTiltDeg) {
    warnings.push(
      `Запас устойчивости при перекатывании вперёд (${fwdDeg.toFixed(1)}°) ниже требуемого (${input.reqRollingTiltDeg}°).`,
    );
  }
  if (leverBwdMm <= 0 || bwdDeg < input.reqRollingTiltDeg) {
    warnings.push(
      `Запас устойчивости при перекатывании назад (${bwdDeg.toFixed(1)}°) ниже требуемого (${input.reqRollingTiltDeg}°).`,
    );
  }
  if (sideDeg < input.reqRollingTiltDeg) {
    warnings.push(
      `Поперечный угол устойчивости при перекатывании (${sideDeg.toFixed(1)}°) ниже требуемого (${input.reqRollingTiltDeg}°).`,
    );
  }

  const pass =
    leverFwdMm > 0 &&
    leverBwdMm > 0 &&
    leverSideMm > 0 &&
    minDeg >= input.reqRollingTiltDeg;

  return {
    massKg: totalMass,
    cgMm: [cgX, cgY, cgZ],
    supportZFrontMm,
    supportZRearMm,
    supportHalfWidthMm,
    leverFwdMm,
    leverBwdMm,
    leverSideMm,
    fwdDeg,
    bwdDeg,
    sideDeg,
    minDeg,
    maxPushRollFwdN,
    maxPushRollBwdN,
    pass,
    warnings,
  };
}

function computeForwardDetail(
  extMomentNm: number,
  screenWeightN: number,
  screenCgZMm: number,
  frameWeightN: number,
  frameCgZMm: number,
  parkFrontZMm: number,
  cwZMm: number,
  cwTolMm: number,
  reqSF: number,
  actualCwKg: number,
): DirectionTippingDetail {
  const screenMomentNm = screenWeightN * ((screenCgZMm - parkFrontZMm) / 1000);
  const frameMomentNm = frameWeightN * ((frameCgZMm - parkFrontZMm) / 1000);

  const overturningMomentNm =
    extMomentNm + Math.max(0, -screenMomentNm) + Math.max(0, -frameMomentNm);
  const baseRestoringMomentNm =
    Math.max(0, screenMomentNm) + Math.max(0, frameMomentNm);

  const cwLeverMm = cwZMm - cwTolMm - parkFrontZMm;
  const cwLeverM = cwLeverMm / 1000;

  let minCwKg = 0;
  if (overturningMomentNm > 0) {
    const neededFromCw = Math.max(0, reqSF * overturningMomentNm - baseRestoringMomentNm);
    minCwKg = cwLeverM > 0.02 ? neededFromCw / (GRAVITY * cwLeverM) : Infinity;
  }

  const cwRestoringMomentNm =
    cwLeverM > 0 ? actualCwKg * GRAVITY * cwLeverM : 0;
  const totalRestoringMomentNm = baseRestoringMomentNm + cwRestoringMomentNm;
  const safetyFactor =
    overturningMomentNm > 1e-6 ? totalRestoringMomentNm / overturningMomentNm : 99;

  return {
    overturningMomentNm,
    externalMomentNm: extMomentNm,
    screenMomentNm,
    frameMomentNm,
    baseRestoringMomentNm,
    cwLeverMm,
    cwRestoringMomentNm,
    totalRestoringMomentNm,
    minCwKg,
    safetyFactor,
    pass: cwLeverM > 0 && safetyFactor >= reqSF,
  };
}

function computeBackwardDetail(
  extMomentNm: number,
  screenWeightN: number,
  screenCgZMm: number,
  frameWeightN: number,
  frameCgZMm: number,
  parkRearZMm: number,
  cwZMm: number,
  cwTolMm: number,
  reqSF: number,
  actualCwKg: number,
): DirectionTippingDetail {
  const screenMomentNm = screenWeightN * ((parkRearZMm - screenCgZMm) / 1000);
  const frameMomentNm = frameWeightN * ((parkRearZMm - frameCgZMm) / 1000);

  const overturningMomentNm =
    extMomentNm + Math.max(0, -screenMomentNm) + Math.max(0, -frameMomentNm);
  const baseRestoringMomentNm =
    Math.max(0, screenMomentNm) + Math.max(0, frameMomentNm);

  const cwLeverMm = parkRearZMm - (cwZMm + cwTolMm);
  const cwLeverM = cwLeverMm / 1000;

  let minCwKg = 0;
  let cwRestoringMomentNm = 0;
  let effectiveOverturning = overturningMomentNm;
  let effectiveRestoringBase = baseRestoringMomentNm;

  if (cwLeverM >= 0) {
    if (overturningMomentNm > 0) {
      const neededFromCw = Math.max(0, reqSF * overturningMomentNm - baseRestoringMomentNm);
      minCwKg = cwLeverM > 0.02 ? neededFromCw / (GRAVITY * cwLeverM) : neededFromCw > 0 ? Infinity : 0;
    }
    cwRestoringMomentNm = actualCwKg * GRAVITY * cwLeverM;
  } else {
    // Counterweight center lies behind rear support line -> destabilizes backward
    const cwDestabilizing = actualCwKg * GRAVITY * Math.abs(cwLeverM);
    effectiveOverturning += cwDestabilizing;
    minCwKg = overturningMomentNm > 0 || cwLeverM < 0 ? Infinity : 0;
  }

  const totalRestoringMomentNm = effectiveRestoringBase + cwRestoringMomentNm;
  const safetyFactor =
    effectiveOverturning > 1e-6 ? totalRestoringMomentNm / effectiveOverturning : 99;

  return {
    overturningMomentNm: effectiveOverturning,
    externalMomentNm: extMomentNm,
    screenMomentNm,
    frameMomentNm,
    baseRestoringMomentNm,
    cwLeverMm,
    cwRestoringMomentNm,
    totalRestoringMomentNm,
    minCwKg,
    safetyFactor,
    pass: safetyFactor >= reqSF && (overturningMomentNm === 0 || cwLeverM >= 0),
  };
}

function computeSidewaysDetail(
  extMomentNm: number,
  screenWeightN: number,
  frameWeightN: number,
  parkHalfWidthMm: number,
  reqSF: number,
  actualCwKg: number,
): DirectionTippingDetail {
  const halfWM = parkHalfWidthMm / 1000;
  const screenMomentNm = screenWeightN * halfWM;
  const frameMomentNm = frameWeightN * halfWM;
  const baseRestoringMomentNm = screenMomentNm + frameMomentNm;
  const overturningMomentNm = extMomentNm;

  let minCwKg = 0;
  if (overturningMomentNm > 0) {
    const needed = Math.max(0, reqSF * overturningMomentNm - baseRestoringMomentNm);
    minCwKg = halfWM > 0.05 ? needed / (GRAVITY * halfWM) : Infinity;
  }

  const cwRestoringMomentNm = actualCwKg * GRAVITY * halfWM;
  const totalRestoringMomentNm = baseRestoringMomentNm + cwRestoringMomentNm;
  const safetyFactor =
    overturningMomentNm > 1e-6 ? totalRestoringMomentNm / overturningMomentNm : 99;

  return {
    overturningMomentNm,
    externalMomentNm: extMomentNm,
    screenMomentNm,
    frameMomentNm,
    baseRestoringMomentNm,
    cwLeverMm: parkHalfWidthMm,
    cwRestoringMomentNm,
    totalRestoringMomentNm,
    minCwKg,
    safetyFactor,
    pass: safetyFactor >= reqSF,
  };
}

export function evaluateOperatingStability(
  input: CartInput,
  geometry: ResolvedGeometry,
): OperatingStabilityResult {
  const windPressurePa = 0.5 * AIR_DENSITY * input.windSpeedMs * input.windSpeedMs;
  const screenAreaM2 = (input.screenWidthMm * input.screenHeightMm) / 1e6;
  const windForceFrontN = windPressurePa * input.dragCoeff * screenAreaM2;

  // Side wind area: screen side + ~0.25 m² projected frame uprights/braces
  const sideScreenAreaM2 = (input.screenDepthMm * input.screenHeightMm) / 1e6;
  const sideFrameAreaM2 =
    (geometry.uprightXPositions.length > 0 ? 1 : 0) *
    ((geometry.profile.sectionD * (input.screenBottomMm + input.screenHeightMm - 200)) / 1e6 + 0.18);
  const windForceSideN = windPressurePa * input.dragCoeff * (sideScreenAreaM2 + sideFrameAreaM2);

  const pushForceN = input.pushForceKgf * GRAVITY;
  const totalHorizFrontN = windForceFrontN + pushForceN;

  const yWindM = (input.screenBottomMm + input.screenHeightMm / 2) / 1000;
  const yWindSideM = (input.screenBottomMm * 0.65 + input.screenHeightMm * 0.5) / 1000;
  const yPushM = input.pushHeightMm / 1000;

  const extFwdNm = windForceFrontN * yWindM + pushForceN * yPushM;
  const extBwdNm = windForceFrontN * yWindM + (input.bidirectionalPush ? pushForceN * yPushM : 0);
  const extSideNm = windForceSideN * yWindSideM + (input.bidirectionalPush ? pushForceN * 0.5 * yPushM : 0);

  const parkFrontZMm = input.useLevelingFeet
    ? geometry.footFrontMm
    : geometry.wheelFrontMm + input.casterTrailMm;
  const parkRearZMm = input.useLevelingFeet
    ? geometry.footRearMm
    : geometry.wheelRearMm - input.casterTrailMm;
  const parkHalfWidthMm = input.useLevelingFeet
    ? geometry.footWidthMm / 2
    : Math.max(50, geometry.wheelWidthMm / 2 - input.casterTrailMm);

  const screenCgZMm = input.conservativeScreenFaceCg ? 0 : input.screenDepthMm / 2;
  const screenWeightN = input.screenMassKg * GRAVITY;
  const frameEffMass = input.includeFrameInStability ? geometry.frameMassKg : 0;
  const frameWeightN = frameEffMass * GRAVITY;
  const frameCgZMm = geometry.frameCgMm[2];

  // First pass with 0 kg to determine minimum required counterweight
  const fwdMin = computeForwardDetail(
    extFwdNm,
    screenWeightN,
    screenCgZMm,
    frameWeightN,
    frameCgZMm,
    parkFrontZMm,
    geometry.cwZMm,
    input.cwToleranceMm,
    input.reqSafetyFactor,
    0,
  );
  const bwdMin = computeBackwardDetail(
    extBwdNm,
    screenWeightN,
    screenCgZMm,
    frameWeightN,
    frameCgZMm,
    parkRearZMm,
    geometry.cwZMm,
    input.cwToleranceMm,
    input.reqSafetyFactor,
    0,
  );
  const sideMin = computeSidewaysDetail(
    extSideNm,
    screenWeightN,
    frameWeightN,
    parkHalfWidthMm,
    input.reqSafetyFactor,
    0,
  );

  const minCwKg = Math.max(fwdMin.minCwKg, bwdMin.minCwKg, sideMin.minCwKg);
  const finiteMinCw = Number.isFinite(minCwKg) ? minCwKg : 0;
  const cwBlocksCount =
    input.manualCwMassKg !== null
      ? Math.round(input.manualCwMassKg / input.blockMassKg)
      : Math.ceil(finiteMinCw / input.blockMassKg);
  const cwActualKg =
    input.manualCwMassKg !== null
      ? input.manualCwMassKg
      : cwBlocksCount * input.blockMassKg;

  // Evaluate with actual counterweight
  const forward = computeForwardDetail(
    extFwdNm,
    screenWeightN,
    screenCgZMm,
    frameWeightN,
    frameCgZMm,
    parkFrontZMm,
    geometry.cwZMm,
    input.cwToleranceMm,
    input.reqSafetyFactor,
    cwActualKg,
  );
  const backward = computeBackwardDetail(
    extBwdNm,
    screenWeightN,
    screenCgZMm,
    frameWeightN,
    frameCgZMm,
    parkRearZMm,
    geometry.cwZMm,
    input.cwToleranceMm,
    input.reqSafetyFactor,
    cwActualKg,
  );
  const sideways = computeSidewaysDetail(
    extSideNm,
    screenWeightN,
    frameWeightN,
    parkHalfWidthMm,
    input.reqSafetyFactor,
    cwActualKg,
  );

  // Static backward safety factor with CW loaded (zero wind/push)
  const staticBwd = computeBackwardDetail(
    0,
    screenWeightN,
    screenCgZMm,
    frameWeightN,
    frameCgZMm,
    parkRearZMm,
    geometry.cwZMm,
    input.cwToleranceMm,
    input.reqSafetyFactor,
    cwActualKg,
  );

  // Loaded physical CG
  const screenRealCgY = input.screenBottomMm + input.screenHeightMm / 2;
  const screenRealCgZ = input.screenDepthMm / 2;
  const cwCgY = geometry.baseCenterYMm + geometry.profile.sectionD / 2 + 125;
  const loadedMassKg = input.screenMassKg + geometry.frameMassKg + cwActualKg;
  const loadedCgMm: [number, number, number] = [
    (geometry.frameMassKg * geometry.frameCgMm[0]) / loadedMassKg,
    (input.screenMassKg * screenRealCgY +
      geometry.frameMassKg * geometry.frameCgMm[1] +
      cwActualKg * cwCgY) /
      loadedMassKg,
    (input.screenMassKg * screenRealCgZ +
      geometry.frameMassKg * geometry.frameCgMm[2] +
      cwActualKg * geometry.cwZMm) /
      loadedMassKg,
  ];

  // Sliding check
  const requiredHoldN = totalHorizFrontN * input.reqSafetyFactor;
  const parkedMassKg = input.screenMassKg + frameEffMass + cwActualKg;
  const requiredFriction =
    parkedMassKg > 0 ? requiredHoldN / (parkedMassKg * GRAVITY) : 0;
  const slidingPass = requiredFriction <= input.allowableFriction;

  // Support reactions (axle equilibrium)
  const rollingMass = input.screenMassKg + geometry.frameMassKg;
  const rollingPerWheelKgf = rollingMass / 3; // 3-wheel worst-case floor unevenness

  const spanParkedMm = Math.max(100, parkRearZMm - parkFrontZMm);
  const idleRearRatio = Math.min(1, Math.max(0, (loadedCgMm[2] - parkFrontZMm) / spanParkedMm));
  const idleFrontRatio = 1 - idleRearRatio;
  const parkedIdleFrontKgf = (loadedMassKg * idleFrontRatio) / 2;
  const parkedIdleRearKgf = (loadedMassKg * idleRearRatio) / 2;

  const deltaReactN = extFwdNm / (spanParkedMm / 1000);
  const parkedPeakFrontKgf = Math.max(0, parkedIdleFrontKgf + deltaReactN / GRAVITY / 2);
  const parkedPeakRearKgf = Math.max(0, parkedIdleRearKgf + deltaReactN / GRAVITY / 2);

  // Blickle caster load recommendation (dynamic rolling / 3-point + safety 1.3)
  const recommendedCasterKgf = Math.ceil((rollingMass / 3) * 1.3 / 5) * 5;

  const minSafetyFactor = Math.min(
    forward.safetyFactor,
    backward.safetyFactor,
    sideways.safetyFactor,
  );

  const warnings: string[] = [];
  if (!Number.isFinite(minCwKg)) {
    warnings.push(
      'Невозможно обеспечить устойчивость при текущем расположении опор и противовеса (отрицательное или нулевое плечо).',
    );
  }
  if (!forward.pass) {
    warnings.push(
      `Запас устойчивости вперёд (${forward.safetyFactor.toFixed(2)}) меньше требуемого (${input.reqSafetyFactor.toFixed(2)}).`,
    );
  }
  if (!backward.pass) {
    warnings.push(
      `Запас устойчивости назад при ветре/толчке (${backward.safetyFactor.toFixed(2)}) меньше требуемого (${input.reqSafetyFactor.toFixed(2)}).`,
    );
  }
  if (!sideways.pass) {
    warnings.push(
      `Боковой запас устойчивости (${sideways.safetyFactor.toFixed(2)}) меньше требуемого (${input.reqSafetyFactor.toFixed(2)}).`,
    );
  }
  if (!slidingPass) {
    warnings.push(
      `Для удержания от сдвига только за счёт трения нужен μ ≥ ${requiredFriction.toFixed(2)} (выше допуска ${input.allowableFriction.toFixed(2)}). Рекомендуется механический фиксатор или резиновые пяты.`,
    );
  }

  const pass =
    Number.isFinite(minCwKg) && forward.pass && backward.pass && sideways.pass;

  return {
    windPressurePa,
    windForceFrontN,
    windForceSideN,
    pushForceN,
    totalHorizFrontN,
    parkFrontZMm,
    parkRearZMm,
    parkHalfWidthMm,
    screenCgZMm,
    forward,
    backward,
    sideways,
    staticBackwardWithCwSF: staticBwd.safetyFactor,
    minCwKg,
    cwBlocksCount,
    cwActualKg,
    minSafetyFactor,
    loadedMassKg,
    loadedCgMm,
    pass,
    sliding: {
      requiredHoldN,
      parkedMassKg,
      physicalMassKg: loadedMassKg,
      requiredFriction,
      pass: slidingPass,
    },
    reactions: {
      rollingPerWheelKgf,
      parkedIdleFrontKgf,
      parkedIdleRearKgf,
      parkedPeakFrontKgf,
      parkedPeakRearKgf,
      recommendedCasterKgf,
    },
    warnings,
  };
}
