/**
 * Wrapper Redis dengan fallback in-memory.
 * Kalau REDIS_URL kosong, atau koneksi Redis gagal/putus, semua operasi
 * otomatis jatuh ke Map() in-memory supaya app TIDAK PERNAH crash
 * gara-gara Redis belum disetup.
 */
const Redis = require('ioredis');

const memoryStore = new Map();
let client = null;
let usingFallback = false;

function createClient() {
  const url = process.env.REDIS_URL;

  if (!url) {
    usingFallback = true;
    console.warn('[redis] REDIS_URL tidak diset -> pakai in-memory store (data hilang kalau server restart).');
    return null;
  }

  const redis = new Redis(url, {
    maxRetriesPerRequest: 2,
    retryStrategy(times) {
      if (times > 3) return null; // berhenti retry, biar fallback yang jalan
      return Math.min(times * 200, 1000);
    },
  });

  // WAJIB ada listener 'error' ini, kalau tidak Node akan crash tiap kali
  // Redis gagal konek (unhandled 'error' event).
  redis.on('error', (err) => {
    if (!usingFallback) {
      console.warn('[redis] Koneksi gagal, fallback ke in-memory store:', err.message);
    }
    usingFallback = true;
  });

  redis.on('connect', () => {
    usingFallback = false;
    console.log('[redis] Terhubung ke Redis.');
  });

  return redis;
}

client = createClient();

const store = {
  async get(key) {
    if (client && !usingFallback) {
      try {
        return await client.get(key);
      } catch (err) {
        usingFallback = true;
      }
    }
    return memoryStore.has(key) ? memoryStore.get(key) : null;
  },

  async set(key, value, ttlSeconds) {
    if (client && !usingFallback) {
      try {
        if (ttlSeconds) {
          await client.set(key, value, 'EX', ttlSeconds);
        } else {
          await client.set(key, value);
        }
        return;
      } catch (err) {
        usingFallback = true;
      }
    }
    memoryStore.set(key, value);
  },

  async del(key) {
    if (client && !usingFallback) {
      try {
        await client.del(key);
        return;
      } catch (err) {
        usingFallback = true;
      }
    }
    memoryStore.delete(key);
  },

  isUsingFallback() {
    return usingFallback || !client;
  },
};

module.exports = store;
