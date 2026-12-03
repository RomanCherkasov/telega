import { useMemo, useRef, useState } from 'react';
import { Box, Calculator, Download, FileText, Printer, AlertCircle } from 'lucide-react';
import { BlueprintSheet } from './components/BlueprintSheet';
import { CalculationSheet } from './components/CalculationSheet';
import { Cart3DView } from './components/Cart3DView';
import { Sidebar } from './components/Sidebar';
import { StatusBar } from './components/StatusBar';
import { calculateCart } from './engine/autosize';
import { exportBlueprintToDxf } from './engine/blueprintDxf';
import { downloadTextFile } from './engine/exporter';
import { CART_PRESETS, DEFAULT_INPUT } from './engine/presets';
import { CartInput } from './engine/types';

type TabId = '3d' | 'blueprint' | 'calc';

export function App() {
  const [input, setInput] = useState<CartInput>(DEFAULT_INPUT);
  const [activePresetId, setActivePresetId] = useState<string>(CART_PRESETS[0].id);
  const [activeTab, setActiveTab] = useState<TabId>('3d');
  const exportSvgRef = useRef<SVGSVGElement | null>(null);

  const calc = useMemo(() => calculateCart(input), [input]);

  const handlePresetChange = (presetId: string) => {
    const preset = CART_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setActivePresetId(presetId);
      setInput({ ...preset.input });
    }
  };

  const handleInputChange = (next: CartInput) => {
    setActivePresetId('custom');
    setInput(next);
  };

  const handleDownloadSvg = () => {
    const svg = exportSvgRef.current;
    if (!svg) return;
    const serializer = new XMLSerializer();
    const source = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(svg);
    downloadTextFile(
      `chertezh-${input.screenWidthMm}x${input.screenHeightMm}.svg`,
      source,
      'image/svg+xml;charset=utf-8',
    );
  };

  const handleDownloadDxf = () => {
    const svg = exportSvgRef.current;
    if (!svg) return;
    downloadTextFile(
      `chertezh-${input.screenWidthMm}x${input.screenHeightMm}.dxf`,
      exportBlueprintToDxf(svg),
      'application/dxf',
    );
  };

  const handlePrint = () => {
    window.print();
  };

  const allWarnings = [...calc.rolling.warnings, ...calc.operating.warnings];

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-slate-100 text-slate-900">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-sky-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
            LED
          </div>
          <div>
            <h1 className="text-sm md:text-base font-bold text-slate-900 leading-tight">
              Калькулятор тележки светодиодного экрана
            </h1>
            <p className="text-[11px] text-slate-500">
              Устойчивость без противовеса при перекатывании и с противовесом под нагрузкой
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Пресет тележки"
            value={activePresetId}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 max-w-[260px]"
          >
            {CART_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            {activePresetId === 'custom' && <option value="custom">Пользовательские параметры</option>}
          </select>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5 text-sky-600" />
            SVG чертёж
          </button>

          <button
            type="button"
            onClick={handleDownloadDxf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5 text-sky-600" />
            DXF чертёж
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-600 text-white text-xs font-medium hover:bg-sky-700 shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            Печать / PDF (2 листа)
          </button>
        </div>
      </header>

      {/* Main layout */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 print:hidden">
        <Sidebar input={input} calc={calc} onChange={handleInputChange} />

        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          <StatusBar calc={calc} />

          {/* Warnings banner if any */}
          {allWarnings.length > 0 && (
            <div className="mx-4 mt-3 p-2.5 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <ul className="space-y-0.5 list-disc list-inside">
                {allWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* View Tabs */}
          <div className="px-4 pt-3 flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-slate-200/75 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('3d')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  activeTab === '3d'
                    ? 'bg-white text-sky-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                3D-модель
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('blueprint')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  activeTab === 'blueprint'
                    ? 'bg-white text-sky-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Чертёж (Лист 1)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('calc')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  activeTab === 'calc'
                    ? 'bg-white text-sky-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                Расчёт (Лист 2)
              </button>
            </div>
          </div>

          {/* Active workspace view */}
          <div className="flex-1 p-4 overflow-auto flex flex-col">
            {activeTab === '3d' && <Cart3DView calc={calc} />}

            {activeTab === 'blueprint' && (
              <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden max-w-[1400px] mx-auto w-full">
                <BlueprintSheet calc={calc} />
              </div>
            )}

            {activeTab === 'calc' && <CalculationSheet calc={calc} />}
          </div>
        </main>
      </div>

      {/* Dedicated 2-sheet print layout (and permanent drawing export source) */}
      <div className="hidden print:block">
        <div className="print-page">
          <BlueprintSheet calc={calc} svgRef={exportSvgRef} />
        </div>
        <div className="print-page">
          <CalculationSheet calc={calc} />
        </div>
      </div>
    </div>
  );
}

export default App;
