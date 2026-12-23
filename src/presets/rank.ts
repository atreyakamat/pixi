// Order the looks and film stocks are shown in: best first. The first look is the camera's default.
// Ratings (out of 10) come from scripts/rate-looks.mjs + scripts/rate-looks.py: each look is rendered on
// three reference photos and scored on how natural it stays (cast on whites, skin hue, sky and foliage
// hue, saturation, clipped tones, lost detail), blended 40/60 with a by-eye score of how good it looks.
// Black-and-white looks are capped at 8 on the natural score, since colour can't be judged on them.
// To change the order, move an id. Ids not listed keep their place, after the listed ones.

export const LOOK_ORDER: string[] = [
  "cn-documentary", // 8.7 Natural Docu
  "ds-clean-stamp", // 8.6 Clean Stamp
  "cn-250d", // 8.5 Cine 250D
  "mf-portrait", // 8.2 6x6 Portrait
  "cn-50d", // 8.1 Cine 50D
  "c16-bw", // 8.0 16mm B&W Newsreel
  "cn-noir", // 8.0 Noir 35
  "mf-mono", // 8.0 6x7 Mono
  "rf-street-bw", // 8.0 Street 400
  "s8-bw", // 8.0 Super 8 B&W
  "bd-soft-focus", // 8.0 Soft Focus
  "ccd-zoom-haze", // 7.9 CCD Zoom Haze
  "dv-beta-news", // 7.9 Betacam News
  "dv-mini-03", // 7.9 MiniDV '03
  "dv-d8-wedding", // 7.8 Digital8 Wedding
  "vh-camcorder-lcd", // 7.8 Camcorder LCD
  "ip-soft-glow", // 7.7 Soft Instant
  "cr-beach-day", // 7.6 Beach Day Film
  "ip-square-cool", // 7.3 Square Instant Cool
  "ccd-silver-04", // 7.2 CCD Silver '04
  "rf-half-frame", // 7.1 Half-Frame
  "gh-window-seat", // 7.0 Window Seat
  "ds-block-2012", // 6.9 Block 2012
  "gh-honey-hour", // 6.9 Honey Hour
  "ip-wide-warm", // 6.9 Wide Instant Warm
  "rf-colour", // 6.9 Rangefinder Colour
  "gh-milk-haze", // 6.8 Milk Haze
  "sc-lobby", // 6.8 Lobby Cam
  "cn-seventies", // 6.7 70s Cinema
  "c16-doc", // 6.6 16mm Documentary
  "dp-flash", // 6.6 Disposable Flash
  "gh-late-teal", // 6.6 Late Teal
  "ll-soft-glow", // 6.6 Soft Focus Glow
  "wc-chat-cam", // 6.6 Chat Room Cam
  "y2k-aqua", // 6.6 Aqua Pop
  "y2k-candy", // 6.6 Pastel Candy
  "cb-candy-day", // 6.4 Candy Bar Daylight
  "fc-y2k-flash", // 6.4 Y2K Flash
  "gh-birch-sun", // 6.4 Birch Sun
  "ds-orange-segment", // 6.4 Orange Segment
  "gh-dusk-room", // 6.4 Dusk Room
  "wc-2005", // 6.4 Webcam 2005
  "se-golden-beach", // 6.3 Golden Beach
  "fc-warm-compact", // 6.3 Warm Compact
  "gh-kitchen-glow", // 6.2 Kitchen Glow
  "s8-vision-200t", // 6.2 Super 8 Vision 200T
  "cn-western", // 6.2 Western Dust
  "gh-garage-amber", // 6.1 Garage Amber
  "fc-mirror-selfie", // 6.0 Mirror Selfie
  "vh-home-video", // 6.0 Home Video '86
  "vh-vcr-cam", // 6.0 VCR Cam
  "bd-sun-orb", // 6.0 Sun Orb
  "ccd-slow-sync", // 5.9 CCD Slow Sync
  "sc-cool-roll", // 5.9 Cool Roll
  "sc-road-scan", // 5.9 Road Scan
  "ds-tiny-digital", // 5.8 Tiny Digital
  "ccd-warm-flash", // 5.8 CCD Flash Night
  "cr-faded-americana", // 5.8 Faded Americana
  "dv-lowlight", // 5.8 Low-Light Handy
  "y2k-chrome", // 5.8 Y2K Chrome
  "cn-500t", // 5.7 Cine 500T
  "se-monsoon", // 5.5 Goa Monsoon
  "se-winter", // 5.5 Winter Haze
  "cn-vintage-tech", // 5.4 Vintage Technicolor
  "fp-selfie-mirror", // 5.4 Flip Mirror Selfie
  "gh-low-sun-grass", // 5.4 Low Sun Grass
  "mn-paparazzi", // 5.4 Paparazzi
  "bd-washed-out", // 5.4 Washed Out
  "ll-anamorphic", // 5.4 Anamorphic Streak
  "c16-tungsten", // 5.3 16mm Tungsten Night
  "cn-anamorphic", // 5.3 Anamorphic Night
  "dp-daylight", // 5.2 Disposable Daylight
  "cn-teal-orange", // 5.2 Teal & Orange
  "bp-button-04", // 5.2 Button Phone '04
  "dv-vhsc-summer", // 5.1 VHS-C Summer
  "bp-vga-night", // 5.1 VGA Night
  "mn-rain-glass", // 5.0 Rain Glass
  "dp-beach", // 4.9 Boardwalk Roll
  "mf-slide", // 4.8 6x6 Slide
  "cn-cold-scifi", // 4.8 Cold Sci-Fi
  "dv-hi8-holiday", // 4.8 Hi8 Holiday
  "fp-flip-night", // 4.8 Flip Night Flash
  "lr-flip-03", // 4.8 Flip Cam 0.1MP
  "bp-slider-07", // 4.8 Slider Phone '07
  "ds-yellow-dot", // 4.8 Yellow Dot Night
  "tl-canvas-sky", // 4.8 Canvas Sky
  "c16-reversal", // 4.7 16mm Reversal
  "s8-chrome", // 4.7 Super 8 Chrome
  "tv-static", // 4.7 Dead Channel
  "fe-skate", // 4.6 Skate Fisheye
  "s8-chrome-40", // 4.6 Super 8 Chrome 40
  "fc-night-compact", // 4.6 Night Compact
  "fp-flip-04", // 4.6 Flip Phone '04
  "lr-vga-02", // 4.6 Pixel Phone 0.1MP
  "cr-green-meadow", // 4.6 Green Meadow Dream
  "s8-faded", // 4.5 Faded Reel
  "s8-night", // 4.5 Cine Night
  "cr-dream-glow", // 4.4 Dream Glow
  "ll-pinhole", // 4.4 Pinhole
  "sc-window-roll", // 4.4 Window Roll
  "fe-disposable-bubble", // 4.3 Bubble Lens
  "se-holi", // 4.3 Holi Pop
  "ip-dark-instant", // 4.2 Dark Instant
  "cb-brick-02", // 4.0 Brick Phone '02
  "fe-wide-compact", // 4.0 Wide Compact
  "s8-regular-70s", // 4.0 Regular 8 Family '72
  "sc-cctv-night", // 4.0 CCTV Night
  "se-diwali", // 4.0 Diwali Night
  "se-sunset", // 4.0 Sunset Boulevard
  "tl-fisheye-round", // 4.0 Fisheye Round
  "tv-crt", // 4.0 Old CRT Screen
  "vh-sunset-tape", // 4.0 Sunset Tape
  "cr-pale-commute", // 3.8 Pale Commute
  "lr-webcam-00", // 3.8 Desk Webcam 0.1MP
  "fc-direct-flash", // 3.7 Direct Flash
  "sc-party-roll", // 3.7 Party Roll
  "tl-toy-grass", // 3.7 Toy Grass
  "dp-party", // 3.4 Party Strobe
  "dv-night-ir", // 3.4 Night Shot IR
  "fe-peephole", // 3.4 Peephole
  "gh-ember", // 3.4 Ember
  "ip-peel-pack", // 3.4 Peel Pack
  "lr-pocket-mono", // 3.4 Pocket Mono 0.1MP
  "s8-orange-leak", // 3.4 Super 8 Light Leak
  "s8-warm", // 3.4 Super 8 Summer
  "tv-arcade", // 3.4 Arcade Monitor
  "mn-night-streak", // 3.4 Night Streak
  "sc-dusk-street", // 3.0 Dusk Street
  "bd-window-blown", // 2.8 Window Blown
  "ip-fountain-print", // 2.8 Fountain Print
  "tl-prism-leak", // 2.8 Prism Leak
  "cr-deep-teal", // 2.6 Deep Teal
  "cr-scanline-mono", // 2.2 Scanline Mono
];

