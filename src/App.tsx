import React from 'react';
import { RelayState, SequenceState, SensorReading, ConnectionConfig, AppLog } from './types';
import EspConfig from './components/EspConfig';
import RelayControl from './components/RelayControl';
import SensorChart from './components/SensorChart';
import VoiceCommand from './components/VoiceCommand';
import { Cpu, Wifi, HelpCircle, FileText, Database, Radio, ListFilter, Play, Volume2, Clock, Trash2, ShieldAlert } from 'lucide-react';

const INITIAL_RELAYS: RelayState = {
  1: false,
  2: false,
  3: false,
  4: false
};

const INITIAL_SEQUENCE: SequenceState = {
  state: 0,
  variant: 1,
  delay: 200,
  step: 0,
  subStep: 0
};

const normalizeIp = (ip: string) => {
  const trimmed = ip.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `http://${trimmed}`;
};

export default function App() {
  // 1. CONFIG STATE
  const [config, setConfig] = React.useState<ConnectionConfig>(() => {
    const saved = localStorage.getItem('esp_connection_cfg');
    const parsed = saved ? JSON.parse(saved) : {};
    return {
      ipAddress: parsed.ipAddress || 'http://192.168.1.100',
      useDirectIp: parsed.useDirectIp || false,
      status: parsed.status || 'idle',
      telegramToken: parsed.telegramToken || '8824526426:AAF7qQHElLDsfHkv0bY_cJDgsv33YGxG73U',
      telegramChatId: parsed.telegramChatId || '8895326060',
      telegramNotificationsEnabled: parsed.telegramNotificationsEnabled !== undefined ? parsed.telegramNotificationsEnabled : true
    };
  });

  // 2. RELAY STATE
  const [relays, setRelays] = React.useState<RelayState>(INITIAL_RELAYS);

  // 3. SEQUENCE STATE
  const [sequence, setSequence] = React.useState<SequenceState>(INITIAL_SEQUENCE);

  // 4. SENSOR READINGS TELEMETRY
  const [currentSensor, setCurrentSensor] = React.useState<SensorReading>({
    temperature: 28.4,
    humidity: 65.2,
    heatIndex: 30.1,
    timestamp: new Date().toLocaleTimeString()
  });

  const [sensorHistory, setSensorHistory] = React.useState<SensorReading[]>([]);

  // 5. SYSTEM LOGS
  const [logs, setLogs] = React.useState<AppLog[]>([]);

  // 6. REAL-TIME LOCAL CLOCK
  const [currentTime, setCurrentTime] = React.useState('');

  // Save config on changes
  React.useEffect(() => {
    localStorage.setItem('esp_connection_cfg', JSON.stringify(config));
  }, [config]);

  // Clock trigger
  React.useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      setCurrentTime(now.toLocaleString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Log append helper
  const addLog = React.useCallback((log: Omit<AppLog, 'id' | 'timestamp'>) => {
    const newLog: AppLog = {
      ...log,
      id: Math.random().toString(36).substring(3, 9),
      timestamp: new Date().toLocaleTimeString('id-ID', { hour12: false })
    };
    setLogs(prev => [newLog, ...prev].slice(0, 50)); // Keep last 50
  }, []);

  // Telegram Notification Sender
  const sendTelegramNotification = React.useCallback(async (message: string) => {
    if (config.telegramNotificationsEnabled === false) return;
    const token = config.telegramToken || '8824526426:AAF7qQHElLDsfHkv0bY_cJDgsv33YGxG73U';
    const chatId = config.telegramChatId || '8895326060';

    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: 'Markdown'
        })
      });

      if (response.ok) {
        addLog({ type: 'success', message: `Notifikasi Telegram berhasil dikirim!` });
      } else {
        const errorData = await response.json().catch(() => ({}));
        addLog({ type: 'error', message: `Telegram API error: ${errorData.description || 'Gagal mengirim'}` });
      }
    } catch (err: any) {
      addLog({ type: 'error', message: `Gagal mengirim notifikasi Telegram: ${err.message}` });
    }
  }, [config.telegramToken, config.telegramChatId, config.telegramNotificationsEnabled, addLog]);

  // Initialize logs & base history
  React.useEffect(() => {
    addLog({ type: 'success', message: 'Panel Kontrol IoT Nexus ESP32 berhasil dimuat.' });
    addLog({ type: 'info', message: 'Silakan aktifkan mikrofon atau pilih Direct IP jika board Anda aktif di jaringan WiFi.' });

    // Generate pre-loaded historical charts
    const baseHistory: SensorReading[] = [];
    let temp = 27.8;
    let hum = 68.1;
    for (let i = 12; i > 0; i--) {
      const pastTime = new Date(Date.now() - i * 5000);
      temp += (Math.random() - 0.5) * 0.4;
      hum += (Math.random() - 0.5) * 0.8;
      
      // Calculate simple heat index representation
      const hi = temp + (0.05 * hum);

      baseHistory.push({
        temperature: parseFloat(temp.toFixed(1)),
        humidity: parseFloat(hum.toFixed(1)),
        heatIndex: parseFloat(hi.toFixed(1)),
        timestamp: pastTime.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
      });
    }
    setSensorHistory(baseHistory);
  }, [addLog]);

  // --------------------------------------------------------
  // SIMULATOR OR TELEMETRY READER - POLLING LOOP
  // --------------------------------------------------------
  React.useEffect(() => {
    const handleSensorQuery = async () => {
      if (config.useDirectIp && config.status === 'connected') {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 2000);
          const response = await fetch(`${normalizeIp(config.ipAddress)}/state`, {
            signal: controller.signal,
            mode: 'cors'
          });
          clearTimeout(timeoutId);

          if (response.ok) {
            const data = await response.json();
            
            // Sync status
            if (data.relays) {
              setRelays({
                1: !!data.relays["1"],
                2: !!data.relays["2"],
                3: !!data.relays["3"],
                4: !!data.relays["4"]
              });
            }

            if (data.sequence) {
              setSequence(prev => ({
                ...prev,
                state: data.sequence.state as 0 | 1 | 2,
                variant: data.sequence.variant as 1 | 2,
                delay: data.sequence.delay || prev.delay
              }));
            }

            if (data.sensors) {
              const newRead: SensorReading = {
                temperature: parseFloat(data.sensors.temperature || 0),
                humidity: parseFloat(data.sensors.humidity || 0),
                heatIndex: parseFloat(data.sensors.heatIndex || 0),
                timestamp: new Date().toLocaleTimeString('id-ID', { hour12: false })
              };
              setCurrentSensor(newRead);
              setSensorHistory(prev => [...prev.slice(-15), newRead]);
            }
          }
        } catch (err) {
          console.error("Failed to query direct IP sensors, fallback to sim", err);
        }
      } else {
        // Mode Simulation - fluctuate sensor readings
        setCurrentSensor(prev => {
          const deltaT = (Math.random() - 0.5) * 0.2;
          const deltaH = (Math.random() - 0.5) * 0.5;
          const nextT = Math.max(24, Math.min(36, prev.temperature + deltaT));
          const nextH = Math.max(45, Math.min(95, prev.humidity + deltaH));
          const nextHI = nextT + (nextH * 0.04) + (Math.random() * 0.1);

          const newReading: SensorReading = {
            temperature: parseFloat(nextT.toFixed(1)),
            humidity: parseFloat(nextH.toFixed(1)),
            heatIndex: parseFloat(nextHI.toFixed(1)),
            timestamp: new Date().toLocaleTimeString('id-ID', { hour12: false })
          };

          setSensorHistory(hist => [...hist.slice(-15), newReading]);
          return newReading;
        });
      }
    };

    const interval = setInterval(handleSensorQuery, 4000);
    return () => clearInterval(interval);
  }, [config]);

  // --------------------------------------------------------
  // SIMULATOR SEQUENCE TICK (NON-BLOCKING AUTOMATION)
  // --------------------------------------------------------
  React.useEffect(() => {
    if (config.useDirectIp && config.status === 'connected') {
      // In direct IP connection mode, the physical ESP32 manages sequence ticks,
      // so the browser just reads state and does not run a timer loop.
      return;
    }

    if (sequence.state !== 2) return;

    let timer: NodeJS.Timeout;
    const seqOrder = sequence.variant === 1 ? [1, 2, 3, 4] : [4, 3, 2, 1];

    const runTick = () => {
      setSequence(prev => {
        const nextSubStep = prev.subStep === 0 ? 1 : 0;
        let nextStep = prev.step;

        if (prev.subStep === 1) {
          nextStep = (prev.step + 1) % 4;
        }

        const activeRelayId = seqOrder[prev.step] as 1 | 2 | 3 | 4;

        setRelays(r => {
          const updated = { ...INITIAL_RELAYS };
          // If onPhase (subStep 0), set active true
          if (prev.subStep === 0) {
            updated[activeRelayId] = true;
          } else {
            updated[activeRelayId] = false;
          }
          return updated;
        });

        // Loop next interval
        timer = setTimeout(runTick, prev.delay);

        return {
          ...prev,
          subStep: nextSubStep,
          step: nextStep
        };
      });
    };

    // Begin sequence
    timer = setTimeout(runTick, sequence.delay);

    return () => clearTimeout(timer);
  }, [sequence.state, sequence.variant, sequence.delay, config.useDirectIp, config.status]);

  // --------------------------------------------------------
  // COMMAND EXECUTION (CHANNELS)
  // --------------------------------------------------------
  const executeRelayToggle = async (id: 1 | 2 | 3 | 4, targetState?: boolean) => {
    // Determine target
    const current = relays[id];
    const target = targetState !== undefined ? targetState : !current;

    if (sequence.state === 2) {
      addLog({ type: 'warning', message: 'Tindakan diblokir. Sequence sedang berjalan! Hentikan sequence dahulu.' });
      return;
    }

    const relayInfo = {
      1: { name: 'Lampu Satu', pin: 'Pin 5' },
      2: { name: 'Lampu Dua', pin: 'Pin 19' },
      3: { name: 'Lampu Tiga', pin: 'Pin 18' },
      4: { name: 'Lampu Empat', pin: 'Pin 23' }
    }[id];

    addLog({ 
      type: 'info', 
      message: `Mengubah Relay ${id} (${relayInfo.name}) menjadi [${target ? 'ON' : 'OFF'}]`
    });

    let successStr = '';

    if (config.useDirectIp && config.status === 'connected') {
      try {
        const response = await fetch(`${normalizeIp(config.ipAddress)}/control?relay=${id}&state=${target ? 'on' : 'off'}`, {
          mode: 'cors'
        });
        if (response.ok) {
          setRelays(prev => ({ ...prev, [id]: target }));
          addLog({ type: 'success', message: `Relay ${id} diperbarui via Direct IP!` });
          successStr = `🔌 *Dashboard (Web Direct):* ${target ? 'Menyalakan' : 'Mematikan'} ${relayInfo.name} (${relayInfo.pin})`;
        } else {
          throw new Error(`Device HTTP Error: ${response.status}`);
        }
      } catch (err: any) {
        addLog({ type: 'error', message: `Gagal kontrol via Direct IP: ${err.message}. Memicu virtual bypass.` });
        setRelays(prev => ({ ...prev, [id]: target }));
        successStr = `⚠️ *Dashboard (Bypass):* ${target ? 'Menyalakan' : 'Mematikan'} ${relayInfo.name} (${relayInfo.pin})`;
      }
    } else {
      // Offline local update
      setRelays(prev => ({ ...prev, [id]: target }));
      addLog({ type: 'success', message: `Relay ${id} diperbarui (Simulasi)` });
      successStr = `🤖 *Dashboard (Simulasi):* ${target ? 'Menyalakan' : 'Mematikan'} ${relayInfo.name} (${relayInfo.pin})`;
    }

    if (successStr) {
      sendTelegramNotification(successStr);
    }
  };

  const executeAllRelays = async (on: boolean) => {
    if (sequence.state === 2) {
      addLog({ type: 'warning', message: 'Tindakan diblokir. Sequence sedang berjalan!' });
      return;
    }

    addLog({ type: 'info', message: on ? 'Menyalakan semua relay sekaligus...' : 'Mematikan semua relay sekaligus...' });

    let successStr = '';

    if (config.useDirectIp && config.status === 'connected') {
      try {
        const response = await fetch(`${normalizeIp(config.ipAddress)}/all?state=${on ? 'on' : 'off'}`, {
          mode: 'cors'
        });
        if (response.ok) {
          setRelays({ 1: on, 2: on, 3: on, 4: on });
          addLog({ type: 'success', message: `Seluruh relay diperbarui via Direct IP!` });
          successStr = `${on ? '✅' : '❌'} *Dashboard (Web Direct):* ${on ? 'Menyalakan' : 'Mematikan'} Semua Lampu`;
        } else {
          throw new Error('Device response failed');
        }
      } catch (err: any) {
        addLog({ type: 'error', message: `Gagal direct IP: ${err.message}. Memicu virtual bypass.` });
        setRelays({ 1: on, 2: on, 3: on, 4: on });
        successStr = `${on ? '✅' : '❌'} *Dashboard (Bypass):* ${on ? 'Menyalakan' : 'Mematikan'} Semua Lampu`;
      }
    } else {
      setRelays({ 1: on, 2: on, 3: on, 4: on });
      addLog({ type: 'success', message: on ? 'Semua relay ON (Simulasi)' : 'Semua relay OFF (Simulasi)' });
      successStr = `🤖 *Dashboard (Simulasi):* ${on ? 'Menyalakan' : 'Mematikan'} Semua Lampu`;
    }

    if (successStr) {
      sendTelegramNotification(successStr);
    }
  };

  const executeStartSequence = async (variant: 1 | 2, delayMs: number) => {
    addLog({ 
      type: 'info', 
      message: `Memulai Sequence ${variant} dengan Jedaan ${delayMs}ms...` 
    });

    let successStr = '';

    if (config.useDirectIp && config.status === 'connected') {
      try {
        const response = await fetch(`${normalizeIp(config.ipAddress)}/sequence?command=start&variant=${variant}&delay=${delayMs}`, {
          mode: 'cors'
        });
        if (response.ok) {
          setSequence({
            state: 2,
            variant,
            delay: delayMs,
            step: 0,
            subStep: 0
          });
          addLog({ type: 'success', message: `Sequence ${variant} berhasil dimulai di modul ESP32!` });
          successStr = `🔁 *Dashboard (Web Direct):* Memulai Sequence ${variant} (${variant === 1 ? '1→2→3→4' : '4→3→2→1'}) Jeda ${delayMs}ms`;
        } else {
          throw new Error('Gagal mengirim sequence');
        }
      } catch (err: any) {
        addLog({ type: 'error', message: `Gagal Direct IP: ${err.message}. Membuka simulator lokal.` });
        setSequence({
          state: 2,
          variant,
          delay: delayMs,
          step: 0,
          subStep: 0
        });
        successStr = `⚠️ *Dashboard (Bypass):* Memulai Sequence ${variant} (${variant === 1 ? '1→2→3→4' : '4→3→2→1'}) Jeda ${delayMs}ms`;
      }
    } else {
      setSequence({
        state: 2,
        variant,
        delay: delayMs,
        step: 0,
        subStep: 0
      });
      addLog({ type: 'success', message: `Sequence ${variant} lokal berjalan otomatis.` });
      successStr = `🤖 *Dashboard (Simulasi):* Memulai Sequence ${variant} (${variant === 1 ? '1→2→3→4' : '4→3→2→1'}) Jeda ${delayMs}ms`;
    }

    if (successStr) {
      sendTelegramNotification(successStr);
    }
  };

  const executeStopSequence = async () => {
    addLog({ type: 'info', message: 'Mengirim sinyal stop sequence...' });
    
    let successStr = '';

    if (config.useDirectIp && config.status === 'connected') {
      try {
        const response = await fetch(`${normalizeIp(config.ipAddress)}/sequence?command=stop`, {
          mode: 'cors'
        });
        if (response.ok) {
          setSequence(INITIAL_SEQUENCE);
          setRelays(INITIAL_RELAYS);
          addLog({ type: 'success', message: 'Sequence dihentikan pada ESP32!' });
          successStr = `⏹️ *Dashboard (Web Direct):* Menghentikan Sequence Relay (Semua Lampu OFF)`;
        } else {
          throw new Error('Gagal meghentikan di device');
        }
      } catch (err: any) {
        addLog({ type: 'error', message: `Gagal direct IP: ${err.message}. Memaksa reset lokal.` });
        setSequence(INITIAL_SEQUENCE);
        setRelays(INITIAL_RELAYS);
        successStr = `⏹️ *Dashboard (Bypass):* Menghentikan Sequence Relay (Semua Lampu OFF)`;
      }
    } else {
      setSequence(INITIAL_SEQUENCE);
      setRelays(INITIAL_RELAYS);
      addLog({ type: 'success', message: 'Sequence dihentikan (Simulasi)' });
      successStr = `🤖 *Dashboard (Simulasi):* Menghentikan Sequence Relay (Semua Lampu OFF)`;
    }

    if (successStr) {
      sendTelegramNotification(successStr);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans pb-12 selection:bg-indigo-500 selection:text-white antialiased">
      {/* HEADER SECTION */}
      <header className="border-b border-slate-900 bg-slate-900/60 backdrop-blur-md sticky top-0 z-45 px-4 lg:px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-cyan-400 flex items-center justify-center shadow-lg shadow-cyan-950/50">
              <Cpu className="h-5 w-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold tracking-tight text-white text-base">NEXUS Smart IoT Dashboard</h1>
                <span className="bg-cyan-500/10 text-cyan-400 text-[9px] font-bold px-2 py-0.5 rounded border border-cyan-500/20 uppercase font-mono tracking-wider">
                  Firmware v2.1
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">Model Kontrol 4-Relay & Telemetri Sensor DHT11 Terintegrasi</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            {/* Direct IP Badgeline */}
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold tracking-wide border ${
              config.useDirectIp
                ? config.status === 'connected'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                  : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}>
              <Wifi className={`h-3.5 w-3.5 ${config.useDirectIp && config.status === 'connected' ? 'text-cyan-400 animate-pulse' : ''}`} />
              <span className="hidden sm:inline text-[10px] text-slate-500">MODE:</span>
              <span className="text-[10px]">{config.useDirectIp ? (config.status === 'connected' ? 'DIRECT WIFI [LIVE]' : 'IP DISCONNECTED') : 'OFFLINE SIMULATOR'}</span>
            </div>

            {/* Local Clock */}
            <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-350 font-mono font-semibold">
              <Clock className="h-3.5 w-3.5 text-cyan-500" />
              <span>{currentTime || '00:00:00'}</span>
            </div>
          </div>
        </div>
      </header>

      {/* METRIC GRIDS & MAIN SECTIONS */}
      <main className="max-w-7xl mx-auto px-4 lg:px-8 mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT 8 COLUMNS: Dashboard Controls */}
          <div className="lg:col-span-8 space-y-6">
            <EspConfig 
              config={config} 
              onChange={setConfig} 
              onAddLog={addLog} 
            />

            <RelayControl
              relays={relays}
              onToggleRelay={(idx) => executeRelayToggle(idx)}
              onAllOn={() => executeAllRelays(true)}
              onAllOff={() => executeAllRelays(false)}
              sequence={sequence}
              onStartSequence={(v, d) => executeStartSequence(v, d)}
              onStopSequence={executeStopSequence}
            />

            <SensorChart 
              currentReading={currentSensor} 
              history={sensorHistory} 
            />
          </div>

          {/* RIGHT 4 COLUMNS: Side Logs & Voice Control */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Microphone Control */}
            <VoiceCommand
              onToggleRelay={(idx, state) => executeRelayToggle(idx, state)}
              onAllOn={() => executeAllRelays(true)}
              onAllOff={() => executeAllRelays(false)}
              onStartSequence={(v, d) => executeStartSequence(v, d)}
              onStopSequence={executeStopSequence}
              onAddLog={addLog}
            />

            {/* Scrolling Logs Terminal */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col h-[400px]">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
                <div>
                    <h3 className="text-xs font-bold text-white flex items-center gap-1.5 font-mono uppercase tracking-[0.1em]">
                      <Database className="h-4 w-4 text-cyan-400" />
                      Terminal Log Sistem
                    </h3>
                  <p className="text-[10px] text-slate-400">Arus telegram & aktivitas websocket server lokal.</p>
                </div>
                <button
                  onClick={() => setLogs([])}
                  disabled={logs.length === 0}
                  className="p-1 px-2.5 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-rose-400 rounded-lg text-[10px] font-mono border border-slate-800 flex items-center gap-1"
                >
                  <Trash2 className="h-3 w-3" />
                  BERSIHKAN
                </button>
              </div>

              {/* Log List Output */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-xs font-mono">
                {logs.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-600 text-[11px] italic">
                    Belum ada sinyal atau operasi telemetri...
                  </div>
                ) : (
                  logs.map((log) => (
                    <div 
                      key={log.id} 
                      className="p-2.5 rounded-lg border border-slate-850/60 bg-slate-950/70 flex items-start gap-2.5 leading-snug"
                    >
                      <span className="text-slate-650 text-[10px] mt-0.5 shrink-0">{log.timestamp}</span>
                      
                      <div className="flex-1">
                        <span className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded mr-1.5 font-mono ${
                          log.type === 'success' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                          log.type === 'warning' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                          log.type === 'error' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                          log.type === 'speech' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' :
                          'bg-sky-500/10 text-sky-400 border border-sky-500/20'
                        }`}>
                          {log.type.toUpperCase()}
                        </span>
                        <span className="text-slate-200 font-sans text-[11px]">{log.message}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Quick Informational Notice */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex gap-3 text-xs text-slate-400 leading-normal">
              <ShieldAlert className="h-4.5 w-4.5 text-blue-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-300">Bagaimana Cara Mengurangi Delay?</strong>
                <p className="mt-1">
                  Kontrol menggunakan Telegram Bot memiliki tunda rute server (~1-2 detik). Melalui **Direct IP mode**, kontrol dilakukan langsung lewat WiFi rumah Anda. Latensi berkurang drastis di bawah milidetik!
                </p>
              </div>
            </div>

          </div>

        </div>
      </main>
    </div>
  );
}
