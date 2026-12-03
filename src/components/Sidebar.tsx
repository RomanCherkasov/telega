import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Lock, Unlock, Wind, ShieldAlert, Ruler } from 'lucide-react';
import { PROFILES } from '../engine/profiles';
import { CartCalculation, CartInput } from '../engine/types';

interface SidebarProps {
  input: CartInput;
  calc: CartCalculation;
  onChange: (next: CartInput) => void;
}

interface SectionProps {
  title: string;
  icon: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

function Section({ title, icon, defaultOpen = true, children }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-slate-200">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-700 bg-slate-50 hover:bg-slate-100 transition-colors"
      >
        <span className="flex items-center gap-2">
          {icon}
          {title}
        </span>
        {open ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
      </button>
      {open && <div className="p-4 space-y-3 bg-white">{children}</div>}
    </div>
  );
}

interface NumFieldProps {
  label: string;
  value: number | null;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  placeholder?: string;
  onChange: (v: number) => void;
  onClear?: () => void;
}

function NumField({
  label,
  value,
  unit,
  min,
  max,
  step = 10,
  disabled,
  placeholder,
  onChange,
  onClear,
}: NumFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <label className="block">
      <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
        <span>{label}</span>
        {unit && <span className="text-slate-400 font-mono text-[11px]">{unit}</span>}
      </div>
      <input
        type="number"
        value={draft ?? value ?? ''}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={(e) => {
          const field = e.currentTarget;
          setDraft(null);
          if (field.validity.badInput) {
            // Clear incomplete native input (such as a lone minus), even when .value is already empty.
            field.value = String(value ?? '');
            return;
          }
          if (field.value === '') {
            if (value !== null) onClear?.();
          } else if (Number.isFinite(field.valueAsNumber) && field.valueAsNumber !== value) {
            onChange(field.valueAsNumber);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm font-mono tabular-nums text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 disabled:bg-slate-100 disabled:text-slate-500"
      />
    </label>
  );
}

export const Sidebar: React.FC<SidebarProps> = ({ input, calc, onChange }) => {
  const update = <K extends keyof CartInput>(key: K, value: CartInput[K]) => {
    onChange({ ...input, [key]: value });
  };

  const toggleAutoSize = (nextAuto: boolean) => {
    if (!nextAuto) {
      // Populate manual fields from currently calculated auto geometry
      onChange({
        ...input,
        autoSize: false,
        manualBaseWidthMm: calc.geometry.baseWidthMm,
        manualWheelFrontMm: calc.geometry.wheelFrontMm,
        manualWheelRearMm: calc.geometry.wheelRearMm,
        manualFootFrontMm: calc.geometry.footFrontMm,
        manualFootRearMm: calc.geometry.footRearMm,
        manualFootWidthMm: calc.geometry.footWidthMm,
        manualCwZMm: calc.geometry.cwZMm,
      });
    } else {
      onChange({ ...input, autoSize: true, manualCwMassKg: null });
    }
  };

  const windPresets = [0, 5, 10, 15, 20];

  return (
    <aside className="w-full lg:w-[330px] xl:w-[350px] shrink-0 border-r border-slate-200 bg-white overflow-y-auto print:hidden">
      <Section title="1. Параметры экрана" icon={<Ruler className="w-3.5 h-3.5 text-sky-600" />}>
        <div className="grid grid-cols-2 gap-2.5">
          <NumField
            label="Ширина"
            unit="мм"
            value={input.screenWidthMm}
            min={500}
            max={8000}
            step={10}
            onChange={(v) => update('screenWidthMm', Math.max(400, v))}
          />
          <NumField
            label="Высота"
            unit="мм"
            value={input.screenHeightMm}
            min={500}
            max={5000}
            step={10}
            onChange={(v) => update('screenHeightMm', Math.max(400, v))}
          />
          <NumField
            label="Толщина (глубина)"
            unit="мм"
            value={input.screenDepthMm}
            min={40}
            max={500}
            step={5}
            onChange={(v) => update('screenDepthMm', Math.max(30, v))}
          />
          <NumField
            label="Масса экрана"
            unit="кг"
            value={input.screenMassKg}
            min={5}
            max={2000}
            step={1}
            onChange={(v) => update('screenMassKg', Math.max(1, v))}
          />
        </div>

        <NumField
          label="Высота низа экрана от пола"
          unit="мм"
          value={input.screenBottomMm}
          min={100}
          max={3000}
          step={50}
          onChange={(v) => update('screenBottomMm', Math.max(50, v))}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <NumField
            label="Кабинетов по шир. (0 = авто)"
            value={input.cabinetCols}
            min={0}
            max={20}
            step={1}
            onChange={(v) => update('cabinetCols', Math.max(0, Math.round(v)))}
          />
          <NumField
            label="Кабинетов по выс. (0 = авто)"
            value={input.cabinetRows}
            min={0}
            max={16}
            step={1}
            onChange={(v) => update('cabinetRows', Math.max(0, Math.round(v)))}
          />
        </div>
        <div className="text-[11px] text-slate-500">
          Сетка на чертеже: <span className="font-mono text-slate-700">{calc.geometry.cabinetCols} × {calc.geometry.cabinetRows}</span>{' '}
          ({Math.round(input.screenWidthMm / calc.geometry.cabinetCols)}×{Math.round(input.screenHeightMm / calc.geometry.cabinetRows)} мм)
        </div>
      </Section>

      <Section title="2. Нагрузки и режим базы" icon={<Wind className="w-3.5 h-3.5 text-sky-600" />}>
        <div>
          <div className="text-xs text-slate-600 mb-1.5">Компоновка передней части базы</div>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => update('baseMode', 'free')}
              className={`px-2 py-1.5 rounded text-xs font-medium transition-colors ${
                input.baseMode === 'free'
                  ? 'bg-white text-sky-700 shadow-sm border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Свободная база
            </button>
            <button
              type="button"
              onClick={() => update('baseMode', 'glass')}
              className={`px-2 py-1.5 rounded text-xs font-medium transition-colors ${
                input.baseMode === 'glass'
                  ? 'bg-white text-sky-700 shadow-sm border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Подход к стеклу
            </button>
          </div>
          <p className="mt-1 text-[11px] text-slate-500 leading-snug">
            {input.baseMode === 'free'
              ? 'Передние опоры могут выступать вперёд экрана для устойчивого перекатывания без балласта.'
              : 'Колёса и опоры строго позади лицевой плоскости для вплотную к витрине/стене.'}
          </p>
        </div>

        {input.baseMode === 'glass' && (
          <NumField
            label="Зазор от стекла до экрана"
            unit="мм"
            value={input.glassGapMm}
            min={5}
            max={200}
            step={5}
            onChange={(v) => update('glassGapMm', Math.max(0, v))}
          />
        )}

        <div>
          <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
            <span>Ветровая нагрузка</span>
            <span className="font-mono text-slate-800 font-semibold">
              {input.windSpeedMs} м/с · {calc.operating.windPressurePa.toFixed(0)} Па · {calc.operating.windForceFrontN.toFixed(0)} Н
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={25}
            step={1}
            value={input.windSpeedMs}
            onChange={(e) => update('windSpeedMs', parseFloat(e.target.value))}
            className="w-full accent-sky-600"
          />
          <div className="flex gap-1 mt-1">
            {windPresets.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => update('windSpeedMs', w)}
                className={`flex-1 py-1 text-[11px] font-mono rounded border ${
                  input.windSpeedMs === w
                    ? 'bg-sky-50 border-sky-400 text-sky-700 font-semibold'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <NumField
            label="Аэродин. коэф. Cd"
            value={input.dragCoeff}
            min={1.0}
            max={2.0}
            step={0.05}
            onChange={(v) => update('dragCoeff', Math.max(0.8, v))}
          />
          <NumField
            label="Стат. толчок"
            unit="кгс"
            value={input.pushForceKgf}
            min={0}
            max={300}
            step={5}
            onChange={(v) => update('pushForceKgf', Math.max(0, v))}
          />
        </div>

        {input.pushForceKgf > 0 && (
          <div className="grid grid-cols-2 gap-2.5 items-end">
            <NumField
              label="Высота толчка"
              unit="мм"
              value={input.pushHeightMm}
              min={200}
              max={4000}
              step={50}
              onChange={(v) => update('pushHeightMm', Math.max(100, v))}
            />
            <label className="flex items-center gap-2 text-xs text-slate-700 pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={input.bidirectionalPush}
                onChange={(e) => update('bidirectionalPush', e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              В обе стороны
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <NumField
            label="Запас опрокид. K"
            value={input.reqSafetyFactor}
            min={1.1}
            max={3.0}
            step={0.05}
            onChange={(v) => update('reqSafetyFactor', Math.max(1.0, v))}
          />
          <NumField
            label="Угол перекат. min"
            unit="°"
            value={input.reqRollingTiltDeg}
            min={3}
            max={25}
            step={1}
            onChange={(v) => update('reqRollingTiltDeg', Math.max(1, v))}
          />
        </div>
      </Section>

      <Section title="3. Конструкция и габариты" icon={<ShieldAlert className="w-3.5 h-3.5 text-sky-600" />} defaultOpen={true}>
        <div className="flex items-center justify-between p-2.5 rounded-md bg-slate-50 border border-slate-200">
          <div>
            <div className="text-xs font-semibold text-slate-800">Автоподбор габаритов</div>
            <div className="text-[11px] text-slate-500">
              {input.autoSize ? 'Оптимизировано под перекатывание и ветер' : 'Ручное задание размеров базы'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleAutoSize(!input.autoSize)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border ${
              input.autoSize
                ? 'bg-sky-600 text-white border-sky-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            {input.autoSize ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
            {input.autoSize ? 'Авто' : 'Ручной'}
          </button>
        </div>

        <label className="block">
          <div className="text-xs text-slate-600 mb-1">Профиль каркаса</div>
          <select
            value={input.profileId}
            onChange={(e) => update('profileId', e.target.value)}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <NumField
            label="Шаг блока балласта"
            unit="кг"
            value={input.blockMassKg}
            min={5}
            max={50}
            step={5}
            onChange={(v) => update('blockMassKg', Math.max(1, v))}
          />
          <NumField
            label="Радиус колеса с пед."
            unit="мм"
            value={input.casterRadiusMm}
            min={50}
            max={200}
            step={5}
            onChange={(v) => update('casterRadiusMm', Math.max(30, v))}
          />
        </div>

        {!input.autoSize && (
          <div className="p-3 rounded-md bg-amber-50/70 border border-amber-200 space-y-2.5">
            <div className="text-[11px] font-semibold text-amber-800 uppercase tracking-wide">
              Ручные размеры базы (от лица экрана Z=0)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="Ширина рамы"
                unit="мм"
                value={input.manualBaseWidthMm}
                step={25}
                onChange={(v) => update('manualBaseWidthMm', Math.max(400, v))}
              />
              <NumField
                label="Ширина пят опор"
                unit="мм"
                value={input.manualFootWidthMm}
                step={25}
                onChange={(v) => update('manualFootWidthMm', Math.max(400, v))}
              />
              <NumField
                label="Перед. колёса Z"
                unit="мм"
                value={input.manualWheelFrontMm}
                step={25}
                onChange={(v) => update('manualWheelFrontMm', v)}
              />
              <NumField
                label="Задн. колёса Z"
                unit="мм"
                value={input.manualWheelRearMm}
                step={25}
                onChange={(v) => update('manualWheelRearMm', v)}
              />
              <NumField
                label="Перед. пяты Z"
                unit="мм"
                value={input.manualFootFrontMm}
                step={25}
                onChange={(v) => update('manualFootFrontMm', v)}
              />
              <NumField
                label="Задн. пяты Z"
                unit="мм"
                value={input.manualFootRearMm}
                step={25}
                onChange={(v) => update('manualFootRearMm', v)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="ЦТ противовеса Z"
                unit="мм"
                value={input.manualCwZMm}
                step={25}
                onChange={(v) => update('manualCwZMm', v)}
              />
              <NumField
                label="Балласт вручную"
                unit="кг"
                value={input.manualCwMassKg}
                min={0}
                step={1}
                placeholder="Авто"
                onChange={(v) => update('manualCwMassKg', Math.max(0, v))}
                onClear={() => update('manualCwMassKg', null)}
              />
            </div>
          </div>
        )}

        <div className="space-y-2 pt-1 border-t border-slate-100">
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={input.useLevelingFeet}
              onChange={(e) => update('useLevelingFeet', e.target.checked)}
              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            Стоянка на винтовых опорах с пятами
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={input.includeFrameInStability}
              onChange={(e) => update('includeFrameInStability', e.target.checked)}
              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            Учитывать массу рамы в расчёте моментов
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={input.conservativeScreenFaceCg}
              onChange={(e) => update('conservativeScreenFaceCg', e.target.checked)}
              className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            Консервативный ЦТ экрана по лицу (Z = 0)
          </label>
        </div>
      </Section>
    </aside>
  );
};
