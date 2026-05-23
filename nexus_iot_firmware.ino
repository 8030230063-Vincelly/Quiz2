/*
  ====================================================================
  ESP32/ESP8266 - Telegram Bot + HTTP Server (CORS & Direct Web API)
  ====================================================================
  Mendukung kontrol ganda via Telegram Bot dan HTTP Get Request langsung
  dari Web Interface (Mengurangi delay hingga <50ms!).
  + Notifikasi Online/Offline otomatis ke Telegram
*/

#ifdef ESP32
  #include <WiFi.h>
  #include <WebServer.h>
#else
  #include <ESP8266WiFi.h>
  #include <ESP8266WebServer.h>
#endif
#include <WiFiClientSecure.h>
#include <UniversalTelegramBot.h>
#include <ArduinoJson.h>
#include <DHT.h>

// ================== CONFIG WIFI & CREDENTIALS ==================
const char* ssid     = "Kocakk";
const char* password = "11223344";
#define BOTtoken "8824526426:AAF7qQHElLDsfHkv0bY_cJDgsv33YGxG73U"
#define CHAT_ID  "8895326060"

const int RELAY_PIN[4] = {5, 19, 18, 23};
#define DHTPIN  4
#define DHTTYPE DHT11

#define RELAY_ON  LOW
#define RELAY_OFF HIGH

// Web Server Port 80 (Standard HTTP)
#ifdef ESP32
  WebServer server(80);
#else
  ESP8266WebServer server(80);
#endif

#ifdef ESP8266
  X509List cert(TELEGRAM_CERTIFICATE_ROOT);
#endif

WiFiClientSecure client;
UniversalTelegramBot bot(BOTtoken, client);
DHT dht(DHTPIN, DHTTYPE);

bool relayState[4]       = {false, false, false, false};
unsigned long lastBotRan = 0;
const int BOT_DELAY      = 1000;

// ── Notifikasi Online/Offline ─────────────────────────────────
bool notifOnlineSent     = false;   // flag agar hanya kirim 1x saat boot
bool wifiWasConnected    = false;   // tracking status WiFi sebelumnya

// ── Reconnect WiFi ────────────────────────────────────────────
unsigned long lastWifiCheck  = 0;
const unsigned long WIFI_CHECK_INTERVAL = 5000; // cek tiap 5 detik

// ── Sequence State ───────────────────────────────────────────
int  seqState     = 0;          // 0=idle | 1=tunggu delay | 2=running
int  seqVariant   = 1;          // 1=maju, 2=mundur
unsigned long seqDelay = 200;   // jeda (ms)
int  seqStep      = 0;
int  seqSubStep   = 0;          // 0=ON phase | 1=OFF phase
unsigned long seqTimer = 0;

const int SEQ1[4] = {0, 1, 2, 3};  // 1→2→3→4
const int SEQ2[4] = {3, 2, 1, 0};  // 4→3→2→1

// ============================================================
//   RELAY & TELEMETRY CONTROLS
// ============================================================
void setRelay(int idx, bool on) {
  relayState[idx] = on;
  digitalWrite(RELAY_PIN[idx], on ? RELAY_ON : RELAY_OFF);
}

void allOff() {
  for (int i = 0; i < 4; i++) setRelay(i, false);
}

// ============================================================
//   NOTIFIKASI ONLINE / OFFLINE
// ============================================================
String onlineMsg() {
  String ip = WiFi.localIP().toString();
  String m  = "🟢 *ESP32 ONLINE!*\n";
  m += "━━━━━━━━━━━━━━━━━━\n";
  m += "📡 IP Address : `" + ip + "`\n";
  m += "🌐 Web UI     : `http://" + ip + "`\n\n";
  m += "━━━ 🔌 *Relay Manual* ━━━\n";
  m += "/relay1\\_on  /relay1\\_off\n";
  m += "/relay2\\_on  /relay2\\_off\n";
  m += "/relay3\\_on  /relay3\\_off\n";
  m += "/relay4\\_on  /relay4\\_off\n";
  m += "/all\\_on  —  /all\\_off\n\n";
  m += "━━━ 🔁 *Sequence (loop)* ━━━\n";
  m += "/seq1 — Maju   : 1 → 2 → 3 → 4\n";
  m += "/seq2 — Mundur : 4 → 3 → 2 → 1\n";
  m += "/stop\\_seq — Hentikan sequence\n\n";
  m += "━━━ 📊 *Monitor* ━━━\n";
  m += "/state  — Status relay\n";
  m += "/sensor — Suhu & kelembaban\n";
  return m;
}

String offlineMsg() {
  return "🔴 *ESP32 OFFLINE!*\n━━━━━━━━━━━━━━━━━━\n⚠️ Koneksi WiFi terputus.\nMenunggu reconnect...";
}

