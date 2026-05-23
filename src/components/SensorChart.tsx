import React from 'react';
import { SensorReading } from '../types';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Thermometer, Droplets, AlertCircle } from 'lucide-react';

interface SensorChartProps {
  currentReading: SensorReading;
  history: SensorReading[];
}

export default function SensorChart({ currentReading, history }: SensorChartProps) {
  // Simple bar array for the mock bar visualization shown in Geometric Balance template as accent
  const barHeightsTemp = [16, 24, 20, 32, 28];
  const barHeightsHum = [32, 28, 36, 40, 24];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-xl space-y-8 flex flex-col">
      <h3 className="text-slate-550 font-bold uppercase tracking-[0.2em] text-xs">
        Monitoring Sensor DHT11 Realtime
      </h3>

      {/* Grid of indicators with Geometric Balance typography */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Temperature layout */}
        <div className="bg-slate-950/40 border border-slate-850 p-6 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-[170px]">
          <div className="absolute top-0 right-0 h-28 w-28 rounded-full bg-cyan-500/5 blur-[32px] -mr-8 -mt-8" />
          
          <div>
            <p className="text-slate-400 text-xs font-semibold tracking-wider flex items-center gap-1.5 uppercase">
              <Thermometer className="h-4 w-4 text-cyan-400" />
              Suhu (°C)
            </p>
            <div className="text-6xl font-black text-white flex items-start mt-3 tracking-tighter">
              {currentReading.temperature.toFixed(1)}
              <span className="text-2xl text-cyan-400 font-bold mt-1.5">°</span>
            </div>
          </div>

          {/* Spark miniature bar indicator */}
          <div className="h-10 flex items-end gap-1.5 mt-4 z-10">
            {barHeightsTemp.map((h, i) => (
              <div 
                key={i} 
                className={`w-full rounded-sm transition-all duration-300 ${
                  i === 3 
                    ? 'bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.5)]' 
                    : 'bg-slate-800'
                }`}
                style={{ height: `${h}px` }}
              />
            ))}
          </div>
        </div>

        {/* Humidity layout */}
        <div className="bg-slate-950/40 border border-slate-850 p-6 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-[170px]">
          <div className="absolute top-0 right-0 h-28 w-28 rounded-full bg-cyan-500/5 blur-[32px] -mr-8 -mt-8" />
          
          <div>
            <p className="text-slate-400 text-xs font-semibold tracking-wider flex items-center gap-1.5 uppercase">
              <Droplets className="h-4 w-4 text-cyan-400" />
              Kelembaban (%)
            </p>
            <div className="text-6xl font-black text-white flex items-start mt-3 tracking-tighter">
              {Math.round(currentReading.humidity)}
              <span className="text-2xl text-cyan-400 font-bold mt-1.5">%</span>
            </div>
          </div>

          {/* Spark miniature bar indicator */}
          <div className="h-10 flex items-end gap-1.5 mt-4 z-10">
            {barHeightsHum.map((h, i) => (
              <div 
                key={i} 
                className={`w-full rounded-sm transition-all duration-300 ${
                  i === 3 
                    ? 'bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.5)]' 
                    : 'bg-slate-800'
                }`}
                style={{ height: `${h}px` }}
              />
            ))}
          </div>
        </div>

        {/* Heat Index feels-like */}
        <div className="bg-slate-950/40 border border-slate-850 p-6 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-[170px]">
          <div className="absolute top-0 right-0 h-28 w-28 rounded-full bg-cyan-500/5 blur-[32px] -mr-8 -mt-8" />
          
          <div>
            <p className="text-slate-400 text-xs font-semibold tracking-wider flex items-center gap-1.5 uppercase">
              <AlertCircle className="h-4 w-4 text-cyan-400" />
              Indeks Panas (Feels Like)
            </p>
            <div className="text-6xl font-black text-white flex items-start mt-3 tracking-tighter">
              {currentReading.heatIndex.toFixed(1)}
              <span className="text-2xl text-cyan-400 font-bold mt-1.5">°</span>
            </div>
          </div>

          {/* Graphic balance layout support */}
          <div className="text-[10px] font-mono text-slate-500 pt-5 border-t border-slate-900 z-10">
            STANDAR PERSEPSI INDEKS PANAS INDONESIA
          </div>
        </div>
      </div>

      {/* Chart container */}
      <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 md:p-6 shadow-inner">
        <h3 className="text-xs font-semibold text-slate-300 mb-4 font-mono uppercase tracking-wider">
          📈 GRAFIK TREN SUHU & KELEMBABAN TERKINI
        </h3>

        {history.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-slate-500 text-sm">
            Menanti data sensor dari ESP32...
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history} margin={{ top: 10, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#08b6d2" stopOpacity={0.25}/>
                    <stop offset="95%" stopColor="#08b6d2" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorHum" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis 
                  dataKey="timestamp" 
                  stroke="#475569" 
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  stroke="#475569" 
                  fontSize={10} 
                  tickLine={false} 
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#020617',
                    borderColor: '#1e293b',
                    borderRadius: '12px',
                    fontSize: '11px',
                    color: '#e2e8f0',
                    fontFamily: 'monospace'
                  }}
                />
                <Area 
                  name="Suhu (°C)" 
                  type="monotone" 
                  dataKey="temperature" 
                  stroke="#08b6d2" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorTemp)" 
                />
                <Area 
                  name="Kelembaban (%)" 
                  type="monotone" 
                  dataKey="humidity" 
                  stroke="#3b82f6" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorHum)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
