/**
 * "Quiet hardware": the one visual language for Pixi's controls.
 *
 * Solid dark buttons with a hairline edge, an amber accent for whatever is switched on, and an amber
 * LCD-style readout. No live blur anywhere: a backdrop blur re-samples the camera picture every frame,
 * which costs cheap phones frames, and solid chips read just as well over a moving picture.
 *
 * The colours live as CSS variables in globals.css (--hw-*); these helpers give every screen the same
 * class strings so a chip on the camera, in a sheet and in Build all look like one family.
 */

/** A pill-shaped choice in a row of options. */
export const chip = (on: boolean) =>
  `shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[0.8125rem] font-medium transition-colors ${on ? "bg-[var(--accent)] text-black" : "bg-[var(--hw-chip)] text-white/80 hw-edge"}`;

/** A smaller pill, for the one-line option rows under the viewfinder. */
export const seg = (on: boolean) =>
  `shrink-0 rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold transition-colors ${on ? "bg-[var(--accent)] text-black" : "bg-[var(--hw-chip)] text-white/70 hw-edge"}`;

/** A round hardware button. `on` lights it amber. Size comes from the caller. */
export const knob = (on = false) =>
  `flex items-center justify-center rounded-full transition-colors ${on ? "bg-[var(--accent)] text-black" : "bg-[var(--hw-chip)] text-white hw-edge"}`;

/** A solid status pill laid over the picture (lens fitted, still photo, busy). */
export const pill = "rounded-full bg-[var(--hw-veil)] hw-edge";
