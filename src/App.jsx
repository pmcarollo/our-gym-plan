import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, ChevronUp, Clock3, Dumbbell, ExternalLink, Library, Lock, LogOut, RefreshCw, RotateCcw, Settings, Trophy } from "lucide-react";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
const TOKEN_KEY = "our-gym-plan-token";
const PERSON_KEY = "gym-person";
const WEEK_KEY = "gym-week";
const draftKey = profile => "our-gym-plan-draft-" + profile;
const TEST_PROFILE_KEY = "our-gym-plan-test-profile";

const PROGRAM = [
  { id: "A", name: "Upper Body 1", focus: "Chest · Back · Triceps", pairs: [
    [["DB bench press", "4 sets · 10 reps"], ["Lat pulldown", "4 sets · 10 reps"]],
    [["One-arm DB row", "4 sets · 10 each"], ["Rope triceps pressdown", "4 sets · 10 reps"]],
    [["Incline DB press", "4 sets · 10 reps"], ["Overhead DB triceps extension", "4 sets · 10 reps"]],
    [["Push-up", "Bonus · 4 sets · 10 reps"], ["Face pull", "Bonus · 4 sets · 10 reps"]]
  ]},
  { id: "B", name: "Lower Body", focus: "Quads · Hamstrings · Glutes", pairs: [
    [["Goblet squat", "4 sets · 10 reps"], ["DB Romanian deadlift", "4 sets · 10 reps"]],
    [["Leg press", "4 sets · 10 reps"], ["Seated hamstring curl", "4 sets · 10 reps"]],
    [["Standing calf raise", "4 sets · 10 reps"], ["DB hip thrust", "4 sets · 10 reps"]],
    [["Reverse lunge", "Bonus · 4 sets · 10 reps"], ["Leg extension", "Bonus · 4 sets · 10 reps"]]
  ]},
  { id: "C", name: "Upper Body 2", focus: "Shoulders · Back · Biceps", pairs: [
    [["Seated DB shoulder press", "4 sets · 10 reps"], ["Chest-supported DB row", "4 sets · 10 reps"]],
    [["DB lateral raise", "4 sets · 10 reps"], ["Hammer curl", "4 sets · 10 reps"]],
    [["Face pull", "4 sets · 10 reps"], ["Alternating DB curl", "4 sets · 10 reps"]],
    [["Rear delt fly", "Bonus · 4 sets · 10 reps"], ["Incline DB curl", "Bonus · 4 sets · 10 reps"]]
  ]},
  { id: "D", name: "Full Body + Core", focus: "Strength · Stability · Core", pairs: [
    [["DB step-up", "4 sets · 10 each"], ["Smith machine bench press", "4 sets · 10 reps"]],
    [["DB deadlift", "4 sets · 10 reps"], ["Dead bug", "4 sets · 10 each"]],
    [["Pallof press", "4 sets · 10 each"], ["Front plank", "4 sets · 20–30 sec"]],
    [["DB split squat", "Bonus · 4 sets · 10 each"], ["Cable wood chop", "Bonus · 4 sets · 10 reps"]]
  ]}
];

const CORE_BREAKS = [
  ["Dead bug", "8–10 each side", "Slow, controlled reps. Keep your lower back steady."],
  ["Front plank", "20–30 seconds", "Brace your abs and glutes; keep a straight line."],
  ["Pallof press", "10 each side", "Press straight out and resist rotating toward the cable."],
  ["Cable wood chop", "10 each side", "Move diagonally with control; avoid yanking."],
  ["Reverse crunch", "10–12 reps", "Curl your hips gently off the floor without swinging."],
  ["Bird dog", "8–10 each side", "Reach opposite arm and leg while keeping hips level."],
  ["Side plank", "20–30 seconds each side", "Keep hips lifted and your body in a straight line."],
  ["Mountain climber", "20 total reps", "Move steadily while keeping your torso stable."],
  ["Bicycle crunch", "10–12 each side", "Rotate through your ribs and move slowly without pulling your neck."],
  ["Heel taps", "12–15 each side", "Keep shoulders slightly raised and reach side to side."],
  ["Bear plank shoulder tap", "8–10 each side", "Hover knees just off the floor and resist rocking your hips."],
  ["Glute bridge march", "8–10 each side", "Keep hips level as you slowly lift one foot at a time."],
  ["Weighted Russian twist", "10–12 each side", "Hold a dumbbell at your chest and rotate slowly through your upper torso."]
];


const WILD_CARD_POOLS = {
  push: [["Cable chest fly","4 sets · 12 reps"],["Close-grip push-up","4 sets · 8–12 reps"],["Smith machine bench press","4 sets · 10 reps"]],
  pull: [["Seated cable row","4 sets · 10 reps"],["Straight-arm pulldown","4 sets · 12 reps"],["Reverse-grip lat pulldown","4 sets · 10 reps"],["Cable rear-delt row","4 sets · 12 reps"]],
  legs: [["DB split squat","4 sets · 8 each"],["Lateral lunge","4 sets · 8 each"],["Single-leg DB Romanian deadlift","4 sets · 8 each"],["Smith machine squat","4 sets · 10 reps"]],
  finisher: [["Rower sprint","4 rounds · 30 sec"],["Bike sprint","4 rounds · 30 sec"],["Incline treadmill walk","4 rounds · 1 min"]]
};

function stravaWorkoutText(session) {
  const lines = [];
  const normalizeRange = value => value.replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
  const formatExercise = (item) => {
    const detail = item.detail || "";
    const metric = exerciseMetric(item.name);
    const weight = item.weight !== "" && item.weight != null ? ` ${item.weight}${metric === "lb" ? "lbs" : " " + metric}` : "";
    let prescription = "";
    let match = detail.match(/(\d+)\s+sets?\s*[·x]\s*(\d+)\s*(reps?|each)/i);
    if (match) {
      prescription = `${match[1]}x${match[2]}${/each/i.test(match[3]) ? " each side" : ""}`;
    } else if ((match = detail.match(/(\d+)\s+(?:sets?|rounds?)\s*[·x]\s*([\d–—-]+)\s*(sec(?:onds?)?)/i))) {
      prescription = `${match[1]}x${normalizeRange(match[2])} sec`;
    } else if ((match = detail.match(/(\d+)\s+carries?\s*[·x]\s*([\d–—-]+)\s*(yd|yards?)/i))) {
      prescription = `${match[1]} carries of ${normalizeRange(match[2])} yd`;
    } else if ((match = detail.match(/(\d+)\s+sets?\s*[·x]\s*(\d+)\s*(?:reps?)?/i))) {
      prescription = `${match[1]}x${match[2]}`;
    } else {
      prescription = detail.replace(/\s*[·]\s*/g, " ").trim();
    }
    return `${prescription} ${item.name}${weight}`.trim();
  };
  (session.exerciseSnapshot || []).flat().filter(item => item.completed || (Array.isArray(item.sets) && item.sets.some(set => set.completed))).forEach(item => {
    const sets = Array.isArray(item.sets) ? item.sets.filter(set => set.completed) : [];
    if (!sets.length) { lines.push(formatExercise(item)); return; }
    const reps = (item.detail.match(/(\d+)\s+sets?\s*[·x]\s*(\d+)/i) || [])[2] || "";
    const metric = exerciseMetric(item.name);
    const groups = [];
    sets.forEach(set => {
      const weight = set.weight ?? item.weight ?? "";
      const key = weight + "|" + reps;
      const last = groups[groups.length - 1];
      if (last && last.key === key) last.count++;
      else groups.push({ key, count: 1, weight });
    });
    groups.forEach(group => lines.push(group.count + "x" + reps + " " + item.name + (group.weight !== "" ? " " + group.weight + (metric === "lb" ? "lbs" : " " + metric) : "")));
  });
  (session.coreSnapshot || []).filter(item => item.status === "done").forEach(item => {
    const detail = item.prescription || "";
    const match = detail.match(/([\d–—-]+)\s*(?:reps?)?\s*each(?:\s+side)?/i);
    const timed = detail.match(/([\d–—-]+)\s*(sec(?:onds?)?)/i);
    const prescription = match ? `${normalizeRange(match[1])} reps each side` : timed ? `${normalizeRange(timed[1])} sec` : detail;
    lines.push(`${prescription} ${item.name}`.trim());
  });
  return lines.join("\n");
}

