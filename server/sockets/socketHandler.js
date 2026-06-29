const TikTokConnector = require('../services/tiktokConnector');
const { CommentFilter } = require('../services/commentFilter');
const { logEvent } = require('../config/supabase');
const redisStore = require('../config/redis');

// Event yang murni diteruskan apa adanya ke client (selain 'comment',
// yang butuh tambahan flag "highlighted" dari hasil filter keyword).
const PASSTHROUGH_EVENTS = ['like', 'share', 'viewerCount', 'productPin', 'connected', 'streamEnd'];

function attachSocketHandlers(io) {
  io.on('connection', (socket) => {
    console.log(`[socket] Client terhubung: ${socket.id}`);

    const connector = new TikTokConnector();
    const filter = new CommentFilter();

    // Kirim daftar keyword default begitu client konek
    socket.emit('filter:keywords', filter.getKeywords());

    // --- Komentar butuh penanganan khusus: tandai highlighted + log kalau match
    connector.on('comment', (payload) => {
      const highlighted = filter.matches(payload.text);
      socket.emit('comment', { ...payload, highlighted });

      if (highlighted) {
        logEvent('comments', {
          username: payload.username,
          text: payload.text,
          tiktok_username: connector.uniqueId,
        });
      }
    });

    // --- Gift & purchase: teruskan + log ke Supabase (kalau dikonfigurasi)
    connector.on('gift', (payload) => {
      socket.emit('gift', payload);
      logEvent('gifts', { ...payload, tiktok_username: connector.uniqueId });
    });

    connector.on('purchase', (payload) => {
      socket.emit('purchase', payload);
      logEvent('purchases', { ...payload, tiktok_username: connector.uniqueId });
    });

    // --- Event lain: teruskan apa adanya
    PASSTHROUGH_EVENTS.forEach((eventName) => {
      connector.on(eventName, (payload) => socket.emit(eventName, payload));
    });

    // --- Error dari connector (khususnya mode live)
    connector.on('error', (payload) => {
      socket.emit('session:error', payload);
    });

    // --- Client minta mulai sesi (mode dikirim dari frontend, BUKAN hardcoded)
    socket.on('session:start', async ({ username, mode } = {}) => {
      const cleanUsername = String(username || '').trim();
      const cleanMode = mode === 'live' ? 'live' : 'simulation';

      if (!cleanUsername) {
        socket.emit('session:error', { message: 'Username TikTok wajib diisi.' });
        return;
      }

      console.log(`[socket] ${socket.id} mulai sesi: ${cleanUsername} (${cleanMode})`);
      await redisStore.set(`session:${socket.id}`, JSON.stringify({ username: cleanUsername, mode: cleanMode }));

      connector.connect(cleanUsername, { mode: cleanMode });
    });

    socket.on('session:stop', () => {
      connector.disconnect();
      socket.emit('session:stopped');
    });

    socket.on('filter:add', (keyword) => {
      socket.emit('filter:keywords', filter.addKeyword(keyword));
    });

    socket.on('filter:remove', (keyword) => {
      socket.emit('filter:keywords', filter.removeKeyword(keyword));
    });

    socket.on('disconnect', () => {
      console.log(`[socket] Client putus: ${socket.id}`);
      connector.disconnect();
      redisStore.del(`session:${socket.id}`);
    });
  });
}

module.exports = attachSocketHandlers;
