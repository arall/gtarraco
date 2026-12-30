/** A stack of scratch lists. Count only idle lists: a large job can still borrow or make all the space it needs. */
export class Spares {
  constructor(count, limit, size) {
    this.count = count; this.limit = limit; this.size = size;
    this.items = []; this.bytes = 0;
  }

  take() {
    const item = this.items.pop();
    if (item) this.bytes -= this.size(item);
    return item;
  }

  /** A list can grow while in use. Count its actual capacity each time it comes back. */
  give(item) {
    if (this.items.length >= this.count) return;
    const bytes = this.size(item);
    if (this.bytes + bytes > this.limit) return;
    this.items.push(item); this.bytes += bytes;
  }
}