function seededRandom(seedText) {
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return () => {
    seed += 0x6D2B79F5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seededShuffle(items, seedText) {
  const random = seededRandom(seedText);
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function currentCalendarWeekKey(date = new Date()) {
  const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  const weekNumber = Math.ceil((((utcDate - yearStart) / 86400000) + 1) / 7);
  return utcDate.getUTCFullYear() + "-W" + String(weekNumber).padStart(2, "0");
}
function generateWildCard(week, disabledExercises = []) {
  // Deterministic within a profile/week; disabled movements are excluded.
  const seed = "our-gym-plan-wildcard-v1-week-" + week;
  const available = pool => pool.filter(([name]) => !disabledExercises.includes(name));
  const push = seededShuffle(available(WILD_CARD_POOLS.push), seed + "-push").slice(0,2);
  const pull = seededShuffle(available(WILD_CARD_POOLS.pull), seed + "-pull").slice(0,2);
  const legs = seededShuffle(available(WILD_CARD_POOLS.legs), seed + "-legs").slice(0,2);
  const finisher = seededShuffle(available(WILD_CARD_POOLS.finisher), seed + "-finisher").slice(0,2);
  if ([push,pull,legs,finisher].some(group => group.length < 2)) throw new Error("Keep at least two available exercises in each Wild Card category.");
  const pairs = [
    ...seededShuffle([[push[0],pull[0]],[legs[0],finisher[0]],[push[1],pull[1]]], seed + "-pair-order"),
    [legs[1],finisher[1]]
  ];
  const comboKey = pairs.flat().map(item => item[0]).sort().join("|");
  const workoutExerciseNames = pairs.flat().map(([name]) => name);
  const coreOrder = seededShuffle(CORE_BREAKS.map((_, i) => i).filter(i =>
    !disabledExercises.includes(CORE_BREAKS[i][0]) && !workoutExerciseNames.includes(CORE_BREAKS[i][0])
  ), seed + "-core-v2").slice(0,6);
  if (coreOrder.length < 6) throw new Error("Not enough unique optional core exercises are enabled for this Wild Card workout.");
  return {id:"E",name:"Wild Card",focus:"Push · Pull · Legs · Finisher",pairs,comboKey,coreOrder};
}

const EXERCISE_GUIDES = {


  "Reverse crunch":["A controlled lower-ab exercise that curls the pelvis off the floor.",["Lie on your back with knees bent and hips at about 90 degrees.","Brace your abs and curl your tailbone a few inches off the floor.","Lower slowly without swinging your legs."],"Avoid using momentum or pulling your knees forcefully toward your chest."],
  "Bird dog":["A core stability drill that challenges balance while keeping the trunk steady.",["Start on hands and knees with hands under shoulders.","Reach one arm forward and the opposite leg back.","Pause, return slowly and alternate sides."],"Avoid rotating your hips or arching your lower back."],
  "Side plank":["A side-facing plank that trains the obliques and lateral core.",["Lie on your side with elbow directly below your shoulder.","Lift hips so your body forms a straight line.","Hold while breathing steadily, then switch sides."],"Avoid letting hips sag or shrugging your supporting shoulder."],
  "Mountain climber":["A moving plank variation that adds a conditioning element.",["Start in a high plank with shoulders over wrists.","Drive one knee toward your chest while keeping hips level.","Alternate legs at a steady, controlled pace."],"Avoid bouncing your hips high or letting your lower back sag."],
  "Bicycle crunch":["A rotational abdominal exercise performed on your back.",["Lie back with hands lightly supporting your head and knees lifted.","Bring opposite shoulder toward knee as the other leg extends.","Alternate slowly, rotating through your ribs."],"Avoid pulling on your neck or rushing the movement."],
  "Heel taps":["A short-range oblique exercise that reaches side to side.",["Lie on your back with knees bent and feet flat.","Lift shoulders slightly and reach one hand toward the same-side heel.","Alternate sides while keeping your abs braced."],"Avoid straining your neck or rocking your whole torso."],
  "Bear plank shoulder tap":["A quadruped core drill with knees hovering just off the floor.",["Start on hands and knees, then lift knees an inch or two.","Brace and tap one hand to the opposite shoulder.","Alternate while keeping hips as still as possible."],"Avoid rocking side to side or letting your back sag."],
  "Glute bridge march":["A glute and core stability drill that alternates leg lifts from a bridge.",["Lie on your back with knees bent and feet planted.","Lift hips into a bridge and keep them level.","Lift one foot a few inches, lower, then alternate."],"Avoid letting your hips drop or arching your lower back."],
  "DB floor press":["A dumbbell chest press on the floor, which limits the bottom range of motion.",["Lie on the floor with knees bent and dumbbells above your chest.","Lower until upper arms gently touch the floor.","Press up smoothly without bouncing your elbows."],"Avoid flaring elbows or letting wrists bend back."],
  "Cable chest fly":["A cable isolation movement for the chest.",["Set pulleys around chest height and take a small step forward.","Keep a soft elbow bend and bring hands together in front of your chest.","Open arms slowly to a comfortable stretch."],"Avoid turning it into a press or over-stretching your shoulders."],
  "Close-grip push-up":["A push-up variation that places more emphasis on the triceps.",["Set hands just inside shoulder width under your chest.","Keep elbows angled back as you lower.","Press the floor away while keeping your body in a straight line."],"Avoid letting elbows flare or hips sag."],
  "Smith machine bench press":["A guided-bar chest press. Set safety stops before loading.",["Set the bench so the bar lowers to mid-chest.","Set safety stops just below your comfortable bottom position.","Lower under control and press without bouncing."],"Avoid setting safety stops too low or pressing without a spotter when lifting heavy."],
  "Seated cable row":["A horizontal cable pull for the mid-back and lats.",["Sit tall with knees slightly bent and brace your trunk.","Pull the handle toward your lower ribs, keeping elbows close.","Extend arms slowly without rounding your back."],"Avoid rocking your torso to move the weight."],
  "Straight-arm pulldown":["A cable lat exercise that keeps elbows mostly straight.",["Set the cable high and stand far enough back to create tension.","Keep a slight elbow bend and sweep the bar toward your thighs.","Return slowly without arching."],"Avoid bending elbows into a triceps pressdown."],
  "Reverse-grip lat pulldown":["A lat pulldown using an underhand grip.",["Grip the bar around shoulder width with palms facing you.","Brace and pull toward your upper chest.","Return slowly while keeping shoulders controlled."],"Avoid leaning far back or pulling behind your neck."],
  "Cable rear-delt row":["A cable row emphasizing rear shoulders and upper back.",["Set cables around upper-chest height and use a wide grip.","Pull hands outward toward your upper chest.","Squeeze gently, then return under control."],"Avoid shrugging or using momentum."],
  "DB split squat":["A stationary single-leg squat holding dumbbells at your sides.",["Take a staggered stance with feet on separate tracks.","Lower straight down while keeping the front heel planted.","Drive through the front foot to stand."],"Avoid letting the front knee collapse inward."],
  "Lateral lunge":["A side-to-side lunge that trains the hips and legs in a different plane.",["Stand tall and take a wide step to one side.","Sit hips back over the stepping leg while the other leg stays long.","Push through the bent leg to return to center."],"Avoid letting the stepping foot roll inward."],
  "Single-leg DB Romanian deadlift":["A single-leg hip hinge for hamstrings, glutes and balance.",["Hinge at the hip as the free leg reaches back.","Keep hips square and spine neutral.","Return to standing with control."],"Avoid rotating your hips open or rounding your back."],
  "Smith machine squat":["A guided-bar squat variation. Set the safety stops before loading.",["Position the bar comfortably across your upper back and set feet securely.","Brace and squat to a depth you can control.","Drive through the whole foot to stand."],"Avoid bouncing at the bottom or letting knees cave inward."],
  "Elliptical intervals":["A low-impact conditioning interval on the elliptical.",["Set resistance and incline to a moderate level you can sustain.","Build to a brisk pace for the work interval while staying upright.","Ease off during recovery and keep the motion smooth."],"Avoid leaning heavily on the handles or letting your stride get choppy."],
  "Rower sprint":["A short rowing-machine interval. Focus on smooth power rather than all-out speed.",["Push with legs first, then lean back slightly and pull the handle in.","Recover hands away, hinge forward, then bend knees.","Use a sustainable hard effort for each interval."],"Avoid yanking with your arms first or rushing recovery."],
  "Bike sprint":["A short interval on the upright or recumbent bike.",["Set resistance so you can pedal quickly with control.","Build speed smoothly for the work interval.","Ease off and pedal lightly during recovery."],"Avoid resistance so high that your cadence breaks down."],
  "Incline treadmill walk":["A brisk uphill walk for a low-impact conditioning finisher.",["Choose a moderate incline and a pace you can control.","Walk tall without leaning heavily on the rails.","Reduce incline or speed if your form changes."],"Avoid hanging on the rails or choosing an incline that strains your back."],
  "DB bench press": ["Chest press using dumbbells on a flat bench. Dumbbells remain the default; the Smith machine is an occasional stable barbell alternative if you want to change things up.", ["Set feet firmly and keep shoulder blades gently tucked into the bench.", "Lower weights under control beside your chest.", "Press up without banging the dumbbells together."], "Avoid flaring elbows straight out or arching excessively."],
  "Lat pulldown": ["A vertical pull that trains your lats and upper back.", ["Brace your torso and grip just outside shoulder width.", "Pull the bar toward your upper chest, driving elbows down.", "Return slowly until arms are extended."], "Avoid swinging your torso or pulling the bar behind your neck."],
  "One-arm DB row": ["A single-arm row that builds your lats and mid-back.", ["Support one hand on the bench and keep your back flat.", "Pull the dumbbell toward your hip, not your shoulder.", "Lower until your arm is long without twisting."], "Avoid rotating your torso to heave the weight up."],
  "Rope triceps pressdown": ["An isolation exercise for the back of your upper arms.", ["Keep elbows tucked near your ribs.", "Straighten your arms by moving at the elbows.", "Separate the rope slightly at the bottom, then return slowly."], "Avoid letting your shoulders rock or elbows drift forward."],
  "Incline DB press": ["An angled chest press emphasizing the upper chest.", ["Set bench to a modest incline, around 20–30 degrees.", "Keep wrists stacked over elbows as you lower.", "Press up smoothly while keeping shoulders down."], "Avoid setting the bench too steep or letting elbows flare."],
  "Overhead DB triceps extension": ["A triceps-focused lift with the dumbbell overhead.", ["Keep ribs down and elbows pointing mostly forward.", "Bend elbows to lower the weight behind your head.", "Extend elbows without changing your upper-arm position."], "Avoid arching your lower back or letting elbows flare wide."],
  "Push-up": ["A bodyweight chest, shoulder and triceps press.", ["Make a straight line from head through heels.", "Place hands just outside shoulder width.", "Lower chest between hands, then push the floor away."], "Avoid sagging hips or craning your neck."],
  "Face pull": ["A cable pull that targets rear shoulders and upper back.", ["Set rope around face height and use a neutral grip.", "Pull toward your forehead, separating your hands.", "Keep shoulders down and control the return."], "Avoid leaning back or shrugging through the movement."],
  "Goblet squat": ["A squat holding one dumbbell close to your chest. Keep this as the default; a Smith machine squat is an optional variation when you want to load the movement differently.", ["Hold the dumbbell close and brace your midsection.", "Sit down between your hips while keeping heels planted.", "Stand by pushing the floor away."], "Avoid heels lifting or knees collapsing inward."],
  "DB Romanian deadlift": ["A hip hinge that trains hamstrings and glutes.", ["Keep a soft bend in your knees and dumbbells close to legs.", "Push hips back while keeping your spine neutral.", "Stop when hamstrings feel stretched, then drive hips forward."], "Avoid turning it into a squat or rounding your back."],
  "Leg press": ["A machine squat pattern that emphasizes the quads and glutes.", ["Set feet about shoulder width on the platform.", "Lower until knees bend comfortably without hips curling up.", "Press through the whole foot without locking knees hard."], "Avoid letting knees cave in or lowering so far your pelvis rolls."],
  "Seated hamstring curl": ["A machine exercise that bends the knee to train hamstrings.", ["Align the machine pivot with your knee joint.", "Keep hips down and curl the pad toward you.", "Return slowly without letting the stack slam."], "Avoid lifting your hips or using momentum."],
  "Standing calf raise": ["A heel raise that strengthens the calf muscles.", ["Keep knees soft and stand tall.", "Rise onto the balls of your feet as high as comfortable.", "Pause briefly, then lower through a full stretch."], "Avoid bouncing through the bottom."],
  "DB hip thrust": ["A dumbbell-loaded hip extension that emphasizes the glutes. A Smith machine can be used as an optional heavier variation once you are comfortable with the setup.", ["Sit with your upper back supported against a flat bench and place a padded dumbbell across your hip crease.", "Plant your feet about hip-width apart and drive through your whole foot to raise your hips.", "Finish with your ribs down and glutes squeezed, then lower under control."], "Avoid over-arching your lower back or placing an unpadded dumbbell directly on your hip bones."],
  "Smith machine hip thrust": ["A guided-bar variation that makes it easier to load a hip thrust progressively. Use a proper bar pad and set the safety stops before starting.", ["Sit with your upper back against a bench and position the padded Smith bar across your hip crease.", "Unlock the bar, plant your feet and drive hips upward until your torso is roughly parallel to the floor.", "Lower with control and re-rack the bar securely before changing your setup."], "Avoid starting without checking the bar hooks and safety stops. The bar should rest on your hips, not your stomach."],
  "Reverse lunge": ["A single-leg squat stepping backward to train legs and balance.", ["Step back far enough to keep the front heel planted.", "Lower both knees under control.", "Push through the front foot to return to standing."], "Avoid wobbling or letting the front knee collapse inward."],
  "Leg extension": ["A machine exercise that isolates the quadriceps.", ["Align the machine pivot with your knee.", "Extend knees smoothly without snapping them straight.", "Lower slowly through the full comfortable range."], "Avoid swinging the weight or lifting your hips."],
  "Seated DB shoulder press": ["An overhead press for shoulders and triceps.", ["Sit tall with feet planted and dumbbells near shoulder height.", "Brace your core and press overhead in a controlled path.", "Lower until elbows are just below shoulder level if comfortable."], "Avoid excessive lower-back arching or shrugging."],
  "Chest-supported DB row": ["A row with your chest supported to reduce body swing.", ["Set bench to a low incline and keep chest on the pad.", "Pull elbows toward your hips while keeping neck relaxed.", "Lower dumbbells slowly until arms extend."], "Avoid shrugging or lifting your chest off the pad."],
  "DB lateral raise": ["A shoulder isolation movement that raises arms out to the sides.", ["Use light weights and keep a slight bend in elbows.", "Raise arms out to the sides to about shoulder height.", "Lower slowly without swinging."], "Avoid shrugging or swinging the weights."],
  "Hammer curl": ["A biceps and forearm curl with palms facing inward.", ["Keep palms facing each other and elbows close to your sides.", "Curl without moving your upper arms.", "Lower slowly to full comfortable extension."], "Avoid rocking your torso to move the weight."],
  "Alternating DB curl": ["A single-arm-at-a-time biceps curl.", ["Keep elbows near your ribs and wrists straight.", "Curl one dumbbell toward your shoulder.", "Lower fully before alternating sides."], "Avoid swinging or letting elbows drift forward."],
  "Rear delt fly": ["A reverse fly that targets the rear shoulders and upper back.", ["Hinge forward or use a chest-supported bench.", "Keep a soft elbow bend and raise arms out wide.", "Squeeze shoulder blades gently, then lower slowly."], "Avoid using momentum or shrugging."],
  "Incline DB curl": ["A biceps curl performed seated against an incline bench.", ["Let arms hang naturally with palms forward.", "Curl without letting elbows travel forward.", "Lower slowly to a comfortable stretch."], "Avoid swinging or forcing the shoulder into an uncomfortable stretch."],
  "DB step-up": ["A single-leg step onto a stable bench or platform.", ["Use a platform height you can control.", "Plant the whole lead foot and lean slightly forward.", "Drive through the lead leg to stand; step down carefully."], "Avoid pushing hard off the trailing foot or letting the knee cave in."],
  "Incline push-up": ["A push-up with hands elevated to make the movement easier.", ["Use a stable bench or bar and keep body in a straight line.", "Lower chest toward the support with elbows angled back.", "Push away while keeping your core braced."], "Avoid letting hips sag or shoulders shrug."],
  "DB deadlift": ["A dumbbell deadlift from the floor or raised starting position.", ["Keep dumbbells close to your legs and brace before lifting.", "Hinge at hips and bend knees enough to reach the weights.", "Stand by pushing the floor away, keeping your back neutral."], "Avoid rounding your back or jerking the weights off the floor."],
  "Dead bug": ["A core stability drill that resists arching through your lower back.", ["Lie on your back with arms up and hips and knees at 90 degrees.", "Gently brace so your lower back stays steady.", "Slowly extend opposite arm and leg, then switch."], "Avoid letting your lower back lift off the floor."],
  "Pallof press": ["An anti-rotation core exercise using a cable or band.", ["Stand sideways to the anchor and hold handle at your chest.", "Brace and press hands straight out without rotating.", "Pause, then bring hands back under control."], "Avoid twisting toward the cable or leaning away."],
  "Front plank": ["A static core hold that trains the trunk to stay rigid.", ["Place elbows under shoulders and extend legs.", "Squeeze glutes and brace abs while breathing normally.", "Keep ears, shoulders, hips and ankles aligned."], "Avoid sagging hips or raising them too high."],
  "Farmer carry": ["A loaded walk that trains grip, core and posture.", ["Hold weights at your sides with shoulders relaxed.", "Stand tall, brace gently and walk with controlled steps.", "Keep the weights steady and turn carefully."], "Avoid leaning to one side or shrugging."],
  "Cable wood chop": ["A diagonal cable movement that trains trunk control.", ["Stand sideways to the cable with feet planted.", "Move the handle diagonally across your body with control.", "Let your upper body rotate naturally while hips stay stable."], "Avoid yanking with your arms or twisting through your lower back."],
  "Weighted Russian twist": ["A weighted rotational core exercise that trains the obliques and trunk control.", ["Sit with knees bent, heels on the floor, and lean back slightly while keeping your spine long.", "Hold a light dumbbell close to your chest and rotate your rib cage to one side.", "Return through center and rotate to the other side with control; count each side separately."], "Avoid swinging the weight, rounding your lower back, or forcing the rotation. Keep the movement controlled and use a load you can manage."],
  "Cable chest press":["A standing cable press that trains the chest through a forward pressing path.",["Set pulleys around chest height and stagger your stance.","Start with handles beside your chest and brace your trunk.","Press forward and slightly inward, then return slowly."],"Avoid shrugging or letting the cables pull your shoulders too far back."],
  "Low-to-high cable fly":["A cable fly that moves from low pulleys toward upper-chest height.",["Set pulleys low and stand centered with a soft bend in your elbows.","Sweep handles upward and inward toward upper-chest height.","Return slowly until you feel a comfortable chest stretch."],"Avoid shrugging or bending your elbows further during the sweep."],
  "High-to-low cable fly":["A cable fly that moves from high pulleys down toward your hips.",["Set pulleys high and take a stable staggered stance.","Bring handles down and inward in a smooth arc.","Return slowly while keeping a soft bend in your elbows."],"Avoid rounding your shoulders or using momentum."],
  "Single-arm cable row":["A unilateral cable row for the lats and mid-back.",["Set the handle around lower-chest height and stand or sit tall.","Pull your elbow toward your hip without rotating your torso.","Reach forward slowly and repeat before switching sides."],"Avoid twisting or shrugging to finish the pull."],
  "Wide-grip seated cable row":["A seated row variation emphasizing the upper back.",["Attach a wide bar and sit tall with knees softly bent.","Pull the bar toward your upper abdomen while elbows travel outward.","Extend arms slowly without rounding your back."],"Avoid leaning far back or lifting your shoulders."],
  "Neutral-grip lat pulldown":["A lat pulldown using parallel handles.",["Secure your thighs under the pad and grip the neutral handles.","Pull elbows down toward your sides, bringing handles toward upper chest.","Return slowly until arms are extended."],"Avoid swinging or pulling behind your neck."],
  "Close-grip lat pulldown":["A close-hand-position pulldown that emphasizes the lats.",["Attach a close-grip handle and secure your thighs under the pad.","Brace and pull the handle toward your upper chest.","Return under control without shrugging."],"Avoid leaning far back or using momentum."],
  "Cable pullover":["A straight-arm cable movement that emphasizes the lats.",["Set a bar or rope high and step back with a slight hip hinge.","Keep elbows softly bent and sweep hands toward your thighs.","Allow the cable to rise slowly while keeping your trunk steady."],"Avoid bending your elbows into a triceps pressdown."],
  "Arnold press":["A rotating dumbbell shoulder press.",["Hold dumbbells in front of your shoulders with palms facing you.","As you press overhead, rotate palms forward.","Lower slowly and reverse the rotation to the start."],"Avoid arching your lower back or forcing a painful range."],
  "Cable lateral raise":["A shoulder isolation movement using a low cable.",["Stand side-on to a low pulley and hold the handle with the outside hand.","Raise your arm out to the side to about shoulder height.","Lower slowly and repeat before switching sides."],"Avoid shrugging or swinging your torso."],
  "Cable rear-delt fly":["A cable fly that targets the rear shoulders.",["Set pulleys around shoulder height and hold the opposite handles.","With a soft elbow bend, open your arms out and back.","Return slowly while keeping your chest steady."],"Avoid shrugging or overextending your shoulders."],
  "Cable biceps curl":["A standing cable curl with steady resistance.",["Face a low pulley and hold the bar with palms up.","Keep elbows close to your sides and curl toward your shoulders.","Lower slowly without letting elbows drift forward."],"Avoid rocking your torso or swinging the weight."],
  "Overhead cable triceps extension":["An overhead cable movement that trains the triceps.",["Face away from a low pulley with the rope behind your head.","Keep upper arms mostly still and extend elbows overhead.","Bend elbows slowly to return."],"Avoid flaring your ribs or moving your upper arms excessively."],
  "Single-arm cable triceps extension":["A one-arm cable pressdown for the triceps.",["Set a high pulley and hold the handle with one hand.","Keep your elbow tucked beside your ribs.","Straighten your arm, pause briefly, then return slowly."],"Avoid rotating your torso or letting your elbow drift."],
  "Bulgarian split squat":["A rear-foot-elevated split squat for quads and glutes.",["Place the rear foot on a stable bench and step the front foot forward.","Lower straight down while keeping the front foot planted.","Drive through the front foot to stand."],"Avoid letting the knee collapse inward."],
  "Cable glute kickback":["A cable hip-extension exercise for the glutes.",["Attach an ankle strap to a low pulley and hold a stable support.","Keep your torso steady and drive the working leg back.","Return slowly without letting the cable pull your hip forward."],"Avoid arching your lower back or swinging your leg."],
  "Cable pull-through":["A cable hip hinge that emphasizes the glutes and hamstrings.",["Face away from a low pulley with the rope between your legs.","Hinge at your hips while keeping your spine neutral.","Drive hips forward and squeeze glutes to stand tall."],"Avoid squatting the movement or rounding your back."],
  "Bodyweight squat":["A basic squat using bodyweight resistance.",["Stand with feet around shoulder width and brace your trunk.","Sit hips down and back while knees track over toes.","Drive through your whole foot to stand."],"Avoid heels lifting or knees collapsing inward."],
  "Reverse bodyweight lunge":["A reverse lunge that trains the legs and challenges balance.",["Stand tall and step one foot back.","Lower until both knees bend comfortably while keeping your torso steady.","Push through the front foot to return and alternate sides."],"Avoid letting the front knee cave inward or losing balance."],
  "Glute bridge":["A floor-based hip extension exercise for the glutes.",["Lie on your back with knees bent and feet flat.","Brace your abs and lift hips until shoulders, hips and knees align.","Lower slowly without relaxing completely."],"Avoid arching your lower back at the top."],
  "Single-leg glute bridge":["A single-leg bridge that challenges glute strength and pelvic control.",["Lie on your back with one foot planted and the other leg lifted.","Brace and lift hips using the planted foot.","Lower slowly while keeping hips level, then switch sides."],"Avoid letting one hip drop or overextending your back."],
  "Pike push-up":["A bodyweight shoulder press variation performed in a pike position.",["Start with hands on the floor and hips lifted into an inverted V.","Bend elbows and lower the top of your head toward the floor between your hands.","Press the floor away to return."],"Avoid flaring elbows excessively or dropping your hips."],
  "Diamond push-up":["A close-hand push-up that emphasizes the triceps.",["Place hands close together beneath your chest, forming a diamond if comfortable.","Keep your body straight and lower with elbows angled back.","Press the floor away to return."],"Use a wider hand position if wrists or shoulders feel uncomfortable; avoid sagging hips."],
  "Inverted row":["A horizontal bodyweight pull using a secure bar.",["Set a stable bar around waist height and position yourself underneath it.","Keep your body straight and pull your chest toward the bar.","Lower slowly until arms are extended."],"Use only a securely anchored bar and avoid letting hips sag."]

  "Decline push-up":["A push-up with feet elevated to increase the load on the upper chest and shoulders.",["Place feet on a stable, non-slip bench or step and hands just wider than shoulder width.","Brace your trunk so your body stays in a straight line from head to heels.","Lower your chest under control, then press the floor away."],"Avoid using a surface that can slide or letting your hips sag."],
  "Wide push-up":["A push-up variation with a wider hand position that emphasizes the chest.",["Set hands wider than shoulder width, with fingers comfortably spread.","Keep your body straight and lower your chest between your hands.","Press back up while keeping elbows slightly bent at the top."],"Avoid placing hands so wide that your shoulders feel strained or flaring elbows straight out."],
  "Staggered-hand push-up":["An offset-hand push-up that challenges the chest and trunk to resist rotation.",["Start in a strong high plank with one hand slightly ahead of the other.","Lower your chest with elbows angled back, keeping hips square to the floor.","Press up, then switch which hand is forward."],"Avoid twisting your hips or letting your lower back sag."],
  "Shoulder-tap push-up":["A push-up combined with alternating shoulder taps to challenge upper-body strength and core stability.",["Perform one controlled push-up and return to a high plank.","Lift one hand to tap the opposite shoulder while keeping hips steady.","Replace the hand, then tap with the other hand; widen your feet if needed."],"Avoid rocking your hips from side to side or rushing the taps."],
  "Hindu push-up":["A flowing bodyweight movement that combines a pike-like position with a forward chest sweep.",["Start in a pike position with hands just wider than shoulders and hips lifted.","Bend elbows and sweep your chest forward and low between your hands.","Press through your hands and lift your chest gently, then reverse the path to return."],"Move only through a comfortable range and avoid forcing your lower back into a deep arch."],
  "Prone W raise":["A floor-based upper-back exercise that strengthens the muscles around the shoulder blades.",["Lie face down with elbows bent and arms forming a W.","Gently lift your hands and elbows while drawing shoulder blades down and together.","Pause briefly, then lower slowly without lifting your chest excessively."],"Avoid shrugging toward your ears or swinging your arms."],
  "Reverse snow angel":["A prone shoulder and upper-back movement that takes the arms through a wide arc.",["Lie face down with arms alongside your body and palms facing the floor.","Lift your hands slightly and sweep arms out and overhead in a controlled arc.","Reverse the arc to return arms to your sides."],"Keep the movement small and controlled; avoid arching your lower back."],
  "Superman pull-down":["A prone back exercise that combines a gentle upper-body lift with an elbow pull.",["Lie face down with arms extended overhead and legs relaxed on the floor.","Lift your chest and hands slightly while drawing elbows down toward your ribs.","Reach arms forward again and lower with control."],"Avoid cranking your neck upward or lifting so high that your lower back compresses."],
  "Prone Y raise":["A floor-based shoulder and upper-back exercise with arms reaching in a Y shape.",["Lie face down with arms overhead in a Y, thumbs pointing up.","Lift arms a few inches while drawing shoulder blades gently down.","Pause, then lower slowly."],"Avoid shrugging or lifting your chest by arching your back."],
  "Prone T raise":["A prone upper-back exercise that raises the arms out to the sides.",["Lie face down with arms extended sideways in a T and thumbs pointing up.","Lift hands a few inches while gently squeezing shoulder blades together.","Pause briefly, then lower with control."],"Avoid shrugging or using momentum to lift the arms."],
  "Swimmers":["A prone alternating arm-and-leg lift that trains the posterior chain and trunk control.",["Lie face down with arms extended overhead and legs long.","Lift the opposite arm and leg a small distance from the floor.","Lower and alternate sides in a smooth, controlled rhythm."],"Keep your neck neutral and avoid lifting so high that your lower back pinches."],
  "Self-resisted biceps curl":["A biceps curl where the opposite hand provides adjustable resistance.",["Hold one arm by your side with palm facing forward.","Use the opposite hand to press down gently as you curl the working hand toward your shoulder.","Resist the lowering phase with the opposite hand, then switch arms."],"Use smooth, moderate pressure rather than forcing the wrist or elbow."],
  "Self-resisted hammer curl":["A self-resisted curl that trains the biceps and forearms with a neutral grip.",["Keep the working elbow close to your side with thumb pointing upward.","Use your opposite hand to apply gentle downward resistance as you curl.","Resist the return to the start, then switch arms."],"Keep your wrist straight and avoid jerking against your own resistance."],
  "Self-resisted concentration curl":["A single-arm self-resisted curl that lets you focus on one biceps at a time.",["Sit and brace the working upper arm against the inside of your thigh.","Use your opposite hand to press gently against the working wrist or forearm.","Curl upward against that resistance, then resist as you lower; switch arms."],"Keep the working upper arm still and use even, controlled pressure."],
  "Tempo squat":["A bodyweight squat performed with a deliberately slow lowering phase.",["Stand with feet around shoulder width and brace your trunk.","Lower over about three seconds while knees track in line with toes.","Pause briefly at a comfortable depth, then stand smoothly."],"Avoid dropping quickly into the bottom or letting heels lift."],
  "Pause squat":["A bodyweight squat with a brief hold at the bottom to build control.",["Stand with feet around shoulder width and brace your trunk.","Lower into a comfortable squat while keeping heels planted.","Pause for two to three seconds, then drive through your whole foot to stand."],"Avoid relaxing at the bottom or allowing knees to collapse inward."],
  "Forward lunge":["A stepping lunge that trains the legs and challenges balance.",["Stand tall and take a controlled step forward.","Bend both knees, lowering until you reach a comfortable depth with the front foot planted.","Push through the front foot to return to standing, then alternate."],"Avoid letting the front knee cave inward or allowing the front heel to lift."],
  "Split squat":["A stationary staggered-stance squat that trains each leg independently.",["Set feet on two separate tracks in a comfortable staggered stance.","Lower straight down while keeping most of your weight through the front foot.","Drive through the front foot to rise, then complete reps before switching sides."],"Avoid placing feet on a tightrope line or letting the front knee collapse inward."],
  "Single-leg sit-to-stand":["A single-leg squat variation performed by standing up from a stable chair or bench.",["Sit near the front of a sturdy chair with one foot planted and the other slightly lifted.","Lean your torso forward and stand using the planted leg, using light hand support if needed.","Lower slowly back to the seat and repeat before switching legs."],"Use a stable seat and a height that lets you control the movement without dropping."],
  "Step-up":["A single-leg step onto a stable, low platform.",["Place your whole lead foot on a sturdy step or bench low enough to control.","Lean slightly forward and drive through the lead foot to stand on the platform.","Step down slowly and repeat on the same side before switching."],"Avoid pushing hard off the trailing foot or using a platform that wobbles."],
  "Single-leg Romanian deadlift":["A single-leg hip hinge that trains hamstrings, glutes and balance.",["Stand on one leg with a soft bend in the knee and hips square.","Push your hips back as the free leg reaches behind you, keeping your spine long.","Drive through the standing foot and squeeze the glute to return upright."],"Avoid opening the hips or rounding your back; use a wall for balance if needed."],
  "Good morning":["A bodyweight hip hinge that trains the hamstrings and glutes.",["Stand with feet about hip-width apart and hands across your chest or behind your head.","Soften your knees and push hips backward while keeping your spine neutral.","Stop when you feel a hamstring stretch, then drive hips forward to stand."],"Avoid turning the movement into a squat or rounding your lower back."],
  "Bridge march":["A glute bridge variation that alternates lifting each foot while keeping the hips raised.",["Lie on your back with knees bent and feet flat, then lift into a glute bridge.","Brace your trunk and lift one foot a few inches without letting the hips drop.","Set it down and alternate sides while keeping the pelvis level."],"Avoid rocking your hips or arching your lower back."],
  "Frog pump":["A short-range glute exercise performed with the soles of the feet together.",["Lie on your back, bring soles of feet together and let knees fall outward comfortably.","Brace your abs and press through the outer edges of your feet to lift hips.","Squeeze glutes briefly, then lower under control."],"Avoid forcing your knees toward the floor or over-arching your back."],
  "Donkey kick":["A quadruped hip-extension exercise that targets the glutes.",["Start on hands and knees with wrists under shoulders and knees under hips.","Keeping the knee bent, lift one foot toward the ceiling without rotating your pelvis.","Lower slowly and complete the reps before switching sides."],"Avoid arching your lower back or swinging the leg."],
  "Fire hydrant":["A quadruped hip-abduction exercise that targets the side glutes.",["Start on hands and knees with your spine neutral.","Keeping the knee bent, lift one knee out to the side while keeping hips facing the floor.","Pause briefly, then lower with control and switch sides."],"Avoid leaning away or rotating your pelvis to lift the knee higher."],
  "Standing hip abduction":["A standing movement that strengthens the muscles along the outside of the hip.",["Stand tall beside a wall or sturdy support and shift weight onto one leg.","Keeping the moving leg straight and toes facing forward, lift it out to the side.","Lower slowly without letting your torso lean; switch sides."],"Avoid swinging the leg or turning the toes toward the ceiling."],
  "Bent-knee calf raise":["A calf raise with knees slightly bent to emphasize the soleus muscle.",["Stand with feet hip-width apart and knees softly bent; hold a support if needed.","Keep the knee bend steady and rise onto the balls of your feet.","Pause at the top, then lower your heels slowly."],"Avoid bouncing or letting the knees straighten as you rise."],
  "Hollow body hold":["A core hold that trains the abs to resist lower-back arching.",["Lie on your back and gently press your lower back toward the floor.","Lift shoulders and legs; keep knees bent or arms by your sides to scale the hold.","Extend arms and legs farther only while your lower back stays in contact with the floor."],"Shorten the lever or bend your knees if your lower back starts to lift."],
  "Plank shoulder tap":["A high-plank stability drill that alternates tapping the opposite shoulder.",["Start in a high plank with hands under shoulders and feet slightly wider than hips.","Brace your abs and tap one hand to the opposite shoulder.","Replace the hand and alternate, keeping your hips as still as possible."],"Avoid shifting your weight abruptly or letting your hips rotate."],
  "Bear crawl":["A quadruped crawl with knees hovering just off the floor.",["Start on hands and knees, then lift knees one to two inches while keeping your back flat.","Move one hand and the opposite foot forward a short distance.","Continue alternating opposite hand and foot, keeping knees low and hips steady."],"Avoid letting hips rise high or rocking side to side; use small steps."],
  "Seated knee tuck":["A seated core exercise that draws the knees toward the torso.",["Sit near the edge of a sturdy bench with hands lightly supporting you behind your hips.","Lean back slightly and extend legs forward without rounding your back.","Draw knees toward your chest, then extend slowly while keeping your trunk controlled."],"Avoid swinging your legs or collapsing through your lower back."],
  "Prone cobra hold":["A prone posture hold that strengthens the upper back and encourages shoulder control.",["Lie face down with arms alongside your body and palms turned outward.","Gently lift your chest and hands a small amount while drawing shoulder blades down and together.","Hold while keeping your neck long, then lower slowly."],"Avoid lifting your chin or forcing a large lower-back arch."]

};

const EXERCISE_METRICS = {
  "Push-up": "reps", "Incline push-up": "reps", "Close-grip push-up": "reps", "Pike push-up": "reps", "Diamond push-up": "reps",
  "Bodyweight squat": "reps", "Reverse bodyweight lunge": "reps", "Glute bridge": "reps", "Single-leg glute bridge": "reps", "Inverted row": "reps", "Single-leg calf raise": "reps",
  "Dead bug": "reps", "Reverse crunch": "reps", "Bird dog": "reps", "Mountain climber": "reps",
  "Bicycle crunch": "reps", "Heel taps": "reps", "Bear plank shoulder tap": "reps", "Glute bridge march": "reps",
  "Front plank": "sec", "Side plank": "sec", "Rower sprint": "sec", "Bike sprint": "sec", "Incline treadmill walk": "sec", "Elliptical intervals": "sec"
};
const exerciseMetric = name => EXERCISE_METRICS[name] || (BODYWEIGHT_BY_NAME[name] ? "reps" : "lb");

const EXERCISE_MUSCLES = {
  "DB bench press":["Chest","Triceps","Shoulders"],"Lat pulldown":["Back","Biceps"],
  "One-arm DB row":["Back","Biceps"],"Rope triceps pressdown":["Triceps"],
  "Incline DB press":["Chest","Shoulders","Triceps"],"Overhead DB triceps extension":["Triceps"],
  "Push-up":["Chest","Triceps","Shoulders"],"Face pull":["Shoulders","Back"],
  "Goblet squat":["Quads","Glutes"],"DB Romanian deadlift":["Hamstrings","Glutes"],
  "Leg press":["Quads","Glutes"],"Seated hamstring curl":["Hamstrings"],
  "Standing calf raise":["Calves"],"DB hip thrust":["Glutes","Hamstrings"],
  "Reverse lunge":["Quads","Glutes","Hamstrings"],"Leg extension":["Quads"],
  "Seated DB shoulder press":["Shoulders","Triceps"],"Chest-supported DB row":["Back","Biceps"],
  "DB lateral raise":["Shoulders"],"Hammer curl":["Biceps","Forearms"],
  "Alternating DB curl":["Biceps"],"Rear delt fly":["Shoulders","Back"],
  "Incline DB curl":["Biceps"],"DB step-up":["Quads","Glutes"],
  "Incline push-up":["Chest","Triceps","Shoulders"],"DB deadlift":["Hamstrings","Glutes"],
  "Dead bug":["Core"],"Pallof press":["Core"],"Front plank":["Core"],
  "Farmer carry":["Grip","Core","Forearms"],"Cable wood chop":["Core","Obliques"],
  "Reverse crunch":["Core"],"Bird dog":["Core"],"Side plank":["Core","Obliques"],
  "Mountain climber":["Core","Conditioning"],"Bicycle crunch":["Core","Obliques"],
  "Heel taps":["Core","Obliques"],"Bear plank shoulder tap":["Core","Shoulders"],
  "Glute bridge march":["Glutes","Core"],"Weighted Russian twist":["Core","Obliques"],"DB floor press":["Chest","Triceps"],
  "Cable chest fly":["Chest"],"Cable chest press":["Chest","Triceps"],"Low-to-high cable fly":["Chest"],"High-to-low cable fly":["Chest"],"Single-arm cable row":["Back","Biceps"],"Wide-grip seated cable row":["Back","Biceps"],"Neutral-grip lat pulldown":["Back","Biceps"],"Close-grip lat pulldown":["Back","Biceps"],"Cable pullover":["Back"],"Arnold press":["Shoulders","Triceps"],"Cable lateral raise":["Shoulders"],"Cable rear-delt fly":["Shoulders","Back"],"Cable biceps curl":["Biceps"],"Overhead cable triceps extension":["Triceps"],"Single-arm cable triceps extension":["Triceps"],"Bulgarian split squat":["Quads","Glutes"],"Cable glute kickback":["Glutes"],"Cable pull-through":["Glutes","Hamstrings"],"Bodyweight squat":["Quads","Glutes"],"Reverse bodyweight lunge":["Quads","Glutes"],"Glute bridge":["Glutes"],"Single-leg glute bridge":["Glutes"],"Pike push-up":["Shoulders","Triceps"],"Diamond push-up":["Triceps","Chest"],"Inverted row":["Back","Biceps"],"Close-grip push-up":["Triceps","Chest"],
  "Smith machine bench press":["Chest","Triceps"],"Seated cable row":["Back","Biceps"],
  "Straight-arm pulldown":["Back"],"Reverse-grip lat pulldown":["Back","Biceps"],
  "Cable rear-delt row":["Back","Shoulders"],"DB split squat":["Quads","Glutes"],
  "Lateral lunge":["Quads","Glutes"],"Single-leg DB Romanian deadlift":["Hamstrings","Glutes"],
  "Smith machine squat":["Quads","Glutes"],"Rower sprint":["Conditioning","Back","Legs"],
  "Bike sprint":["Conditioning","Legs"],"Incline treadmill walk":["Conditioning","Legs"],
  "Elliptical intervals":["Conditioning","Legs"]
};
function buildExerciseLibrary() {
  const items = new Map();
  const add = (name, prescription, source) => {
    const item = items.get(name) || { name, muscles: EXERCISE_MUSCLES[name] || ["Full body"], prescriptions: [], sources: [] };
    if (prescription && !item.prescriptions.includes(prescription)) item.prescriptions.push(prescription);
    if (!item.sources.includes(source)) item.sources.push(source);
    items.set(name, item);
  };
  PROGRAM.forEach(workout => workout.pairs.forEach((pair, pairIndex) => pair.forEach(([name, prescription]) => { add(name, prescription, workout.name); if (pairIndex === 3) add(name, prescription, "Bonus"); })));
  Object.values(WILD_CARD_POOLS).flat().forEach(([name, prescription]) => add(name, prescription, "Wild Card"));
  CORE_BREAKS.forEach(([name, prescription]) => add(name, prescription, "Optional core"));
  return [...items.values()].sort((a,b) => a.name.localeCompare(b.name));
}
const ADDITIONAL_EXERCISES = [
  ["Cable chest press","Chest · 4 sets · 10 reps"],["Low-to-high cable fly","Chest · 4 sets · 12 reps"],["High-to-low cable fly","Chest · 4 sets · 12 reps"],
  ["Single-arm cable row","Back · 4 sets · 10 each"],["Wide-grip seated cable row","Back · 4 sets · 10 reps"],["Neutral-grip lat pulldown","Back · 4 sets · 10 reps"],["Close-grip lat pulldown","Back · 4 sets · 10 reps"],["Cable pullover","Back · 4 sets · 12 reps"],
  ["Arnold press","Shoulders · 4 sets · 10 reps"],["Cable lateral raise","Shoulders · 4 sets · 12 reps"],["Cable rear-delt fly","Shoulders · 4 sets · 12 reps"],
  ["Cable biceps curl","Biceps · 4 sets · 10 reps"],["Overhead cable triceps extension","Triceps · 4 sets · 10 reps"],["Single-arm cable triceps extension","Triceps · 4 sets · 10 reps"],
  ["Bulgarian split squat","Quads · 4 sets · 8 each"],["Cable glute kickback","Glutes · 4 sets · 12 each"],["Cable pull-through","Glutes · 4 sets · 10 reps"],
  ["Bodyweight squat","Quads · 4 sets · 10 reps"],["Reverse bodyweight lunge","Quads · 4 sets · 10 each"],["Glute bridge","Glutes · 4 sets · 12 reps"],["Single-leg glute bridge","Glutes · 4 sets · 10 each"],["Pike push-up","Shoulders · 4 sets · 8 reps"],["Diamond push-up","Triceps · 4 sets · 8 reps"],["Inverted row","Back · 4 sets · 8 reps"],["Single-leg calf raise","Calves · 4 sets · 12 each"]
];
const ADDITIONAL_EXERCISE_MUSCLES = {"Cable chest press":["Chest","Triceps"],"Low-to-high cable fly":["Chest"],"High-to-low cable fly":["Chest"],"Single-arm cable row":["Back","Biceps"],"Wide-grip seated cable row":["Back","Biceps"],"Neutral-grip lat pulldown":["Back","Biceps"],"Close-grip lat pulldown":["Back","Biceps"],"Cable pullover":["Back"],"Arnold press":["Shoulders","Triceps"],"Cable lateral raise":["Shoulders"],"Cable rear-delt fly":["Shoulders","Back"],"Cable biceps curl":["Biceps"],"Overhead cable triceps extension":["Triceps"],"Single-arm cable triceps extension":["Triceps"],"Bulgarian split squat":["Quads","Glutes"],"Cable glute kickback":["Glutes"],"Cable pull-through":["Glutes","Hamstrings"],"Bodyweight squat":["Quads","Glutes"],"Reverse bodyweight lunge":["Quads","Glutes"],"Glute bridge":["Glutes"],"Single-leg glute bridge":["Glutes"],"Pike push-up":["Shoulders","Triceps"],"Diamond push-up":["Triceps","Chest"],"Inverted row":["Back","Biceps"],"Single-leg calf raise":["Calves"]};
const BODYWEIGHT_EXERCISES = [
  ["Push-up",["Chest","Triceps","Shoulders"]],["Diamond push-up",["Triceps","Chest"]],["Close-grip push-up",["Triceps","Chest"]],["Incline push-up",["Chest","Triceps","Shoulders"]],["Decline push-up",["Chest","Shoulders","Triceps"]],["Wide push-up",["Chest"]],["Close-grip push-up",["Triceps","Chest"]],["Staggered-hand push-up",["Chest","Triceps"]],["Pike push-up",["Shoulders","Triceps"]],["Shoulder-tap push-up",["Shoulders","Core"]],["Hindu push-up",["Shoulders","Chest","Triceps"]],
  ["Prone W raise",["Back","Shoulders"]],["Reverse snow angel",["Back","Shoulders"]],["Superman pull-down",["Back"]],["Prone Y raise",["Back","Shoulders"]],["Prone T raise",["Back","Shoulders"]],["Swimmers",["Back","Glutes"]],["Self-resisted biceps curl",["Biceps"]],["Self-resisted hammer curl",["Biceps","Forearms"]],["Self-resisted concentration curl",["Biceps"]],
  ["Bodyweight squat",["Quads","Glutes"]],["Tempo squat",["Quads","Glutes"]],["Pause squat",["Quads","Glutes"]],["Reverse bodyweight lunge",["Quads","Glutes"]],["Forward lunge",["Quads","Glutes"]],["Lateral lunge",["Quads","Glutes"]],["Split squat",["Quads","Glutes"]],["Bulgarian split squat",["Quads","Glutes"]],["Single-leg sit-to-stand",["Quads","Glutes"]],["Step-up",["Quads","Glutes"]],["Single-leg Romanian deadlift",["Hamstrings","Glutes"]],["Good morning",["Hamstrings","Glutes"]],["Glute bridge",["Glutes","Hamstrings"]],["Single-leg glute bridge",["Glutes","Hamstrings"]],["Bridge march",["Glutes","Core"]],["Frog pump",["Glutes"]],["Donkey kick",["Glutes"]],["Fire hydrant",["Glutes"]],["Standing hip abduction",["Glutes"]],["Single-leg calf raise",["Calves"]],["Bent-knee calf raise",["Calves"]],
  ["Dead bug",["Core"]],["Bird dog",["Core"]],["Hollow body hold",["Core"]],["Reverse crunch",["Core"]],["Bicycle crunch",["Core"]],["Heel taps",["Core"]],["Side plank",["Core","Obliques"]],["Plank shoulder tap",["Core","Shoulders"]],["Bear crawl",["Core","Shoulders"]],["Mountain climber",["Core","Conditioning"]],["Seated knee tuck",["Core"]],["Prone cobra hold",["Back","Core"]]
];
const BODYWEIGHT_POOLS = {
  Chest:["Push-up","Incline push-up","Decline push-up","Wide push-up","Staggered-hand push-up","Hindu push-up"],
  Back:["Prone W raise","Reverse snow angel","Superman pull-down","Prone Y raise","Prone T raise","Swimmers","Prone cobra hold"],
  Shoulders:["Pike push-up","Shoulder-tap push-up","Hindu push-up","Prone Y raise","Reverse snow angel"],
  Biceps:["Self-resisted biceps curl","Self-resisted hammer curl","Self-resisted concentration curl"],
  Triceps:["Close-grip push-up","Diamond push-up","Incline push-up","Staggered-hand push-up"],
  Quads:["Tempo squat","Pause squat","Reverse bodyweight lunge","Forward lunge","Lateral lunge","Split squat","Bulgarian split squat","Single-leg sit-to-stand","Step-up"],
  Hamstrings:["Single-leg Romanian deadlift","Good morning","Single-leg glute bridge","Bridge march"],
  Glutes:["Single-leg glute bridge","Bridge march","Frog pump","Donkey kick","Fire hydrant","Standing hip abduction","Bulgarian split squat"],
  Calves:["Single-leg calf raise","Bent-knee calf raise"],
  Core:["Dead bug","Bird dog","Hollow body hold","Reverse crunch","Bicycle crunch","Heel taps","Side plank","Plank shoulder tap","Bear crawl","Mountain climber","Seated knee tuck"]
};
const BODYWEIGHT_BY_NAME = Object.fromEntries(BODYWEIGHT_EXERCISES.map(([name,muscles]) => [name,muscles]));
function bodyweightVersion(workout) {
  const used = new Set();
  const pairs = workout.pairs.map(pair => pair.map(([original, detail]) => {
    const muscles = EXERCISE_MUSCLES[original] || ["Full body"];
    const primary = muscles[0];
    const candidates = [...(BODYWEIGHT_POOLS[primary] || BODYWEIGHT_POOLS.Core), ...Object.entries(BODYWEIGHT_POOLS).filter(([group]) => muscles.includes(group) && group !== primary).flatMap(([,items]) => items)];
    const unique = [...new Set(candidates)].filter(name => !used.has(name));
    // Prefer a fresh movement, but reuse a valid bodyweight movement rather than
    // allowing a small substitution pool to crash the active workout render.
    const chosen = unique[0] || candidates[0] || BODYWEIGHT_POOLS.Core[0] || "Bodyweight squat";
    used.add(chosen);
    return [chosen, detail];
  }));
  return { ...workout, pairs };
}


const EXERCISE_LIBRARY = [...buildExerciseLibrary(), ...ADDITIONAL_EXERCISES.map(([name,prescription]) => ({name,muscles:ADDITIONAL_EXERCISE_MUSCLES[name],prescriptions:[prescription],sources:["Exercise library"]})), ...BODYWEIGHT_EXERCISES.map(([name,muscles]) => ({name,muscles,prescriptions:["Bodyweight · 3 sets · 10–15 reps"],sources:["Bodyweight"]}))].filter((item,index,all)=>all.findIndex(candidate=>candidate.name===item.name)===index).sort((a,b)=>a.name.localeCompare(b.name));
const BODYWEIGHT_SUBSTITUTIONS = {
  "DB bench press": "Push-up", "Lat pulldown": "Inverted row", "One-arm DB row": "Inverted row",
  "Rope triceps pressdown": "Diamond push-up", "Incline DB press": "Incline push-up",
  "Overhead DB triceps extension": "Diamond push-up", "Goblet squat": "Bodyweight squat",
  "DB Romanian deadlift": "Single-leg glute bridge", "Leg press": "Reverse bodyweight lunge",
  "Seated hamstring curl": "Glute bridge", "Standing calf raise": "Single-leg calf raise",
  "DB hip thrust": "Glute bridge", "Reverse lunge": "Reverse bodyweight lunge",
  "Leg extension": "Bodyweight squat", "Seated DB shoulder press": "Pike push-up",
  "Chest-supported DB row": "Inverted row", "DB lateral raise": "Pike push-up",
  "Hammer curl": "Inverted row", "Face pull": "Inverted row",
  "Alternating DB curl": "Inverted row", "Rear delt fly": "Inverted row",
  "Incline DB curl": "Inverted row", "DB step-up": "Reverse bodyweight lunge",
  "Smith machine bench press": "Push-up", "DB deadlift": "Single-leg glute bridge",
  "Pallof press": "Side plank", "Cable wood chop": "Bicycle crunch",
  "DB split squat": "Reverse bodyweight lunge"
};

const LIBRARY_FILTERS = ["All","Chest","Back","Shoulders","Biceps","Triceps","Quads","Hamstrings","Glutes","Calves","Core","Conditioning","Grip"];
const LIBRARY_SOURCE_FILTERS = ["All","Upper Body 1","Lower Body","Upper Body 2","Full Body + Core","Bonus","Wild Card","Optional core"];

function ExerciseGuide({ name }) {
  const guide = EXERCISE_GUIDES[name];
  if (!guide) return null;
  const videoUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(name + " exercise proper form demonstration")}`;
  return <details className="exercise-guide">
    <summary><span className="guide-summary-closed"><Dumbbell size={14}/> How to</span><span className="guide-summary-open">Hide guide <ChevronUp size={14}/></span><ChevronDown className="guide-chevron" size={14}/></summary>
    <p>{guide[0]}</p>
    <strong>Form cues</strong>
    <ul>{guide[1].map((cue, i) => <li key={i}>{cue}</li>)}</ul>
    <p className="guide-mistake"><b>Watch for:</b> {guide[2]}</p>
    <a href={videoUrl} target="_blank" rel="noreferrer">Watch video demos <ExternalLink size={15} strokeWidth={2}/></a>
  </details>;
}

function api(action, body = {}) {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error("Supabase settings haven't been added to GitHub yet.");
  return fetch(`${SUPABASE_URL}/functions/v1/gym-api`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
    body: JSON.stringify({ action, ...body })
  }).then(async response => {
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Something went wrong.");
    return result;
  });
}

const emptyPayload = () => ({ sessions: [], weights: {}, week: 1, rotation: {} });
const todayKey = () => new Date().toLocaleDateString("en-CA");
const currentTimeKey = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [person, setPerson] = useState(() => localStorage.getItem(PERSON_KEY) || "");
  const [pin, setPin] = useState("");
  const [payload, setPayload] = useState(emptyPayload);
  const [sharedProgram, setSharedProgram] = useState({ week: 1, supersetOrder: {}, coreOrder: {}, disabledExercises: [], rotation: {}, exerciseSwaps: {} });
  const [screen, setScreen] = useState("home");
  const [libraryFilter, setLibraryFilter] = useState("All");
  const [librarySourceFilter, setLibrarySourceFilter] = useState("All");
  const [librarySearch, setLibrarySearch] = useState("");
  const [libraryMessage, setLibraryMessage] = useState("");
  const [workoutId, setWorkoutId] = useState("");
  const [workoutMode, setWorkoutMode] = useState("gym");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [startedAt, setStartedAt] = useState(null);
  const [workoutDate, setWorkoutDate] = useState(todayKey());
  const [workoutTime, setWorkoutTime] = useState(currentTimeKey());
  const [expandedBonus, setExpandedBonus] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  const [completionModal, setCompletionModal] = useState(false);
  const [wildCardWorkout, setWildCardWorkout] = useState(null);
  const [viewSessionId, setViewSessionId] = useState(null);
  const [editingCompletedSession, setEditingCompletedSession] = useState(false);
  const [stravaCopiedId, setStravaCopiedId] = useState(null);
  const [currentWorkoutWeights, setCurrentWorkoutWeights] = useState({});
  const [currentWorkoutSets, setCurrentWorkoutSets] = useState({});
  const [currentWorkoutSwaps, setCurrentWorkoutSwaps] = useState({});
  const [swapTarget, setSwapTarget] = useState(null);
  const [swapSearch, setSwapSearch] = useState("");
  const [swapSearchOpen, setSwapSearchOpen] = useState(false);
  const [setEditorTarget, setSetEditorTarget] = useState(null);
  const [trackerModal, setTrackerModal] = useState(false);
  const [trackerNameDraft, setTrackerNameDraft] = useState("");
  const [progressTab, setProgressTab] = useState("overview");
  const [activeWorkoutStep, setActiveWorkoutStep] = useState(0);
  const [coreDrawerOpen, setCoreDrawerOpen] = useState(false);
  const workoutTouchStart = useRef(null);

  const viewedSession = (payload.sessions || []).find(session => session.id === viewSessionId) || null;

  const week = person === "Test" ? (payload.week || 1) : sharedProgram.week;
  const baseActiveWorkout = PROGRAM.find(w => w.id === workoutId) || (workoutId === "E" ? wildCardWorkout : null);
  const activeWorkout = baseActiveWorkout && workoutMode === "bodyweight" && workoutId !== "E"
    ? bodyweightVersion(baseActiveWorkout)
    : baseActiveWorkout;
  function resolvedExerciseName(pairIndex, exerciseIndex, baseName) { if (workoutMode === "bodyweight") return baseName; const key = `${workoutId}-p${pairIndex}-e${exerciseIndex}`; return sharedProgram.temporaryExerciseSwaps?.[workoutId]?.[key] || sharedProgram.exerciseSwaps?.[key] || baseName; }
  const activePairOrder = activeWorkout
    ? (sharedProgram.supersetOrder?.['w' + week + '-' + workoutId] || [0, 1, 2, 3]).slice(0, 3)
    : [];
  const totalRequiredExercises = activePairOrder.length * 2;
  const bonusPairIndex = (sharedProgram.supersetOrder?.['w' + week + '-' + workoutId] || [0,1,2,3])[3];
  const completedBonusExercises = activeWorkout?.pairs?.[bonusPairIndex]
    ? activeWorkout.pairs[bonusPairIndex].filter((_, ei) => payload.done?.[exerciseKey(workoutId, bonusPairIndex, ei)]).length
    : 0;
  const completedRequiredExercises = activeWorkout
    ? activePairOrder.reduce((count, pairIndex) => count + activeWorkout.pairs[pairIndex].filter(([baseName], exerciseIndex) => {
        const name = resolvedExerciseName(pairIndex, exerciseIndex, baseName);
        const tracking = currentWorkoutSets[name];
        return tracking?.enabled
          ? tracking.sets.length > 0 && tracking.sets.every(set => set.completed)
          : Boolean(payload.done?.[exerciseKey(workoutId, pairIndex, exerciseIndex)]);
      }).length, 0)
    : 0;
  const completedThisWeek = useMemo(() => (payload.sessions || []).filter(s => s.week === week && s.completedAt).length, [payload, week]);

  const progressExerciseRows = useMemo(() => {
    const history = [...(payload.sessions || [])].sort((a,b) => new Date(a.completedAt || 0) - new Date(b.completedAt || 0));
    const byExercise = new Map();
    history.forEach(session => (session.exerciseSnapshot || []).flat().forEach(item => {
      if (exerciseMetric(item.name) !== "lb") return;
      let value = "";
      if (Array.isArray(item.sets)) {
        const completedSet = [...item.sets].reverse().find(set => set.completed && set.weight !== "" && set.weight != null);
        if (completedSet) value = completedSet.weight;
      }
      if (value === "" && item.weight !== "" && item.weight != null) value = item.weight;
      const numeric = Number(value);
      if (!Number.isFinite(numeric) || value === "") return;
      const entries = byExercise.get(item.name) || [];
      entries.push({ value: numeric, date: session.completedAt, workoutName: session.workoutName || session.workoutId });
      byExercise.set(item.name, entries);
    }));
    return [...byExercise.entries()].map(([name, entries]) => {
      const latest = entries[entries.length - 1];
      const previous = entries.length > 1 ? entries[entries.length - 2] : null;
      return { name, latest, previous, count: entries.length, change: previous ? latest.value - previous.value : null };
    }).sort((a,b) => new Date(b.latest.date || 0) - new Date(a.latest.date || 0)).slice(0,8);
  }, [payload.sessions]);
  const sessionsLast28Days = useMemo(() => (payload.sessions || []).filter(session => session.completedAt && Date.now() - new Date(session.completedAt).getTime() <= 28 * 86400000).length, [payload.sessions]);
  const progressWeeklyActivity = useMemo(() => {
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 49);
    return Array.from({ length: 8 }, (_, index) => {
      const start = new Date(monday);
      start.setDate(monday.getDate() + index * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 7);
      const count = (payload.sessions || []).filter(session => {
        const date = session.completedAt ? new Date(session.completedAt) : null;
        return date && date >= start && date < end;
      }).length;
      return { label: start.toLocaleDateString([], { month: "short", day: "numeric" }), count };
    });
  }, [payload.sessions]);
  const progressCalendarDays = useMemo(() => {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 27);
    const activeDates = new Set((payload.sessions || []).filter(session => session.completedAt).map(session => {
      const date = new Date(session.completedAt);
      return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
    }));
    return Array.from({ length: 28 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const key = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
      return { key, day: date.toLocaleDateString([], { weekday: "narrow" }), label: date.toLocaleDateString([], { month: "short", day: "numeric" }), active: activeDates.has(key) };
    });
  }, [payload.sessions]);

  useEffect(() => {
    if (!token || !person) return;
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, person]);

  // Keep the in-progress shared workout in sync while both profiles are training.
  useEffect(() => {
    if (!token || !person || person === "Test" || screen !== "workout") return;
    const syncSharedWorkout = async () => {
      try {
        const result = await api("load", { token, profile: "Paul" });
        const paulPayload = result.profiles?.find(p => p.profile === "Paul")?.payload || {};
        const shared = paulPayload.sharedProgram || {};
        setSharedProgram(current => ({
          ...current,
          temporaryExerciseSwaps: shared.temporaryExerciseSwaps || {},
          exerciseSwaps: shared.exerciseSwaps || current.exerciseSwaps || {}
        }));
      } catch {
        // Keep the last known shared state if a background refresh fails.
      }
    };
    const timer = window.setInterval(syncSharedWorkout, 4000);
    return () => window.clearInterval(timer);
  }, [token, person, screen]);

  useEffect(() => {
    if (!person) return;
    try {
      const raw = localStorage.getItem(draftKey(person));
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (!draft?.workoutId || !draft?.startedAt) return;
      setWorkoutId(draft.workoutId);
      setActiveWorkoutStep(Math.max(0, Math.min(5, Number(draft.activeWorkoutStep) || 0)));
      setWildCardWorkout(draft.workoutSnapshot || null);
      setStartedAt(draft.startedAt);
      setWorkoutDate(draft.workoutDate || todayKey());
      setWorkoutTime(draft.workoutTime || currentTimeKey());
      setCurrentWorkoutWeights(draft.currentWorkoutWeights || {});
      setCurrentWorkoutSets(draft.currentWorkoutSets || {});
      setScreen("workout");
    } catch {
      localStorage.removeItem(draftKey(person));
    }
  }, [person]);

  useEffect(() => {
    if (!person) return;
    if (startedAt && workoutId) {
      localStorage.setItem(draftKey(person), JSON.stringify({ workoutId, workoutMode, startedAt, workoutDate, workoutTime, workoutSnapshot: wildCardWorkout, currentWorkoutWeights, currentWorkoutSets, activeWorkoutStep }));
    }
  }, [person, workoutId, workoutMode, startedAt, workoutDate, workoutTime, wildCardWorkout, currentWorkoutWeights, currentWorkoutSets, activeWorkoutStep]);

  // Every exercise starts with individually trackable sets; older saved drafts are upgraded in place.
  useEffect(() => {
    if (!startedAt || !activeWorkout) return;
    setCurrentWorkoutSets(current => {
      let changed = false;
      const next = { ...current };
      activeWorkout.pairs.flat().forEach(([name, detail]) => {
        if (next[name]?.enabled && Array.isArray(next[name].sets)) return;
        const count = Number((detail.match(/(\d+)\s+sets?/i) || [])[1]) || 4;
        const initialWeight = currentWorkoutWeights[name] || lastUsedWeight(name) || "";
        next[name] = { enabled: true, sets: Array.from({ length: Math.min(count, 12) }, () => ({ weight: initialWeight, reps: 10, completed: false })) };
        changed = true;
      });
      return changed ? next : current;
    });
  }, [startedAt, workoutId, workoutMode, wildCardWorkout]);

  async function loadProfile() {
    try {
      setBusy(true);
      if (person === "Test") {
        const stored = localStorage.getItem(TEST_PROFILE_KEY);
        const testPayload = stored ? JSON.parse(stored) : emptyPayload();
        setPayload(testPayload && typeof testPayload === "object" ? testPayload : emptyPayload());
        setSharedProgram(testPayload.sharedProgram || { week: testPayload.week || 1, supersetOrder: testPayload.supersetOrder || {}, coreOrder: testPayload.coreOrder || {}, disabledExercises: testPayload.disabledExercises || [], rotation: testPayload.rotation || {}, exerciseSwaps: {}, temporaryExerciseSwaps: {} });
      } else {
        const result = await api("load", { token, profile: person });
        const profile = result.profiles?.find(p => p.profile === person);
        const ownPayload = profile?.payload && Object.keys(profile.payload).length ? profile.payload : emptyPayload();
        let shared = ownPayload.sharedProgram;
        if (person !== "Paul") {
          const paulResult = await api("load", { token, profile: "Paul" });
          const paulPayload = paulResult.profiles?.find(p => p.profile === "Paul")?.payload || {};
          shared = paulPayload.sharedProgram || (Object.keys(paulPayload).length ? { week: paulPayload.week, supersetOrder: paulPayload.supersetOrder,
            coreOrder: paulPayload.coreOrder, disabledExercises: paulPayload.disabledExercises, rotation: paulPayload.rotation } : {
            week: ownPayload.week, supersetOrder: ownPayload.supersetOrder, coreOrder: ownPayload.coreOrder,
            disabledExercises: ownPayload.disabledExercises, rotation: ownPayload.rotation });
        } else if (!shared) {
          shared = { week: ownPayload.week, supersetOrder: ownPayload.supersetOrder, coreOrder: ownPayload.coreOrder,
            disabledExercises: ownPayload.disabledExercises, rotation: ownPayload.rotation };
        }
        setSharedProgram({ week: Math.max(1, Number(shared?.week) || 1), supersetOrder: shared?.supersetOrder || {},
          coreOrder: shared?.coreOrder || {}, disabledExercises: shared?.disabledExercises || [], rotation: shared?.rotation || {}, exerciseSwaps: shared?.exerciseSwaps || {}, temporaryExerciseSwaps: shared?.temporaryExerciseSwaps || {} });
        setPayload(ownPayload);
      }
      setError("");
    } catch (e) {
      setError(e.message);
      if (e.message.toLowerCase().includes("session expired")) logout();
    } finally { setBusy(false); }
  }

  async function save(next) {
    setPayload(next);
    try {
      if (person === "Test") localStorage.setItem(TEST_PROFILE_KEY, JSON.stringify(next));
      else await api("save", { token, profile: person, payload: person === "Paul" ? { ...next, sharedProgram } : next });
      setError("");
    } catch (e) { setError(e.message); }
  }

  async function saveSharedProgram(next) {
    const normalized = { ...sharedProgram, ...next };
    setSharedProgram(normalized);
    if (person === "Paul") setPayload(current => ({ ...current, sharedProgram: normalized }));
    if (person === "Test") {
      const local = { ...payload, sharedProgram: normalized, week: normalized.week, supersetOrder: normalized.supersetOrder, coreOrder: normalized.coreOrder, disabledExercises: normalized.disabledExercises };
      setPayload(local); localStorage.setItem(TEST_PROFILE_KEY, JSON.stringify(local)); return;
    }
    try {
      const result = await api("load", { token, profile: "Paul" });
      const paulPayload = result.profiles?.find(p => p.profile === "Paul")?.payload || emptyPayload();
      await api("save", { token, profile: "Paul", payload: { ...paulPayload, sharedProgram: normalized } });
      if (person === "Paul") setPayload(current => ({ ...current, sharedProgram: normalized }));
      setError("");
    } catch (e) { setError("Couldn't sync the shared workout plan: " + e.message); }
  }

  async function login(e) {
    e.preventDefault();
    try {
      setBusy(true); setError("");
      const result = await api("login", { pin });
      localStorage.setItem(TOKEN_KEY, result.token);
      setToken(result.token); setPin("");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function forceRefreshApp() {
    try {
      if ("caches" in window) {
        const cacheNames = await window.caches.keys();
        await Promise.all(cacheNames.map(name => window.caches.delete(name)));
      }
      if ("serviceWorker" in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map(registration => registration.unregister()));
      }
    } catch (e) {
      // A cache cleanup failure should not prevent the cache-busted reload.
    }
    const refreshUrl = new URL(window.location.href);
    refreshUrl.searchParams.set("refresh", Date.now().toString());
    window.location.replace(refreshUrl.toString());
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setPayload(emptyPayload());
    setScreen("home");
    setStartedAt(null);
  }

  function choosePerson(name) {
    localStorage.setItem(PERSON_KEY, name);
    setStartedAt(null);
    setWorkoutId("");
    setWildCardWorkout(null);
    setPerson(name);
    setScreen("home");
  }

  function discardWorkout() {
    setActiveModal({ eyebrow: "CURRENT WORKOUT", title: "Discard this workout?", description: "Your in-progress workout and weights entered during this session will be cleared. Completed workout history and previously saved weights will stay intact.", confirmLabel: "Discard workout", destructive: true, onConfirm: discardWorkoutNow });
  }

  function discardWorkoutNow() {
    localStorage.removeItem(draftKey(person));
    const done = { ...(payload.done || {}) };
    Object.keys(done).filter(key => key.startsWith(`${workoutId}-p`)).forEach(key => delete done[key]);
    const coreStatus = { ...(payload.coreStatus || {}) };
    Object.keys(coreStatus).filter(key => key.startsWith(`${startedAt}-`)).forEach(key => delete coreStatus[key]);

    save({ ...payload, done, coreStatus });
    setCurrentWorkoutWeights({});
    setStartedAt(null);
    setWorkoutId("");
    setWildCardWorkout(null);
    setExpandedBonus(false);
    setNotice("");
    setScreen("home");
  }

  function availableCoreIndices(excludedNames = []) {
    const disabled = sharedProgram.disabledExercises || [];
    return CORE_BREAKS.map((item, i) => i).filter(i => !disabled.includes(CORE_BREAKS[i][0]) && !excludedNames.includes(CORE_BREAKS[i][0]));
  }

  function startWorkout(id, mode = "gym") {
    setWorkoutMode(mode);
    const coreOrderKey = "w" + week + "-" + id;
    const workout = PROGRAM.find(item => item.id === id);
    const excludedNames = workout ? workout.pairs.flat().map(([name]) => name) : [];
    const availableCore = availableCoreIndices(excludedNames);
    if (availableCore.length < 6) { setError("Keep at least six optional core exercises enabled that aren't already in this workout."); return; }
    const existingCoreOrder = sharedProgram.coreOrder?.[coreOrderKey];
    if (!existingCoreOrder || existingCoreOrder.slice(0,6).length < 6 || new Set(existingCoreOrder.slice(0,6)).size < 6 || existingCoreOrder.slice(0,6).some(i => !availableCore.includes(i))) {
      const coreOrder = { ...(sharedProgram.coreOrder || {}), [coreOrderKey]: seededShuffle(availableCore, "shared-core-v2-" + week + "-" + id) };
      saveSharedProgram({ coreOrder });
    }
    const done = { ...(payload.done || {}) };
    Object.keys(done).filter(key => key.startsWith(`${id}-p`)).forEach(key => delete done[key]);
    save({ ...payload, done });
    setWildCardWorkout(null);
    setWorkoutId(id);
    setActiveWorkoutStep(0);
    setWorkoutDate(todayKey());
    setWorkoutTime(currentTimeKey());
    setCurrentWorkoutWeights({});
    setCurrentWorkoutSets({});
    setStartedAt(new Date().toISOString());
    setTrackerModal(Boolean(payload.trackerPrefs?.enabled ?? true));
    setExpandedBonus(false);
    setNotice("");
    setScreen("workout");
  }

  function startWildCardWorkout() {
    let generated;
    try { generated = generateWildCard(week, sharedProgram.disabledExercises || []); }
    catch (e) { setError(e.message); return; }
    const coreOrderKey = 'w' + week + '-E';
    const coreOrder = { ...(sharedProgram.coreOrder || {}), [coreOrderKey]: generated.coreOrder };
    const supersetOrder = { ...(sharedProgram.supersetOrder || {}), [coreOrderKey]: [0,1,2,3] };
    const done = { ...(payload.done || {}) };
    Object.keys(done).filter(key => key.startsWith("E-p")).forEach(key => delete done[key]);
    saveSharedProgram({ coreOrder, supersetOrder });
    save({ ...payload, done });
    setWildCardWorkout(generated);
    setWorkoutId("E");
    setActiveWorkoutStep(0);
    setWorkoutDate(todayKey());
    setWorkoutTime(currentTimeKey());
    setCurrentWorkoutWeights({});
    setCurrentWorkoutSets({});
    setStartedAt(new Date().toISOString());
    setTrackerModal(Boolean(payload.trackerPrefs?.enabled ?? true));
    setExpandedBonus(false);
    setNotice("");
    setScreen("workout");
  }

  function pairKey(id, pairIndex) { return `w${week}-${id}-p${pairIndex}`; }
  function exerciseKey(id, pairIndex, exerciseIndex) { return `${id}-p${pairIndex}-e${exerciseIndex}`; }

  function toggleExercise(pairIndex, exerciseIndex) {
    const key = exerciseKey(workoutId, resolvedPairIndex, resolvedExerciseIndex);
    const done = { ...(payload.done || {}) };
    done[key] = !done[key];
    save({ ...payload, done });
  }

  function setCoreStatus(coreName, status) {
    const coreStatus = { ...(payload.coreStatus || {}) };
    const key = `${startedAt}-${coreName}`;
    if (coreStatus[key] === status) delete coreStatus[key];
    else coreStatus[key] = status;
    save({ ...payload, coreStatus });
  }

  function togglePair(pairIndex) {
    const done = { ...(payload.done || {}) };
    const pair = activeWorkout.pairs[pairIndex];
    const complete = pair.every((_, exerciseIndex) => done[exerciseKey(workoutId, pairIndex, exerciseIndex)]);
    const nextSets = { ...currentWorkoutSets };
    pair.forEach(([name, detail], exerciseIndex) => {
      const count = Number((detail.match(/(\d+)\s+sets?/i) || [])[1]) || 4;
      const entry = nextSets[name]?.enabled ? nextSets[name] : { enabled: true, sets: Array.from({ length: count }, () => ({ weight: currentWorkoutWeights[name] || "", reps: 10, completed: false })) };
      nextSets[name] = { ...entry, enabled: true, sets: entry.sets.map(set => ({ ...set, completed: !complete })) };
      if (!complete) done[exerciseKey(workoutId, pairIndex, exerciseIndex)] = true;
      else delete done[exerciseKey(workoutId, pairIndex, exerciseIndex)];
    });
    setCurrentWorkoutSets(nextSets);
    save({ ...payload, done });
  }

  function completeWorkout() {
    // The user confirms the workout's date and finish time before this is called.
    const finish = new Date(`${workoutDate}T${workoutTime}:00`);
    const completedAt = Number.isNaN(finish.getTime()) ? new Date().toISOString() : finish.toISOString();
    const sessions = [...(payload.sessions || []), {
      id: crypto.randomUUID(), workoutId, workoutMode, workoutName: activeWorkout.name, week, profile: person,
      startedAt: startedAt || completedAt, completedAt, workoutDate,
      bonusPerformed: activeWorkout.pairs[(sharedProgram.supersetOrder?.['w' + week + '-' + workoutId] || [0,1,2,3])[3]].every((_, exerciseIndex) => Boolean(payload.done?.[exerciseKey(workoutId, (sharedProgram.supersetOrder?.['w' + week + '-' + workoutId] || [0,1,2,3])[3], exerciseIndex)])),
      bonusDone: activeWorkout.pairs[(sharedProgram.supersetOrder?.['w' + week + '-' + workoutId] || [0,1,2,3])[3]].every((_, exerciseIndex) => Boolean(payload.done?.[exerciseKey(workoutId, (sharedProgram.supersetOrder?.['w' + week + '-' + workoutId] || [0,1,2,3])[3], exerciseIndex)])),
      coreSnapshot: (sharedProgram.coreOrder?.['w' + week + '-' + workoutId] || [0,1,2,3,4,5,6,7]).slice(0,6).map((coreIndex, index) => {
        const [name, prescription] = CORE_BREAKS[coreIndex];
        return { slot: index + 1, name, prescription, status: payload.coreStatus?.[startedAt + "-" + name] || "not recorded" };
      }),
      exerciseSnapshot: activeWorkout.pairs.map((pair, pairIndex) => pair.map(([baseName, detail], exerciseIndex) => { const slotKey = `${workoutId}-p${pairIndex}-e${exerciseIndex}`; const name = workoutMode === "bodyweight" ? baseName : (sharedProgram.temporaryExerciseSwaps?.[workoutId]?.[slotKey] || sharedProgram.exerciseSwaps?.[slotKey] || baseName); return { name, originalName: baseName, detail, weight: currentWorkoutWeights[name] || "", sets: currentWorkoutSets[name]?.enabled ? currentWorkoutSets[name].sets : null, completed: currentWorkoutSets[name]?.enabled ? currentWorkoutSets[name].sets.every(set => set.completed) : Boolean(payload.done?.[exerciseKey(workoutId, pairIndex, exerciseIndex)]) }; }))
    }];
    const setWeights = Object.fromEntries(Object.entries(currentWorkoutSets).filter(([,entry]) => entry.enabled).map(([name,entry]) => [name, [...entry.sets].reverse().find(set => set.completed && set.weight !== "")?.weight || currentWorkoutWeights[name] || ""]));
    const weights = { ...(payload.weights || {}), ...currentWorkoutWeights, ...setWeights };
    // Clear the temporary swap before saving the completed session. In Test,
    // saveSharedProgram writes its local profile snapshot, so the final save
    // must happen after that cleanup to avoid overwriting the new session.
    saveSharedProgram({ temporaryExerciseSwaps: { ...(sharedProgram.temporaryExerciseSwaps || {}), [workoutId]: {} } });
    save({ ...payload, sessions, weights });
    localStorage.removeItem(draftKey(person));
    setStartedAt(null);
    setWildCardWorkout(null);
    setCompletionModal(false);
    setScreen("home");
    setNotice("");
  }

  function previousWeek() {
    if (week <= 1) return;
    if (startedAt) {
      setError("Finish or discard your in-progress workout before changing weeks.");
      return;
    }
    saveSharedProgram({ week: week - 1 });
    save({ ...payload, done: {}, coreDone: {} });
  }

  function nextWeek() {
    if (startedAt) {
      setError("Finish or discard your in-progress workout before changing weeks.");
      return;
    }
    const nextWeekNumber = week + 1;
    const supersetOrder = { ...(sharedProgram.supersetOrder || {}) };
    const coreOrder = { ...(sharedProgram.coreOrder || {}) };
    const weekAlreadyExists = PROGRAM.some(workout => supersetOrder['w' + nextWeekNumber + '-' + workout.id]);
    if (!weekAlreadyExists) {
      PROGRAM.forEach(workout => {
        supersetOrder['w' + nextWeekNumber + '-' + workout.id] = seededShuffle([0, 1, 2, 3], "shared-superset-" + nextWeekNumber + "-" + workout.id);
        coreOrder["w" + nextWeekNumber + "-" + workout.id] = seededShuffle(availableCoreIndices(), "shared-core-" + nextWeekNumber + "-" + workout.id);
      });
    }
    saveSharedProgram({ week: nextWeekNumber, supersetOrder, coreOrder });
    save({ ...payload, done: {}, coreDone: {} });
    setActiveModal(null);
  }


  async function copyStravaWorkout(session) {
    const text = stravaWorkoutText(session);
    if (!text) {
      setNotice("No completed exercises are available to export for this workout.");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setStravaCopiedId(session.id);
      setNotice("Workout copied. In Strava, edit the activity and use Text import under Exercises.");
      window.setTimeout(() => setStravaCopiedId(current => current === session.id ? null : current), 2200);
    } catch {
      setError("Couldn't access the clipboard. Try opening the app in your browser and copy again.");
    }
  }

  function openCompletedWorkout(session) {
    setViewSessionId(session.id);
    setEditingCompletedSession(false);
    setScreen("completed-workout");
  }

  function updateCompletedExercise(sessionId, pairIndex, exerciseIndex, patch) {
    const sessions = (payload.sessions || []).map(session => session.id !== sessionId ? session : {
      ...session,
      exerciseSnapshot: (session.exerciseSnapshot || []).map((pair, pi) => pi !== pairIndex ? pair : pair.map((item, ei) => ei !== exerciseIndex ? item : { ...item, ...patch }))
    });
    save({ ...payload, sessions });
  }

  function updateCompletedSets(sessionId, pairIndex, exerciseIndex, transform) {
    const sessions = (payload.sessions || []).map(session => {
      if (session.id !== sessionId) return session;
      return {
        ...session,
        exerciseSnapshot: (session.exerciseSnapshot || []).map((pair, pi) => pi !== pairIndex ? pair : pair.map((item, ei) => {
          if (ei !== exerciseIndex) return item;
          const current = Array.isArray(item.sets) ? item.sets : Array.from({ length: 3 }, () => ({ reps: 10, weight: item.weight || "", completed: Boolean(item.completed) }));
          const sets = transform(current).map(set => ({ ...set, reps: set.reps === "" ? "" : Number(set.reps), weight: set.weight ?? "", completed: Boolean(set.completed) }));
          return { ...item, sets, completed: sets.length > 0 && sets.every(set => set.completed), weight: [...sets].reverse().find(set => set.completed && set.weight !== "")?.weight ?? item.weight ?? "" };
        }))
      };
    });
    const edited = sessions.find(session => session.id === sessionId);
    const weights = { ...(payload.weights || {}) };
    const item = edited?.exerciseSnapshot?.[pairIndex]?.[exerciseIndex];
    if (item && item.weight !== "") weights[item.name] = item.weight;
    save({ ...payload, sessions, weights });
  }

  function updateCompletedCore(sessionId, coreName, status) {
    const sessions = (payload.sessions || []).map(session => session.id !== sessionId ? session : {
      ...session,
      coreSnapshot: (session.coreSnapshot || []).map(item => item.name === coreName ? { ...item, status } : item)
    });
    save({ ...payload, sessions });
  }

  function updateCompletedWeight(sessionId, exerciseIndex, pairIndex, value) {
    const sessions = (payload.sessions || []).map(session => session.id !== sessionId ? session : {
      ...session,
      exerciseSnapshot: (session.exerciseSnapshot || []).map((pair, pi) => pi !== pairIndex ? pair : pair.map((item, ei) => ei !== exerciseIndex ? item : { ...item, weight: value }))
    });
    const weights = { ...(payload.weights || {}) };
    const session = sessions.find(item => item.id === sessionId);
    const item = session?.exerciseSnapshot?.[pairIndex]?.[exerciseIndex];
    if (item) weights[item.name] = value;
    save({ ...payload, sessions, weights });
  }

  function deleteWorkout(sessionId) {
    const session = (payload.sessions || []).find(item => item.id === sessionId);
    if (!session) return;
    const label = session.workoutName || PROGRAM.find(item => item.id === session.workoutId)?.name || (session.workoutId === "E" ? "Wild Card" : "this workout");
    setActiveModal({ eyebrow: "WORKOUT HISTORY", title: "Delete this workout?", description: "This will permanently remove " + label + " from your workout history. This action can't be undone.", confirmLabel: "Delete workout", destructive: true, onConfirm: () => {
      const sessions = (payload.sessions || []).filter(item => item.id !== sessionId);
      save({ ...payload, sessions });
    } });
  }

  function confirmModalAction() {
    const action = activeModal?.onConfirm;
    setActiveModal(null);
    action?.();
  }

  function updateWeight(name, value) {
    setCurrentWorkoutWeights(current => ({ ...current, [name]: value }));
    setCurrentWorkoutSets(current => current[name]?.enabled ? { ...current, [name]: { ...current[name], sets: current[name].sets.map(set => ({ ...set, weight: value })) } } : current);
  }

  function toggleSetTracking(name, detail) {
    setCurrentWorkoutSets(current => {
      if (current[name]?.enabled) return { ...current, [name]: { ...current[name], enabled: false } };
      const count = Number((detail.match(/(\d+)\s+sets?/i) || [])[1]) || 4;
      const initialWeight = currentWorkoutWeights[name] || lastUsedWeight(name) || "";
      return { ...current, [name]: { enabled: true, sets: Array.from({ length: Math.min(count, 12) }, () => ({ weight: initialWeight, completed: false })) } };
    });
  }
  function updateLiveSet(name, index, patch, pairIndex, exerciseIndex) {
    const entry = currentWorkoutSets[name];
    if (!entry?.enabled) return;
    const sets = entry.sets.map((set, i) => i === index ? { ...set, ...patch } : set);
    setCurrentWorkoutSets(current => ({ ...current, [name]: { ...current[name], sets } }));
    if (Object.prototype.hasOwnProperty.call(patch, "weight")) setCurrentWorkoutWeights(current => ({ ...current, [name]: patch.weight }));
    if (Object.prototype.hasOwnProperty.call(patch, "completed")) {
      const done = { ...(payload.done || {}) };
      const resolvedPairIndex = Number.isInteger(pairIndex) ? pairIndex : (activeWorkout?.pairs.findIndex(pair => pair.some(item => item[0] === name)) ?? -1);
      const resolvedExerciseIndex = Number.isInteger(exerciseIndex) ? exerciseIndex : (resolvedPairIndex >= 0 ? activeWorkout.pairs[resolvedPairIndex].findIndex(item => item[0] === name) : -1);
      if (resolvedPairIndex >= 0 && resolvedExerciseIndex >= 0) {
        const key = exerciseKey(workoutId, pairIndex, exerciseIndex);
        if (sets.every(set => set.completed)) done[key] = true;
        else delete done[key];
        save({ ...payload, done });
      }
    }
  }
  function saveTrackerPreference(name, enabled) {
    const trackerPrefs = { enabled, name: name.trim() || "Workout tracker" };
    save({ ...payload, trackerPrefs });
    setTrackerNameDraft(trackerPrefs.name);
  }
  function openSetEditor(name, detail, pairIndex, exerciseIndex) {
    const count = Number((detail.match(/(\d+)\s+sets?/i) || [])[1]) || 4;
    setCurrentWorkoutSets(current => {
      const existing = current[name];
      if (existing?.enabled) return current;
      const weight = currentWorkoutWeights[name] || payload.weights?.[name] || lastUsedWeight(name) || "";
      return { ...current, [name]: { enabled: true, sets: Array.from({length:Math.min(count,12)}, () => ({weight,reps:10,completed:false})) } };
    });
    setSetEditorTarget({name,detail,pairIndex,exerciseIndex});
  }
  function renderLiveExercise(name, detail, pairIndex, exerciseIndex) {
    const slotKey = workoutId + "-p" + pairIndex + "-e" + exerciseIndex;
    const activeName = sharedProgram.temporaryExerciseSwaps?.[workoutId]?.[slotKey] || sharedProgram.exerciseSwaps?.[slotKey] || name;
    const count = Number((detail.match(/(\d+)\s+sets?/i) || [])[1]) || 4;
    const suggestedWeight = lastUsedWeight(activeName);
    const tracking = currentWorkoutSets[activeName]?.enabled ? currentWorkoutSets[activeName] : {
      enabled: true,
      sets: Array.from({ length: count }, () => ({ weight: currentWorkoutWeights[activeName] || payload.weights?.[activeName] || suggestedWeight || "", reps: 10, completed: false }))
    };
    const completedSets = tracking.sets.filter(set => set.completed).length;
        return <div className="exercise-row" key={slotKey}>
      <div className="exercise-name">
        <strong>{activeName}</strong>
        <small>{detail}</small>
        <span className="exercise-set-progress">{completedSets} of {tracking.sets.length} sets complete</span>
        <div className="exercise-actions">
          <button type="button" className="exercise-action-button" onClick={() => {setSwapSearch("");setSwapSearchOpen(false);setSwapTarget({slotKey,pairIndex,exerciseIndex,originalName:name,currentName:activeName,detail});}}>Swap</button>
          <button type="button" className="exercise-action-button" onClick={() => openSetEditor(activeName,detail,pairIndex,exerciseIndex)}>Edit sets</button>
        </div>
      </div>
      <div className="exercise-side-panel">
        <div className="exercise-completion-list">{tracking.sets.map((set,index)=><label key={index} className={set.completed ? "is-complete" : ""}><input type="checkbox" checked={set.completed} onChange={e => {
          const checked = e.target.checked;
          const nextSets = tracking.sets.map((item,i)=>i===index?{...item,completed:checked}:item);
          setCurrentWorkoutSets(current=>({...current,[activeName]:{enabled:true,sets:nextSets}}));
          const done = {...(payload.done || {})};
          const key = exerciseKey(workoutId,pairIndex,exerciseIndex);
          if (nextSets.every(item=>item.completed)) done[key]=true; else delete done[key];
          save({...payload,done});
        }}/><span>Set {index+1}</span></label>)}</div>
        {exerciseMetric(activeName) === "lb" ? <label className="exercise-primary-weight">
          <span>{suggestedWeight !== "" ? "Last time: " + suggestedWeight + " lb" : "Enter weight · lb"}</span>
          <div><input aria-label={activeName + " workout weight in pounds"} inputMode="decimal" placeholder="Weight (lb)" value={currentWorkoutWeights[activeName] ?? payload.weights?.[activeName] ?? suggestedWeight ?? ""} onChange={e=>updateWeight(activeName,e.target.value)} onBlur={e=>{const value=e.target.value;if(value!=="")save({...payload,weights:{...(payload.weights||{}),[activeName]:value}});}}/><b>lb</b></div>
        </label> : <div className="exercise-primary-weight exercise-metric-note"><span>Tracking</span><strong>{exerciseMetric(activeName) === "sec" ? "Duration · seconds" : "Reps · no added weight"}</strong></div>}
      </div>
      <div className="exercise-guide-row"><ExerciseGuide name={activeName}/></div>
    </div>;
  }

  function lastUsedWeight(name) {
    const sessions = [...(payload.sessions || [])].sort((a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0));
    for (const session of sessions) {
      const exercise = session.exerciseSnapshot?.flat().find(item => item.name === name);
      if (!exercise) continue;
      if (Array.isArray(exercise.sets)) {
        const lastCompletedSet = [...exercise.sets].reverse().find(set => set.completed && set.weight !== "" && set.weight != null);
        if (lastCompletedSet) return lastCompletedSet.weight;
      }
      if (exercise.weight !== "" && exercise.weight != null) return exercise.weight;
    }
    return payload.weights?.[name] ?? "";
  }

  const orderedWorkouts = PROGRAM;
  const filteredLibrary = EXERCISE_LIBRARY.filter(item => (libraryFilter === "All" || item.muscles.includes(libraryFilter)) && (librarySourceFilter === "All" || item.sources.includes(librarySourceFilter)) && (item.name.toLowerCase().includes(librarySearch.toLowerCase()) || item.muscles.join(" ").toLowerCase().includes(librarySearch.toLowerCase())));
  const disabledExercises = sharedProgram.disabledExercises || [];

  function toggleExerciseAvailability(name) {
    const isDisabled = disabledExercises.includes(name);
    const nextDisabled = isDisabled ? disabledExercises.filter(item => item !== name) : [...disabledExercises, name];
    const wildCardCategory = Object.entries(WILD_CARD_POOLS).find(([,pool]) => pool.some(([exercise]) => exercise === name));
    if (!isDisabled && wildCardCategory) {
      const remaining = wildCardCategory[1].filter(([exercise]) => !nextDisabled.includes(exercise));
      if (remaining.length < 2) { setLibraryMessage("Keep at least two enabled exercises in each Wild Card category."); return; }
    }
    if (!isDisabled && CORE_BREAKS.some(([exercise]) => exercise === name) && CORE_BREAKS.filter(([exercise]) => !nextDisabled.includes(exercise)).length < 5) {
      setLibraryMessage("Keep at least five optional core exercises enabled for the workout core breaks."); return;
    }
    setLibraryMessage("");
    saveSharedProgram({ disabledExercises: nextDisabled });
  }

  function enterTestProfile() {
    if (startedAt) { setError("Finish or discard your current workout before switching profiles."); return; }
    if (!localStorage.getItem(TEST_PROFILE_KEY)) localStorage.setItem(TEST_PROFILE_KEY, JSON.stringify(emptyPayload()));
    choosePerson("Test");
  }
  const wildCardCompleted = payload.sessions?.some(s => s.workoutId === "E" && s.week === week && s.completedAt);
  const now = new Date();
  const easternTime = new Intl.DateTimeFormat("en-US", { timeZone: "America/Detroit", hour: "numeric", minute: "2-digit", hour12: true }).format(now);
  const easternHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Detroit", hour: "2-digit", hourCycle: "h23" }).format(now));
  const timeGreeting = easternHour < 12 ? "Morning" : easternHour < 17 ? "Afternoon" : "Evening";

  if (!token) return <main className="app-shell auth-shell">
    <Brand />
    <section className="welcome-panel">
      <div className="eyebrow">A LITTLE WORK GOES A LONG WAY</div>
      <h2>Good {timeGreeting.toLowerCase()}.</h2>
      <p>Enter your shared gym passcode to get started.</p>
      <form className="pin-form" onSubmit={login}>
        <label htmlFor="pin">Shared passcode</label>
        <input id="pin" type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={e => setPin(e.target.value)} placeholder="Enter passcode" required />
        <button className="primary-button" disabled={busy}>{busy ? "Checking…" : "Unlock the gym plan"}</button>
      </form>
      {error && <p className="error">{error}</p>}
      <p className="small-note"><Lock size={13} /> You'll stay signed in on this device for 30 days.</p>
    </section>
  </main>;

  if (!person) return <main className="app-shell auth-shell"><Brand /><section className="welcome-panel">
    <div className="eyebrow">WHO'S WORKING OUT?</div><h2>Choose your profile.</h2><p>We'll remember your choice on this device.</p>
    <div className="profile-options">{["Paul", "Chris"].map(name => <button className="profile-button" key={name} onClick={() => choosePerson(name)}>{name}<ArrowRight size={17} strokeWidth={2}/></button>)}</div>
    {error && <p className="error">{error}</p>}
  </section></main>;

  return <main className={`app-shell ${screen === "workout" && activeWorkout ? "workout-screen-shell" : ""} ${["settings","library","progress","history","completed-workout"].includes(screen) ? "scroll-screen-shell" : ""}`}>
    {screen !== "workout" && <header className="topbar"><Brand /><div className="header-actions"><button className="icon-button refresh-app-button" aria-label="Refresh app and check for updates" title="Refresh app and check for updates" onClick={forceRefreshApp}><RefreshCw size={15}/></button><button className="icon-button settings-top-button" aria-label="Settings" title="Settings" onClick={() => setScreen("settings")}><Settings size={18}/></button></div></header>}
    {screen === "home" ? <>
      <section className="home-welcome">
        <div className="home-greeting-copy"><div className="eyebrow">LET'S GET AFTER IT</div><h2>{timeGreeting}, {person}.</h2><p>Week {week} · {easternTime} Eastern</p></div>
        <div className="home-header-tools"><span className="home-week-pill">WEEK {String(week).padStart(2,"0")}</span><div className="home-quick-links"><button className="home-history-link" onClick={() => setScreen("progress")}><Trophy size={15}/> Progress</button><button className="home-history-link" onClick={() => setScreen("history")}><Clock3 size={15}/> History</button></div></div>
      </section>
      <section className={`home-progress-strip ${completedThisWeek >= 4 ? "goal-reached" : ""}`}>
        <div className="home-progress-copy"><strong>{completedThisWeek >= 4 ? "4 of 4 workouts complete" : `${completedThisWeek} of 4 workouts`}</strong><span>{completedThisWeek >= 4 ? "Goal hit · extra credit is yours" : `${4-completedThisWeek} to go this week`}</span></div>
        <div className="home-progress-segments" aria-label={`${completedThisWeek} of 4 workouts completed`}>{[0,1,2,3].map(i => <i key={i} className={i < Math.min(completedThisWeek,4) ? "filled" : ""}/>)}</div>
      </section>
      {startedAt && workoutId && <section className="home-resume-card">
        <div className="home-resume-kicker"><span className="home-live-dot"/> WORKOUT IN PROGRESS</div>
        <div className="home-resume-main"><div><strong>{activeWorkout?.name || "Your workout"}</strong><small>Week {week} · Saved on this device</small></div><button onClick={() => setScreen("workout")}>Resume <ArrowRight size={17}/></button></div>
        <button className="home-discard-link" onClick={discardWorkout}>Discard workout</button>
      </section>}
      <div className="home-section-heading"><div><div className="eyebrow">THE ROTATION</div><h3>Your workouts</h3></div><span>A – D</span></div>
      <section className={`home-workout-grid ${startedAt && workoutId ? "has-active-workout" : ""}`}>{orderedWorkouts.map(w => {
        const done = payload.sessions.find(s => s.workoutId === w.id && s.week === week);
        return <button className={`home-workout-tile ${done ? "is-complete" : ""}`} key={w.id} disabled={Boolean(startedAt)} onClick={() => done ? openCompletedWorkout(done) : startWorkout(w.id, "gym")}>
          <span className="home-tile-top"><b>{done ? <Check size={17}/> : w.id}</b><span>{done ? "DONE" : "WORKOUT"}</span></span>
          <strong>{w.name}</strong><small>{done ? "Completed · View details" : w.focus}</small>
          <span className="home-tile-arrow">{done ? <Check size={16}/> : <ArrowRight size={16}/>}</span>
        </button>;
      })}</section>
      <section className="home-wild-card">
        <span className="home-wild-icon">✦</span><div className="home-wild-copy"><strong>Wild Card</strong><small>Mix it up with a bonus full-body session</small></div>
        <button className={wildCardCompleted ? "is-complete" : ""} disabled={Boolean(startedAt)} onClick={startWildCardWorkout}>{wildCardCompleted ? "New session" : "Generate"} <ArrowRight size={15}/></button>
      </section>
      <div className="home-bottom-row">
        <button className="previous-week-button" onClick={previousWeek} disabled={week <= 1}>← Previous week</button>
        <button className="next-week-button" onClick={() => {
          const next = week + 1;
          const exists = (payload.sessions || []).some(session => session.week === next) || PROGRAM.some(workout => sharedProgram.supersetOrder?.['w' + next + '-' + workout.id]);
          if (exists) nextWeek(); else setActiveModal({ eyebrow: "MOVE FORWARD", title: "Start week " + (week + 1) + "?", description: "This resets the current workout checkmarks and shuffles the superset and core order for the new week. Your completed workout history and saved weights stay intact.", confirmLabel: "Start week " + (week + 1), onConfirm: nextWeek });
        }}><RotateCcw size={14}/> {((payload.sessions || []).some(session => session.week === week + 1) || PROGRAM.some(workout => sharedProgram.supersetOrder?.['w' + (week + 1) + '-' + workout.id])) ? `Week ${week+1}` : `Start week ${week+1}`}</button>
      </div>
      {busy && <p className="home-syncing">Syncing…</p>}
    </> : screen === "settings" ? <>
      <button className="back-button" onClick={() => setScreen("home")}>← Back to workouts</button>
      <section className="greeting"><div><div className="eyebrow">PREFERENCES & REFERENCES</div><h2>Settings</h2><p>Tools and information for your training plan.</p></div></section>
      <button className="settings-library-card" onClick={() => setScreen("library")}><span className="settings-library-icon"><Library size={22}/></span><span><strong>Exercise Library</strong><small>{EXERCISE_LIBRARY.length} exercises · browse by muscle group, workout and training type</small></span><ArrowRight size={19}/></button>
      <div className="settings-note">The library brings together regular workouts, bonus movements, Wild Card options and optional core exercises.</div>
      <div className="settings-section-label">WORKOUT TRACKER REMINDER</div>
      <div className="tracker-preference-card">
        <label className="tracker-preference-toggle"><input type="checkbox" checked={payload.trackerPrefs?.enabled ?? true} onChange={e => saveTrackerPreference(trackerNameDraft || payload.trackerPrefs?.name || (person === "Paul" ? "Garmin watch" : "Workout tracker"),e.target.checked)}/><span><strong>Remind me to start my tracker</strong><small>Show a reminder when I start a new workout.</small></span></label>
        <label className="tracker-name-field">What do you use to track workouts?<input value={trackerNameDraft || payload.trackerPrefs?.name || (person === "Paul" ? "Garmin watch" : "Workout tracker")} onChange={e => setTrackerNameDraft(e.target.value)} onBlur={() => saveTrackerPreference(trackerNameDraft || "Workout tracker",payload.trackerPrefs?.enabled ?? true)} placeholder="e.g. Garmin watch"/></label>
      </div>
      <div className="settings-section-label">APP & PROFILE</div>
      <button className="settings-action-card" onClick={() => choosePerson(person === "Test" ? "Paul" : person === "Paul" ? "Chris" : "Paul")}><span className="settings-action-icon"><RefreshCw size={19}/></span><span><strong>Switch profile</strong><small>Currently using {person} · switch to {person === "Test" ? "Paul" : person === "Paul" ? "Chris" : "Paul"}</small></span><ArrowRight size={19}/></button>
      <button className="settings-action-card" onClick={enterTestProfile}><span className="settings-action-icon"><Dumbbell size={19}/></span><span><strong>{person === "Test" ? "Test profile active" : "Open test profile"}</strong><small>Separate local-only workouts, weights and history · only on this device</small></span><ArrowRight size={19}/></button>
      <button className="settings-action-card" onClick={logout}><span className="settings-action-icon"><Lock size={19}/></span><span><strong>Lock app</strong><small>Sign out and return to the unlock screen</small></span><ArrowRight size={19}/></button>
    </> : screen === "library" ? <>
      <button className="back-button" onClick={() => setScreen("settings")}>← Back to settings</button>
      <section className="greeting"><div><div className="eyebrow">OUR SHARED EXERCISE POOL</div><h2>Exercise Library</h2><p>{EXERCISE_LIBRARY.length} exercises across your training plan.</p></div></section>
      <div className="library-toolbar">
        <input className="library-search" aria-label="Search exercises" placeholder="Search exercises or muscle groups…" value={librarySearch} onChange={e => setLibrarySearch(e.target.value)}/>
        <div className="library-filter-group"><span className="library-filter-label">FILTER BY MUSCLE</span><div className="library-filters">{LIBRARY_FILTERS.map(filter => <button key={filter} className={libraryFilter === filter ? "selected" : ""} onClick={() => setLibraryFilter(filter)}>{filter}</button>)}</div></div>
        <div className="library-filter-group"><span className="library-filter-label">FILTER BY PROGRAM / TYPE</span><div className="library-filters source-filters">{LIBRARY_SOURCE_FILTERS.map(filter => <button key={filter} className={librarySourceFilter === filter ? "selected" : ""} onClick={() => setLibrarySourceFilter(filter)}>{filter}</button>)}</div></div>
      </div>
      <section className="library-list">{filteredLibrary.map(item => <article className="library-item" key={item.name}>
        <div className="library-item-heading"><div><strong>{item.name}</strong><small>{item.muscles.join(" · ")}</small></div><span>{item.sources.includes("Wild Card") ? "Wild Card" : item.sources.includes("Bonus") ? "Bonus" : "Program"}</span></div>
        <div className="library-item-meta"><span>{item.sources.join(" · ")}</span><span>{item.prescriptions.join(" / ")}</span></div>
        <div className="library-item-controls"><span className={disabledExercises.includes(item.name) ? "rotation-status is-disabled" : "rotation-status"}>{disabledExercises.includes(item.name) ? "Excluded from random rotation" : "In rotation"}</span><button className="rotation-toggle" onClick={() => toggleExerciseAvailability(item.name)}>{disabledExercises.includes(item.name) ? "Re-enable" : "Exclude from rotation"}</button></div>
        {item.sources.some(source => ["Upper Body 1","Lower Body","Upper Body 2","Full Body + Core","Bonus"].includes(source)) && <small className="fixed-program-note">This exercise is also assigned in a fixed A–D workout; this setting does not remove that required assignment.</small>}
        <ExerciseGuide name={item.name}/>
      </article>)}{!filteredLibrary.length && <p className="history-empty">No exercises match that search.</p>}</section>
      {libraryMessage && <p className="error">{libraryMessage}</p>}
      <p className="library-footnote">Excluded exercises are skipped by future Wild Card and optional-core selections. Fixed A–D assignments remain unchanged; completed history and saved weights are preserved.</p>
    </> : screen === "progress" ? <>
      <button className="back-button" onClick={() => setScreen("home")}>← Back to workouts</button>
      <section className="greeting"><div><div className="eyebrow">THE WORK ADDS UP</div><h2>Your progress</h2><p>A simple look at consistency and strength trends.</p></div></section>
      <div className="progress-tabs" role="tablist" aria-label="Workout progress views">
        {[["overview","Overview"],["strength","Strength"],["consistency","Consistency"]].map(([id,label]) => <button key={id} role="tab" aria-selected={progressTab === id} className={progressTab === id ? "selected" : ""} onClick={() => setProgressTab(id)}>{label}</button>)}
      </div>
      {progressTab === "overview" && <>
        <section className="progress-summary-grid">
          <article className="progress-summary-card"><span>ALL-TIME WORKOUTS</span><strong>{payload.sessions?.length || 0}</strong><small>Completed sessions</small></article>
          <article className="progress-summary-card"><span>LAST 28 DAYS</span><strong>{sessionsLast28Days}</strong><small>Recent consistency</small></article>
          <article className="progress-summary-card"><span>THIS WEEK</span><strong>{completedThisWeek}<i> / 4</i></strong><small>{completedThisWeek >= 4 ? "Weekly target reached" : "Workouts completed"}</small></article>
        </section>
        <div className="progress-section-heading"><div><span className="eyebrow">YOUR TRAINING RHYTHM</span><h3>Workouts per week</h3></div><span>Last 8 weeks · target 4</span></div>
        <section className="progress-week-chart" aria-label="Completed workouts per week">
          {progressWeeklyActivity.map(item => <div className="progress-week-column" key={item.label}>
            <div className="progress-week-bar-wrap"><span className="progress-week-target" /><i style={{ height: Math.max(4, Math.min(100, item.count / 4 * 100)) + "%" }} /><b>{item.count || ""}</b></div>
            <small>{item.label}</small>
          </div>)}
        </section>
        <p className="progress-footnote">Only completed workouts in this training plan are counted. Each bar is one calendar week; the target line represents four workouts.</p>
      </>}
      {progressTab === "strength" && <>
        <div className="progress-section-heading"><div><span className="eyebrow">STRENGTH TRACKER</span><h3>Recent lift progress</h3></div><span>Latest vs. previous</span></div>
        <section className="progress-exercise-list">
          {progressExerciseRows.map(item => <article className="progress-exercise-card" key={item.name}>
            <div className="progress-exercise-copy"><strong>{item.name}</strong><small>{item.count} logged {item.count === 1 ? "session" : "sessions"} · {item.latest.date ? new Date(item.latest.date).toLocaleDateString([], {month:"short",day:"numeric"}) : "Date unavailable"}</small></div>
            <div className="progress-exercise-value"><strong>{item.latest.value} <small>lb</small></strong>{item.previous ? <span className={item.change > 0 ? "is-up" : item.change < 0 ? "is-down" : ""}>{item.change > 0 ? "+" : ""}{item.change} lb</span> : <span>First entry</span>}</div>
          </article>)}
          {!progressExerciseRows.length && <div className="progress-empty-state"><strong>Your strength trends will show up here.</strong><p>Log weights during a few workouts and we will compare your latest entries with the previous ones.</p></div>}
        </section>
        <p className="progress-footnote">Comparisons use the latest recorded working weight for each exercise. They are a snapshot, not a measure of total training volume.</p>
      </>}
      {progressTab === "consistency" && <>
        <div className="progress-section-heading"><div><span className="eyebrow">SHOWING UP</span><h3>Last 28 days</h3></div><span>{sessionsLast28Days} workouts</span></div>
        <section className="progress-calendar" aria-label="Workout activity calendar">
          {progressCalendarDays.map(day => <div className={day.active ? "progress-calendar-day active" : "progress-calendar-day"} key={day.key} title={day.label + (day.active ? " · Workout completed" : " · No workout logged")}><span>{day.day}</span></div>)}
        </section>
        <div className="progress-calendar-legend"><span><i/> No workout</span><span><i className="active"/> Workout completed</span></div>
        <p className="progress-footnote">This calendar reflects completed sessions in Our Gym Plan only. It is not intended to represent your overall activity or recovery.</p>
      </>}
    </> : screen === "history" ? <>
      <button className="back-button" onClick={() => setScreen("home")}>← Back to workouts</button>
      <section className="greeting"><div><div className="eyebrow">YOUR TRAINING LOG</div><h2>Workout history</h2><p>{payload.sessions?.length || 0} completed workouts</p></div></section>
      <section className="history-list">
        {[...(payload.sessions || [])].sort((a,b) => new Date(b.completedAt) - new Date(a.completedAt)).map(session => {
          const workout = PROGRAM.find(w => w.id === session.workoutId) || (session.workoutId === "E" ? { name: "Wild Card" } : null);
          const recordedWeights = (session.exerciseSnapshot || []).flat().filter(item => (Array.isArray(item.sets) && item.sets.some(set => set.completed && set.weight !== "" && set.weight != null)) || (item.weight !== "" && item.weight != null));
          const exerciseCount = (session.exerciseSnapshot || []).flat().length;
          const duration = session.startedAt && session.completedAt ? Math.max(1, Math.round((new Date(session.completedAt) - new Date(session.startedAt)) / 60000)) : null;
          return <article className="history-card" key={session.id}>
            <div className="history-card-head"><div className="history-title-group"><span className="history-workout-mark">{session.workoutId}</span><div><span className="eyebrow">WEEK {session.week || "—"}</span><h3>{session.workoutName || workout?.name || `Workout ${session.workoutId}`}</h3></div></div><time>{session.completedAt ? new Date(session.completedAt).toLocaleDateString([], {month:"short",day:"numeric",year:"numeric"}) : "Date unavailable"}</time></div>
            <div className="history-meta"><span>{session.completedAt ? "Finished " + new Date(session.completedAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}) : "Completion time unavailable"}</span>{duration && <span>{duration} min</span>}<span>{exerciseCount} exercises</span></div>
            <details className="history-weights">
              <summary><span>Recorded values</span><span>{recordedWeights.length ? `${recordedWeights.length} logged` : "None logged"}</span></summary>
              {recordedWeights.length ? recordedWeights.map(item => <div className="history-exercise-group" key={item.name}>
                <div className="history-exercise-row"><span>{item.name}</span><strong>{Array.isArray(item.sets) && item.sets.some(set => set.completed) ? "Set breakdown" : item.weight !== "" ? item.weight + " " + exerciseMetric(item.name) : "—"}</strong></div>
                {Array.isArray(item.sets) && item.sets.some(set => set.completed) && <div className="history-set-breakdown">{item.sets.map((set,index) => set.completed ? <div className="history-set-row" key={index}><span>Set {index+1}</span><strong>{set.reps ?? 10} reps{set.weight !== "" && set.weight != null ? " · " + set.weight + " " + exerciseMetric(item.name) : ""}</strong></div> : null)}</div>}
              </div>) : <p className="history-no-weights">No values were recorded for this session.</p>}
            </details>
            <button className="history-edit-workout" onClick={() => openCompletedWorkout(session)}><Dumbbell size={15}/> Edit workout</button>
            <button className="history-strava-export" onClick={() => copyStravaWorkout(session)}><ExternalLink size={15}/>{stravaCopiedId === session.id ? "Copied!" : "Copy for Strava"}</button>
            <button className="history-delete" onClick={() => deleteWorkout(session.id)}>Delete workout</button>
          </article>;
        })}
        {!payload.sessions?.length && <p className="history-empty">Your completed workouts will show up here.</p>}
      </section>
    </> : screen === "completed-workout" && viewedSession ? <>
      <button className="back-button" onClick={() => { setEditingCompletedSession(false); setViewSessionId(null); setScreen("home"); }}>← Back to week {viewedSession.week}</button>
      <section className="greeting workout-heading"><div><div className="eyebrow">COMPLETED WORKOUT · WEEK {viewedSession.week}{viewedSession.workoutMode === "bodyweight" ? " · BODYWEIGHT" : ""}</div><h2>{viewedSession.workoutName || PROGRAM.find(w => w.id === viewedSession.workoutId)?.name || "Workout"}</h2><p>Completed {new Date(viewedSession.completedAt).toLocaleDateString([], {month:"long",day:"numeric",year:"numeric"})} · {new Date(viewedSession.completedAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</p></div></section>
      <div className="completed-session-toolbar"><span className="muted-label">{editingCompletedSession ? "Editing exercises, completion & weights" : "Read-only workout record"}</span><button className="rotation-toggle" onClick={() => setEditingCompletedSession(value => !value)}>{editingCompletedSession ? "Done editing" : "Edit workout"}</button></div>
      <button className="history-strava-export completed-strava-export" onClick={() => copyStravaWorkout(viewedSession)}><ExternalLink size={16}/>{stravaCopiedId === viewedSession.id ? "Copied!" : "Copy for Strava"}</button>
      <section className="superset-list">{(viewedSession.exerciseSnapshot || []).map((pair, pairIndex) => <article className="superset-card" key={pairIndex}><header><div className="superset-heading-copy"><span className="eyebrow">SUPERSET {pairIndex + 1}{pairIndex === 3 ? " · BONUS" : ""}</span><span className="pair-progress-label">{pair.every(item => item.completed) ? "Pair complete" : "Recorded"}</span></div></header>{pair.map((item, exerciseIndex) => <div className="exercise-row" key={item.name}><div className="exercise-name"><strong>{item.name}</strong><small>{item.detail}</small>{editingCompletedSession && <button className={`completed-exercise-toggle ${item.completed ? "is-complete" : ""}`} onClick={() => updateCompletedExercise(viewedSession.id, pairIndex, exerciseIndex, { completed: !item.completed })}>{item.completed ? <><Check size={13}/> Completed</> : "Mark completed"}</button>}</div><label className="weight-input">{editingCompletedSession ? <input aria-label={item.name + " recorded " + exerciseMetric(item.name)} inputMode="decimal" placeholder="—" value={item.weight || ""} onChange={e => updateCompletedWeight(viewedSession.id, exerciseIndex, pairIndex, e.target.value)}/> : <strong>{item.weight || "—"}</strong>}<span>{exerciseMetric(item.name)}</span></label>{editingCompletedSession && <div className="completed-set-editor">{(Array.isArray(item.sets) ? item.sets : Array.from({length:3}, () => ({reps:10,weight:item.weight || "",completed:Boolean(item.completed)}))).map((set,setIndex)=><div className="completed-set-edit-row" key={setIndex}><strong>Set {setIndex+1}</strong><label>Reps<input aria-label={item.name + " set " + (setIndex+1) + " reps"} type="number" min="0" max="99" value={set.reps ?? 10} onChange={e=>updateCompletedSets(viewedSession.id,pairIndex,exerciseIndex,sets=>sets.map((value,i)=>i===setIndex?{...value,reps:e.target.value}:value))}/></label><label>{exerciseMetric(item.name)}<input aria-label={item.name + " set " + (setIndex+1) + " weight"} inputMode="decimal" value={set.weight ?? ""} onChange={e=>updateCompletedSets(viewedSession.id,pairIndex,exerciseIndex,sets=>sets.map((value,i)=>i===setIndex?{...value,weight:e.target.value}:value))}/></label><button type="button" className={set.completed ? "selected" : ""} onClick={()=>updateCompletedSets(viewedSession.id,pairIndex,exerciseIndex,sets=>sets.map((value,i)=>i===setIndex?{...value,completed:!value.completed}:value))}>{set.completed ? "Done" : "Mark done"}</button><button type="button" className="completed-set-remove" aria-label={"Remove set " + (setIndex+1)} onClick={()=>updateCompletedSets(viewedSession.id,pairIndex,exerciseIndex,sets=>sets.filter((_,i)=>i!==setIndex))}>×</button></div>)}<button type="button" className="completed-set-add" onClick={()=>updateCompletedSets(viewedSession.id,pairIndex,exerciseIndex,sets=>[...sets,{reps:10,weight:item.weight || "",completed:false}])}>+ Add set</button></div>}{!editingCompletedSession && <ExerciseGuide name={item.name}/>}</div>)}</article>)}</section>
      {viewedSession.coreSnapshot?.length > 0 && <section className="core-break"><div className="core-break-copy"><span className="eyebrow">OPTIONAL CORE</span>{viewedSession.coreSnapshot.map(core => <p key={core.name}><strong>{core.name}</strong><small>{core.prescription} · {core.status}</small>{editingCompletedSession && <span className="completed-core-actions"><button className={core.status === "done" ? "selected" : ""} onClick={() => updateCompletedCore(viewedSession.id, core.name, "done")}>Done</button><button className={core.status === "skipped" ? "selected" : ""} onClick={() => updateCompletedCore(viewedSession.id, core.name, "skipped")}>Skip</button></span>}</p>)}</div></section>}
    </> : activeWorkout && <>
      <button className="back-button" onClick={() => setScreen("home")}>← All workouts</button>
      <section className="greeting workout-heading"><div><div className="eyebrow">WORKOUT {activeWorkout.id} · WEEK {week}{workoutMode === "bodyweight" ? " · BODYWEIGHT" : ""}</div><h2>{activeWorkout.name}</h2><p>{activeWorkout.focus}</p></div>{workoutId !== "E" && <button type="button" className="workout-mode-switch" onClick={() => setWorkoutMode(mode => mode === "gym" ? "bodyweight" : "gym")} aria-label={workoutMode === "gym" ? "Switch to bodyweight workout" : "Switch to gym workout"}><span>{workoutMode === "gym" ? "Bodyweight" : "Gym"}</span><b>{workoutMode === "gym" ? "BW →" : "GYM →"}</b></button>}</section>
      {notice && <div className="warning-banner" role="alert"><Clock3 size={20}/><strong>{notice}</strong><button aria-label="Dismiss warning" onClick={() => setNotice("")}>×</button></div>}
      <div className="workout-controls"><span className="muted-label workout-requirement">3 required supersets · 1 optional bonus</span><div className="workout-datetime"><div className="datetime-field"><span className="datetime-label">Workout date</span><input aria-label="Workout date" type="date" value={workoutDate} max={todayKey()} onChange={e => setWorkoutDate(e.target.value)} /></div><div className="datetime-field"><span className="datetime-label">Finish time</span><strong className="live-finish-time">{easternTime} Eastern</strong></div></div><span className="muted-label workout-started">Started {new Date(startedAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</span></div>
      {(() => {
        const order = (sharedProgram.supersetOrder?.["w" + week + "-" + workoutId] || [0,1,2,3]).slice(0,3);
        const coreOrder = (sharedProgram.coreOrder?.["w" + week + "-" + workoutId] || [0,1,2,3,4,5,6,7]).slice(0,6);
        const steps = [
          { type: "pair", pairIndex: order[0], displayIndex: 0 },
          { type: "core", coreIndex: coreOrder[1], displayIndex: 0 },
          { type: "pair", pairIndex: order[1], displayIndex: 1 },
          { type: "core", coreIndex: coreOrder[3], displayIndex: 1 },
          { type: "pair", pairIndex: order[2], displayIndex: 2 },
          { type: expandedBonus ? "bonus" : "bonus-gate", pairIndex: bonusPairIndex, displayIndex: 3 }
        ];
        const stepIndex = Math.max(0, Math.min(steps.length - 1, activeWorkoutStep));
        const step = steps[stepIndex];
        const isPair = step.type === "pair" || step.type === "bonus";
        const pair = isPair ? activeWorkout.pairs[step.pairIndex] : null;
        const pairComplete = isPair && pair.every(([name], ei) => {
          const activeName = resolvedExerciseName(step.pairIndex, ei, name);
          const tracking = currentWorkoutSets[activeName];
          return tracking?.enabled ? tracking.sets.length > 0 && tracking.sets.every(set => set.completed) : Boolean(payload.done?.[exerciseKey(workoutId, step.pairIndex, ei)]);
        });
        const betweenCore = step.type === "core" ? CORE_BREAKS[step.coreIndex] : null;
        const drawerCore = isPair ? CORE_BREAKS[step.type === "bonus" ? coreOrder[5] : (coreOrder[step.displayIndex * 2] ?? coreOrder[0])] : null;
        const firstTwoRoundsComplete = isPair && step.type === "pair" && pair.every(([name]) => (currentWorkoutSets[name]?.sets || []).slice(0,2).length === 2 && currentWorkoutSets[name].sets.slice(0,2).every(set => set.completed));
        const completedPairExercises = isPair ? pair.filter(([baseName], ei) => {
          const name = resolvedExerciseName(step.pairIndex, ei, baseName);
          const tracking = currentWorkoutSets[name];
          return tracking?.enabled ? tracking.sets.length > 0 && tracking.sets.every(set => set.completed) : Boolean(payload.done?.[exerciseKey(workoutId, step.pairIndex, ei)]);
        }).length : 0;
        const goToStep = next => { setCoreDrawerOpen(false); setActiveWorkoutStep(Math.max(0, Math.min(steps.length - 1, next))); };
        const stepLabel = step.type === "core" ? "Optional core" : step.type === "bonus" || step.type === "bonus-gate" ? "Feeling saucy?" : "Superset " + (step.displayIndex + 1);
        return <section className="focused-workout" onTouchStart={event => {
          if (event.touches.length !== 1) { workoutTouchStart.current = null; return; }
          const touch = event.touches[0];
          const target = event.target;
          const interactive = target instanceof Element && target.closest("input,button,textarea,select,[contenteditable=true]");
          workoutTouchStart.current = interactive ? null : { x: touch.clientX, y: touch.clientY };
        }} onTouchEnd={event => {
          const startPoint = workoutTouchStart.current; workoutTouchStart.current = null;
          if (!startPoint || event.changedTouches.length !== 1) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - startPoint.x, dy = touch.clientY - startPoint.y;
          const horizontalDistance = Math.abs(dx), verticalDistance = Math.abs(dy);
          if (horizontalDistance >= 48 && verticalDistance <= 60 && horizontalDistance > verticalDistance * 1.3) {
            goToStep(stepIndex + (dx < 0 ? 1 : -1));
          }
        }} onTouchCancel={() => { workoutTouchStart.current = null; }}>
          <div className="focused-workout-progress"><strong>{completedRequiredExercises} of {totalRequiredExercises}</strong><div className="focused-workout-progress-track"><i style={{width: `${(totalRequiredExercises ? completedRequiredExercises / totalRequiredExercises : 0) * 100}%`}} /></div><span>Required workout progress</span></div>
          <div className="focused-workout-nav">
            <button onClick={() => goToStep(stepIndex - 1)} disabled={stepIndex === 0}>← Previous</button>
            <div className="focused-workout-nav-center">
              <div className="focused-workout-dots">{steps.map((item, index) => <button key={index} className={index === stepIndex ? "active" : index < stepIndex ? "visited" : ""} aria-label={"Go to " + (item.type === "core" ? "optional core " + (item.displayIndex + 1) : item.type === "bonus" || item.type === "bonus-gate" ? "optional bonus" : "superset " + (item.displayIndex + 1))} onClick={() => goToStep(index)} />)}</div>
              <div className="focused-workout-step-label">{stepLabel.toUpperCase()}</div>
            </div>
            <button onClick={() => goToStep(stepIndex + 1)} disabled={stepIndex === steps.length - 1}>Next →</button>
          </div>
          <div className="focused-workout-page" key={step.type + "-" + (step.pairIndex ?? step.coreIndex)}>
            {isPair && <article className={"superset-card focused-superset-card " + (pairComplete ? "pair-complete" : "") + (step.type === "bonus" ? " bonus-unlocked-card" : "")}>
              <header><div className="superset-heading-copy"><span className="pair-progress-label">{completedPairExercises} of 2 completed</span></div><div className="superset-header-actions"><button className={"pair-check " + (pairComplete ? "checked" : "")} onClick={() => togglePair(step.pairIndex)}>{pairComplete ? <><Check size={17}/> Done</> : "Complete pair"}</button>{<button className="core-option-button" onClick={() => setCoreDrawerOpen(true)}><Dumbbell size={16}/> Core Option</button>}</div></header>
              {pair.map(([name,detail], exerciseIndex) => renderLiveExercise(name,detail,step.pairIndex,exerciseIndex))}
            </article>}
            {coreDrawerOpen && drawerCore && <div className="core-drawer-backdrop" role="presentation" onClick={() => setCoreDrawerOpen(false)}><section className="core-drawer" role="dialog" aria-modal="true" aria-labelledby="core-drawer-title" onClick={event => event.stopPropagation()}><div className="core-drawer-handle" /><header><div><Dumbbell size={20}/><strong id="core-drawer-title">Core Option</strong><span>Optional</span></div><button aria-label="Close core option" onClick={() => setCoreDrawerOpen(false)}>×</button></header><div className="core-drawer-exercise"><strong>{drawerCore[0]}</strong><span>1 set · {drawerCore[1]}</span><ExerciseGuide name={drawerCore[0]}/></div><button className="core-drawer-complete" onClick={() => { setCoreStatus(drawerCore[0], "done"); setCoreDrawerOpen(false); }}><Check size={18}/> Complete</button></section></div>}
            {step.type === "bonus-gate" && <button type="button" className="bonus-reveal-button bonus-reveal-page" onClick={() => setExpandedBonus(true)}><span className="bonus-sparkle" aria-hidden="true">✦ ✨ ✦</span><span>Feeling saucy?</span><strong>Unlock your bonus round <span aria-hidden="true">→</span></strong><small>Extra credit, completely optional. Your required workout is already done.</small></button>}
            {step.type === "core" && betweenCore && (() => {
              const coreStatus = payload.coreStatus?.[startedAt + "-" + betweenCore[0]] || null;
              return <article className="focused-core-options">
                <div className="core-choice-intro"><span className="eyebrow">OPTIONAL CORE</span><strong>{betweenCore[0]}</strong><small>{betweenCore[1]}</small></div>
                <section className={"core-break focused-core-card " + (coreStatus === "done" ? "core-done" : "")}>
                  <div className="core-break-copy"><p>{betweenCore[2]}</p></div>
                  <ExerciseGuide name={betweenCore[0]}/>
                  <div className="core-actions"><button className={"core-action " + (coreStatus === "done" ? "selected" : "")} onClick={() => setCoreStatus(betweenCore[0], "done")}><Check size={16}/> {coreStatus === "done" ? "Done" : "Complete"}</button><button className={"core-action " + (coreStatus === "skipped" ? "selected" : "")} onClick={() => setCoreStatus(betweenCore[0], "skipped")}>{coreStatus === "skipped" ? "Skipped" : "Skip"}</button></div>
                </section>
                <span className="core-page-status">Optional · your workout progress is unaffected if you skip core</span>
              </article>;
            })()}
          </div>

        </section>;
      })()}
      <button className="primary-button complete-button" onClick={() => { setWorkoutDate(todayKey()); setWorkoutTime(currentTimeKey()); setCompletionModal(true); }}> <Check size={18}/> Complete workout</button>
    </>}
    {trackerModal && <div className="modal-backdrop tracker-modal-backdrop" role="presentation" onClick={() => setTrackerModal(false)}>
      <section className="confirm-modal tracker-modal" role="dialog" aria-modal="true" aria-labelledby="tracker-modal-title" onClick={e => e.stopPropagation()}>
        <div className="tracker-modal-icon"><Dumbbell size={24}/></div><div className="eyebrow">BEFORE YOU BEGIN</div><h3 id="tracker-modal-title">Start your {payload.trackerPrefs?.name || (person === "Paul" ? "Garmin watch" : "workout tracker")}</h3>
        <p>Make sure your activity is being tracked, then you're ready to go.</p>
        <div className="modal-actions"><button className="modal-cancel" onClick={() => setTrackerModal(false)}>Skip reminder</button><button className="modal-confirm" onClick={() => setTrackerModal(false)}>Let's go</button></div>
      </section>
    </div>}
    {completionModal && <div className="modal-backdrop completion-modal-backdrop" role="presentation" onClick={() => setCompletionModal(false)}>
      <section className="confirm-modal completion-modal" role="dialog" aria-modal="true" aria-labelledby="completion-modal-title" onClick={e => e.stopPropagation()}>
        <div className="eyebrow">SAVE YOUR SESSION</div>
        <h3 id="completion-modal-title">Complete workout?</h3>
        <p>Your progress will be saved to {person}'s workout history. You can finish with partial progress; only completed sets will be recorded as complete.</p>
        <div className="completion-datetime">
          <label>Workout date<input type="date" value={workoutDate} max={todayKey()} onChange={e => setWorkoutDate(e.target.value)}/></label>
          <label>Finish time<input type="time" value={workoutTime} onChange={e => setWorkoutTime(e.target.value)}/></label>
        </div>
        <div className="modal-actions"><button className="modal-cancel" onClick={() => setCompletionModal(false)}>Keep working out</button><button className="modal-confirm" onClick={completeWorkout}>Save workout</button></div>
      </section>
    </div>}
    {swapTarget && <div className="modal-backdrop" role="presentation" onClick={() => setSwapTarget(null)}><section className="confirm-modal swap-modal" role="dialog" aria-modal="true" aria-labelledby="swap-title" onClick={e => e.stopPropagation()}>
      <div className="eyebrow">EXERCISE LIBRARY</div><h3 id="swap-title">Replace {swapTarget.currentName}</h3><p>Browse alternatives that train the same muscle groups.</p>
      <div className="swap-search-actions">{swapSearchOpen ? <><input className="swap-search" type="search" placeholder="Search exercises…" value={swapSearch} onChange={e=>setSwapSearch(e.target.value)}/><button type="button" className="swap-search-done" onClick={()=>{document.activeElement?.blur();setSwapSearchOpen(false);}}>Done</button></> : <button type="button" className="swap-search-trigger" onClick={()=>setSwapSearchOpen(true)}>Search exercises</button>}</div>
      <div className="swap-candidate-list">{EXERCISE_LIBRARY.filter(item => item.name !== swapTarget.currentName && (swapSearch.trim() ? (item.name.toLowerCase().includes(swapSearch.trim().toLowerCase()) || item.muscles.join(" ").toLowerCase().includes(swapSearch.trim().toLowerCase())) : item.muscles.some(muscle => (EXERCISE_MUSCLES[swapTarget.originalName] || []).includes(muscle)))).map(item => <button key={item.name} className="swap-candidate" onClick={() => {setActiveModal({eyebrow:"HOW SHOULD THIS CHANGE?",title:"Apply this exercise swap",description:`Replace ${swapTarget.originalName} with ${item.name}. A temporary swap is shared for this workout session. A permanent swap updates the program for future workouts too.`,confirmLabel:"Make permanent for both",cancelLabel:"Keep temporary for this workout",onConfirm:() => {saveSharedProgram({exerciseSwaps:{...(sharedProgram.exerciseSwaps || {}),[swapTarget.slotKey]:item.name}});setCurrentWorkoutSets(current=>{const next={...current};delete next[swapTarget.currentName];return next;});setCurrentWorkoutWeights(current=>{const next={...current};delete next[swapTarget.currentName];return next;});setSwapTarget(null);},onTemporary:() => {saveSharedProgram({ temporaryExerciseSwaps: { ...(sharedProgram.temporaryExerciseSwaps || {}), [workoutId]: { ...(sharedProgram.temporaryExerciseSwaps?.[workoutId] || {}), [swapTarget.slotKey]: item.name } } });setCurrentWorkoutSets(current=>{const next={...current};delete next[swapTarget.currentName];return next;});setCurrentWorkoutWeights(current=>{const next={...current};delete next[swapTarget.currentName];return next;});setSwapTarget(null);},resetLabel: sharedProgram.exerciseSwaps?.[swapTarget.slotKey] ? "Restore default exercise" : null,onReset: () => { const permanent = { ...(sharedProgram.exerciseSwaps || {}) }; delete permanent[swapTarget.slotKey]; const temporary = { ...(sharedProgram.temporaryExerciseSwaps || {}) }; const workoutTemporary = { ...(temporary[workoutId] || {}) }; delete workoutTemporary[swapTarget.slotKey]; temporary[workoutId] = workoutTemporary; saveSharedProgram({ exerciseSwaps: permanent, temporaryExerciseSwaps: temporary }); setSwapTarget(null); } });setSwapTarget(null);}}><strong>{item.name}</strong><small>{item.muscles.join(" · ")}</small></button>)}
      </div>{sharedProgram.exerciseSwaps?.[swapTarget.slotKey] && <button className="modal-cancel" onClick={()=>{const permanent={...(sharedProgram.exerciseSwaps||{})};delete permanent[swapTarget.slotKey];const temporary={...(sharedProgram.temporaryExerciseSwaps||{})};const workoutTemporary={...(temporary[workoutId]||{})};delete workoutTemporary[swapTarget.slotKey];temporary[workoutId]=workoutTemporary;saveSharedProgram({exerciseSwaps:permanent,temporaryExerciseSwaps:temporary});setSwapTarget(null);}}>Restore default exercise</button>}<button className="modal-cancel" onClick={()=>setSwapTarget(null)}>Cancel</button>
    </section></div>}
    {setEditorTarget && <div className="modal-backdrop set-editor-backdrop" role="presentation" onClick={()=>setSetEditorTarget(null)}><section className="confirm-modal set-editor-modal" role="dialog" aria-modal="true" aria-labelledby="set-editor-title" onClick={e=>e.stopPropagation()}>
      <div className="eyebrow">SET DETAILS</div><h3 id="set-editor-title">{setEditorTarget.name}</h3><p>Adjust reps or weight for individual sets. Leave a field unchanged to use the standard prescription.</p>
      <div className="set-editor-list">{(currentWorkoutSets[setEditorTarget.name]?.sets || []).map((set,index)=><div className="set-editor-row" key={index}><strong>Set {index+1}</strong><label>Reps<input type="number" min="0" max="99" inputMode="numeric" value={set.reps ?? 10} onChange={e=>updateLiveSet(setEditorTarget.name,index,{reps:e.target.value},setEditorTarget.pairIndex,setEditorTarget.exerciseIndex)}/></label><label>Weight ({exerciseMetric(setEditorTarget.name)})<input inputMode="decimal" value={set.weight ?? ""} placeholder="Enter weight" onChange={e=>updateLiveSet(setEditorTarget.name,index,{weight:e.target.value},setEditorTarget.pairIndex,setEditorTarget.exerciseIndex)}/></label></div>)}</div>
      <button className="modal-confirm set-editor-done" onClick={()=>{const entry=currentWorkoutSets[setEditorTarget.name];const latest=[...(entry?.sets||[])].reverse().find(set=>set.weight!==""&&set.weight!=null)?.weight ?? currentWorkoutWeights[setEditorTarget.name] ?? "";if(latest!=="")save({...payload,weights:{...(payload.weights||{}),[setEditorTarget.name]:latest}});setSetEditorTarget(null);}}>Save set details</button>
    </section></div>}
    {activeModal && <div className="modal-backdrop" role="presentation" onClick={() => { const cancel = activeModal?.onCancel; setActiveModal(null); cancel?.(); }}>
      <section className={`confirm-modal ${activeModal.destructive ? "confirm-modal-destructive" : ""}`} role="dialog" aria-modal="true" aria-labelledby="app-modal-title" aria-describedby="app-modal-description" onClick={e => e.stopPropagation()}>
        <div className="eyebrow">{activeModal.eyebrow}</div>
        <h3 id="app-modal-title">{activeModal.title}</h3>
        <p id="app-modal-description">{activeModal.description}</p>
        <div className="modal-actions">
          {activeModal.resetLabel && <button className="modal-cancel" onClick={() => { const reset = activeModal?.onReset; setActiveModal(null); reset?.(); }}>{activeModal.resetLabel}</button>}{activeModal.onTemporary ? <button className="modal-cancel" onClick={() => { const applyTemporary = activeModal?.onTemporary; setActiveModal(null); applyTemporary?.(); }}>{activeModal.cancelLabel || "Keep temporary for this workout"}</button> : <button className="modal-cancel" onClick={() => { const cancel = activeModal?.onCancel; setActiveModal(null); cancel?.(); }}>{activeModal.cancelLabel || "Cancel"}</button>}
          <button className={`modal-confirm ${activeModal.destructive ? "modal-confirm-destructive" : ""}`} onClick={confirmModalAction}>{activeModal.confirmLabel}</button>
        </div>
      </section>
    </div>}
    {error && <p className="error">{error}</p>}
  </main>;
}

function Brand() {
  return <div className="brand-lockup"><div className="brand-mark"><Dumbbell size={19}/></div><div><div className="eyebrow">YOUR SHARED TRAINING PLAN</div><h1>Our Gym Plan<span>.</span></h1></div></div>;
}