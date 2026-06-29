/**
 * Wrapper Supabase. Kalau SUPABASE_URL / SUPABASE_KEY kosong, semua
 * pemanggilan logEvent() di-skip diam-diam (tidak melempar error, tidak
 * mematikan app) supaya app tetap bisa jalan tanpa Supabase dikonfigurasi.
 */
const { createClient } = require('@supabase/supabase-js');

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_KEY;

let supabase = null;

if (url && key) {
  supabase = createClient(url, key);
  console.log('[supabase] Terhubung, logging event ke database aktif.');
} else {
  console.warn('[supabase] SUPABASE_URL/SUPABASE_KEY belum diset -> logging ke database di-skip.');
}

/**
 * Insert satu baris ke tabel Supabase. Aman dipanggil meskipun Supabase
 * belum dikonfigurasi (akan langsung return tanpa melakukan apa-apa).
 */
async function logEvent(table, payload) {
  if (!supabase) return;
  try {
    const { error } = await supabase.from(table).insert(payload);
    if (error) {
      console.error(`[supabase] Gagal insert ke "${table}":`, error.message);
    }
  } catch (err) {
    console.error(`[supabase] Error insert ke "${table}":`, err.message);
  }
}

module.exports = { supabase, logEvent };
