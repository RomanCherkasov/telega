import React from 'react';
import { GRAVITY } from '../engine/physics';
import { CartCalculation } from '../engine/types';

interface CalculationSheetProps {
  calc: CartCalculation;
}

function fmt(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '∞';
  return n.toFixed(digits).replace('.', ',');
}

export const CalculationSheet: React.FC<CalculationSheetProps> = ({ calc }) => {
  const { input, geometry, rolling, operating } = calc;

  const diagW = 460;
  const diagH = 260;
  const zMin = Math.min(geometry.frontMostMm, -150);
  const zMax = Math.max(geometry.rearMostMm, geometry.cwZMm + 200);
  const yMax = geometry.totalHeightMm;
  const sx = 340 / Math.max(800, zMax - zMin);
  const sy = 190 / Math.max(1200, yMax);
  const sc = Math.min(sx, sy);

  const zeroX = 390 + Math.min(0, zMin) * sc;
  const floorY = 225;
  const dx = (z: number) => zeroX - z * sc;
  const dy = (y: number) => floorY - y * sc;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 md:p-8 text-slate-900 shadow-sm max-w-[1400px] mx-auto print:border-0 print:shadow-none print:p-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between border-b border-slate-300 pb-3 mb-5 gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-900">
            Расчёт устойчивости тележки светодиодного экрана
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Экран {input.screenWidthMm}×{input.screenHeightMm}×{input.screenDepthMm} мм · {input.screenMassKg} кг · Режим:{' '}
            {input.baseMode === 'free' ? 'Свободная база' : 'Подход к стеклу'}
          </p>
        </div>
        <div className="text-right text-xs text-slate-500">
          <div className="font-semibold text-slate-700 uppercase">РАСЧЁТ К ЭСКИЗУ</div>
          <div>
            Ветер {input.windSpeedMs} м/с · Толчок {input.pushForceKgf} кгс
          </div>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: Hero + Data + Moment balance */}
        <div className="lg:col-span-7 space-y-5">
          {/* Hero KPI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-md bg-slate-100 border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                  {operating.cwActualKg} кг
                </div>
                <div className="text-[11px] text-slate-600 mt-0.5">
                  {operating.cwBlocksCount} × {input.blockMassKg} кг (кассета {geometry.cwCassetteWidthMm}×{geometry.cwCassetteDepthMm})
                </div>
              </div>
              <div className="text-right text-xs">
                <div className="font-semibold text-slate-800">
                  Мин. расчётный: {fmt(operating.minCwKg, 1)} кг
                </div>
                <div className="text-slate-600 mt-0.5">
                  Запас вперёд: {fmt(operating.forward.safetyFactor, 2)}
                </div>
                <div className="text-slate-600">
                  Мин. запас K: {fmt(operating.minSafetyFactor, 2)}
                </div>
              </div>
            </div>

            <div
              className={`rounded-md border p-4 flex items-center justify-between ${
                rolling.pass ? 'bg-emerald-50/70 border-emerald-200' : 'bg-rose-50/70 border-rose-200'
              }`}
            >
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Перекатывание (без балласта)
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {fmt(rolling.minDeg, 1)}°
                </div>
                <div className="text-[11px] text-slate-600">
                  Требуется ≥ {input.reqRollingTiltDeg}° · Масса {fmt(rolling.massKg, 1)} кг
                </div>
              </div>
              <div className="text-right text-[11px] font-mono text-slate-700 space-y-0.5">
                <div>Вперёд: {fmt(rolling.fwdDeg, 1)}°</div>
                <div>Назад: {fmt(rolling.bwdDeg, 1)}°</div>
                <div>Вбок: {fmt(rolling.sideDeg, 1)}°</div>
              </div>
            </div>
          </div>

          {/* Input summary table */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              ИСХОДНЫЕ ДАННЫЕ И ГЕОМЕТРИЯ ОПОР
            </h3>
            <div className="border-t border-b border-slate-200 divide-y divide-slate-100 text-xs">
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">Габариты и масса экрана (ЦТ по Z = {fmt(operating.screenCgZMm, 0)} мм)</span>
                <span className="font-mono font-semibold">{input.screenWidthMm}×{input.screenHeightMm}×{input.screenDepthMm} мм, {input.screenMassKg} кг</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">Масса рамы в расчёте моментов ({input.includeFrameInStability ? 'учтена' : 'исключена в запас'})</span>
                <span className="font-mono font-semibold">{input.includeFrameInStability ? `${fmt(geometry.frameMassKg, 1)} кг (Z=${fmt(geometry.frameCgMm[2], 0)} мм)` : '0 кг (исключена)'}</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">Ветровая нагрузка ({input.windSpeedMs} м/с, q={fmt(operating.windPressurePa, 0)} Па, Cd={input.dragCoeff})</span>
                <span className="font-mono font-semibold">фронт {fmt(operating.windForceFrontN, 1)} Н · бок {fmt(operating.windForceSideN, 1)} Н</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">Статическое усилие на высоте +{input.pushHeightMm} мм</span>
                <span className="font-mono font-semibold">{input.pushForceKgf} кгс = {fmt(operating.pushForceN, 1)} Н</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">Линии стояночных опор за лицом экрана (перед / зад / ширина)</span>
                <span className="font-mono font-semibold">{Math.round(operating.parkFrontZMm)} / {Math.round(operating.parkRearZMm)} / {Math.round(operating.parkHalfWidthMm * 2)} мм</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">Центр тяжести противовеса за лицом экрана</span>
                <span className="font-mono font-semibold">{Math.round(geometry.cwZMm)} ± {input.cwToleranceMm} мм</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">Принятый коэффициент запаса по опрокидыванию</span>
                <span className="font-mono font-semibold">{fmt(input.reqSafetyFactor, 2)}</span>
              </div>
            </div>
          </div>

          {/* Forward moment balance table (matching PDF Sheet 2) */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              БАЛАНС МОМЕНТОВ ОТНОСИТЕЛЬНО ПЕРЕДНЕЙ ЛИНИИ ОПОР (Z = {Math.round(operating.parkFrontZMm)} мм)
            </h3>
            <div className="border-t border-b border-slate-200 divide-y divide-slate-100 text-xs">
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">Момент от внешних сил (ветер + толчок)</span>
                <span className="font-mono font-semibold">{fmt(operating.forward.externalMomentNm, 1)} Н·м</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">
                  Момент веса экрана ({input.screenMassKg} × {GRAVITY} × {fmt((operating.screenCgZMm - operating.parkFrontZMm) / 1000, 3)})
                </span>
                <span className="font-mono font-semibold">
                  {fmt(Math.abs(operating.forward.screenMomentNm), 1)} Н·м{' '}
                  <span className="text-[10px] text-slate-500">
                    ({operating.forward.screenMomentNm >= 0 ? 'удерж.' : 'опрокид.'})
                  </span>
                </span>
              </div>
              {input.includeFrameInStability && (
                <div className="py-1.5 flex justify-between">
                  <span className="text-slate-600">Момент веса рамы относительно передней опоры</span>
                  <span className="font-mono font-semibold">
                    {fmt(Math.abs(operating.forward.frameMomentNm), 1)} Н·м{' '}
                    <span className="text-[10px] text-slate-500">
                      ({operating.forward.frameMomentNm >= 0 ? 'удерж.' : 'опрокид.'})
                    </span>
                  </span>
                </div>
              )}
              <div className="py-1.5 flex justify-between bg-slate-50 px-1">
                <span className="font-semibold text-slate-800">Суммарный опрокидывающий момент вперёд</span>
                <span className="font-mono font-bold">{fmt(operating.forward.overturningMomentNm, 1)} Н·м</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">
                  Требуемый удерживающий момент с запасом {fmt(input.reqSafetyFactor, 2)}
                </span>
                <span className="font-mono font-semibold">
                  {fmt(operating.forward.overturningMomentNm * input.reqSafetyFactor, 1)} Н·м
                </span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">
                  Минимальное плечо противовеса ({fmt((geometry.cwZMm - input.cwToleranceMm) / 1000, 3)} − {fmt(operating.parkFrontZMm / 1000, 3)})
                </span>
                <span className="font-mono font-semibold">{fmt(operating.forward.cwLeverMm / 1000, 3)} м</span>
              </div>
              <div className="py-1.5 flex justify-between">
                <span className="text-slate-600">Минимальная масса противовеса (вперёд)</span>
                <span className="font-mono font-semibold">{fmt(operating.forward.minCwKg, 1)} кг</span>
              </div>
              <div className="py-1.5 flex justify-between bg-slate-50 px-1">
                <span className="font-semibold text-slate-800">
                  Удерживающий момент противовеса при {operating.cwActualKg} кг
                </span>
                <span className="font-mono font-bold">{fmt(operating.forward.cwRestoringMomentNm, 1)} Н·м</span>
              </div>
            </div>
          </div>

          {/* Backward & Sideways directions */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              ПРОВЕРКА ОПРОКИДЫВАНИЯ НАЗАД И ВБОК (С ПРОТИВОВЕСОМ {operating.cwActualKg} КГ)
            </h3>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-slate-500 text-left">
                  <th className="py-1.5 font-semibold">Направление</th>
                  <th className="py-1.5 font-semibold text-right">Опрокид. М</th>
                  <th className="py-1.5 font-semibold text-right">Удерж. М</th>
                  <th className="py-1.5 font-semibold text-right">Мин. балласт</th>
                  <th className="py-1.5 font-semibold text-right">Запас K</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                <tr>
                  <td className="py-1.5 font-sans text-slate-700">Вперёд (ось Z={Math.round(operating.parkFrontZMm)})</td>
                  <td className="py-1.5 text-right">{fmt(operating.forward.overturningMomentNm, 1)} Н·м</td>
                  <td className="py-1.5 text-right">{fmt(operating.forward.totalRestoringMomentNm, 1)} Н·м</td>
                  <td className="py-1.5 text-right">{fmt(operating.forward.minCwKg, 1)} кг</td>
                  <td className={`py-1.5 text-right font-bold ${operating.forward.pass ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {fmt(operating.forward.safetyFactor, 2)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-sans text-slate-700">Назад (ветер/толчок, ось Z={Math.round(operating.parkRearZMm)})</td>
                  <td className="py-1.5 text-right">{fmt(operating.backward.overturningMomentNm, 1)} Н·м</td>
                  <td className="py-1.5 text-right">{fmt(operating.backward.totalRestoringMomentNm, 1)} Н·м</td>
                  <td className="py-1.5 text-right">{fmt(operating.backward.minCwKg, 1)} кг</td>
                  <td className={`py-1.5 text-right font-bold ${operating.backward.pass ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {fmt(operating.backward.safetyFactor, 2)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 font-sans text-slate-700">Вбок (ось X=±{Math.round(operating.parkHalfWidthMm)})</td>
                  <td className="py-1.5 text-right">{fmt(operating.sideways.overturningMomentNm, 1)} Н·м</td>
                  <td className="py-1.5 text-right">{fmt(operating.sideways.totalRestoringMomentNm, 1)} Н·м</td>
                  <td className="py-1.5 text-right">{fmt(operating.sideways.minCwKg, 1)} кг</td>
                  <td className={`py-1.5 text-right font-bold ${operating.sideways.pass ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {fmt(operating.sideways.safetyFactor, 2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Right column: Side schematic, sliding, wheel reactions, BOM */}
        <div className="lg:col-span-5 space-y-5">
          {/* Side schematic diagram */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              РАСЧЁТНАЯ СХЕМА СБОКУ
            </h3>
            <p className="text-[11px] text-slate-500 mb-2">
              Ровный пол, {input.useLevelingFeet ? 'четыре нагруженные пяты' : 'четыре заторможенных колеса'} (без масштаба)
            </p>
            <div className="border border-slate-200 rounded bg-slate-50/50 p-2">
              <svg viewBox={`0 0 ${diagW} ${diagH}`} className="w-full h-auto">
                <line x1="20" y1={floorY} x2={diagW - 20} y2={floorY} stroke="#475569" strokeWidth="1.3" />
                {/* Screen */}
                <rect
                  x={dx(input.screenDepthMm)}
                  y={dy(input.screenBottomMm + input.screenHeightMm)}
                  width={Math.max(4, input.screenDepthMm * sc)}
                  height={input.screenHeightMm * sc}
                  fill="#e2e8f0"
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
                {/* Upright & base & rear brace */}
                <line
                  x1={dx(geometry.uprightZMm)}
                  y1={dy(geometry.baseCenterYMm)}
                  x2={dx(geometry.uprightZMm)}
                  y2={dy(geometry.totalHeightMm - 60)}
                  stroke="#334155"
                  strokeWidth="3"
                />
                <line
                  x1={dx(Math.max(geometry.wheelRearMm, geometry.footRearMm) + 20)}
                  y1={dy(geometry.baseCenterYMm)}
                  x2={dx(Math.min(geometry.wheelFrontMm, geometry.footFrontMm) - 20)}
                  y2={dy(geometry.baseCenterYMm)}
                  stroke="#334155"
                  strokeWidth="3"
                />
                <line
                  x1={dx(geometry.uprightZMm)}
                  y1={dy(input.screenBottomMm)}
                  x2={dx(geometry.wheelRearMm)}
                  y2={dy(geometry.baseCenterYMm)}
                  stroke="#475569"
                  strokeWidth="2.5"
                />
                {/* Counterweight */}
                <rect
                  x={dx(geometry.cwZMm + 150)}
                  y={dy(geometry.baseCenterYMm + 140)}
                  width={300 * sc}
                  height={140 * sc}
                  fill="#94a3b8"
                  stroke="#1e293b"
                  strokeWidth="1"
                />
                <rect
                  x={dx(geometry.cwZMm) - 22}
                  y={dy(geometry.baseCenterYMm + 70) - 6}
                  width={44}
                  height={13}
                  rx={2}
                  fill="#ffffff"
                  fillOpacity="0.88"
                />
                <text x={dx(geometry.cwZMm)} y={dy(geometry.baseCenterYMm + 70) + 4} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0f172a">
                  {operating.cwActualKg} кг
                </text>
                {/* Support markers */}
                <circle cx={dx(operating.parkFrontZMm)} cy={floorY - 4} r="4" fill="#0284c7" />
                <circle cx={dx(operating.parkRearZMm)} cy={floorY - 4} r="4" fill="#0284c7" />
                {/* CG markers */}
                <circle cx={dx(rolling.cgMm[2])} cy={dy(rolling.cgMm[1])} r="4.5" fill="#f97316" />
                <rect
                  x={dx(rolling.cgMm[2]) - 54}
                  y={dy(rolling.cgMm[1]) - 15}
                  width={46}
                  height={12}
                  rx={2}
                  fill="#ffffff"
                  fillOpacity="0.85"
                />
                <text x={dx(rolling.cgMm[2]) - 10} y={dy(rolling.cgMm[1]) - 6} textAnchor="end" fontSize="9.5" fill="#c2410c">
                  ЦТ пуст.
                </text>
                <circle cx={dx(operating.loadedCgMm[2])} cy={dy(operating.loadedCgMm[1])} r="4.5" fill="#16a34a" />
                <rect
                  x={dx(operating.loadedCgMm[2]) + 8}
                  y={dy(operating.loadedCgMm[1]) - 6}
                  width={48}
                  height={12}
                  rx={2}
                  fill="#ffffff"
                  fillOpacity="0.85"
                />
                <text x={dx(operating.loadedCgMm[2]) + 10} y={dy(operating.loadedCgMm[1]) + 3} textAnchor="start" fontSize="9.5" fill="#15803d">
                  ЦТ полн.
                </text>
                {/* Load arrow */}
                {operating.totalHorizFrontN > 0 && (
                  <>
                    <line
                      x1={dx(input.screenDepthMm + 750)}
                      y1={dy(input.screenBottomMm + input.screenHeightMm * 0.4)}
                      x2={dx(input.screenDepthMm + 40)}
                      y2={dy(input.screenBottomMm + input.screenHeightMm * 0.4)}
                      stroke="#dc2626"
                      strokeWidth="1.8"
                    />
                    <polygon
                      points={`${dx(input.screenDepthMm + 30)},${dy(input.screenBottomMm + input.screenHeightMm * 0.4)} ${dx(input.screenDepthMm + 46)},${dy(input.screenBottomMm + input.screenHeightMm * 0.4) - 4} ${dx(input.screenDepthMm + 46)},${dy(input.screenBottomMm + input.screenHeightMm * 0.4) + 4}`}
                      fill="#dc2626"
                    />
                    <text
                      x={dx(input.screenDepthMm + 400)}
                      y={dy(input.screenBottomMm + input.screenHeightMm * 0.4) - 7}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#dc2626"
                    >
                      {fmt(operating.totalHorizFrontN, 0)} Н
                    </text>
                  </>
                )}
                {/* Key coordinates */}
                <text x={dx(operating.parkFrontZMm)} y={floorY + 15} textAnchor="middle" fontSize="9.5" fontFamily="ui-monospace, monospace" fill="#475569">
                  {Math.round(operating.parkFrontZMm)}
                </text>
                <text x={dx(operating.parkRearZMm)} y={floorY + 15} textAnchor="middle" fontSize="9.5" fontFamily="ui-monospace, monospace" fill="#475569">
                  {Math.round(operating.parkRearZMm)}
                </text>
                <text x={dx(geometry.cwZMm)} y={floorY + 27} textAnchor="middle" fontSize="9.5" fontFamily="ui-monospace, monospace" fill="#0f172a">
                  ЦТ балласта Z={Math.round(geometry.cwZMm)}
                </text>
              </svg>
            </div>
          </div>

          {/* Sliding */}
          <div className="border-t border-slate-200 pt-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              УДЕРЖАНИЕ ОТ СДВИГА
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              Требуемое удерживающее усилие для стоянки{' '}
              <span className="font-mono font-semibold">{fmt(operating.sliding.requiredHoldN, 0)} Н</span> (
              {fmt(operating.totalHorizFrontN, 1)} × {fmt(input.reqSafetyFactor, 2)}). При расчётной массе{' '}
              <span className="font-mono font-semibold">{fmt(operating.sliding.parkedMassKg, 0)} кг</span> только за счёт
              трения нужен коэффициент{' '}
              <span className={`font-mono font-bold ${operating.sliding.pass ? 'text-emerald-700' : 'text-amber-700'}`}>
                μ ≥ {fmt(operating.sliding.requiredFriction, 2)}
              </span>
              . Подтвердить удержание на фактическом покрытии испытанием или применить механический фиксатор.
            </p>
          </div>

          {/* Wheel & foot reactions */}
          <div className="border-t border-slate-200 pt-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              РЕАКЦИИ НА КОЛЁСА И ОПОРЫ
            </h3>
            <div className="text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">При перекатывании (3-точечная опора, без балласта)</span>
                <span className="font-mono font-semibold">{fmt(operating.reactions.rollingPerWheelKgf, 1)} кгс / колесо</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Рекомендуемая г/п колеса (с коэф. динамики)</span>
                <span className="font-mono font-semibold">≥ {operating.reactions.recommendedCasterKgf} кг / шт.</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Стоянка без нагрузки (перед. / задн. пара, на 1 опору)</span>
                <span className="font-mono font-semibold">
                  {fmt(operating.reactions.parkedIdleFrontKgf, 1)} / {fmt(operating.reactions.parkedIdleRearKgf, 1)} кгс
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Пиковая нагрузка на переднюю / заднюю опору</span>
                <span className="font-mono font-semibold">
                  {fmt(operating.reactions.parkedPeakFrontKgf, 1)} / {fmt(operating.reactions.parkedPeakRearKgf, 1)} кгс
                </span>
              </div>
            </div>
          </div>

          {/* BOM */}
          <div className="border-t border-slate-200 pt-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              ОРИЕНТИРОВОЧНАЯ СПЕЦИФИКАЦИЯ (BOM)
            </h3>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-left">
                  <th className="py-1 font-semibold">Позиция</th>
                  <th className="py-1 font-semibold text-right">Кол-во</th>
                  <th className="py-1 font-semibold text-right">Масса</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {geometry.bomItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-1 text-slate-700">
                      {item.name}
                      {item.totalLengthM !== undefined && (
                        <span className="text-slate-500 font-mono"> ({fmt(item.totalLengthM, 1)} м)</span>
                      )}
                    </td>
                    <td className="py-1 text-right font-mono">{item.qty}</td>
                    <td className="py-1 text-right font-mono">{fmt(item.massKg, 1)} кг</td>
                  </tr>
                ))}
                <tr className="font-semibold bg-slate-50">
                  <td className="py-1 text-slate-800">Итого тележка (без балласта и экрана)</td>
                  <td className="py-1 text-right font-mono">—</td>
                  <td className="py-1 text-right font-mono">{fmt(geometry.frameMassKg, 1)} кг</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-6 pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
        <span>Статическая проверка / Размеры в мм. Для резкого удара и прочности профилей выполнить доп. расчёт.</span>
        <span>Лист 2 / 2</span>
      </div>
    </div>
  );
};
