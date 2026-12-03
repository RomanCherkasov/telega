import React from 'react';
import { CartCalculation } from '../engine/types';

interface BlueprintSheetProps {
  calc: CartCalculation;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

function DimH({
  x1,
  x2,
  y,
  label,
  refY1,
  refY2,
  above = true,
}: {
  x1: number;
  x2: number;
  y: number;
  label: string;
  refY1?: number;
  refY2?: number;
  above?: boolean;
}) {
  const left = Math.min(x1, x2);
  const right = Math.max(x1, x2);
  const mid = (left + right) / 2;
  const textY = above ? y - 6 : y + 14;

  return (
    <g className="dim-line" stroke="#475569" strokeWidth="0.9" fill="none">
      {refY1 !== undefined && <line x1={x1} y1={refY1} x2={x1} y2={y + (above ? -4 : 4)} strokeOpacity="0.55" />}
      {refY2 !== undefined && <line x1={x2} y1={refY2} x2={x2} y2={y + (above ? -4 : 4)} strokeOpacity="0.55" />}
      <line x1={left} y1={y} x2={right} y2={y} />
      <polygon points={`${left},${y} ${left + 6},${y - 2.5} ${left + 6},${y + 2.5}`} fill="#475569" stroke="none" />
      <polygon points={`${right},${y} ${right - 6},${y - 2.5} ${right - 6},${y + 2.5}`} fill="#475569" stroke="none" />
      <rect x={mid - label.length * 3.5 - 4} y={textY - 10} width={label.length * 7 + 8} height={13} fill="#ffffff" stroke="none" fillOpacity="0.88" />
      <text
        x={mid}
        y={textY}
        textAnchor="middle"
        fill="#1e293b"
        stroke="none"
        fontSize="11"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      >
        {label}
      </text>
    </g>
  );
}

function DimV({
  x,
  y1,
  y2,
  label,
  refX1,
  refX2,
}: {
  x: number;
  y1: number;
  y2: number;
  label: string;
  refX1?: number;
  refX2?: number;
}) {
  const top = Math.min(y1, y2);
  const bot = Math.max(y1, y2);
  const mid = (top + bot) / 2;

  return (
    <g className="dim-line" stroke="#475569" strokeWidth="0.9" fill="none">
      {refX1 !== undefined && <line x1={refX1} y1={y1} x2={x - 4} y2={y1} strokeOpacity="0.55" />}
      {refX2 !== undefined && <line x1={refX2} y1={y2} x2={x - 4} y2={y2} strokeOpacity="0.55" />}
      <line x1={x} y1={top} x2={x} y2={bot} />
      <polygon points={`${x},${top} ${x - 2.5},${top + 6} ${x + 2.5},${top + 6}`} fill="#475569" stroke="none" />
      <polygon points={`${x},${bot} ${x - 2.5},${bot - 6} ${x + 2.5},${bot - 6}`} fill="#475569" stroke="none" />
      <text
        x={x - 5}
        y={mid}
        textAnchor="middle"
        fill="#1e293b"
        stroke="none"
        fontSize="11"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        transform={`rotate(-90 ${x - 5} ${mid})`}
      >
        {label}
      </text>
    </g>
  );
}

function Callout({ cx, cy, num, tx, ty }: { cx: number; cy: number; num: string; tx?: number; ty?: number }) {
  const lx = tx ?? cx;
  const ly = ty ?? cy;
  return (
    <g>
      {(tx !== undefined || ty !== undefined) && (
        <line x1={cx} y1={cy} x2={lx} y2={ly} stroke="#0284c7" strokeWidth="1" />
      )}
      <circle cx={lx} cy={ly} r="10" fill="#ffffff" stroke="#0284c7" strokeWidth="1.2" />
      <text
        x={lx}
        y={ly + 3.5}
        textAnchor="middle"
        fill="#0369a1"
        fontSize="11"
        fontWeight="700"
        fontFamily="system-ui, sans-serif"
      >
        {num}
      </text>
    </g>
  );
}

export const BlueprintSheet: React.FC<BlueprintSheetProps> = ({ calc, svgRef }) => {
  const { input, geometry, rolling, operating } = calc;

  // Compute unified scale across Front, Left, and Top views
  const maxFrontW = Math.max(geometry.totalWidthMm, 1000);
  const maxLeftD = Math.max(geometry.totalDepthMm, 1000);
  const maxTotalH = Math.max(geometry.totalHeightMm, 1400);

  const sW = 470 / maxFrontW;
  const sD = 320 / maxLeftD;
  const sV = 640 / (maxTotalH + maxLeftD);
  const s = Math.min(sW, sD, sV, 0.22);

  // Pick nominal architectural scale label (e.g. 1:25, 1:30, 1:40, 1:50)
  const rawDenom = 1 / (s * 0.25); // approximate A3 print ratio
  const scaleChoices = [15, 20, 25, 30, 40, 50, 75, 100];
  const nominalScale =
    scaleChoices.find((sc) => sc >= rawDenom * 0.85) ?? 50;

  // Front View anchor
  const frontCenterX = 390;
  const frontFloorY = 145 + maxTotalH * s + 10;

  const fx = (x: number) => frontCenterX + x * s;
  const fy = (y: number) => frontFloorY - y * s;

  // Top View anchor (X-aligned with Front View!)
  const topBottomLimit = 980;
  const topZeroY = topBottomLimit + Math.min(0, geometry.frontMostMm) * s;
  const tz = (z: number) => topZeroY - z * s;
  const topTitleY = tz(geometry.rearMostMm) - 34;

  // Left View anchor (Y-aligned with Front View!)
  const leftRightLimit = 1070;
  const leftZeroX = leftRightLimit + Math.min(0, geometry.frontMostMm) * s;
  const lx = (z: number) => leftZeroX - z * s;
  const ly = (y: number) => frontFloorY - y * s;

  const swPx = Math.max(3, geometry.profile.sectionW * s);
  const sdPx = Math.max(3, geometry.profile.sectionD * s);

  // Cabinet dividers
  const cabCols = geometry.cabinetCols;
  const cabRows = geometry.cabinetRows;
  const cabW = input.screenWidthMm / cabCols;
  const cabH = input.screenHeightMm / cabRows;

  // Main horizontal load text
  const loadSummaryText =
    operating.windForceFrontN > 0 && operating.pushForceN > 0
      ? `${operating.totalHorizFrontN.toFixed(0)} Н (ветер + толчок)`
      : operating.windForceFrontN > 0
        ? `${operating.windForceFrontN.toFixed(0)} Н (ветер ${input.windSpeedMs} м/с)`
        : `${operating.pushForceN.toFixed(1)} Н / ${input.pushForceKgf} кгс`;

  const loadArrowY =
    operating.windForceFrontN >= operating.pushForceN && operating.windForceFrontN > 0
      ? input.screenBottomMm + input.screenHeightMm / 2
      : input.pushHeightMm;

  const wheelRadiusPx = Math.max(6, (input.casterHeightMm * 0.4) * s);
  const swivelRadiusPx = Math.max(8, input.casterRadiusMm * s);

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1600 1080"
      data-mm-per-unit={1 / s}
      className="w-full h-auto bg-white select-none"
    >
      {/* Background & Outer border */}
      <rect x="0" y="0" width="1600" height="1080" fill="#ffffff" />
      <rect x="24" y="20" width="1552" height="1040" fill="none" stroke="#cbd5e1" strokeWidth="1" />

      {/* Header */}
      <text x="48" y="60" fontSize="24" fontWeight="700" fill="#0f172a" fontFamily="system-ui, -apple-system, sans-serif">
        Тележка для светодиодного экрана ({input.screenWidthMm}×{input.screenHeightMm} мм, {input.screenMassKg} кг)
      </text>
      <text x="1552" y="48" textAnchor="end" fontSize="13" fontWeight="600" fill="#475569" fontFamily="system-ui, sans-serif">
        ЭСКИЗНЫЙ ЧЕРТЁЖ
      </text>
      <text x="1552" y="68" textAnchor="end" fontSize="12" fill="#64748b" fontFamily="ui-monospace, monospace">
        А3 / М 1:{nominalScale} · Режим: {input.baseMode === 'free' ? 'Свободная база' : 'Подход к стеклу'}
      </text>
      <line x1="48" y1="80" x2="1552" y2="80" stroke="#94a3b8" strokeWidth="1.2" />

      {/* ==================== 1. ВИД СПЕРЕДИ ==================== */}
      <text x="48" y="108" fontSize="13" fontWeight="700" fill="#1e293b" fontFamily="system-ui, sans-serif">
        ВИД СПЕРЕДИ
      </text>

      {/* Floor line */}
      <line
        x1={fx(-geometry.totalWidthMm / 2) - 40}
        y1={frontFloorY}
        x2={fx(geometry.totalWidthMm / 2) + 55}
        y2={frontFloorY}
        stroke="#475569"
        strokeWidth="1.2"
      />
      <text
        x={fx(geometry.totalWidthMm / 2) + 60}
        y={frontFloorY + 4}
        fontSize="10"
        fill="#64748b"
        fontFamily="ui-monospace, monospace"
      >
        ПОЛ 0
      </text>

      {/* Front wheels & feet */}
      {[-geometry.wheelWidthMm / 2, geometry.wheelWidthMm / 2].map((wx, i) => (
        <g key={`fw-${i}`}>
          <rect
            x={fx(wx) - 8}
            y={frontFloorY - input.casterHeightMm * s}
            width={16}
            height={input.casterHeightMm * s}
            fill="#e2e8f0"
            stroke="#334155"
            strokeWidth="1"
          />
          <circle
            cx={fx(wx)}
            cy={frontFloorY - wheelRadiusPx}
            r={wheelRadiusPx}
            fill="#475569"
            stroke="#1e293b"
            strokeWidth="1"
          />
        </g>
      ))}
      {input.useLevelingFeet &&
        [-geometry.footWidthMm / 2, geometry.footWidthMm / 2].map((ftx, i) => (
          <g key={`ff-${i}`}>
            <line
              x1={fx(ftx)}
              y1={fy(geometry.baseCenterYMm)}
              x2={fx(ftx)}
              y2={frontFloorY - 4}
              stroke="#334155"
              strokeWidth="2"
            />
            <rect
              x={fx(ftx) - 8}
              y={frontFloorY - 5}
              width={16}
              height={5}
              fill="#1e293b"
            />
          </g>
        ))}

      {/* Base horizontal beam (front view) */}
      <rect
        x={fx(-geometry.baseWidthMm / 2) - swPx / 2}
        y={fy(geometry.baseCenterYMm) - sdPx / 2}
        width={geometry.baseWidthMm * s + swPx}
        height={sdPx}
        fill="#e2e8f0"
        stroke="#1e293b"
        strokeWidth="1.1"
      />

      {/* Uprights + Chevron braces (front view) */}
      {geometry.beams
        .filter((b) => b.category === 'upright' || b.category === 'brace_chevron' || b.category === 'crossbar')
        .map((b) => (
          <line
            key={b.id}
            x1={fx(b.start[0])}
            y1={fy(b.start[1])}
            x2={fx(b.end[0])}
            y2={fy(b.end[1])}
            stroke="#334155"
            strokeWidth={Math.max(2.2, swPx)}
            strokeLinecap="butt"
          />
        ))}

      {/* LED Screen (front view) */}
      <rect
        x={fx(-input.screenWidthMm / 2)}
        y={fy(input.screenBottomMm + input.screenHeightMm)}
        width={input.screenWidthMm * s}
        height={input.screenHeightMm * s}
        fill="#f8fafc"
        stroke="#0f172a"
        strokeWidth="1.6"
      />
      {/* Cabinet grid */}
      {Array.from({ length: cabCols - 1 }).map((_, idx) => {
        const cx = -input.screenWidthMm / 2 + (idx + 1) * cabW;
        return (
          <line
            key={`vc-${idx}`}
            x1={fx(cx)}
            y1={fy(input.screenBottomMm)}
            x2={fx(cx)}
            y2={fy(input.screenBottomMm + input.screenHeightMm)}
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
        );
      })}
      {Array.from({ length: cabRows - 1 }).map((_, idx) => {
        const cy = input.screenBottomMm + (idx + 1) * cabH;
        return (
          <line
            key={`hr-${idx}`}
            x1={fx(-input.screenWidthMm / 2)}
            y1={fy(cy)}
            x2={fx(input.screenWidthMm / 2)}
            y2={fy(cy)}
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
        );
      })}

      {/* Dimensions on Front View */}
      <DimH
        x1={fx(-input.screenWidthMm / 2)}
        x2={fx(input.screenWidthMm / 2)}
        y={fy(input.screenBottomMm + input.screenHeightMm) - 18}
        refY1={fy(input.screenBottomMm + input.screenHeightMm)}
        refY2={fy(input.screenBottomMm + input.screenHeightMm)}
        label={`${input.screenWidthMm}`}
      />
      <DimV
        x={fx(-Math.max(input.screenWidthMm / 2, geometry.totalWidthMm / 2)) - 22}
        y1={fy(input.screenBottomMm)}
        y2={fy(input.screenBottomMm + input.screenHeightMm)}
        refX1={fx(-input.screenWidthMm / 2)}
        refX2={fx(-input.screenWidthMm / 2)}
        label={`${input.screenHeightMm}`}
      />
      <DimV
        x={fx(-Math.max(input.screenWidthMm / 2, geometry.totalWidthMm / 2)) - 22}
        y1={frontFloorY}
        y2={fy(input.screenBottomMm)}
        refX1={fx(-geometry.baseWidthMm / 2)}
        refX2={fx(-input.screenWidthMm / 2)}
        label={`${input.screenBottomMm}`}
      />
      <DimV
        x={fx(-Math.max(input.screenWidthMm / 2, geometry.totalWidthMm / 2)) - 48}
        y1={frontFloorY}
        y2={fy(input.screenBottomMm + input.screenHeightMm)}
        refX1={fx(-geometry.baseWidthMm / 2)}
        refX2={fx(-input.screenWidthMm / 2)}
        label={`${geometry.totalHeightMm}`}
      />

      <Callout
        cx={fx(input.screenWidthMm / 2)}
        cy={fy(input.screenBottomMm + input.screenHeightMm * 0.78)}
        tx={fx(input.screenWidthMm / 2) + 34}
        ty={fy(input.screenBottomMm + input.screenHeightMm * 0.85)}
        num="1"
      />

      {/* ==================== 2. ВИД СЛЕВА ==================== */}
      <text x={lx(geometry.rearMostMm) - 20} y="108" fontSize="13" fontWeight="700" fill="#1e293b" fontFamily="system-ui, sans-serif">
        ВИД СЛЕВА
      </text>

      {/* Floor line */}
      <line
        x1={lx(geometry.rearMostMm) - 35}
        y1={frontFloorY}
        x2={lx(geometry.frontMostMm) + 35}
        y2={frontFloorY}
        stroke="#475569"
        strokeWidth="1.2"
      />

      {/* Glass plane indicator in glass mode */}
      {input.baseMode === 'glass' && (
        <g>
          <line
            x1={lx(-input.glassGapMm)}
            y1={fy(input.screenBottomMm + input.screenHeightMm) - 10}
            x2={lx(-input.glassGapMm)}
            y2={frontFloorY + 12}
            stroke="#0284c7"
            strokeWidth="1.2"
            strokeDasharray="6 4"
          />
          <text
            x={lx(-input.glassGapMm) + 5}
            y={fy(input.screenBottomMm + input.screenHeightMm * 0.5)}
            fontSize="10"
            fill="#0284c7"
            fontFamily="system-ui, sans-serif"
          >
            Стекло
          </text>
        </g>
      )}

      {/* Side base rail */}
      {(() => {
        const rail = geometry.beams.find((b) => b.id === 'base-left');
        if (!rail) return null;
        const xMin = Math.min(lx(rail.start[2]), lx(rail.end[2]));
        const xMax = Math.max(lx(rail.start[2]), lx(rail.end[2]));
        return (
          <rect
            x={xMin}
            y={ly(geometry.baseCenterYMm) - sdPx / 2}
            width={xMax - xMin}
            height={sdPx}
            fill="#e2e8f0"
            stroke="#1e293b"
            strokeWidth="1.1"
          />
        );
      })()}

      {/* Side uprights and diagonal braces */}
      {geometry.beams
        .filter((b) => b.id === 'upright-0' || b.id === 'brace-rear-left' || b.id === 'brace-front-left')
        .map((b) => (
          <line
            key={`side-${b.id}`}
            x1={lx(b.start[2])}
            y1={ly(b.start[1])}
            x2={lx(b.end[2])}
            y2={ly(b.end[1])}
            stroke="#334155"
            strokeWidth={Math.max(2.5, sdPx)}
          />
        ))}

      {/* Side Screen */}
      <rect
        x={lx(input.screenDepthMm)}
        y={ly(input.screenBottomMm + input.screenHeightMm)}
        width={Math.max(4, input.screenDepthMm * s)}
        data-dxf-width={input.screenDepthMm * s}
        height={input.screenHeightMm * s}
        fill="#f1f5f9"
        stroke="#0f172a"
        strokeWidth="1.5"
      />

      {/* Side Counterweight cassette & blocks */}
      <rect
        x={lx(geometry.cwZMm + geometry.cwCassetteDepthMm / 2)}
        y={ly(geometry.baseCenterYMm + geometry.profile.sectionD / 2 + 210)}
        width={geometry.cwCassetteDepthMm * s}
        height={210 * s}
        fill="#94a3b8"
        fillOpacity="0.55"
        stroke="#1e293b"
        strokeWidth="1.2"
      />
      <rect
        x={lx(geometry.cwZMm) - 24}
        y={ly(geometry.baseCenterYMm + geometry.profile.sectionD / 2 + 105) - 8}
        width={48}
        height={14}
        rx={2}
        fill="#ffffff"
        fillOpacity="0.88"
      />
      <text
        x={lx(geometry.cwZMm)}
        y={ly(geometry.baseCenterYMm + geometry.profile.sectionD / 2 + 105) + 3}
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="#0f172a"
        fontFamily="ui-monospace, monospace"
      >
        {operating.cwActualKg} кг
      </text>

      {/* Side wheels & feet */}
      {[geometry.wheelFrontMm, geometry.wheelRearMm].map((wz, i) => (
        <g key={`sw-${i}`}>
          <circle
            cx={lx(wz)}
            cy={frontFloorY - wheelRadiusPx}
            r={wheelRadiusPx}
            fill="#475569"
            stroke="#1e293b"
            strokeWidth="1"
          />
          <circle
            cx={lx(wz)}
            cy={frontFloorY - wheelRadiusPx}
            r={swivelRadiusPx}
            fill="none"
            stroke="#94a3b8"
            strokeDasharray="3 2"
            strokeWidth="0.8"
          />
        </g>
      ))}
      {input.useLevelingFeet &&
        [geometry.footFrontMm, geometry.footRearMm].map((fz, i) => (
          <g key={`sf-${i}`}>
            <line
              x1={lx(fz)}
              y1={ly(geometry.baseCenterYMm)}
              x2={lx(fz)}
              y2={frontFloorY - 4}
              stroke="#334155"
              strokeWidth="2"
            />
            <rect x={lx(fz) - 7} y={frontFloorY - 5} width={14} height={5} fill="#1e293b" />
          </g>
        ))}

      {/* Red load arrow */}
      {operating.totalHorizFrontN > 0 && (
        <g>
          <line
            x1={lx(input.screenDepthMm + 820)}
            y1={ly(loadArrowY)}
            x2={lx(input.screenDepthMm + geometry.profile.sectionD + 16)}
            y2={ly(loadArrowY)}
            stroke="#dc2626"
            strokeWidth="2"
          />
          <polygon
            points={`${lx(input.screenDepthMm + geometry.profile.sectionD + 8)},${ly(loadArrowY)} ${lx(input.screenDepthMm + geometry.profile.sectionD + 20)},${ly(loadArrowY) - 4} ${lx(input.screenDepthMm + geometry.profile.sectionD + 20)},${ly(loadArrowY) + 4}`}
            fill="#dc2626"
          />
          <rect
            x={lx(input.screenDepthMm + 160) - loadSummaryText.length * 6.5 - 6}
            y={ly(loadArrowY) - 21}
            width={loadSummaryText.length * 6.5 + 8}
            height={14}
            fill="#ffffff"
            fillOpacity="0.9"
          />
          <text
            x={lx(input.screenDepthMm + 160)}
            y={ly(loadArrowY) - 10}
            textAnchor="end"
            fontSize="11"
            fontWeight="700"
            fill="#dc2626"
            fontFamily="system-ui, sans-serif"
          >
            {loadSummaryText}
          </text>
        </g>
      )}

      {/* Dimensions on Left View */}
      <DimH
        x1={lx(input.screenDepthMm)}
        x2={lx(0)}
        y={ly(input.screenBottomMm + input.screenHeightMm) - 18}
        refY1={ly(input.screenBottomMm + input.screenHeightMm)}
        refY2={ly(input.screenBottomMm + input.screenHeightMm)}
        label={`${input.screenDepthMm}`}
      />
      <DimH
        x1={lx(geometry.rearMostMm)}
        x2={lx(geometry.frontMostMm)}
        y={frontFloorY + 26}
        refY1={frontFloorY}
        refY2={frontFloorY}
        above={false}
        label={`${geometry.totalDepthMm}`}
      />
      <DimV
        x={lx(geometry.rearMostMm) - 22}
        y1={frontFloorY}
        y2={ly(loadArrowY)}
        refX1={lx(geometry.rearMostMm)}
        refX2={lx(input.screenDepthMm)}
        label={`${Math.round(loadArrowY)}`}
      />

      <Callout cx={lx(input.screenDepthMm + 220)} cy={ly(loadArrowY)} tx={lx(input.screenDepthMm + 300)} ty={ly(loadArrowY) - 42} num="2" />
      <Callout cx={lx(geometry.cwZMm)} cy={ly(geometry.baseCenterYMm + 130)} tx={lx(geometry.cwZMm) - 42} ty={ly(geometry.baseCenterYMm + 270)} num="3" />
      <Callout cx={lx(geometry.wheelFrontMm)} cy={frontFloorY - 12} tx={lx(geometry.wheelFrontMm) + 32} ty={frontFloorY - 58} num="4" />

      {/* ==================== 3. ВИД СВЕРХУ (под видом спереди) ==================== */}
      <text x="48" y={topTitleY} fontSize="13" fontWeight="700" fill="#1e293b" fontFamily="system-ui, sans-serif">
        ВИД СВЕРХУ
      </text>

      {/* Glass reference line */}
      {input.baseMode === 'glass' && (
        <g>
          <line
            x1={fx(-geometry.totalWidthMm / 2) - 25}
            y1={tz(-input.glassGapMm)}
            x2={fx(geometry.totalWidthMm / 2) + 25}
            y2={tz(-input.glassGapMm)}
            stroke="#0284c7"
            strokeWidth="1.2"
            strokeDasharray="6 4"
          />
          <text x={fx(-geometry.totalWidthMm / 2) - 20} y={tz(-input.glassGapMm) + 14} fontSize="10" fill="#0284c7">
            Стекло (зазор {input.glassGapMm} мм)
          </text>
        </g>
      )}

      {/* Top view beams */}
      {geometry.beams
        .filter((b) => b.category === 'base')
        .map((b) => (
          <line
            key={`top-${b.id}`}
            x1={fx(b.start[0])}
            y1={tz(b.start[2])}
            x2={fx(b.end[0])}
            y2={tz(b.end[2])}
            stroke="#334155"
            strokeWidth={Math.max(3, swPx)}
          />
        ))}

      {/* Screen footprint */}
      <rect
        x={fx(-input.screenWidthMm / 2)}
        y={tz(input.screenDepthMm)}
        width={input.screenWidthMm * s}
        height={Math.max(4, input.screenDepthMm * s)}
        data-dxf-height={input.screenDepthMm * s}
        fill="#cbd5e1"
        fillOpacity="0.65"
        stroke="#0f172a"
        strokeWidth="1.4"
      />

      {/* Counterweight cassette (top view) */}
      <rect
        x={fx(-geometry.cwCassetteWidthMm / 2)}
        y={tz(geometry.cwZMm + geometry.cwCassetteDepthMm / 2)}
        width={geometry.cwCassetteWidthMm * s}
        height={geometry.cwCassetteDepthMm * s}
        fill="#94a3b8"
        fillOpacity="0.45"
        stroke="#1e293b"
        strokeWidth="1.2"
      />
      <circle cx={fx(0)} cy={tz(geometry.cwZMm)} r="5" fill="none" stroke="#1e293b" strokeWidth="1" />
      <line x1={fx(0) - 9} y1={tz(geometry.cwZMm)} x2={fx(0) + 9} y2={tz(geometry.cwZMm)} stroke="#1e293b" strokeWidth="1" />
      <line x1={fx(0)} y1={tz(geometry.cwZMm) - 9} x2={fx(0)} y2={tz(geometry.cwZMm) + 9} stroke="#1e293b" strokeWidth="1" />

      {/* Casters swivel circles (top view) */}
      {[
        [-geometry.wheelWidthMm / 2, geometry.wheelFrontMm],
        [geometry.wheelWidthMm / 2, geometry.wheelFrontMm],
        [-geometry.wheelWidthMm / 2, geometry.wheelRearMm],
        [geometry.wheelWidthMm / 2, geometry.wheelRearMm],
      ].map(([wx, wz], idx) => (
        <g key={`tw-${idx}`}>
          <circle
            cx={fx(wx)}
            cy={tz(wz)}
            r={swivelRadiusPx}
            fill="none"
            stroke="#64748b"
            strokeDasharray="3 2"
            strokeWidth="0.9"
          />
          <circle cx={fx(wx)} cy={tz(wz)} r="3" fill="#334155" />
        </g>
      ))}

      {/* Feet squares (top view) */}
      {input.useLevelingFeet &&
        [
          [-geometry.footWidthMm / 2, geometry.footFrontMm],
          [geometry.footWidthMm / 2, geometry.footFrontMm],
          [-geometry.footWidthMm / 2, geometry.footRearMm],
          [geometry.footWidthMm / 2, geometry.footRearMm],
        ].map(([ftx, ftz], idx) => (
          <rect
            key={`tf-${idx}`}
            x={fx(ftx) - 4}
            y={tz(ftz) - 4}
            width="8"
            height="8"
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="1.1"
          />
        ))}

      {/* CG markers on Top View */}
      <circle cx={fx(rolling.cgMm[0])} cy={tz(rolling.cgMm[2])} r="4" fill="#f97316" />

      {/* Top View dimensions */}
      <DimH
        x1={fx(-geometry.baseWidthMm / 2)}
        x2={fx(geometry.baseWidthMm / 2)}
        y={tz(geometry.rearMostMm) - 14}
        refY1={tz(geometry.wheelRearMm)}
        refY2={tz(geometry.wheelRearMm)}
        label={`${geometry.baseWidthMm}`}
      />
      <DimH
        x1={fx(-geometry.totalWidthMm / 2)}
        x2={fx(geometry.totalWidthMm / 2)}
        y={tz(geometry.rearMostMm) - 34}
        refY1={tz(geometry.wheelRearMm)}
        refY2={tz(geometry.wheelRearMm)}
        label={`${geometry.totalWidthMm} макс.`}
      />
      <DimV
        x={fx(geometry.totalWidthMm / 2) + 28}
        y1={tz(geometry.cwZMm)}
        y2={tz(0)}
        refX1={fx(geometry.cwCassetteWidthMm / 2)}
        refX2={fx(input.screenWidthMm / 2)}
        label={`${Math.round(geometry.cwZMm)}`}
      />
      <DimV
        x={fx(geometry.totalWidthMm / 2) + 52}
        y1={tz(geometry.rearMostMm)}
        y2={tz(geometry.frontMostMm)}
        refX1={fx(geometry.baseWidthMm / 2)}
        refX2={fx(geometry.baseWidthMm / 2)}
        label={`${geometry.totalDepthMm}`}
      />

      {/* ==================== 4. INSET SCHEME (ПОЛИГОН ИЛИ ПОДХОД К СТЕКЛУ) ==================== */}
      <g transform="translate(740, 735)">
        <rect x="0" y="0" width="350" height="245" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" rx="4" />
        {input.baseMode === 'glass' ? (
          <>
            <text x="16" y="24" fontSize="12" fontWeight="700" fill="#1e293b">
              А / ПОДХОД К СТЕКЛУ (без масштаба)
            </text>
            <line x1="250" y1="45" x2="250" y2="205" stroke="#0284c7" strokeWidth="2" />
            <text x="258" y="65" fontSize="11" fill="#0284c7" fontWeight="600">
              Стекло
            </text>
            <line x1="210" y1="45" x2="210" y2="205" stroke="#475569" strokeWidth="1.2" strokeDasharray="4 3" />
            <text x="155" y="55" fontSize="10" fill="#475569">
              Лицо экрана
            </text>
            <rect x="95" y="100" width="46" height="46" fill="#cbd5e1" stroke="#1e293b" strokeWidth="1.2" />
            <circle cx="118" cy="123" r="32" fill="none" stroke="#64748b" strokeDasharray="3 2" />
            <text x="16" y="120" fontSize="10" fill="#475569">
              Габарит колеса
            </text>
            <text x="16" y="133" fontSize="10" fill="#475569">
              R = {input.casterRadiusMm} мм
            </text>
            <line x1="150" y1="185" x2="210" y2="185" stroke="#334155" strokeWidth="1" />
            <text x="180" y="180" textAnchor="middle" fontSize="10" fontFamily="ui-monospace, monospace">
              ≥ {geometry.wheelFrontMm - input.casterRadiusMm}
            </text>
            <line x1="210" y1="185" x2="250" y2="185" stroke="#334155" strokeWidth="1" />
            <text x="230" y="180" textAnchor="middle" fontSize="10" fontFamily="ui-monospace, monospace">
              {input.glassGapMm}*
            </text>
            <text x="16" y="226" fontSize="10" fill="#64748b">
              * Зазор {input.glassGapMm} мм до стекла с учётом поворота колёс.
            </text>
          </>
        ) : (
          <>
            <text x="16" y="24" fontSize="12" fontWeight="700" fill="#1e293b">
              ПОЛИГОН ПЕРЕКАТЫВАНИЯ (БЕЗ БАЛЛАСТА)
            </text>
            <rect
              x="70"
              y="55"
              width="210"
              height="115"
              fill={rolling.pass ? '#dcfce7' : '#fee2e2'}
              stroke={rolling.pass ? '#16a34a' : '#dc2626'}
              strokeWidth="1.5"
            />
            <circle cx="175" cy="115" r="6" fill="#f97316" />
            <text x="175" y="134" textAnchor="middle" fontSize="10" fontWeight="700" fill="#9a3412">
              ЦТ пустой ({rolling.massKg.toFixed(0)} кг)
            </text>
            <text x="175" y="48" textAnchor="middle" fontSize="10" fill="#475569" fontFamily="ui-monospace, monospace">
              Назад: {rolling.bwdDeg.toFixed(1)}° (плечо {Math.round(rolling.leverBwdMm)} мм)
            </text>
            <text x="175" y="186" textAnchor="middle" fontSize="10" fill="#475569" fontFamily="ui-monospace, monospace">
              Вперёд: {rolling.fwdDeg.toFixed(1)}° (плечо {Math.round(rolling.leverFwdMm)} мм)
            </text>
            <text x="16" y="212" fontSize="10.5" fontWeight="600" fill={rolling.pass ? '#15803d' : '#b91c1c'}>
              {rolling.pass
                ? `Устойчива при перекатывании (мин. угол ${rolling.minDeg.toFixed(1)}° ≥ ${input.reqRollingTiltDeg}°)`
                : `Требуется доработка: мин. угол ${rolling.minDeg.toFixed(1)}° < ${input.reqRollingTiltDeg}°`}
            </text>
            <text x="16" y="230" fontSize="10" fill="#64748b">
              Учтён вылет контакта поворотного колеса {input.casterTrailMm} мм.
            </text>
          </>
        )}
      </g>

      {/* ==================== 5. ПРАВАЯ КОЛОНКА КОНСТРУКЦИИ ==================== */}
      <g transform="translate(1125, 102)">
        <text x="0" y="6" fontSize="13" fontWeight="700" fill="#1e293b" fontFamily="system-ui, sans-serif">
          КОНСТРУКЦИЯ
        </text>
        <line x1="0" y1="16" x2="425" y2="16" stroke="#cbd5e1" strokeWidth="1" />

        <Callout cx={12} cy={42} num="1" />
        <text x="34" y="46" fontSize="12.5" fontWeight="700" fill="#0f172a">
          Каркас и стойки ({geometry.profile.shortName})
        </text>
        <text x="34" y="65" fontSize="11" fill="#475569">
          Стоек: {geometry.uprightXPositions.length} шт., монтажные поперечины, задние и
        </text>
        <text x="34" y="81" fontSize="11" fill="#475569">
          фронтальные раскосы. Сетка кабинетов {geometry.cabinetCols}×{geometry.cabinetRows}.
        </text>
        <text x="34" y="97" fontSize="11" fill="#475569">
          Суммарная длина профиля: {geometry.totalProfileLengthM.toFixed(1)} м, масса рамы {geometry.frameMassKg.toFixed(1)} кг.
        </text>

        <Callout cx={12} cy={135} num="2" />
        <text x="34" y="139" fontSize="12.5" fontWeight="700" fill="#0f172a">
          Расчётные внешние нагрузки
        </text>
        <text x="34" y="158" fontSize="11" fill="#475569">
          Ветер: {input.windSpeedMs} м/с ({operating.windPressurePa.toFixed(0)} Па, Cd={input.dragCoeff}), фронт {operating.windForceFrontN.toFixed(0)} Н.
        </text>
        <text x="34" y="174" fontSize="11" fill="#475569">
          Статический толчок: {input.pushForceKgf} кгс ({operating.pushForceN.toFixed(1)} Н) на отметке +{input.pushHeightMm}.
        </text>

        <Callout cx={12} cy={212} num="3" />
        <text x="34" y="216" fontSize="12.5" fontWeight="700" fill="#0f172a">
          Закреплённый противовес {operating.cwActualKg} кг
        </text>
        <text x="34" y="235" fontSize="11" fill="#475569">
          Стальная кассета {geometry.cwCassetteWidthMm}×{geometry.cwCassetteDepthMm} мм в основании.
        </text>
        <text x="34" y="251" fontSize="11" fill="#475569">
          ЦТ блоков на Z = {Math.round(geometry.cwZMm)} ± {input.cwToleranceMm} мм за лицом экрана.
        </text>
        <text x="34" y="267" fontSize="11" fill="#475569">
          Модулей: {operating.cwBlocksCount} × {input.blockMassKg} кг с фиксацией от сдвига и подъёма.
        </text>

        <Callout cx={12} cy={305} num="4" />
        <text x="34" y="309" fontSize="12.5" fontWeight="700" fill="#0f172a">
          Колёса и стояночные опоры
        </text>
        <text x="34" y="328" fontSize="11" fill="#475569">
          4 поворотных колеса (R пов. {input.casterRadiusMm} мм, вылет {input.casterTrailMm} мм),
        </text>
        <text x="34" y="344" fontSize="11" fill="#475569">
          колея {geometry.wheelWidthMm} мм, оси Z: {geometry.wheelFrontMm} / {geometry.wheelRearMm} мм.
        </text>
        <text x="34" y="360" fontSize="11" fill="#475569">
          {input.useLevelingFeet
            ? `4 винтовые опоры: ширина ${geometry.footWidthMm} мм, оси Z: ${geometry.footFrontMm} / ${geometry.footRearMm} мм.`
            : 'Стоянка на заторможенных колёсах.'}{' '}
          Колесо ≥ {operating.reactions.recommendedCasterKgf} кг.
        </text>

        {/* Summary box */}
        <text x="0" y="425" fontSize="13" fontWeight="700" fill="#1e293b" fontFamily="system-ui, sans-serif">
          ГАБАРИТЫ И ПРОВЕРКА
        </text>
        <line x1="0" y1="435" x2="425" y2="435" stroke="#cbd5e1" strokeWidth="1" />

        <text x="0" y="460" fontSize="11.5" fill="#1e293b">
          Экран: {input.screenWidthMm} × {input.screenHeightMm} × {input.screenDepthMm} мм, масса {input.screenMassKg} кг, низ +{input.screenBottomMm}.
        </text>
        <text x="0" y="480" fontSize="11.5" fill="#1e293b">
          Габариты тележки: {geometry.totalWidthMm} × {geometry.totalDepthMm} × {geometry.totalHeightMm} мм.
        </text>
        <text x="0" y="500" fontSize="11.5" fill="#1e293b">
          Масса при перекатывании: {rolling.massKg.toFixed(1)} кг · Рабочая масса: {operating.loadedMassKg.toFixed(1)} кг.
        </text>

        <rect
          x="0"
          y="525"
          width="425"
          height="110"
          rx="4"
          fill={calc.overallPass ? '#f0fdf4' : '#fef2f2'}
          stroke={calc.overallPass ? '#86efac' : '#fca5a5'}
          strokeWidth="1.2"
        />
        <text x="16" y="550" fontSize="12" fontWeight="700" fill={calc.overallPass ? '#166534' : '#991b1b'}>
          {calc.overallPass ? 'ПРОВЕРКА УСТОЙЧИВОСТИ ПРОЙДЕНА' : 'ТРЕБУЕТСЯ КОРРЕКТИРОВКА'}
        </text>
        <text x="16" y="573" fontSize="11" fill="#334155" fontFamily="ui-monospace, monospace">
          Перекатывание (без балласта): мин. угол {rolling.minDeg.toFixed(1)}° (треб. ≥ {input.reqRollingTiltDeg}°)
        </text>
        <text x="16" y="593" fontSize="11" fill="#334155" fontFamily="ui-monospace, monospace">
          Стоянка с противовесом: K_min = {operating.minSafetyFactor.toFixed(2)} (треб. ≥ {input.reqSafetyFactor.toFixed(2)})
        </text>
        <text x="16" y="613" fontSize="11" fill="#334155" fontFamily="ui-monospace, monospace">
          Удержание от сдвига: треб. трение μ ≥ {operating.sliding.requiredFriction.toFixed(2)}
        </text>

        <text x="0" y="675" fontSize="10.5" fill="#64748b">
          На листе 2 приведён полный расчёт перекатывания, баланса моментов,
        </text>
        <text x="0" y="691" fontSize="10.5" fill="#64748b">
          сдвига, реакций опор и спецификация профилей. До изготовления проверить
        </text>
        <text x="0" y="707" fontSize="10.5" fill="#64748b">
          прочность болтовых соединений, узлов крепления кабинетов и прогиб рамы.
        </text>
      </g>

      {/* Footer */}
      <line x1="48" y1="1028" x2="1552" y2="1028" stroke="#cbd5e1" strokeWidth="1" />
      <text x="48" y="1048" fontSize="11" fill="#64748b" fontFamily="system-ui, sans-serif">
        Размеры в мм / Эскизный чертёж для оценки габаритов и устойчивости
      </text>
      <text x="1552" y="1048" textAnchor="end" fontSize="11" fill="#64748b" fontFamily="system-ui, sans-serif">
        Лист 1 / 2
      </text>
    </svg>
  );
};
