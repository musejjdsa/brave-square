/** Deterministic mulberry32 PRNG so the procedural backdrop is stable. */
export class SeededRandom {
  #state: number;

  constructor(seed: number) {
    this.#state = seed >>> 0;
  }

  /** Next float in [0, 1). */
  next = (): number => {
    this.#state = (this.#state + 0x6d2b79f5) >>> 0;
    let t = this.#state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  range = (min: number, max: number): number => min + this.next() * (max - min);

  pick = <T>(items: readonly T[]): T => items[Math.floor(this.next() * items.length)]!;
}
