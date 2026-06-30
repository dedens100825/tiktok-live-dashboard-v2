/**
 * TikTokConnector
 * ----------------
 * EventEmitter yang menghasilkan event live-streaming TikTok, baik dari
 * mode SIMULASI (data dummy) maupun mode LIVE (koneksi asli ke Euler Stream
 * lewat package `ws` langsung -- TANPA library `tiktok-live-connector`,
 * supaya tetap bisa pakai plan Community/gratis Euler Stream).
 *
 * Event yang di-emit SAMA PERSIS di kedua mode, jadi frontend tidak perlu
 * tahu mode apa yang sedang aktif:
 *   - connected      { uniqueId, mode }
 *   - comment        { username, text, timestamp }
 *   - like           { count, increment, username }
 *   - share          { count, username }
 *   - gift           { username, giftName, repeatCount, timestamp }
 *   - purchase       { username, product, price, timestamp }
 *   - viewerCount    { count }
 *   - productPin     { name, price, pinnedAt }
 *   - streamEnd      { uniqueId, message }
 *   - error          { message, code? }   (khusus mode live, tapi tetap
 *                      didengarkan supaya tidak crash di kedua mode)
 */
const EventEmitter = require('events');
const WebSocket = require('ws');

const SIM_USERNAMES = [
  'rina_88', 'dimas.k', 'putri_shop', 'andi_99', 'sari.belanja',
  'budi_official', 'mawar_id', 'fajar92', 'lestari_x', 'yoga.store',
];

const SIM_COMMENTS = [
  'kak ini ready ga?',
  'spill dong harganya',
  'cantik bangett',
  'diskon sampe kapan kak?',
  'ukuran L masih ada?',
  'mau coba juga',
  'lucu bgt motifnya',
  'kak warna lain ada?',
  'baru follow nih',
  'request review dong',
  'cod area jakarta bisa kak?',
  'udah order kemarin, mantap',
  'kak ready stock berapa?',
  'mantap kualitasnya',
];

const SIM_GIFT_NAMES = ['Rose', 'Mawar Mini', 'Perfume', 'TikTok Universe', 'GG', 'Love You'];

const SIM_PRODUCTS = [
  { name: 'Kaos Oversize Basic', price: 'Rp 89.000' },
  { name: 'Tas Selempang Kanvas', price: 'Rp 125.000' },
  { name: 'Serum Wajah 30ml', price: 'Rp 65.000' },
  { name: 'Sepatu Slip-On Unisex', price: 'Rp 159.000' },
];

// Mapping close code WebSocket Euler Stream -> pesan error Bahasa Indonesia
const CLOSE_CODE_MESSAGES = {
  4400: 'Permintaan tidak valid ke Euler Stream. Cek kembali username TikTok yang dimasukkan.',
  4401: 'API key Euler Stream tidak valid atau sudah expired. Cek EULER_SIGN_API_KEY di environment variables.',
  4403: 'Akses ditolak oleh Euler Stream. Kemungkinan API key tidak punya izin, atau kuota plan Community sudah habis.',
  4404: 'Akun TikTok ini sedang TIDAK live. Pastikan username benar dan akun sedang live saat ini.',
  4429: 'Terlalu banyak request ke Euler Stream (rate limit tercapai). Tunggu sebentar lalu coba lagi.',
  4500: 'Terjadi error di server Euler Stream. Coba lagi beberapa saat lagi.',
};

function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomUsername() {
  return `${randomItem(SIM_USERNAMES)}${Math.floor(Math.random() * 999)}`;
}

class TikTokConnector extends EventEmitter {
  constructor() {
    super();
    this.mode = null;
    this.uniqueId = null;
    this.ws = null;
    this.simIntervals = [];
    this.viewerCount = 0;
    this.likeCount = 0;
    this.shareCount = 0;
    this.connected = false;
  }

  /**
   * @param {string} uniqueId - username TikTok (tanpa @)
   * @param {{mode: 'simulation'|'live'}} options
   */
  connect(uniqueId, { mode = 'simulation' } = {}) {
    this.disconnect(); // pastikan sesi lama (kalau ada) ditutup dulu
    this.uniqueId = uniqueId;
    this.mode = mode;

    if (mode === 'live') {
      this._connectRealTikTok(uniqueId);
    } else {
      this._connectSimulation(uniqueId);
    }
  }

  disconnect() {
    this.simIntervals.forEach((id) => clearInterval(id));
    this.simIntervals = [];

    if (this.ws) {
      try {
        this.ws.removeAllListeners();
        this.ws.close();
      } catch (err) {
        // koneksi mungkin sudah tertutup, aman diabaikan
      }
      this.ws = null;
    }
    this.connected = false;
  }

