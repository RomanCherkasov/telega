import { describe, expect, it } from 'vitest';
import { calculateCart } from '../autosize';
import { exportCartToOBJ } from '../exporter';
import { CART_PRESETS } from '../presets';
import { CartInput } from '../types';

describe('LED Cart Engineering Engine', () => {
  it('reproduces PDF reference sheet 2 numbers accurately', () => {
    const pdfPreset = CART_PRESETS.find((p) => p.id === 'pdf-reference-1960x1280')!;
    const calc = calculateCart(pdfPreset.input);

    expect(calc.operating.pushForceN).toBeCloseTo(490.5, 1);
    expect(calc.operating.forward.overturningMomentNm).toBeCloseTo(723.7, 0);
    expect(calc.operating.minCwKg).toBeCloseTo(106.9, 0);
    expect(calc.operating.cwBlocksCount).toBe(8);
    expect(calc.operating.cwActualKg).toBe(120);
    expect(calc.operating.forward.cwLeverMm).toBeCloseTo(1035, 1);
    expect(calc.operating.forward.cwRestoringMomentNm).toBeCloseTo(1218.4, 0);
    expect(calc.operating.forward.safetyFactor).toBeCloseTo(1.68, 2);
    expect(calc.operating.sliding.requiredHoldN).toBeCloseTo(735.75, 0);
    expect(calc.operating.sliding.requiredFriction).toBeCloseTo(0.455, 2);
    expect(calc.operating.pass).toBe(true);
  });

  it('auto-sizes free base under 15 m/s wind to pass BOTH unballasted rolling and ballasted operation', () => {
    const outdoorPreset = CART_PRESETS.find((p) => p.id === 'outdoor-3000x2000')!;
    const calc = calculateCart(outdoorPreset.input);

    expect(calc.rolling.pass).toBe(true);
    expect(calc.rolling.minDeg).toBeGreaterThanOrEqual(outdoorPreset.input.reqRollingTiltDeg);

    expect(calc.operating.pass).toBe(true);
    expect(calc.operating.forward.safetyFactor).toBeGreaterThanOrEqual(1.5);
    expect(calc.operating.backward.safetyFactor).toBeGreaterThanOrEqual(1.5);
    expect(calc.operating.sideways.safetyFactor).toBeGreaterThanOrEqual(1.5);
    expect(calc.overallPass).toBe(true);
  });

  it('extends front outriggers forward (Z < 0) when heavy tall screen needs unballasted forward rolling stability', () => {
    const baseInput = CART_PRESETS[1].input;
    const heavyScreen: CartInput = {
      ...baseInput,
      screenWidthMm: 2500,
      screenHeightMm: 2000,
      screenMassKg: 240,
      screenBottomMm: 1400,
      windSpeedMs: 12,
      profileId: 'alu-40x40',
      autoSize: true,
      baseMode: 'free',
    };
    const calc = calculateCart(heavyScreen);

    expect(calc.geometry.wheelFrontMm).toBeLessThan(0);
    expect(calc.rolling.pass).toBe(true);
    expect(calc.rolling.fwdDeg).toBeGreaterThanOrEqual(10);
    expect(calc.operating.pass).toBe(true);
  });

  it('auto-sizes tall narrow screen to achieve lateral rolling angle >= 10 deg', () => {
    const baseInput = CART_PRESETS[1].input;
    const tallNarrow: CartInput = {
      ...baseInput,
      screenWidthMm: 1000,
      screenHeightMm: 2500,
      screenMassKg: 70,
      screenBottomMm: 1200,
      windSpeedMs: 10,
      autoSize: true,
      baseMode: 'free',
    };
    const calc = calculateCart(tallNarrow);

    expect(calc.geometry.baseWidthMm).toBeGreaterThan(1000);
    expect(calc.rolling.sideDeg).toBeGreaterThanOrEqual(10);
    expect(calc.rolling.pass).toBe(true);
    expect(calc.operating.pass).toBe(true);
  });

  it('respects glass-approach front clearance and flags rolling deficit for heavy screen', () => {
    const baseInput = CART_PRESETS[1].input;
    const glassInput: CartInput = {
      ...baseInput,
      screenWidthMm: 2500,
      screenHeightMm: 2000,
      screenMassKg: 240,
      screenBottomMm: 1400,
      profileId: 'alu-40x40',
      baseMode: 'glass',
      glassGapMm: 30,
      casterRadiusMm: 125,
      autoSize: true,
    };
    const calc = calculateCart(glassInput);

    expect(calc.geometry.wheelFrontMm).toBeGreaterThanOrEqual(125 + 30);
    expect(calc.operating.pass).toBe(true);
    expect(calc.rolling.pass).toBe(false);
    expect(calc.rolling.fwdDeg).toBeLessThan(10);
  });

  it('exports valid Wavefront OBJ mesh', () => {
    const outdoorPreset = CART_PRESETS[0];
    const calc = calculateCart(outdoorPreset.input);
    const obj = exportCartToOBJ(calc);

    expect(obj).toContain('g LED_Screen');
    expect(obj).toContain('g Frame');
    expect(obj).toContain('g Counterweight');
    expect(obj).toContain('v ');
    expect(obj).toContain('f ');
  });
});
