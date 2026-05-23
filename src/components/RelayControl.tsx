import React from 'react';
import { RelayState, SequenceState, AppLog } from '../types';
import { Power, ToggleLeft, Activity, Play, Square, Settings, RefreshCw, Cpu, Lightbulb, Fan, HelpCircle, Pocket } from 'lucide-react';

interface RelayControlProps {
  relays: RelayState;
  onToggleRelay: (idx: 1 | 2 | 3 | 4) => void;
  onAllOn: () => void;
  onAllOff: () => void;
  sequence: SequenceState;
  onStartSequence: (variant: 1 | 2, delayMs: number) => void;
  onStopSequence: () => void;
}

// Map custom load names for a premium aesthetic
const LOAD_DETAILS = {
  1: { name: 'Lampu Satu', subtitle: 'Main Living Room', pin: 'Pin 5', node: 'Node 01' },
  2: { name: 'Lampu Dua', subtitle: 'Kitchen Area', pin: 'Pin 19', node: 'Node 02' },
  3: { name: 'Lampu Tiga', subtitle: 'Master Bedroom', pin: 'Pin 18', node: 'Node 03' },
  4: { name: 'Lampu Empat', subtitle: 'Outdoor Patio', pin: 'Pin 23', node: 'Node 04' }
};

export default function RelayControl({
  relays,
  onToggleRelay,
  onAllOn,
  onAllOff,
  sequence,
  onStartSequence,
  onStopSequence
}: RelayControlProps) {
  const [delayInput, setDelayInput] = React.useState<number>(sequence.delay || 200);
  const [targetVariant, setTargetVariant] = React.useState<1 | 2>(1);
  const [isSettingDelay, setIsSettingDelay] = React.useState(false);

  React.useEffect(() => {
    if (sequence.state === 2) {
      setIsSettingDelay(false);
    }
  }, [sequence.state]);

  const handleSeqInitiate = (variant: 1 | 2) => {
    setTargetVariant(variant);
    setIsSettingDelay(true);
  };

  const handleSeqStart = () => {
    if (delayInput < 50 || delayInput > 500) return;
    onStartSequence(targetVariant, delayInput);
    setIsSettingDelay(false);
  };

  return (
    <div className="space-y-6">
      {/* Manual Operation Grid */}
      <div className="bg-slate-900 border border-slate-850 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Cpu className="h-5 w-5 text-cyan-400" />
              KONTROL MANUAL RELAY
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Operasikan 4-Channel SSR/Relay secara independen atau sekaligus.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={onAllOn}
              className="px-5 py-2.5 bg-slate-100 hover:bg-white text-slate-950 font-bold rounded-xl text-xs transition-all duration-200 flex items-center gap-1.5 active:scale-95 shadow-md"
            >
              <Power className="h-3.5 w-3.5" />
              NYALAKAN SEMUA
            </button>
            <button
              onClick={onAllOff}
              className="px-5 py-2.5 bg-slate-800 hover:bg-slate-750 text-white font-bold rounded-xl border border-slate-700 text-xs transition-all duration-200 flex items-center gap-1.5 active:scale-95"
            >
              <Power className="h-3.5 w-3.5 text-slate-400" />
              MATIKAN SEMUA
            </button>
          </div>
        </div>

        {/* 4 Cards following the requested Geometric Balance Design HTML style exactly */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {([1, 2, 3, 4] as const).map((id) => {
            const state = relays[id];
            const load = LOAD_DETAILS[id];

            return (
              <div
                key={id}
                className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col justify-between h-[210px] shadow-sm relative overflow-hidden"
              >
                {/* Visual active background glow */}
                {state && (
                  <div className="absolute top-0 right-0 h-32 w-32 rounded-full bg-cyan-500/10 blur-[48px] -mr-12 -mt-12" />
                )}

                <div className="flex justify-between items-start z-10">
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded uppercase tracking-wider font-mono ${
                    state 
                      ? 'bg-cyan-500/10 text-cyan-400' 
                      : 'bg-slate-800 text-slate-500'
                  }`}>
                    {load.node}
                  </span>
                  
                  {state ? (
                    <div className="w-4 h-4 rounded-full bg-cyan-500 shadow-[0_0_12px_rgba(6,182,212,0.6)] animate-pulse" />
                  ) : (
                    <div className="w-4 h-4 rounded-full bg-slate-750" />
                  )}
                </div>

                <div className="z-10 mt-2">
                  <h2 className="text-xl font-bold text-white tracking-tight">{load.name}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">{load.subtitle}</p>
                  <p className="text-[10px] font-mono text-slate-500 uppercase mt-1">{load.pin}</p>
                </div>

                {/* Left/Right buttons match standard ON/OFF states */}
                <div className="flex gap-2 z-10 mt-3">
                  <button
                    onClick={() => { if (!state) onToggleRelay(id); }}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                      state
                        ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/10'
                        : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700/60'
                    }`}
                  >
                    ON
                  </button>
                  <button
                    onClick={() => { if (state) onToggleRelay(id); }}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                      !state
                        ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                        : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700/60'
                    }`}
                  >
                    OFF
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sequence Panel */}
      <div className="bg-slate-900 border border-slate-850 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Activity className="h-5 w-5 text-cyan-400" />
              MESIN SEQUENCE OTOMATIS (LOOP)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Menyalakan pin secara berurutan dalam interval kecepatan tinggi berbasis non-blocking.
            </p>
          </div>

          {sequence.state === 2 && (
            <button
              onClick={onStopSequence}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-2 rounded-xl text-xs transition-all duration-200 flex items-center gap-2 uppercase tracking-wider"
            >
              <Square className="h-3.5 w-3.5 fill-white" />
              STOP VARIASI
            </button>
          )}
        </div>

        {/* Dynamic States inside grid */}
        {sequence.state === 0 && !isSettingDelay && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              onClick={() => handleSeqInitiate(1)}
              className="group text-left p-5 rounded-2xl border border-slate-800 bg-slate-950/40 hover:bg-slate-950/80 hover:border-cyan-500 flex items-center px-6 gap-4 transition-all"
            >
              <div className="w-8 h-8 bg-slate-800 group-hover:bg-cyan-500/20 rounded-full flex items-center justify-center text-cyan-400 font-bold italic transition-colors">
                1
              </div>
              <div className="text-left flex-1">
                <p className="text-white font-bold text-sm">Sequence Maju</p>
                <p className="text-[10px] text-slate-500 mt-0.5">1 → 2 → 3 → 4 (Looping)</p>
              </div>
            </button>

            <button
              onClick={() => handleSeqInitiate(2)}
              className="group text-left p-5 rounded-2xl border border-slate-800 bg-slate-950/40 hover:bg-slate-950/80 hover:border-cyan-500 flex items-center px-6 gap-4 transition-all"
            >
              <div className="w-8 h-8 bg-slate-800 group-hover:bg-cyan-500/20 rounded-full flex items-center justify-center text-cyan-400 font-bold italic transition-colors">
                2
              </div>
              <div className="text-left flex-1">
                <p className="text-white font-bold text-sm">Sequence Mundur</p>
                <p className="text-[10px] text-slate-500 mt-0.5">4 → 3 → 2 → 1 (Looping)</p>
              </div>
            </button>
          </div>
        )}

        {/* Stage 1: Setting Delay before starting */}
        {isSettingDelay && (
          <div className="p-5 rounded-2xl border border-slate-800 bg-slate-950/80 animate-in zoom-in-95 duration-200">
            <h3 className="text-sm font-bold text-white mb-2">
              🕛 Masukkan Jeda Waktu Antar Relay (Sequence {targetVariant})
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Pilih waktu tunda relay mati ke hidup berikutnya. Rentang batas aman: <code className="text-cyan-400 font-mono">50ms - 500ms</code>.
            </p>

            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="50"
                  max="500"
                  step="10"
                  value={delayInput}
                  onChange={(e) => setDelayInput(Number(e.target.value))}
                  className="flex-1 accent-cyan-500 bg-slate-800 h-2 rounded-lg cursor-pointer"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="50"
                    max="500"
                    value={delayInput}
                    onChange={(e) => setDelayInput(Math.min(500, Math.max(50, Number(e.target.value))))}
                    className="w-20 bg-slate-900 border border-slate-700 text-center text-slate-100 font-mono rounded-lg py-1.5 focus:outline-none focus:border-cyan-500"
                  />
                  <span className="text-xs text-slate-400">ms</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setIsSettingDelay(false)}
                  className="px-4 py-2 border border-slate-700 text-slate-300 hover:text-slate-100 hover:bg-slate-900 rounded-xl text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  onClick={handleSeqStart}
                  className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-950 rounded-xl text-xs font-bold flex items-center gap-1.5"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Mulai Variasi
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stage 2: Running Visualization */}
        {sequence.state === 2 && (
          <div className="p-5 rounded-2xl border border-cyan-800/40 bg-slate-950/80 animate-in fade-in-50 duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="flex h-2.5 w-2.5 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500"></span>
                </span>
                <h4 className="text-sm font-bold text-cyan-400">
                  Sequence {sequence.variant === 1 ? 'Maju' : 'Mundur'} sedang Aktif
                </h4>
              </div>
              <div className="text-xs text-slate-400 font-mono">
                JEDA: <span className="text-cyan-400 font-bold">{sequence.delay} ms</span> | HAL: {sequence.subStep === 0 ? 'ON Phase' : 'OFF Phase'}
              </div>
            </div>

            {/* Simulated LEDs sequence tracking bar */}
            <div className="grid grid-cols-4 gap-2 mb-2 p-2 bg-slate-900 border border-slate-800 rounded-xl">
              {([1, 2, 3, 4] as const).map((id) => {
                const isActiveIndex = sequence.variant === 1 
                  ? (sequence.step === id - 1)
                  : (sequence.step === 4 - id);
                
                const pinNum = id === 1 ? '5' : id === 2 ? '19' : id === 3 ? '18' : '23';

                return (
                  <div
                    key={id}
                    className={`p-3 text-center rounded-lg transition-all duration-200 border flex flex-col items-center gap-1.5 ${
                      isActiveIndex
                        ? 'bg-cyan-950/40 border-cyan-500/40 text-cyan-400 font-bold'
                        : 'bg-slate-950/60 border-slate-850 text-slate-600'
                    }`}
                  >
                    <div className={`h-2.5 w-2.5 rounded-full ${
                      isActiveIndex 
                        ? (sequence.subStep === 0 ? 'bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.6)]' : 'bg-cyan-950 border border-cyan-500') 
                        : 'bg-slate-800'
                    }`} />
                    <span className="text-[10px] font-mono">R{id} (D{pinNum})</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
