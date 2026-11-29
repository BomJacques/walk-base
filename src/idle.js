// Idle: one button that overrides the walk. The figure stands where it is and breathes, shifts its weight, looks about and sways, shaped by its own few settings
// (Breathing, Weight shift, Looking about, Sway) and by every other control as usual. Everything repeats a whole number of times in one cycle, so the idle loops without a join.
// Pure numbers, no DOM.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** A wave that holds at each side and moves briskly between them: -1 to 1. */
const held = (x) => Math.tanh(2.5 * Math.sin(x)) / Math.tanh(2.5);

/** The settings of the walk that are switched off while idle: the figure takes no steps and does none of the walk's swinging. */
export const IDLE_STILL = ['stepLength', 'footLift', 'bob', 'armSwing', 'elbowSwing', 'sway', 'pelvisYaw', 'pelvisRoll', 'pelvisPitch', 'shoulderCounter', 'torsoSway', 'headNod', 'heelStrike', 'toeOff', 'swingToe'];
/** How long a new idle loop is, in frames (four seconds at 24 a second: one breath). */
export const IDLE_CYCLE = 96;

/** The parameters as the figure is drawn while idle: the walk's own motion off, flat ground, and the idle marked on. */
export const idleParams = (params) => ({ ...params, ...Object.fromEntries(IDLE_STILL.map((k) => [k, 0])), terrain: 'flat', idle: true });

/** What idling adds to each channel at point u (0 to 1) of the loop: { channel: value }. */
export function idleChannels(p, u) {
  const n = (v, d) => (Number.isFinite(v) ? v : d);
  const breath = n(p.idleBreath, 0.6) * Math.sin(TAU * Math.round(n(p.idleBreaths, 1)) * u);
  const shift = n(p.idleShift, 0.5) * held(TAU * Math.round(n(p.idleShifts, 1)) * u);
  const looks = Math.round(n(p.idleLooks, 1)); const turn = n(p.idleLook, 0.6);
  const yaw = turn * n(p.idleLookRange, 0.8) * (looks ? clamp(1.5 * held(TAU * looks * u + 1.9), -1, 1) : 0);
  const nod = turn * (looks ? 0.14 * Math.sin(TAU * looks * 2 * u + 0.7) : 0);
  const s = n(p.idleSway, 0.4); const a = Math.sin(TAU * u + 1.1); const b = Math.sin(TAU * 2 * u + 2.3); const c = Math.sin(TAU * u + 4.2);
  return {
    'spine3.pitch': -0.035 * breath, 'spine2.pitch': -0.02 * breath, 'neck.pitch': 0.014 * breath + 0.3 * nod, 'girdle.y.R': 0.012 * breath, 'girdle.y.L': 0.012 * breath,
    'pelvis.z': 0.03 * shift + 0.006 * s * a, 'pelvis.roll': -0.05 * shift + 0.016 * s * b, 'spine1.roll': 0.035 * shift, 'spine2.roll': 0.025 * shift + 0.012 * s * c, 'spine3.yaw': 0.12 * yaw,
    'head.roll': 0.025 * shift + 0.02 * s * a, 'head.yaw': 0.55 * yaw, 'neck.yaw': 0.3 * yaw, 'head.pitch': 0.7 * nod,
    'foot.y.R': 0.012 * Math.max(0, -shift), 'foot.y.L': 0.012 * Math.max(0, shift), // the foot the weight has left eases up
  };
}
