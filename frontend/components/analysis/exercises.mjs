// FlexAI analysis capabilities. These describe observable movement, never ideal anatomy.
const rule = (signal, view, cue, limitation, minRange = 12) => ({
  signal,
  view,
  cue,
  limitation,
  minRange,
});
export const RULES = {
  flat_press: rule(
    "elbow",
    "side",
    "Keep your chosen bench/contact points consistent. Use a comfortable, repeatable range.",
    "Bar path, grip, scapular position and load cannot be assessed.",
  ),
  incline_press: rule(
    "elbow",
    "side",
    "Keep your setup and bench contact consistent through each press.",
    "Bench angle and shoulder loading cannot be verified.",
  ),
  vertical_pull: rule(
    "elbow",
    "side",
    "Use your chosen grip and repeat the same controlled pulling range.",
    "Lat activation and scapular mechanics cannot be inferred.",
  ),
  wide_row: rule(
    "elbow",
    "side",
    "Keep torso support and your intended elbow path consistent.",
    "A camera cannot verify back muscle recruitment or handle force.",
  ),
  close_row: rule(
    "elbow",
    "side",
    "Keep your chosen torso position consistent as you row.",
    "Scapular motion and muscle recruitment are not measured.",
  ),
  triceps: rule(
    "elbow",
    "side",
    "For a strict extension, keep the upper arm near its chosen position.",
    "Elbow comfort, cable force and joint loading are not measured.",
  ),
  overhead_triceps: rule(
    "elbow",
    "side",
    "Choose a comfortable overhead position; repeat your own range.",
    "Shoulder mobility and joint safety cannot be judged from this view.",
  ),
  shoulder_press: rule(
    "elbow",
    "front",
    "Use a comfortable grip and repeat your own pressing range.",
    "No universal elbow flare or lockout angle is prescribed.",
  ),
  lateral: rule(
    "shoulder",
    "front",
    "Raise in a comfortable plane and compare each rep with your calibration.",
    "No fixed shoulder-height target; scapular rotation is not measured.",
  ),
  rear_delt: rule(
    "fly",
    "oblique",
    "Keep the chosen torso support and sweep consistent.",
    "Projected shoulder sweep only; shoulder/scapular safety is not assessed.",
  ),
  chest_fly: rule(
    "fly",
    "oblique",
    "Keep your chosen elbow bend consistent during the fly.",
    "Projected shoulder sweep needs an unobstructed oblique view; depth is uncertain.",
  ),
  curl: rule(
    "elbow",
    "side",
    "For a strict curl, keep upper-arm position consistent with your setup.",
    "Preacher, incline and standing curls need separate calibrations.",
  ),
  hammer: rule(
    "elbow",
    "side",
    "Repeat your chosen elbow range; keep upper-arm movement intentional.",
    "Grip orientation and muscular effort cannot be verified.",
  ),
  squat: rule(
    "knee",
    "side",
    "Use the depth that fits your mobility, equipment and goals.",
    "No universal squat depth, shin angle or upright-torso standard is imposed.",
  ),
  hinge: rule(
    "hip",
    "side",
    "Repeat your comfortable hip hinge with a consistent setup.",
    "Spinal segments, bar distance, bracing and safe loading are not measurable.",
  ),
  leg_curl: rule(
    "knee",
    "side",
    "Keep hips and machine setup consistent while curling.",
    "The machine must not hide the hip, knee or ankle.",
  ),
  leg_extension: rule(
    "knee",
    "side",
    "Use a comfortable repeatable knee range and consistent seat setup.",
    "Machine alignment, knee pain and joint forces cannot be evaluated.",
  ),
  calf: rule(
    "ankle",
    "side",
    "Use a stable foot setup and repeat your chosen ankle range.",
    "Heel and toe must stay visible; small ankle motion is easily distorted.",
    5,
  ),
  bent_calf: rule(
    "ankle",
    "side",
    "Keep knee bend and foot setup consistent during the raise.",
    "Seated machine plates may obscure the ankle and toe.",
    5,
  ),
  abs: rule(
    "hip",
    "side",
    "Repeat your intended torso movement without chasing a fixed depth.",
    "Torso/hip movement only; spinal flexion and abdominal activation are not isolated.",
    8,
  ),
  reverse_abs: rule(
    "hip",
    "side",
    "Keep leg bend consistent and repeat the intended hip movement.",
    "Pelvic tilt and abdominal activation cannot be isolated.",
    8,
  ),
};
export const EXTRA_EXERCISES = [
  { id: "vision-chest-fly", name: "Chest fly machine", role: "chest_fly" },
  { id: "vision-deadlift", name: "Conventional deadlift", role: "hinge" },
  {
    id: "vision-decline-press",
    name: "Decline bench press",
    role: "flat_press",
  },
  { id: "vision-leg-raises", name: "Lying leg raises", role: "reverse_abs" },
  { id: "vision-dips", name: "Triceps dips", role: "triceps" },
];
export function specFor(exercise) {
  return exercise ? RULES[exercise.role] || null : null;
}
export const JOINTS = {
  elbow: [
    [11, 13, 15],
    [12, 14, 16],
  ],
  shoulder: [
    [23, 11, 13],
    [24, 12, 14],
  ],
  knee: [
    [23, 25, 27],
    [24, 26, 28],
  ],
  hip: [
    [11, 23, 25],
    [12, 24, 26],
  ],
  ankle: [
    [25, 27, 31],
    [26, 28, 32],
  ],
  fly: [
    [13, 11, 12],
    [14, 12, 11],
  ],
};
export const RECOGNITION_TARGETS = {
  "barbell biceps curl": "curl-5",
  "bench press": "flat_press-2",
  "chest fly machine": "vision-chest-fly",
  deadlift: "vision-deadlift",
  "decline bench press": "vision-decline-press",
  "hammer curl": "hammer-0",
  "incline bench press": "incline_press-1",
  "lat pulldown": "vertical_pull-0",
  "lateral raise": "lateral-2",
  "leg extension": "leg_extension-0",
  "leg raises": "vision-leg-raises",
  "pull Up": "vertical_pull-3",
  "push-up": "flat_press-5",
  "romanian deadlift": "hinge-0",
  "shoulder press": "shoulder_press-1",
  squat: "squat-3",
  "t bar row": "wide_row-4",
  "tricep Pushdown": "triceps-0",
  "tricep dips": "vision-dips",
};
