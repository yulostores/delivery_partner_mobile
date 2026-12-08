import { Easing } from "react-native-reanimated";

// Motion tokens. Durations and curves are copied from the Rider prototype (QA v3) and the
// handoff spec's Motion table, so an animation built from these matches the prototype frame
// for frame. The prototype's overshooting "springs" are CSS cubic-beziers with a y value above
// 1; Easing.bezier reproduces them exactly, so these use timing curves, not physics springs.
// Use SPRING only where a gesture hands off its velocity (drag release).

export const EASE = {
  // Navigation push/back: cubic-bezier(.2,.8,.2,1)
  standard: Easing.bezier(0.2, 0.8, 0.2, 1),
  // CSS `ease-out`
  out: Easing.bezier(0, 0, 0.58, 1),
  // CSS `ease`
  ease: Easing.bezier(0.25, 0.1, 0.25, 1),
  inOut: Easing.bezier(0.42, 0, 0.58, 1),
  linear: Easing.linear,
  // Bottom sheet, about 4% overshoot: cubic-bezier(.2,1.1,.3,1)
  sheet: Easing.bezier(0.2, 1.1, 0.3, 1),
  // Toast drop-in: cubic-bezier(.2,1.2,.3,1)
  toast: Easing.bezier(0.2, 1.2, 0.3, 1),
  // Content rising into place, meters, accordions: cubic-bezier(.2,.9,.3,1)
  rise: Easing.bezier(0.2, 0.9, 0.3, 1),
  // Logo / badge / pop-in: cubic-bezier(.3,1.6,.5,1)
  pop: Easing.bezier(0.3, 1.6, 0.5, 1),
  // Success badge: cubic-bezier(.3,1.7,.5,1)
  popStrong: Easing.bezier(0.3, 1.7, 0.5, 1),
  // Checkbox tick, counter bump: cubic-bezier(.3,1.8,.5,1)
  check: Easing.bezier(0.3, 1.8, 0.5, 1),
  // Online toggle knob, heat zones, chart bars, segmented thumb: cubic-bezier(.2,1.3,.4,1)
  knob: Easing.bezier(0.2, 1.3, 0.4, 1),
  // Chart bars and podium blocks: cubic-bezier(.2,1.2,.4,1)
  bars: Easing.bezier(0.2, 1.2, 0.4, 1),
  // Small switch thumb: cubic-bezier(.3,1.4,.5,1)
  switch: Easing.bezier(0.3, 1.4, 0.5, 1),
  // Bell dot pop-in: cubic-bezier(.2,1.6,.4,1)
  dot: Easing.bezier(0.2, 1.6, 0.4, 1),
  // Camera sheet: cubic-bezier(.2,.9,.25,1)
  camera: Easing.bezier(0.2, 0.9, 0.25, 1),
  // Route line drawing: cubic-bezier(.4,0,.2,1)
  draw: Easing.bezier(0.4, 0, 0.2, 1),
  // Confetti fall: cubic-bezier(.3,.6,.5,1)
  fall: Easing.bezier(0.3, 0.6, 0.5, 1),
  // Photo card "done" pop: cubic-bezier(.2,1.4,.3,1)
  photo: Easing.bezier(0.2, 1.4, 0.3, 1),
};

// Named motions: { duration (ms), easing }. Look these up with motion(name) from ./animate,
// which swaps in the reduced-motion fade when the rider has asked for less motion.
export const MOTION = {
  // From the spec's Motion table
  push: { duration: 380, easing: EASE.standard },
  back: { duration: 340, easing: EASE.standard },
  fade: { duration: 320, easing: EASE.out },
  tab: { duration: 220, easing: EASE.out },
  sheet: { duration: 500, easing: EASE.sheet },
  toast: { duration: 450, easing: EASE.toast }, // prototype's drop-in; spec says 200 ms in/out
  toastOut: { duration: 200, easing: EASE.out },
  countUp: { duration: 700, easing: EASE.out },
  camera: { duration: 420, easing: EASE.camera },
  scrim: { duration: 350, easing: EASE.ease },
  mapDim: { duration: 600, easing: EASE.ease }, // Home map wash on going on/offline (`.dim`)

  // From the prototype's CSS
  press: { duration: 120, easing: EASE.ease },
  splashRing: { duration: 1100, easing: Easing.bezier(0.2, 0.9, 0.3, 1) },
  logoPop: { duration: 800, easing: EASE.pop },
  badgePop: { duration: 900, easing: EASE.popStrong },
  rise: { duration: 600, easing: EASE.rise },
  digitTap: { duration: 250, easing: EASE.ease },
  shake: { duration: 350, easing: EASE.ease },
  check: { duration: 350, easing: EASE.check },
  bump: { duration: 600, easing: EASE.check },
  knob: { duration: 500, easing: EASE.knob },
  heatZone: { duration: 900, easing: EASE.knob },
  segment: { duration: 400, easing: EASE.knob },
  switch: { duration: 300, easing: EASE.switch },
  pane: { duration: 400, easing: EASE.rise },
  accordion: { duration: 350, easing: EASE.rise },
  qr: { duration: 450, easing: EASE.rise },
  meter: { duration: 600, easing: EASE.rise },
  progress: { duration: 1000, easing: EASE.rise },
  bars: { duration: 700, easing: EASE.bars },
  docUpload: { duration: 1200, easing: EASE.out },
  routeDraw: { duration: 1400, easing: EASE.draw },
  confetti: { duration: 1900, easing: EASE.fall },
  bellSwing: { duration: 700, easing: EASE.inOut },
  dotIn: { duration: 300, easing: EASE.dot },
  dotOut: { duration: 200, easing: Easing.bezier(0.42, 0, 1, 1) },
  timelineStep: { duration: 350, easing: EASE.ease },
  photoPop: { duration: 500, easing: EASE.photo },
  flash: { duration: 320, easing: EASE.out },
  sosHold: { duration: 1200, easing: EASE.linear },
  offerFill: { duration: 650, easing: EASE.out },

  // Reduced motion replaces slides and springs with this fade (spec: 150 ms).
  reduced: { duration: 150, easing: EASE.out },
};

// Loops, as { period (ms) } for one full cycle. All of them stop under reduced motion.
export const LOOP = {
  pulse: 1200, // timeline "now" dot
  onlinePulse: 1400, // online pill dot
  blink: 1000, // text cursor (steps, not a fade)
  dots: 750, // button loading dots, staggered 120 ms
  shimmer: 2200, // offline toggle sheen
  ding: 1200, // "new" chip wiggle, plays twice
  handheld: 3200, // camera viewfinder sway
  spin: 3000, // clock icon
};

// For drag release (sheets, toggle knob) where a gesture's velocity carries into the motion.
// dampingRatio 0.72 gives about 4% overshoot, matching the sheet curve above.
export const SPRING = {
  sheet: { dampingRatio: 0.72, duration: 500 },
  knob: { dampingRatio: 0.6, duration: 500 },
};

// How far things travel (px).
export const DISTANCE = {
  tabRise: 8, // tab and segmented-tab swaps
  rise: 18, // content rising in on splash / success screens
  pane: 20, // earnings pane slides in from this far
  pushShift: 0.3, // old screen shifts 30% left on push
  sheetDismiss: 90, // drag a sheet down further than this to close it
  confettiFall: 900,
};

// Press-down scale for each kind of pressable.
export const PRESS_SCALE = {
  button: 0.97,
  option: 0.98,
  card: 0.98,
  key: 0.94,
  small: 0.95,
  round: 0.9,
  back: 0.92,
  tab: 0.9,
};
