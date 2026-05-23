import React from 'react';
import { Mic, MicOff, Check, Play, Square, Volume2, AlertCircle, HelpCircle, CornerDownRight } from 'lucide-react';
import { AppLog } from '../types';

interface VoiceCommandProps {
  onToggleRelay: (idx: 1 | 2 | 3 | 4, state: boolean) => void;
  onAllOn: () => void;
  onAllOff: () => void;
  onStartSequence: (variant: 1 | 2, delayMs: number) => void;
  onStopSequence: () => void;
  onAddLog: (log: Omit<AppLog, 'id' | 'timestamp'>) => void;
}

const SUPPORTED_COMMANDS = [
  { phrase: 'nyalakan lampu satu', action: 'Nyalakan Relay 1' },
  { phrase: 'matikan lampu satu', action: 'Matikan Relay 1' },
  { phrase: 'nyalakan lampu dua', action: 'Nyalakan Relay 2' },
  { phrase: 'matikan lampu dua', action: 'Matikan Relay 2' },
  { phrase: 'nyalakan lampu tiga', action: 'Nyalakan Relay 3' },
  { phrase: 'matikan lampu tiga', action: 'Matikan Relay 3' },
  { phrase: 'nyalakan lampu empat', action: 'Nyalakan Relay 4' },
  { phrase: 'matikan lampu empat', action: 'Matikan Relay 4' },
  { phrase: 'nyalakan variasi satu', action: 'Sequence 1 (1→2→3→4)' },
  { phrase: 'matikan variasi', action: 'Hentikan Sequence' },
  { phrase: 'nyalakan semua lampu', action: 'Aktifkan Semua Relay' },
  { phrase: 'matikan semua lampu', action: 'Matikan Semua Relay' }
];