// Kirim notifikasi dengan retry 3x jika gagal
bool sendNotifWithRetry(String msg, int maxRetry = 3) {
  for (int i = 0; i < maxRetry; i++) {
    if (bot.sendMessage(CHAT_ID, msg, "Markdown")) {
      return true;
    }
    delay(1000);
  }
  return false;
}

// ============================================================
//   WIFI RECONNECT HANDLER (dipanggil di loop)
// ============================================================
void handleWifiReconnect() {
  if (millis() - lastWifiCheck < WIFI_CHECK_INTERVAL) return;
  lastWifiCheck = millis();

  bool isConnected = (WiFi.status() == WL_CONNECTED);

  if (isConnected && !wifiWasConnected) {
    // === Baru saja reconnect / boot pertama ===
    wifiWasConnected = true;
    Serial.println("✅ WiFi reconnected! IP: " + WiFi.localIP().toString());

    // Kirim notifikasi online + daftar command
    sendNotifWithRetry(onlineMsg());

  } else if (!isConnected && wifiWasConnected) {
    // === Baru saja disconnect ===
    wifiWasConnected = false;
    Serial.println("❌ WiFi disconnected!");

    // Coba kirim notif offline (mungkin gagal jika WiFi benar-benar putus)
    // Tapi tetap dicoba karena bisa saja masih ada sisa koneksi sesaat
    sendNotifWithRetry(offlineMsg(), 1);

    // Mulai reconnect
    WiFi.disconnect();
    WiFi.begin(ssid, password);
    Serial.println("🔄 Mencoba reconnect WiFi...");
  }

  if (!isConnected) {
    Serial.println("⏳ Menunggu WiFi...");
  }
}

// ============================================================
//   HTTP REST API HANDLERS (With CORS enabled!)
// ============================================================
void sendCORSHeaders() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "*");
}

void handleOptions() {
  sendCORSHeaders();
  server.send(204);
}

void handleGetState() {
  sendCORSHeaders();
  
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  if (isnan(h)) h = 0;
  if (isnan(t)) t = 0;

  StaticJsonDocument<300> doc;
  doc["status"] = "ok";
  
  JsonObject relays = doc.createNestedObject("relays");
  relays["1"] = relayState[0];
  relays["2"] = relayState[1];
  relays["3"] = relayState[2];
  relays["4"] = relayState[3];

  JsonObject sensors = doc.createNestedObject("sensors");
  sensors["temperature"] = t;
  sensors["humidity"] = h;
  sensors["heatIndex"] = dht.computeHeatIndex(t, h, false);

  JsonObject seq = doc.createNestedObject("sequence");
  seq["state"] = seqState;
  seq["variant"] = seqVariant;
  seq["delay"] = seqDelay;

  String output;
  serializeJson(doc, output);
  server.send(200, "application/json", output);
}

void handleRelayControl() {
  sendCORSHeaders();
  String relayNum = server.arg("relay");
  String state = server.arg("state");
  
  int rIdx = relayNum.toInt() - 1;
  if (rIdx >= 0 && rIdx < 4) {
    bool on = (state == "on");
    setRelay(rIdx, on);
    
    StaticJsonDocument<100> doc;
    doc["status"] = "success";
    doc["relay"] = rIdx + 1;
    doc["state"] = on;
    String out;
    serializeJson(doc, out);
    server.send(200, "application/json", out);
  } else {
    server.send(400, "application/json", "{\"status\":\"error\",\"message\":\"Relay index invalid\"}");
  }
}

void handleAllRelays() {
  sendCORSHeaders();
  String state = server.arg("state");
  bool on = (state == "on");
  
  for(int i=0; i<4; i++) {
    setRelay(i, on);
  }
  
  StaticJsonDocument<100> doc;
  doc["status"] = "success";
  doc["all"] = on ? "on" : "off";
  String out;
  serializeJson(doc, out);
  server.send(200, "application/json", out);
}

void handleSeqControl() {
  sendCORSHeaders();
  String command = server.arg("command");
  String variant = server.arg("variant");
  String delayVal = server.arg("delay");
  
  if (command == "stop") {
    seqState = 0;
    allOff();
    server.send(200, "application/json", "{\"status\":\"success\",\"sequence\":\"stopped\"}");
    return;
  }
  
  if (command == "start") {
    int v = variant.toInt();
    int d = delayVal.toInt();
    if ((v == 1 || v == 2) && d >= 50 && d <= 500) {
      seqVariant = v;
      seqDelay = d;
      seqStep = 0;
      seqSubStep = 0;
      seqTimer = 0;
      seqState = 2;
      allOff();
      
      StaticJsonDocument<200> doc;
      doc["status"] = "success";
      doc["sequence"] = "running";
      doc["variant"] = seqVariant;
      doc["delay"] = seqDelay;
      String out;
      serializeJson(doc, out);
      server.send(200, "application/json", out);
      return;
    }
  }
  server.send(400, "application/json", "{\"status\":\"error\",\"message\":\"Invalid parameters\"}");
}

