export interface RelayState {
  1: boolean;
  2: boolean;
  3: boolean;
  4: boolean;
}

export interface SequenceState {
  state: 0 | 1 | 2; // 0=idle, 1=waiting for delay input, 2=running
  variant: 1 | 2;    // 1=maju (1->2->3->4), 2=mundur (4->3->2->1)
  delay: number;     // in ms, 50-500
  step: number;      // 0-3 index
  subStep: 0 | 1;    // 0=ON, 1=OFF
}

export interface SensorReading {
  temperature: number;
  humidity: number;
  heatIndex: number;
  timestamp: string;
}

export interface ConnectionConfig {
  ipAddress: string;
  useDirectIp: boolean;
  status: 'idle' | 'testing' | 'connected' | 'error';
  lastError?: string;
  telegramToken?: string;
  telegramChatId?: string;
  telegramNotificationsEnabled?: boolean;
}

export interface AppLog {
  id: string;
  timestamp: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'speech';
  message: string;
}