export default function VoiceCommand({
  onToggleRelay,
  onAllOn,
  onAllOff,
  onStartSequence,
  onStopSequence,
  onAddLog
}: VoiceCommandProps) {
  const [isListening, setIsListening] = React.useState(false);
  const [transcript, setTranscript] = React.useState('');
  const [lastAction, setLastAction] = React.useState('');
  const [errorMsg, setErrorMsg] = React.useState('');
  
  // Ref for the SpeechRecognition instance
  const recognitionRef = React.useRef<any>(null);
  const shouldListenRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    // Check SpeechRecognition compatibility
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMsg('Browser ini tidak mendukung Web Speech API secara langsung. Silakan gunakan Chrome/Edge.');
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'id-ID'; // Indonesian as requested!

    rec.onstart = () => {
      setIsListening(true);
      setErrorMsg('');
      onAddLog({ type: 'info', message: 'Mikrofon aktif! Mulailah berbicara dalam Bahasa Indonesia.' });
    };

    rec.onerror = (event: any) => {
      console.error('Speech error', event);
      if (event.error === 'not-allowed') {
        setErrorMsg('Izin mikrofon ditolak atau diblokir oleh iFrame. Harap buka di tab baru atau berikan izin.');
        shouldListenRef.current = false;
        setIsListening(false);
      } else if (event.error === 'aborted') {
        // Ignored when explicitly cancelled/aborted
      } else {
        // Show non-fatal issue and try to keep listening if shouldListenRef.current is true
        console.warn(`Masalah suara: ${event.error}`);
      }
    };

    rec.onend = () => {
      if (shouldListenRef.current) {
        try {
          rec.start();
        } catch (e) {
          console.error('Gagal me-restart speech recognition:', e);
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    rec.onresult = (event: any) => {
      if (!event.results || event.results.length === 0) return;
      // Always get the absolute latest transcript fragment
      const speechResult = event.results[event.results.length - 1][0].transcript;
      setTranscript(speechResult);
      processCommand(speechResult);
    };

    recognitionRef.current = rec;

    return () => {
      shouldListenRef.current = false;
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, []);

  const toggleListen = () => {
    if (!recognitionRef.current) {
      setErrorMsg('Speech recognition tidak tersedia.');
      return;
    }

    if (isListening) {
      shouldListenRef.current = false;
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      shouldListenRef.current = true;
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Maps Indonesian vocal commands to relay triggers (normalized search with synonym supports)
  const processCommand = (text: string) => {
    const cleanText = text.toLowerCase().trim().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?]/g, "");
    onAddLog({ type: 'speech', message: `Mendeteksi ucapan: "${cleanText}"` });
    let matched = false;

    // Helper to evaluate text matches
    const hasAny = (keywords: string[]) => keywords.some(k => cleanText.includes(k));

    // Common ON synonyms
    const isTurnOn = hasAny(['nyalakan', 'hidupkan', 'aktifkan', 'on', 'hidup', 'nyala', 'buka', 'jalankan', 'mulai', 'start']);
    // Common OFF synonyms
    const isTurnOff = hasAny(['matikan', 'padamkan', 'nonaktifkan', 'off', 'mati', 'tutup', 'henti', 'stop']);

    // 1. All Relays (Semua Lampu)
    if (hasAny(['semua lampu', 'semua relay', 'semua saklar', 'semua pin'])) {
      if (isTurnOn) {
        onAllOn();
        setLastAction('Menyalakan Semua Lampu');
        matched = true;
      } else if (isTurnOff) {
        onAllOff();
        setLastAction('Mematikan Semua Lampu');
        matched = true;
      }
    }
    // 2. Sequence (Variasi / Urutan)
    else if (hasAny(['variasi', 'sequence', 'urutan', 'sekuens'])) {
      if (isTurnOff) {
        onStopSequence();
        setLastAction('Menghentikan Sequence Relay');
        matched = true;
      } else if (isTurnOn || hasAny(['jalan', 'putar'])) {
        if (hasAny(['satu', '1', 'maju', 'pertama'])) {
          onStartSequence(1, 250);
          setLastAction('Memulai Sequence 1 (Maju, Jeda 250ms)');
          matched = true;
        } else if (hasAny(['dua', ' 2', 'mundur', 'kedua'])) {
          onStartSequence(2, 250);
          setLastAction('Memulai Sequence 2 (Mundur, Jeda 250ms)');
          matched = true;
        }
      }
    }
    // 3. Individual Relay Buttons
    else {
      // Find index
      let idx: 1 | 2 | 3 | 4 | null = null;
      let label = '';
      let pin = '';

      if (hasAny(['satu', ' 1', 'lampu1', 'relay1'])) {
        idx = 1;
        label = 'Lampu Satu';
        pin = 'Pin 5';
      } else if (hasAny(['dua', ' 2', 'lampu2', 'relay2'])) {
        idx = 2;
        label = 'Lampu Dua';
        pin = 'Pin 19';
      } else if (hasAny(['tiga', ' 3', 'lampu3', 'relay3'])) {
        idx = 3;
        label = 'Lampu Tiga';
        pin = 'Pin 18';
      } else if (hasAny(['empat', ' 4', 'lampu4', 'relay4'])) {
        idx = 4;
        label = 'Lampu Empat';
        pin = 'Pin 23';
      }

      if (idx !== null) {
        if (isTurnOn) {
          onToggleRelay(idx, true);
          setLastAction(`Menyalakan ${label} (${pin})`);
          matched = true;
        } else if (isTurnOff) {
          onToggleRelay(idx, false);
          setLastAction(`Mematikan ${label} (${pin})`);
          matched = true;
        }
      }
    }

    if (matched) {
      onAddLog({ type: 'success', message: `Sinyal suara berhasil dicocokkan: [${cleanText}] -> Tindakan Terkirim!` });
    } else {
      onAddLog({ type: 'warning', message: `Suara dipahami tetapi tidak cocok dengan format perintah: "${cleanText}"` });
    }
  };

  // Helper trigger action for simulated play to test inside iframe where mic might be blocked
  const triggerSimulation = (phrase: string) => {
    setTranscript(phrase);
    processCommand(phrase);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-xl space-y-8 flex flex-col">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-slate-550 font-bold uppercase tracking-[0.2em] text-xs">
            Asisten Perintah Suara Pintar
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Gunakan pengenalan suara offline Bahasa Indonesia untuk mengendalikan kelistrikan hands-free.
          </p>
        </div>

        {/* Listening Button with custom geometric indicator shape */}
        <div className="flex items-center gap-3">
          {isListening ? (
            <div className="w-8 h-8 bg-red-500 rounded-full flex items-center justify-center shadow-lg shadow-red-500/30 animate-pulse">
              <Mic className="h-4 w-4 text-white" />
            </div>
          ) : (
            <div className="w-8 h-8 bg-slate-800 rounded-full flex items-center justify-center">
              <MicOff className="h-4 w-4 text-slate-400" />
            </div>
          )}

          <button
            onClick={toggleListen}
            className={`px-5 py-2.5 rounded-xl font-bold text-xs transition-all tracking-wider ${
              isListening
                ? 'bg-rose-600 text-white shadow-lg'
                : 'bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700'
            }`}
          >
            {isListening ? 'HENTIKAN' : 'AKTIFKAN SUARA'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-2.5 text-amber-400 text-xs">
          <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">{errorMsg}</p>
            <p className="mt-1 text-slate-400">
              *Catatan: Sebagian besar iFrame browser memblokir mic. Sebagai pengganti, Anda dapat **mengklik tombol mikrofon kecil** di samping daftar perintah suara di bawah untuk menguji respons perintah secara virtual!
            </p>
          </div>
        </div>
      )}

      {/* Visual Feedback on voice */}
      <div className="bg-slate-950/60 p-5 border border-slate-850 rounded-2xl space-y-3.5">
        <div>
          <span className="text-[10px] font-mono text-slate-500 block uppercase tracking-wider">Hasil Ucapan Terakhir</span>
          <div className="text-base font-medium text-slate-200 min-h-[24px] flex items-center italic mt-1 font-sans">
            {transcript ? `"${transcript}"` : <span className="text-slate-600 not-italic text-xs font-mono">Belum ada suara terdeteksi...</span>}
          </div>
        </div>

        {lastAction && (
          <div className="border-t border-slate-900 pt-3 flex items-center gap-2 text-xs font-mono text-cyan-400">
            <CornerDownRight className="h-3.5 w-3.5" />
            <span>TINDAKAN: <strong>{lastAction}</strong></span>
          </div>
        )}
      </div>

      {/* List of actions supported */}
      <div>
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono mb-4">
          Daftar Perintah Voice Sesuai Request
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
          {SUPPORTED_COMMANDS.map((cmd) => (
            <div
              key={cmd.phrase}
              className="flex justify-between items-center p-3.5 bg-slate-950/40 rounded-xl border border-slate-850 hover:bg-slate-950/70 hover:border-cyan-500/40 transition-all group"
            >
              <div className="flex flex-col gap-0.5">
                <span className="text-slate-100 font-bold italic text-xs group-hover:text-white">"{cmd.phrase}"</span>
                <span className="text-slate-500 text-[10px] uppercase font-semibold">{cmd.action}</span>
              </div>
              <button
                onClick={() => triggerSimulation(cmd.phrase)}
                className="h-8 w-8 rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500 hover:bg-slate-950 text-slate-400 hover:text-cyan-400 transition-all flex items-center justify-center cursor-pointer"
                title="Simulasikan Perintah Suara"
              >
                <Mic className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