// ============================================================
//   TELEGRAM BOT MESSAGE HANDLER
// ============================================================
String stateMsg() {
  String m = "📋 *Status Relay:*\n";
  for (int i = 0; i < 4; i++) {
    m += "🔌 Relay " + String(i+1) + ": ";
    m += relayState[i] ? "✅ ON" : "❌ OFF";
    m += "\n";
  }
  return m;
}

String dhtMsg() {
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  if (isnan(h) || isnan(t))
    return "⚠️ Gagal membaca DHT11!";
  String m  = "🌡️ *Sensor DHT11:*\n";
  m += "🌡️ Suhu       : " + String(t, 1) + " °C\n";
  m += "💧 Kelembaban : " + String(h, 1) + " %\n";
  m += "🥵 Heat Index : " + String(dht.computeHeatIndex(t,h,false), 1) + " °C";
  return m;
}

String menuMsg(String name) {
  String m = "👋 Halo, *" + name + "*!\n\n";
  m += "━━━ 🔌 *Relay Manual* ━━━\n";
  m += "/relay1\\_on  /relay1\\_off\n";
  m += "/relay2\\_on  /relay2\\_off\n";
  m += "/relay3\\_on  /relay3\\_off\n";
  m += "/relay4\\_on  /relay4\\_off\n";
  m += "/all\\_on  —  /all\\_off\n\n";
  m += "━━━ 🔁 *Sequence (loop)* ━━━\n";
  m += "/seq1 — Maju   : 1 → 2 → 3 → 4\n";
  m += "/seq2 — Mundur : 4 → 3 → 2 → 1\n";
  m += "/stop\\_seq — Hentikan sequence\n\n";
  m += "━━━ 📊 *Monitor* ━━━\n";
  m += "/state  — Status relay\n";
  m += "/sensor — Suhu & kelembaban\n";
  return m;
}

void handleNewMessages(int n) {
  for (int i = 0; i < n; i++) {
    String chat_id = String(bot.messages[i].chat_id);
    if (chat_id != CHAT_ID) {
      bot.sendMessage(chat_id, "⛔ Akses ditolak.", "");
      continue;
    }

    String text = bot.messages[i].text;
    String name = bot.messages[i].from_name;
    text.trim();
    Serial.println("MSG: " + text);

    if (text == "/stop_seq") {
      seqState = 0; allOff();
      bot.sendMessage(chat_id, "⏹️ *Sequence dihentikan!* Semua relay OFF.", "Markdown");
      continue;
    }

    if (seqState == 1 && text != "/start") {
      long val = text.toInt();
      if (val >= 50 && val <= 500) {
        seqDelay   = (unsigned long)val;
        seqStep    = 0;
        seqSubStep = 0;
        seqTimer   = 0;
        seqState   = 2;
        allOff();

        String m = "🚀 *Sequence " + String(seqVariant) + " dimulai!*\n";
        m += (seqVariant == 1)
          ? "📋 Urutan : 1 → 2 → 3 → 4 ↩️\n"
          : "📋 Urutan : 4 → 3 → 2 → 1 ↩️\n";
        m += "⏱️ Jeda   : " + String(seqDelay) + " ms\n";
        m += "🔁 Mode   : Loop terus\n\n";
        m += "_Kirim /stop\\_seq untuk berhenti._";
        bot.sendMessage(chat_id, m, "Markdown");
      } else {
        bot.sendMessage(chat_id, "⚠️ Masukkan angka antara *50* sampai *500* ms.\nContoh: `150`", "Markdown");
      }
      continue;
    }

    if (text == "/start") {
      seqState = 0; allOff();
      bot.sendMessage(chat_id, menuMsg(name), "Markdown");
    }

    else if (text == "/seq1" || text == "/seq2") {
      if (seqState == 2) {
        bot.sendMessage(chat_id, "⚠️ Sequence sedang berjalan!\nKirim /stop\\_seq dulu.", "Markdown");
        continue;
      }
      seqVariant = (text == "/seq1") ? 1 : 2;
      seqState   = 1;
      String m = "🔁 *Sequence " + String(seqVariant) + "*\n";
      m += (seqVariant == 1)
        ? "📋 Urutan: 1 → 2 → 3 → 4 ↩️\n\n"
        : "📋 Urutan: 4 → 3 → 2 → 1 ↩️\n\n";
      m += "⏱️ Masukkan jeda antar relay (ms):\n";
      m += "Min: `50` ms  —  Max: `500` ms\n";
      m += "Contoh: `100`";
      bot.sendMessage(chat_id, m, "Markdown");
    }

    else if (text == "/relay1_on")  { setRelay(0,true);  bot.sendMessage(chat_id,"✅ Relay 1 *ON*","Markdown"); }
    else if (text == "/relay1_off") { setRelay(0,false); bot.sendMessage(chat_id,"❌ Relay 1 *OFF*","Markdown"); }
    else if (text == "/relay2_on")  { setRelay(1,true);  bot.sendMessage(chat_id,"✅ Relay 2 *ON*","Markdown"); }
    else if (text == "/relay2_off") { setRelay(1,false); bot.sendMessage(chat_id,"❌ Relay 2 *OFF*","Markdown"); }
    else if (text == "/relay3_on")  { setRelay(2,true);  bot.sendMessage(chat_id,"✅ Relay 3 *ON*","Markdown"); }
    else if (text == "/relay3_off") { setRelay(2,false); bot.sendMessage(chat_id,"❌ Relay 3 *OFF*","Markdown"); }
    else if (text == "/relay4_on")  { setRelay(3,true);  bot.sendMessage(chat_id,"✅ Relay 4 *ON*","Markdown"); }
    else if (text == "/relay4_off") { setRelay(3,false); bot.sendMessage(chat_id,"❌ Relay 4 *OFF*","Markdown"); }

    else if (text == "/all_on")  { for(int r=0;r<4;r++) setRelay(r,true);  bot.sendMessage(chat_id,"✅ *Semua relay ON!*","Markdown"); }
    else if (text == "/all_off") { for(int r=0;r<4;r++) setRelay(r,false); bot.sendMessage(chat_id,"❌ *Semua relay OFF!*","Markdown"); }

    else if (text == "/state")  { bot.sendMessage(chat_id, stateMsg(), "Markdown"); }
    else if (text == "/sensor") { bot.sendMessage(chat_id, dhtMsg(),   "Markdown"); }
  }
}