/** The "Best" shelf: a hand-picked dozen from the top of LOOK_ORDER, mixed so it isn't all one family
 *  (colour film, cinema, digicam, camcorder, instant and one black-and-white). Shown first in the camera. */
export const FEATURED: string[] = [
  "cn-documentary", "ds-clean-stamp", "cn-250d", "mf-portrait", "cn-50d", "bd-soft-focus",
  "ccd-zoom-haze", "dv-mini-03", "ip-soft-glow", "cr-beach-day", "gh-window-seat", "c16-bw",
];

export const FILM_ORDER: string[] = [
  "fs-day-250", // 8.6 Daylight 250D
  "fs-fine-100", // 8.4 Fine 100
  "fs-pastel-400", // 8.4 Pastel 400
  "fs-ultra-400", // 8.4 Ultra 400
  "fs-portrait-160", // 8.2 Portrait 160
  "fs-bw-100", // 8.0 Mono 100 Fine
  "fs-bw-400", // 8.0 Mono 400
  "fs-bw-3200", // 7.4 Mono 3200 Push
  "fs-gold-200", // 7.3 Gold 200
  "fs-cine-500", // 6.9 Cine 500
  "fs-bw-hicon", // 6.8 Mono Hi-Con
  "fs-halation-800", // 6.0 Halation 800
  "fs-tungsten-800", // 5.8 Tungsten 800T
  "fs-expired-98", // 4.6 Expired '98
  "fs-tech-3", // 4.5 Three-Strip
  "fs-neon-800", // 4.5 Neon 800T
  "fs-bleach-400", // 4.2 Bleach Bypass
  "fs-slide-100", // 4.1 Slide 100
  "fs-sepia", // 4.0 Sepia Print
  "fs-slide-50", // 4.0 Vivid Slide 50
  "fs-aqua-cross", // 3.4 Cross Aqua
  "fs-redscale-200", // 3.4 Redscale 200
];

/** Sorts items by a ranked id list; anything not in the list keeps its order after the ranked ones. */
export function byRank<T>(items: T[], order: string[], id: (t: T) => string): T[] {
  const pos = new Map(order.map((k, i) => [k, i]));
  return items
    .map((t, i) => ({ t, i, r: pos.get(id(t)) ?? order.length + i }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.t);
}
