import { buildGeometry, GeometryDims } from './geometry';
import {
  AIR_DENSITY,
  evaluateOperatingStability,
  evaluateRollingStability,
  GRAVITY,
} from './physics';
import { getProfileById } from './profiles';
import { CartCalculation, CartInput } from './types';

function roundUp(val: number, step: number): number {
  return Math.ceil(val / step) * step;
}

function roundDown(val: number, step: number): number {
  return Math.floor(val / step) * step;
}

export function computeAutoDims(input: CartInput): GeometryDims {
  const profile = getProfileById(input.profileId);
  const tanTheta = Math.tan((input.reqRollingTiltDeg * Math.PI) / 180);

  // Estimate initial unballasted CG from screen alone, then refine iteratively
  let yCg0 = input.screenBottomMm + input.screenHeightMm * 0.45;
  let zCg0 = input.screenDepthMm * 0.65;

  // Estimate horizontal wind & push overturning moment for base depth/width sizing
  const q = 0.5 * AIR_DENSITY * input.windSpeedMs * input.windSpeedMs;
  const screenAreaM2 = (input.screenWidthMm * input.screenHeightMm) / 1e6;
  const fWindZ = q * input.dragCoeff * screenAreaM2;
  const yWindM = (input.screenBottomMm + input.screenHeightMm / 2) / 1000;
  const fPushN = input.pushForceKgf * GRAVITY;
  const yPushM = input.pushHeightMm / 1000;
  const mExtFwd = fWindZ * yWindM + fPushN * yPushM;

  const sideAreaM2 = (input.screenDepthMm * input.screenHeightMm) / 1e6 + 0.25;
  const fWindX = q * input.dragCoeff * sideAreaM2;
  const mExtSide = fWindX * yWindM + (input.bidirectionalPush ? fPushN * 0.5 * yPushM : 0);

  let dims: GeometryDims = {
    baseWidthMm: Math.max(1000, input.screenWidthMm),
    wheelFrontMm: 0,
    wheelRearMm: 1400,
    wheelWidthMm: Math.max(1000, input.screenWidthMm),
    footFrontMm: 40,
    footRearMm: 1360,
    footWidthMm: Math.max(800, input.screenWidthMm - 160),
    cwZMm: 1200,
  };

  for (let iter = 0; iter < 5; iter++) {
    // 1. Width: ensure rolling side tilt >= reqRollingTiltDeg AND sensible sideways wind stability
    const minHalfWForRoll = yCg0 * tanTheta + input.casterTrailMm + 30;
    // Target sideways restoring from screen+frame+reasonable ballast >= K_req * mExtSide
    const minHalfWForSideWind =
      mExtSide > 0
        ? Math.min(
            2000,
            ((input.reqSafetyFactor * mExtSide) / (Math.max(input.screenMassKg + 50, 120) * GRAVITY)) *
              1000 +
              120,
          )
        : 0;
    const minWidthFromScreen = Math.max(950, input.screenWidthMm - 80);
    const baseWidthMm = roundUp(
      Math.max(2 * minHalfWForRoll, 2 * minHalfWForSideWind, minWidthFromScreen),
      50,
    );
    const wheelWidthMm = baseWidthMm;
    const footWidthMm = Math.max(600, baseWidthMm - 160);

    // 2. Front support
    let wheelFrontMm: number;
    let footFrontMm: number;
    if (input.baseMode === 'free') {
      const targetWheelFront = zCg0 - input.casterTrailMm - yCg0 * tanTheta - 30;
      wheelFrontMm = roundDown(Math.min(targetWheelFront, 50), 50);
      footFrontMm = wheelFrontMm + 40;
    } else {
      // Glass approach mode: swivel envelope stays >= glassGapMm behind glass (Z=0)
      wheelFrontMm = roundUp(input.casterRadiusMm + input.glassGapMm, 5);
      footFrontMm = wheelFrontMm + 45;
    }

    // 3. Rear support
    const minWheelRearRoll = roundUp(
      zCg0 + input.casterTrailMm + yCg0 * tanTheta + 30,
      50,
    );
    // Scale rear depth for overturning loads so counterweight mass stays practical
    const minWheelRearForLoad =
      mExtFwd > 0
        ? roundUp(
            Math.max(
              1300,
              Math.min(
                2600,
                footFrontMm + 950 + Math.sqrt(mExtFwd * input.reqSafetyFactor) * 14,
              ),
            ),
            50,
          )
        : 1350;

    // Also ensure minimum clearance behind uprights
    const minWheelRearForUprights = input.screenDepthMm + profile.sectionD + 450;
    const wheelRearMm = Math.max(
      minWheelRearRoll,
      minWheelRearForLoad,
      minWheelRearForUprights,
    );
    const footRearMm = wheelRearMm - 40;

    // 4. Optimize cwZMm within safe physical bounds to minimize max(minCwFwd, minCwBwd)
    const parkRearZ = input.useLevelingFeet
      ? footRearMm
      : wheelRearMm - input.casterTrailMm;
    const cwMinZ = Math.max(
      footFrontMm + 320,
      input.screenDepthMm + profile.sectionD + 190,
    );
    const cwMaxZ = Math.max(cwMinZ + 40, parkRearZ - input.cwToleranceMm - 160);

    let bestCwZ = cwMaxZ;
    let bestWorstCw = Infinity;

    const steps = 36;
    for (let s = 0; s <= steps; s++) {
      const candZ = cwMinZ + ((cwMaxZ - cwMinZ) * s) / steps;
      const candDims: GeometryDims = {
        baseWidthMm,
        wheelFrontMm,
        wheelRearMm,
        wheelWidthMm,
        footFrontMm,
        footRearMm,
        footWidthMm,
        cwZMm: candZ,
      };
      const candGeom = buildGeometry(input, candDims);
      const candOp = evaluateOperatingStability(input, candGeom);
      const worstCw = Math.max(candOp.forward.minCwKg, candOp.backward.minCwKg);
      // Prefer slightly further back on ties (<= +0.5 kg) for cleaner layout
      if (worstCw < bestWorstCw - 0.5 || (Math.abs(worstCw - bestWorstCw) <= 0.5 && candZ > bestCwZ)) {
        bestWorstCw = worstCw;
        bestCwZ = candZ;
      }
    }

    bestCwZ = Math.round(bestCwZ / 10) * 10;
    bestCwZ = Math.max(cwMinZ, Math.min(cwMaxZ, bestCwZ));

    dims = {
      baseWidthMm,
      wheelFrontMm,
      wheelRearMm,
      wheelWidthMm,
      footFrontMm,
      footRearMm,
      footWidthMm,
      cwZMm: bestCwZ,
    };

    const geom = buildGeometry(input, dims);
    const rolling = evaluateRollingStability(input, geom);
    yCg0 = rolling.cgMm[1];
    zCg0 = rolling.cgMm[2];
  }

  return dims;
}

export function calculateCart(input: CartInput): CartCalculation {
  const dims: GeometryDims = input.autoSize
    ? computeAutoDims(input)
    : {
        baseWidthMm: input.manualBaseWidthMm,
        wheelFrontMm: input.manualWheelFrontMm,
        wheelRearMm: input.manualWheelRearMm,
        wheelWidthMm: input.manualBaseWidthMm,
        footFrontMm: input.manualFootFrontMm,
        footRearMm: input.manualFootRearMm,
        footWidthMm: input.manualFootWidthMm,
        cwZMm: input.manualCwZMm,
      };

  const geometry = buildGeometry(input, dims);
  const rolling = evaluateRollingStability(input, geometry);
  const operating = evaluateOperatingStability(input, geometry);

  return {
    input,
    geometry,
    rolling,
    operating,
    overallPass: rolling.pass && operating.pass,
  };
}
