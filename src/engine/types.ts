export type BaseMode = 'free' | 'glass';

export type BeamCategory =
  | 'base'
  | 'upright'
  | 'crossbar'
  | 'brace_rear'
  | 'brace_front'
  | 'brace_chevron'
  | 'cassette';

export interface ProfileSpec {
  id: string;
  name: string;
  shortName: string;
  material: 'aluminum' | 'steel';
  sectionW: number; // mm (X or horizontal thickness)
  sectionD: number; // mm (Z or depth thickness)
  linearMassKgPerM: number;
}

export interface CartInput {
  // Screen
  screenWidthMm: number;
  screenHeightMm: number;
  screenDepthMm: number;
  screenMassKg: number;
  screenBottomMm: number;
  cabinetCols: number; // 0 = auto
  cabinetRows: number; // 0 = auto

  // Environment & Loads
  baseMode: BaseMode;
  glassGapMm: number;
  windSpeedMs: number;
  dragCoeff: number;
  pushForceKgf: number;
  pushHeightMm: number;
  bidirectionalPush: boolean;

  // Requirements & Calculation options
  reqSafetyFactor: number;
  reqRollingTiltDeg: number;
  allowableFriction: number;
  includeFrameInStability: boolean;
  conservativeScreenFaceCg: boolean;

  // Construction & Overrides
  autoSize: boolean;
  profileId: string;
  useLevelingFeet: boolean;
  casterRadiusMm: number;
  casterTrailMm: number;
  casterHeightMm: number;
  blockMassKg: number;
  cwToleranceMm: number;

  // Manual geometry overrides (used when autoSize === false)
  manualBaseWidthMm: number;
  manualWheelFrontMm: number;
  manualWheelRearMm: number;
  manualFootFrontMm: number;
  manualFootRearMm: number;
  manualFootWidthMm: number;
  manualCwZMm: number;
  manualCwMassKg: number | null;
}

export interface BeamMember {
  id: string;
  label: string;
  category: BeamCategory;
  start: [number, number, number]; // [x, y, z] in mm
  end: [number, number, number];   // [x, y, z] in mm
  sectionW: number;
  sectionD: number;
  lengthMm: number;
  massKg: number;
}

export interface BomItem {
  name: string;
  qty: number;
  lengthMm?: number;
  totalLengthM?: number;
  massKg: number;
}

export interface ResolvedGeometry {
  profile: ProfileSpec;
  cabinetCols: number;
  cabinetRows: number;
  baseWidthMm: number;
  wheelFrontMm: number;
  wheelRearMm: number;
  wheelWidthMm: number;
  footFrontMm: number;
  footRearMm: number;
  footWidthMm: number;
  cwZMm: number;
  cwCassetteWidthMm: number;
  cwCassetteDepthMm: number;
  cwCassetteHeightMm: number;
  uprightXPositions: number[];
  uprightZMm: number;
  baseCenterYMm: number;
  totalWidthMm: number;
  totalDepthMm: number;
  totalHeightMm: number;
  frontMostMm: number;
  rearMostMm: number;
  beams: BeamMember[];
  frameMassKg: number;
  frameCgMm: [number, number, number];
  totalProfileLengthM: number;
  bomItems: BomItem[];
}

export interface RollingStabilityResult {
  massKg: number;
  cgMm: [number, number, number];
  supportZFrontMm: number;
  supportZRearMm: number;
  supportHalfWidthMm: number;
  leverFwdMm: number;
  leverBwdMm: number;
  leverSideMm: number;
  fwdDeg: number;
  bwdDeg: number;
  sideDeg: number;
  minDeg: number;
  maxPushRollFwdN: number;
  maxPushRollBwdN: number;
  pass: boolean;
  warnings: string[];
}

export interface DirectionTippingDetail {
  overturningMomentNm: number;
  externalMomentNm: number;
  screenMomentNm: number;
  frameMomentNm: number;
  baseRestoringMomentNm: number;
  cwLeverMm: number;
  cwRestoringMomentNm: number;
  totalRestoringMomentNm: number;
  minCwKg: number;
  safetyFactor: number;
  pass: boolean;
}

export interface OperatingStabilityResult {
  windPressurePa: number;
  windForceFrontN: number;
  windForceSideN: number;
  pushForceN: number;
  totalHorizFrontN: number;
  parkFrontZMm: number;
  parkRearZMm: number;
  parkHalfWidthMm: number;
  screenCgZMm: number;
  forward: DirectionTippingDetail;
  backward: DirectionTippingDetail;
  sideways: DirectionTippingDetail;
  staticBackwardWithCwSF: number;
  minCwKg: number;
  cwBlocksCount: number;
  cwActualKg: number;
  minSafetyFactor: number;
  loadedMassKg: number;
  loadedCgMm: [number, number, number];
  pass: boolean;
  sliding: {
    requiredHoldN: number;
    parkedMassKg: number;
    physicalMassKg: number;
    requiredFriction: number;
    pass: boolean;
  };
  reactions: {
    rollingPerWheelKgf: number;
    parkedIdleFrontKgf: number;
    parkedIdleRearKgf: number;
    parkedPeakFrontKgf: number;
    parkedPeakRearKgf: number;
    recommendedCasterKgf: number;
  };
  warnings: string[];
}

export interface CartCalculation {
  input: CartInput;
  geometry: ResolvedGeometry;
  rolling: RollingStabilityResult;
  operating: OperatingStabilityResult;
  overallPass: boolean;
}

export interface CartPreset {
  id: string;
  name: string;
  description: string;
  input: CartInput;
}
