const DEFAULT_KEYWORDS = ['spill', 'diskon', 'ready'];

class CommentFilter {
  constructor(initialKeywords = DEFAULT_KEYWORDS) {
    this.keywords = new Set(initialKeywords.map((k) => k.toLowerCase()));
  }

  getKeywords() {
    return Array.from(this.keywords);
  }

  addKeyword(keyword) {
    const clean = String(keyword || '').trim().toLowerCase();
    if (clean) this.keywords.add(clean);
    return this.getKeywords();
  }

  removeKeyword(keyword) {
    const clean = String(keyword || '').trim().toLowerCase();
    this.keywords.delete(clean);
    return this.getKeywords();
  }

  /** Cek apakah sebuah teks komentar mengandung salah satu keyword aktif. */
  matches(text) {
    if (!text) return false;
    const lower = String(text).toLowerCase();
    for (const kw of this.keywords) {
      if (lower.includes(kw)) return true;
    }
    return false;
  }
}

module.exports = { CommentFilter, DEFAULT_KEYWORDS };
