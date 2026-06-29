# 🔴 TikTok Live Dashboard

Dashboard real-time untuk memantau Live TikTok jualan (TikTok Shop/Affiliate) — chat & comment filter, stats counter (viewer/like/share), notifikasi gift/purchase, dan panel pin produk. Dibangun dengan Node.js + Express + Socket.io (backend) dan HTML + Tailwind CSS + Alpine.js (frontend, tanpa build step).

Dikerjakan & di-deploy 100% dari **HP Android** pakai **Termux** + **GitHub** + **Railway**, tanpa laptop/komputer.

---

## 1. Struktur Folder

```
tiktok-live-dashboard/
├── package.json
├── .env.example
├── .gitignore
├── README.md
├── server/
│   ├── server.js                 # entry point
│   ├── config/
│   │   ├── redis.js               # Redis + fallback in-memory otomatis
│   │   └── supabase.js            # Supabase, skip diam-diam kalau kosong
│   ├── services/
│   │   ├── tiktokConnector.js     # EventEmitter: mode simulasi & live
│   │   └── commentFilter.js       # kelola keyword filter komentar
│   ├── sockets/
│   │   └── socketHandler.js       # jembatan connector <-> socket.io
│   └── routes/
│       └── api.js                 # GET /api/health
└── public/
    ├── index.html                 # UI dashboard (dark, merah-hitam)
    └── js/
        └── app.js                 # Alpine.data('dashboard', ...)
```

## 2. Environment Variables

Salin `.env.example` jadi `.env` lalu isi sesuai kebutuhan:

| Variable | Wajib? | Keterangan |
|---|---|---|
| `PORT` | tidak | default `3000`, di Railway otomatis diisi |
| `REDIS_URL` | tidak | kalau kosong, app otomatis pakai in-memory store |
| `SUPABASE_URL` / `SUPABASE_KEY` | tidak | kalau kosong, logging ke database otomatis di-skip |
| `EULER_SIGN_API_KEY` | **ya, untuk Mode Live** | daftar gratis (plan Community) di [eulerstream.com](https://www.eulerstream.com) |

> Mode **Simulasi** (🟢 Sim) jalan tanpa konfigurasi apa pun — cocok buat coba-coba UI dulu.

## 3. Cara Kerja Mode Live

App **tidak** memakai library `tiktok-live-connector` (versi terbaru mewajibkan plan Euler Stream berbayar $50/bulan). Sebagai gantinya, `tiktokConnector.js` konek **langsung** lewat package `ws` ke:

```
wss://ws.eulerstream.com?uniqueId=<username>&apiKey=<EULER_SIGN_API_KEY>
```

Ini sudah cukup dengan plan **Community (gratis)**: 10 cloud WebSocket, 1.000 request/hari.

**Syarat dari TikTok** untuk benar-benar bisa live & menerima gift dengan akun sendiri: minimal **1.000 followers** dan usia **18+**.

## 4. Setup dari HP (Termux)

### a. Install tools dasar
```bash
pkg update -y
pkg install git nodejs unzip gh -y
```

### b. Extract project
Setelah file `tiktok-live-dashboard.zip` didownload ke HP:
```bash
unzip -o tiktok-live-dashboard.zip -d ~/
cd ~/tiktok-live-dashboard
```

### c. (Opsional) Coba jalan lokal di Termux
```bash
npm install
cp .env.example .env
npm start
```
Buka `http://localhost:3000` di browser HP buat lihat UI (Mode Simulasi sudah bisa langsung dicoba).

### d. Push ke GitHub
```bash
git init
git add .
git commit -m "Initial commit: TikTok Live Dashboard"
gh auth login
```
Saat `gh auth login`: pilih **GitHub.com** → **HTTPS** → **Yes** → **Login with a web browser**, lalu buka kode device yang muncul di browser HP.

Setelah login berhasil:
```bash
gh repo create tiktok-live-dashboard --public --source=. --remote=origin --push
```

### e. Deploy ke Railway (lewat browser HP, tanpa CLI)
1. Buka [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo** → pilih repo `tiktok-live-dashboard`
2. Tambah Redis: **+ New** → **Database** → **Redis** (opsional, app tetap jalan tanpa ini)
3. Buka tab **Variables** di service utama (bukan di Redis), isi:
   - `EULER_SIGN_API_KEY` = API key dari eulerstream.com
   - `REDIS_URL` = copy dari service Redis yang baru dibuat (kalau mau pakai)
   - `SUPABASE_URL` / `SUPABASE_KEY` = kalau mau logging ke Supabase
4. **Settings** → **Networking** → **Generate Domain** untuk dapat URL publik

## 5. Update Kode Selanjutnya

Supaya gak perlu copy-paste heredoc panjang di Termux (gampang typo):
1. Minta versi project terbaru di-zip ulang
2. `unzip -o tiktok-live-dashboard-v2.zip -d ~/` — folder `.git` aman, gak ikut di-zip
3. ```bash
   cd ~/tiktok-live-dashboard
   git add .
   git commit -m "update: <deskripsi perubahan>"
   git push
   ```
Railway otomatis re-deploy begitu ada push baru ke GitHub.

## 6. Catatan: AI Avatar / Auto-Reply

Fitur AI avatar yang "ngomong sendiri" atau auto-reply otomatis ke komentar **bukan** sekadar tambahan ke dashboard ini — itu butuh OBS Studio + komputer yang nyala terus + API avatar berbayar (HeyGen, D-ID, dll). Beda kategori proyek, bukan ekstensi natural dari dashboard berbasis HP ini.