// ============================================================
//   SEQUENCE ENGINE (Non-Blocking Tick)
// ============================================================
void tickSequence() {
  if (seqState != 2) return;

  const int* order = (seqVariant == 1) ? SEQ1 : SEQ2;
  unsigned long now = millis();

  if (seqSubStep == 0) {
    if (seqTimer == 0) {
      setRelay(order[seqStep], true);
      seqTimer = now;
    }
    if (now - seqTimer >= seqDelay) {
      seqSubStep = 1;
      seqTimer   = now;
    }
    return;
  }

  if (seqSubStep == 1) {
    if (now - seqTimer >= seqDelay) {
      setRelay(order[seqStep], false);
      seqStep = (seqStep + 1) % 4;
      seqSubStep = 0;
      seqTimer   = 0;
    }
    return;
  }
}

// ============================================================
//   MAIN SETUP & LOOP
// ============================================================
void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 4; i++) {
    pinMode(RELAY_PIN[i], OUTPUT);
    digitalWrite(RELAY_PIN[i], RELAY_OFF);
  }
  dht.begin();

#ifdef ESP8266
  configTime(0, 0, "pool.ntp.org");
  client.setTrustAnchors(&cert);
#else
  client.setCACert(TELEGRAM_CERTIFICATE_ROOT);
#endif

  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);

  Serial.print("Connecting WiFi");
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.println("\n✅ IP: " + WiFi.localIP().toString());

  // ── Kirim Notifikasi ONLINE saat boot pertama ──────────────
  wifiWasConnected = true;
  sendNotifWithRetry(onlineMsg());
  Serial.println("📨 Notifikasi ONLINE terkirim!");

  // ── Daftarkan route Web API ────────────────────────────────
  server.on("/state",    HTTP_GET,     handleGetState);
  server.on("/control",  HTTP_GET,     handleRelayControl);
  server.on("/all",      HTTP_GET,     handleAllRelays);
  server.on("/sequence", HTTP_GET,     handleSeqControl);
  server.on("/state",    HTTP_OPTIONS, handleOptions);
  server.on("/control",  HTTP_OPTIONS, handleOptions);
  server.on("/all",      HTTP_OPTIONS, handleOptions);
  server.on("/sequence", HTTP_OPTIONS, handleOptions);

  server.begin();
  Serial.println("🌐 Web HTTP Server Started!");
}

void loop() {
  tickSequence();
  server.handleClient();

  // ── Pantau status WiFi & kirim notif jika berubah ─────────
  handleWifiReconnect();

  if (WiFi.status() == WL_CONNECTED) {
    if (millis() > lastBotRan + BOT_DELAY) {
      int n = bot.getUpdates(bot.last_message_received + 1);
      while (n) {
        handleNewMessages(n);
        n = bot.getUpdates(bot.last_message_received + 1);
      }
      lastBotRan = millis();
    }
  }
}