  // ============================================================
  // MODE SIMULASI -- data dummy biar tetap "hidup" (naik-turun)
  // ============================================================
  _connectSimulation(uniqueId) {
    this.viewerCount = 50 + Math.floor(Math.random() * 150);
    this.likeCount = 0;
    this.shareCount = 0;
    this.connected = true;

    this.emit('connected', { uniqueId, mode: 'simulation' });

    // Komentar masuk tiap ~1.8s
    this.simIntervals.push(setInterval(() => {
      this.emit('comment', {
        username: randomUsername(),
        text: randomItem(SIM_COMMENTS),
        timestamp: Date.now(),
      });
    }, 1800));

    // Viewer count naik-turun tiap ~2.5s
    this.simIntervals.push(setInterval(() => {
      const delta = Math.floor(Math.random() * 21) - 8; // -8..+12, condong naik
      this.viewerCount = Math.max(10, this.viewerCount + delta);
      this.emit('viewerCount', { count: this.viewerCount });
    }, 2500));

    // Likes nambah tiap ~1.5s
    this.simIntervals.push(setInterval(() => {
      const add = Math.floor(Math.random() * 25) + 1;
      this.likeCount += add;
      this.emit('like', { count: this.likeCount, increment: add, username: randomUsername() });
    }, 1500));

    // Share lebih jarang, tiap ~6s
    this.simIntervals.push(setInterval(() => {
      this.shareCount += 1;
      this.emit('share', { count: this.shareCount, username: randomUsername() });
    }, 6000));

    // Gift jarang, tiap ~9s
    this.simIntervals.push(setInterval(() => {
      this.emit('gift', {
        username: randomUsername(),
        giftName: randomItem(SIM_GIFT_NAMES),
        repeatCount: Math.floor(Math.random() * 5) + 1,
        timestamp: Date.now(),
      });
    }, 9000));

    // Purchase jarang, tiap ~14s
    this.simIntervals.push(setInterval(() => {
      const product = randomItem(SIM_PRODUCTS);
      this.emit('purchase', {
        username: randomUsername(),
        product: product.name,
        price: product.price,
        timestamp: Date.now(),
      });
    }, 14000));

    // Product pin (placeholder/manual simulasi) ganti tiap ~20s
    this.simIntervals.push(setInterval(() => {
      const product = randomItem(SIM_PRODUCTS);
      this.emit('productPin', { ...product, pinnedAt: Date.now() });
    }, 20000));
  }

  // ============================================================
  // MODE LIVE -- konek LANGSUNG ke Euler Stream pakai `ws`
  // (TIDAK pakai tiktok-live-connector, supaya cukup plan gratis)
  // ============================================================
  _connectRealTikTok(uniqueId) {
    const apiKey = process.env.EULER_SIGN_API_KEY;
    if (!apiKey) {
      this.emit('error', {
        message: 'EULER_SIGN_API_KEY belum diset di environment variables. Daftar gratis di eulerstream.com, lalu isi di Railway > Variables.',
      });
      return;
    }

    const wsUrl = `wss://ws.eulerstream.com?uniqueId=${encodeURIComponent(uniqueId)}&apiKey=${encodeURIComponent(apiKey)}`;
    this.ws = new WebSocket(wsUrl);

    this.ws.on('open', () => {
      this.connected = true;
      this.emit('connected', { uniqueId, mode: 'live' });
    });

    this.ws.on('message', (raw) => {
      let data;
      try {
        data = JSON.parse(raw.toString());
      } catch (err) {
        // [DEBUG] bukan JSON valid -- tampilkan mentahnya biar kelihatan formatnya
        console.log('[DEBUG live] pesan non-JSON dari Euler Stream:', raw.toString().slice(0, 300));
        return;
      }

      // [DEBUG] sementara: tampilkan struktur asli data yang masuk supaya kita
      // bisa cek apakah formatnya sesuai asumsi { messages: [...] } atau beda.
      console.log('[DEBUG live] data masuk, keys:', Object.keys(data), '| cuplikan:', JSON.stringify(data).slice(0, 500));

      const messages = Array.isArray(data.messages)
        ? data.messages
        : Array.isArray(data)
          ? data
          : [data]; // fallback: anggap data itu sendiri 1 pesan tunggal

      for (const msg of messages) {
        console.log('[DEBUG live] tipe pesan:', msg?.type || msg?.event || '(tidak ada field type/event)');
        this._handleLiveMessage(msg);
      }
    });

    this.ws.on('close', (code) => {
      this.connected = false;
      if (code === 1000) {
        this.emit('streamEnd', { uniqueId, message: 'Live sudah berakhir.' });
        return;
      }
      const friendly = CLOSE_CODE_MESSAGES[code] || `Koneksi live ditutup tidak normal (code ${code}).`;
      this.emit('error', { message: friendly, code });
    });

    this.ws.on('error', (err) => {
      this.emit('error', { message: `Gagal konek ke Euler Stream: ${err.message}` });
    });
  }

  _handleLiveMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    const msgType = msg.type || msg.event || msg.eventType || '';

    switch (msgType) {
      case 'chat':
        this.emit('comment', {
          username: msg.user?.uniqueId || msg.uniqueId || 'unknown',
          text: msg.comment || msg.text || '',
          timestamp: Date.now(),
        });
        break;

      case 'gift':
        this.emit('gift', {
          username: msg.user?.uniqueId || msg.uniqueId || 'unknown',
          giftName: msg.giftName || msg.gift?.name || 'Gift',
          repeatCount: msg.repeatCount || 1,
          timestamp: Date.now(),
        });
        break;

      case 'like':
        this.likeCount += msg.likeCount || 1;
        this.emit('like', {
          count: this.likeCount,
          increment: msg.likeCount || 1,
          username: msg.user?.uniqueId || 'unknown',
        });
        break;

      case 'share':
        this.shareCount += 1;
        this.emit('share', { count: this.shareCount, username: msg.user?.uniqueId || 'unknown' });
        break;

      case 'member':
        if (msg.viewerCount) {
          this.viewerCount = msg.viewerCount;
          this.emit('viewerCount', { count: this.viewerCount });
        }
        break;

      case 'roomUser':
        if (msg.viewerCount) {
          this.viewerCount = msg.viewerCount;
          this.emit('viewerCount', { count: this.viewerCount });
        }
        break;

      case 'purchase':
      case 'tiktokshop':
        this.emit('purchase', {
          username: msg.user?.uniqueId || 'unknown',
          product: msg.productName || 'Produk',
          price: msg.price || '',
          timestamp: Date.now(),
        });
        break;

      default:
        // Tipe event lain dari Euler Stream yang belum dipetakan -- aman diabaikan
        break;
    }
  }
}

module.exports = TikTokConnector;
