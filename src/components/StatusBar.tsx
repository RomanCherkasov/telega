import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { CartCalculation } from '../engine/types';

interface StatusBarProps {
  calc: CartCalculation;
}

export const StatusBar: React.FC<StatusBarProps> = ({ calc }) => {
  const { rolling, operating, geometry, input } = calc;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 px-4 py-3 bg-slate-50 border-b border-slate-200 print:hidden">
      {/* Card 1: Rolling without counterweight */}
      <div
        className={`rounded-lg border p-3 bg-white ${
          rolling.pass ? 'border-emerald-200' : 'border-rose-300 bg-rose-50/30'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-semibold text-slate-700">
            1. Перекатывание (без противовеса)
          </span>
          {rolling.pass ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="w-3 h-3" /> Устойчива
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800">
              <XCircle className="w-3 h-3" /> Неустойчива
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between">
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
            {rolling.minDeg.toFixed(1)}°
            <span className="text-xs font-normal text-slate-500 ml-1.5">
              (треб. ≥ {input.reqRollingTiltDeg}°)
            </span>
          </div>
          <div className="text-xs font-mono text-slate-600">
            {rolling.massKg.toFixed(0)} кг
          </div>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono text-slate-600">
          <span>Вперёд: {rolling.fwdDeg.toFixed(1)}°</span>
          <span>Назад: {rolling.bwdDeg.toFixed(1)}°</span>
          <span>Вбок: {rolling.sideDeg.toFixed(1)}°</span>
        </div>
      </div>

      {/* Card 2: Operating with counterweight */}
      <div
        className={`rounded-lg border p-3 bg-white ${
          operating.pass ? 'border-emerald-200' : 'border-rose-300 bg-rose-50/30'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-semibold text-slate-700">
            2. Стоянка с противовесом
          </span>
          {operating.pass ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="w-3 h-3" /> K = {operating.minSafetyFactor.toFixed(2)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800">
              <XCircle className="w-3 h-3" /> Дефицит K
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between">
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
            {operating.cwActualKg.toFixed(0)} кг
            <span className="text-xs font-normal text-slate-500 ml-1.5">
              ({operating.cwBlocksCount} × {input.blockMassKg} кг, мин.{' '}
              {Number.isFinite(operating.minCwKg) ? operating.minCwKg.toFixed(1) : '∞'})
            </span>
          </div>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono text-slate-600">
          <span>Вперёд: {operating.forward.safetyFactor.toFixed(2)}</span>
          <span>Назад: {operating.backward.safetyFactor.toFixed(2)}</span>
          <span>Вбок: {operating.sideways.safetyFactor.toFixed(2)}</span>
        </div>
      </div>

      {/* Card 3: Sliding, Casters & Dimensions */}
      <div className="rounded-lg border border-slate-200 p-3 bg-white">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-semibold text-slate-700">
            3. Сдвиг, колёса и габариты
          </span>
          {operating.sliding.pass ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-100 text-sky-800">
              μ = {operating.sliding.requiredFriction.toFixed(2)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
              <AlertTriangle className="w-3 h-3" /> μ = {operating.sliding.requiredFriction.toFixed(2)}
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between">
          <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
            {geometry.totalWidthMm} × {geometry.totalDepthMm} × {geometry.totalHeightMm} мм
          </div>
          <div className="text-xs font-mono text-slate-500">
            Ш×Г×В
          </div>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono text-slate-600">
          <span>Рама: {geometry.frameMassKg.toFixed(1)} кг</span>
          <span>Полная: {operating.loadedMassKg.toFixed(0)} кг</span>
          <span>Колесо ≥ {operating.reactions.recommendedCasterKgf} кг</span>
        </div>
      </div>
    </div>
  );
};
