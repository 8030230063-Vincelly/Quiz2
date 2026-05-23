import React from 'react';
import { ConnectionConfig, AppLog } from '../types';
import { Wifi, WifiOff, Globe, Server, CheckCircle2, AlertTriangle, Play } from 'lucide-react';

interface EspConfigProps {
  config: ConnectionConfig;
  onChange: (newConfig: ConnectionConfig) => void;
  onAddLog: (log: Omit<AppLog, 'id' | 'timestamp'>) => void;
}

export default function EspConfig({ config, onChange, onAddLog }: EspConfigProps) {
  const [testing, setTesting] = React.useState(false);

  const normalizeIp = (ip: string) => {
    const trimmed = ip.trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return `http://${trimmed}`;
  };

  const testConnection = async () => {
    const formattedIp = normalizeIp(config.ipAddress);
    // Sync direct formatted state back
    onChange({ ...config, ipAddress: formattedIp, status: 'idle' });

    setTesting(true);
    onAddLog({
      type: 'info',
      message: `Menguji koneksi ke tingkat IP ESP32: ${formattedIp}...`
    });

    try {
      // We will perform a fetch with a low timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      // We append a simple standard endpoint block
      const response = await fetch(`${formattedIp}/state`, {
        signal: controller.signal,
        mode: 'cors'
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        onChange({ ...config, ipAddress: formattedIp, status: 'connected', lastError: undefined });
        onAddLog({
          type: 'success',
          message: `Berhasil terhubung ke ESP32 secara langsung di ${formattedIp}!`
        });
      } else {
        throw new Error(`Koneksi HTTP ditolak dengan status: ${response.status}`);
      }
    } catch (err: any) {
      let errMsg = err.name === 'AbortError' ? 'Koneksi Timeout (ESP32 tidak merespon)' : err.message;
      
      // If we are on HTTPS and it failed with a fetch error, it could be mixed content restriction
      if (window.location.protocol === 'https:' && formattedIp.startsWith('http://') && (err.name === 'TypeError' || err.message?.includes('failed to fetch') || err.message?.includes('Failed to fetch'))) {
        errMsg = `Blocked: Mixed Content (Browser melarang request HTTP lokal dari halaman HTTPS)`;
      }

      onChange({ ...config, ipAddress: formattedIp, status: 'error', lastError: errMsg });
      onAddLog({
        type: 'warning',
        message: `Gagal Direct IP: ${errMsg}. Beralih ke Mode Simulator.`
      });
    } finally {
      setTesting(false);
    }
  };

  const handleIpToggle = (checked: boolean) => {
    onChange({ ...config, useDirectIp: checked });
    onAddLog({
      type: 'info',
      message: checked 
        ? `Mode Akses Langsung (Direct IP) diaktifkan.` 
        : `Mode Simulator diaktifkan (Kontrol virtual offline).`
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Server className="h-5 w-5 text-cyan-400" />
            KONFIGURASI KONEKSI ESP32
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Gunakan Direct IP untuk koneksi lokal berkecepatan tinggi tanpa latency internet Telegram.
          </p>
        </div>

        {/* Mode Toggle with premium cyan accents */}
        <div className="flex items-center bg-slate-950 p-1.5 rounded-xl border border-slate-850 self-start md:self-auto">
          <button
            onClick={() => handleIpToggle(false)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-2 ${
              !config.useDirectIp
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            VIRTUAL SIMULATOR
          </button>
          <button
            onClick={() => handleIpToggle(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-2 ${
              config.useDirectIp
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wifi className="h-3.5 w-3.5" />
            DIRECT IP (LOW DELAY)
          </button>
        </div>
      </div>

      {config.useDirectIp && (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Alamat IP ESP32 (dengan Protokol)</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Contoh: http://192.168.1.100"
                  value={config.ipAddress}
                  onChange={(e) => onChange({ ...config, ipAddress: e.target.value, status: 'idle' })}
                  onBlur={() => {
                    const formatted = normalizeIp(config.ipAddress);
                    if (formatted !== config.ipAddress) {
                      onChange({ ...config, ipAddress: formatted, status: 'idle' });
                    }
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-slate-200 font-mono text-sm focus:outline-none focus:border-blue-500 transition-colors"
                />
                <span className="absolute right-3 top-3 text-xs text-slate-500 font-mono">
                  Port: 80
                </span>
              </div>
            </div>

            <div className="flex items-end">
              <button
                onClick={testConnection}
                disabled={testing || !config.ipAddress}
                className="w-full bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:text-slate-600 text-slate-200 font-medium py-2.5 px-4 rounded-xl border border-slate-700 hover:border-slate-600 active:bg-slate-800 transition-all text-sm flex items-center justify-center gap-2"
              >
                {testing ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-300 border-t-transparent" />
                    Menguji...
                  </>
                ) : (
                  <>
                    <Wifi className="h-4 w-4 text-emerald-400" />
                    Uji Hubungan IP
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Connection Status Indicator */}
          <div className="p-3.5 rounded-xl border flex items-start gap-3 bg-slate-950/60 border-slate-800">
            {config.status === 'connected' && (
              <>
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-semibold text-slate-200">Terbuka Langsung ke ESP32</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Semua perintah kontrol dan sensor dibaca real-time langsung ke alamat lokal <code className="text-emerald-400 font-mono">{config.ipAddress}</code>. Kecepatan transmisi maksimal (delay &lt; 50ms).
                  </p>
                </div>
              </>
            )}

            {config.status === 'idle' && (
              <>
                <Wifi className="h-5 w-5 text-slate-500 shrink-0 mt-0.5 animate-pulse" />
                <div>
                  <h4 className="text-xs font-semibold text-slate-300">Konfigurasi Belum Diuji</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Masukkan IP ESP32 diatas dan klik tombol "Uji Hubungan IP". Jika belum terhubung, antarmuka akan menjalankan Simulator virtual secara otomatis.
                  </p>
                </div>
              </>
            )}

            {config.status === 'testing' && (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-400 border-t-transparent shrink-0 mt-1" />
                <div>
                  <h4 className="text-xs font-semibold text-slate-300">Sedang Mengirim Sinyal Uji...</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Memanggil route HTTP <code className="text-slate-300 font-mono">/state</code> pada alamat host tujuan Anda. Harap pastikan ESP32 Anda telah terprogram dengan CORS diaktifkan.
                  </p>
                </div>
              </>
            )}

            {config.status === 'error' && (
              <>
                <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-xs font-semibold text-amber-400">Gagal Tersambung (Mode Simulator Aktif)</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Kendala: <span className="text-amber-100 font-mono text-[11px]">{config.lastError || "Device Offline"}</span>. 
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Silakan periksa apakah laptop/HP Anda berada dalam **satu jaringan WiFi** yang sama dengan ESP32 (<code className="text-slate-300">"Kocakk"</code>), atau gunakan kode Arduino di bawah yang sudah mendukung Access-Control CORS.
                  </p>

                  <div className="mt-3 p-3.5 bg-cyan-950/40 border border-cyan-500/20 rounded-xl text-xs text-cyan-300 space-y-1.5 font-sans leading-relaxed">
                    <p className="font-bold uppercase tracking-wider text-[10px] text-cyan-400 flex items-center gap-1.5">
                      <span className="flex h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
                      Tips Keamanan Browser (Mengatasi Blocked Mixed Content):
                    </p>
                    <p className="text-[11px] text-slate-300">
                      Karena dashboard ini berjalan di alamat web aman (<code className="text-white">HTTPS</code>) sedangkan ESP32 berjalan di jaringan lokal Anda (<code className="text-white">HTTP</code>), browser Anda secara default akan memblokir request karena alasan keamanan. Ikuti cara berikut untuk mengizinkannya:
                    </p>
                    <ul className="list-decimal pl-4 text-[11px] text-slate-300 space-y-1 mt-1">
                      <li>Klik ikon <strong>"Lock" / "Setelan / Tune"</strong> di baris alamat URL browser (samping kiri alamat <code className="text-white">liard-chi.vercel.app</code> atau <code className="text-white">run.app</code>).</li>
                      <li>Pilih menu <strong>Setelan Situs / Site Settings</strong>.</li>
                      <li>Temukan baris bernama <strong>Konten tidak aman / Insecure content</strong>.</li>
                      <li>Ganti nilai dari Blokir (Bawaan) menjadi <strong>Izinkan / Allow</strong>.</li>
                      <li>Muat ulang (Refresh) halaman web ini, dan silakan klik tombol <strong>Uji Hubungan IP</strong> kembali!</li>
                    </ul>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {!config.useDirectIp && (
        <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl flex items-start gap-3">
          <Globe className="h-5 w-5 text-blue-400 shrink-0 mt-0.5 animate-pulse" />
          <div>
            <h4 className="text-xs font-semibold text-slate-200">Mode Simulator Virtual Aktif</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Sistem beroperasi sepenuhnya secara virtual. Anda dapat menguji seluruh fungsi Relay, logika Sequence maju/mundur, respons suara, grafik sensor DHT11, dan menu log visual tanpa perangkat keras fisik!
            </p>
          </div>
        </div>
      )}

      {/* TELEGRAM NOTIFICATION SETTINGS */}
      <div className="mt-6 pt-6 border-t border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <span className="p-0.5 px-2 bg-sky-500/10 text-sky-400 font-mono text-[9px] uppercase font-bold tracking-wider rounded border border-sky-400/20">
              Integrasi Bot
            </span>
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-widest font-mono">
              Notifikasi Telegram Dashboard
            </h3>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={config.telegramNotificationsEnabled !== false}
              onChange={(e) => onChange({ ...config, telegramNotificationsEnabled: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-10 h-5.5 bg-slate-950 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[2px] after:bg-slate-500 peer-checked:after:bg-cyan-400 after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-cyan-950/80 border border-slate-800"></div>
            <span className="ml-3 text-xs font-semibold text-slate-400 select-none">
              {config.telegramNotificationsEnabled !== false ? 'AKTIF' : 'NONAKTIF'}
            </span>
          </label>
        </div>

        {config.telegramNotificationsEnabled !== false && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-300">
            <div>
              <label className="block text-[10px] uppercase font-mono tracking-wider text-slate-500 mb-1.5">Telegram Bot Token</label>
              <input
                type="text"
                value={config.telegramToken || ''}
                placeholder="Masukkan Bot Token"
                onChange={(e) => onChange({ ...config, telegramToken: e.target.value })}
                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-slate-300 font-mono text-xs focus:outline-none focus:border-cyan-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-mono tracking-wider text-slate-500 mb-1.5">Telegram Chat ID</label>
              <input
                type="text"
                value={config.telegramChatId || ''}
                placeholder="Masukkan Chat ID"
                onChange={(e) => onChange({ ...config, telegramChatId: e.target.value })}
                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-slate-300 font-mono text-xs focus:outline-none focus:border-cyan-500 transition-colors"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
