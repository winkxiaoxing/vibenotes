// In-memory reuse of deterministic intermediates. Committed files still come
// from the current frozen inputs and go through normal validation.
export class RenderCache {
  entries = new Map();
  size = 0;
  constructor(maxBytes, maxEntries = 64) {
    this.maxBytes = maxBytes;
    this.maxEntries = maxEntries;
  }
  get(key) {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }
  set(key, value, size) {
    if (size > this.maxBytes / 2) return;
    if (this.entries.has(key)) {
      this.size -= this.entries.get(key).size;
      this.entries.delete(key);
    }
    this.entries.set(key, { value, size });
    this.size += size;
    while (this.size > this.maxBytes || this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      this.size -= this.entries.get(oldest).size;
      this.entries.delete(oldest);
    }
  }
}
