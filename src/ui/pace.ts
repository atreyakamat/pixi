/**
 * Decides how big the live picture is drawn. It gives up size, never smoothness: when the phone is
 * falling behind the picture gets a little smaller, and when there is clearly room it grows back.
 *
 * What counts as "falling behind" is measured against the camera's own frames (about 33 ms apart), not
 * the screen's refresh. A 120 or 144 Hz screen asks for a new image every 7 to 8 ms, but there is no new
 * camera picture to draw that often, and judging by the screen made fast phones look slow.
 */
export class Pacer {
  side: number;
  /** The phone can't keep up even at the smallest size. */
  struggling = false;
  private slow = 0;
  private fast = 0;
  private floor = 0;
  /** A size that proved too big. It isn't tried again for a while, so the picture never swells and shrinks in a loop. */
  private ceiling = Infinity;
  private ceilingUntil = 0;
  private rest = 20_000;

  constructor(private max: number, private min: number) { this.side = max; }

  limits(max: number, min: number) {
    if (max === this.max && min === this.min) return;
    this.max = max; this.min = min;
    this.ceiling = Infinity;
    this.side = Math.max(min, Math.min(max, this.side));
  }

  /**
   * One drawn frame. `cpu` is how long handing it to the graphics chip took, `behind` whether the chip
   * was still busy with the one before, `room` the time between camera frames, `now` the clock.
   */
  note(cpu: number, behind: boolean, room: number, now: number) {
    if (now > this.ceilingUntil) this.ceiling = Infinity;
    if (behind || cpu > room * 0.6) {
      this.fast = 0;
      this.slow += 2;
      if (this.slow >= 12) {
        this.slow = 0;
        if (this.side > this.min) {
          this.ceiling = this.side * 0.96;
          this.ceilingUntil = now + this.rest;
          this.rest = Math.min(this.rest * 2, 300_000);
          this.side = Math.max(this.min, Math.round(this.side * 0.84));
        } else if (++this.floor >= 8) this.struggling = true;
      }
      return;
    }
    this.slow = Math.max(0, this.slow - 1);
    if (cpu < room * 0.35) {
      if (this.slow === 0) this.floor = 0;
      if (++this.fast > 90) {
        this.fast = 0;
        const next = Math.min(this.max, Math.round(this.side * 1.12));
        if (next < this.ceiling) this.side = next;
      }
    } else this.fast = 0;
  }
}
