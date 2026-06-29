function dashboard() {
  return {
    // ---- form/state kontrol ----
    username: '',
    mode: 'simulation', // 'simulation' | 'live'
    sessionActive: false,
    connectionStatus: 'idle', // idle | connecting | connected | error
    errorMessage: '',

    // ---- stats ----
    viewerCount: 0,
    likeCount: 0,
    shareCount: 0,

    // ---- data tampilan ----
    comments: [],
    notifications: [],
    productPin: null,
    keywords: [],
    newKeyword: '',

    socket: null,

    init() {
      this.socket = io();

      this.socket.on('connected', () => {
        this.connectionStatus = 'connected';
        this.errorMessage = '';
        this.sessionActive = true;
      });

      this.socket.on('comment', (payload) => {
        this.comments.push(payload);
        if (this.comments.length > 60) this.comments.shift();
        this.$nextTick(() => this.scrollCommentsToBottom());
      });

      this.socket.on('like', (payload) => {
        this.likeCount = payload.count;
      });

      this.socket.on('share', (payload) => {
        this.shareCount = payload.count;
      });

      this.socket.on('viewerCount', (payload) => {
        this.viewerCount = payload.count;
      });

      this.socket.on('gift', (payload) => {
        this.pushNotification({
          type: 'gift',
          title: `🎁 ${payload.giftName}`,
          detail: `${payload.username} kirim ${payload.giftName}${payload.repeatCount > 1 ? ' x' + payload.repeatCount : ''}`,
        });
      });

      this.socket.on('purchase', (payload) => {
        this.pushNotification({
          type: 'purchase',
          title: '🛒 Pembelian Baru',
          detail: `${payload.username} beli ${payload.product} (${payload.price})`,
        });
      });

      this.socket.on('productPin', (payload) => {
        this.productPin = payload;
      });

      this.socket.on('streamEnd', (payload) => {
        this.connectionStatus = 'idle';
        this.sessionActive = false;
        this.errorMessage = payload.message || 'Live sudah berakhir.';
      });

      this.socket.on('session:error', (payload) => {
        this.connectionStatus = 'error';
        this.sessionActive = false;
        this.errorMessage = payload.message || 'Terjadi error.';
      });

      this.socket.on('session:stopped', () => {
        this.connectionStatus = 'idle';
        this.sessionActive = false;
      });

      this.socket.on('filter:keywords', (kws) => {
        this.keywords = kws;
      });
    },

    startSession() {
      if (!this.username.trim()) {
        this.errorMessage = 'Isi username TikTok dulu.';
        return;
      }
      this.errorMessage = '';
      this.connectionStatus = 'connecting';
      this.comments = [];
      this.notifications = [];
      this.viewerCount = 0;
      this.likeCount = 0;
      this.shareCount = 0;
      this.productPin = null;

      this.socket.emit('session:start', { username: this.username.trim(), mode: this.mode });
    },

    stopSession() {
      this.socket.emit('session:stop');
      this.sessionActive = false;
      this.connectionStatus = 'idle';
    },

    pushNotification(notif) {
      const id = Date.now() + Math.random();
      this.notifications.push({ id, ...notif });
      setTimeout(() => {
        this.notifications = this.notifications.filter((n) => n.id !== id);
      }, 5000);
    },

    addKeyword() {
      const kw = this.newKeyword.trim();
      if (!kw) return;
      this.socket.emit('filter:add', kw);
      this.newKeyword = '';
    },

    removeKeyword(kw) {
      this.socket.emit('filter:remove', kw);
    },

    scrollCommentsToBottom() {
      const el = document.getElementById('comment-feed');
      if (el) el.scrollTop = el.scrollHeight;
    },

    statusLabel() {
      if (this.connectionStatus === 'connected') {
        return this.mode === 'live' ? '🔴 Live - Terhubung' : '🟢 Sim - Berjalan';
      }
      if (this.connectionStatus === 'connecting') return '⏳ Menghubungkan...';
      if (this.connectionStatus === 'error') return '⚠️ Error';
      return '⚪ Belum Mulai';
    },

    statusDotClass() {
      if (this.connectionStatus === 'connected') return 'bg-crimson shadow-[0_0_8px_#E1003C] animate-pulse';
      if (this.connectionStatus === 'connecting') return 'bg-gold animate-pulse';
      if (this.connectionStatus === 'error') return 'bg-ember';
      return 'bg-smoke';
    },
  };
}
