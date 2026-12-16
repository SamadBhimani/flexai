"""Independently authored role-based exercise catalog; no upstream code or weights."""
from .analysis_contract import FORM_ROLE_VIEWS

ROLES = {
    "flat_press": (
        "Chest",
        ["Triceps", "Anterior delts"],
        "Horizontal press",
        "Shoulder horizontal adduction; elbow extension",
        "Stable pressing for chest",
        [
            "Flat machine chest press|machine",
            "Flat dumbbell press|dumbbells",
            "Barbell bench press|barbell",
            "Smith machine bench press|smith",
            "Converging chest press|machine",
            "Push-up|bodyweight",
        ],
    ),
    "incline_press": (
        "Chest",
        ["Triceps", "Anterior delts"],
        "Incline press",
        "Shoulder flexion and horizontal adduction; elbow extension",
        "Complementary inclined chest pressing",
        [
            "Incline machine chest press|machine",
            "Incline dumbbell press|dumbbells",
            "Incline Smith machine press|smith",
            "Low-incline cable press|cable",
        ],
    ),
    "vertical_pull": (
        "Lats",
        ["Biceps", "Upper back"],
        "Vertical pull",
        "Shoulder adduction/extension; elbow flexion",
        "Vertical lat-oriented pulling",
        [
            "Lat pulldown|cable",
            "Neutral-grip pulldown|cable",
            "Single-arm cable pulldown|cable",
            "Pull-up|pullup",
            "Assisted pull-up|machine",
            "Machine pulldown|machine",
        ],
    ),
    "wide_row": (
        "Upper back",
        ["Rear delts", "Biceps", "Lats"],
        "Elbows-out horizontal row",
        "Scapular retraction; shoulder horizontal abduction; elbow flexion",
        "Upper-back-oriented horizontal pulling",
        [
            "Chest-supported wide-grip row|machine",
            "Wide-grip seated cable row|cable",
            "Upper-back machine row|machine",
            "Chest-supported dumbbell row, elbows out|dumbbells",
            "Wide-grip T-bar row|barbell",
        ],
    ),
    "close_row": (
        "Lats",
        ["Upper back", "Biceps"],
        "Elbows-tucked horizontal row",
        "Shoulder extension; elbow flexion",
        "Lat-oriented horizontal pulling",
        [
            "Close-grip cable row|cable",
            "Single-arm cable row|cable",
            "Close-grip machine row|machine",
            "Chest-supported lat-focused row|machine",
            "Neutral-grip dumbbell row|dumbbells",
        ],
    ),
    "triceps": (
        "Triceps",
        [],
        "Elbow extension",
        "Elbow extension with arm near torso",
        "Direct triceps work",
        [
            "Cable triceps pushdown|cable",
            "Single-arm cable pushdown|cable",
            "Rope pushdown|cable",
            "Machine triceps extension|machine",
        ],
    ),
    "overhead_triceps": (
        "Triceps",
        [],
        "Overhead elbow extension",
        "Elbow extension with shoulder elevated",
        "Optional triceps work at a different shoulder position",
        [
            "Overhead cable triceps extension|cable",
            "Single-arm overhead cable extension|cable",
            "Dumbbell overhead extension|dumbbells",
        ],
    ),
    "lateral": (
        "Lateral delts",
        [],
        "Shoulder abduction",
        "Shoulder abduction in a comfortable plane",
        "Direct lateral-delt training",
        [
            "Cable lateral raise|cable",
            "Machine lateral raise|machine",
            "Dumbbell lateral raise|dumbbells",
        ],
    ),
    "shoulder_press": (
        "Anterior delts",
        ["Triceps", "Lateral delts"],
        "Vertical press",
        "Shoulder elevation; elbow extension",
        "Optional overhead pressing when total pressing permits",
        [
            "Machine shoulder press|machine",
            "Dumbbell shoulder press|dumbbells",
            "Smith machine shoulder press|smith",
        ],
    ),
    "rear_delt": (
        "Rear delts",
        ["Upper back"],
        "Horizontal abduction",
        "Shoulder horizontal abduction",
        "Optional direct rear-delt work",
        [
            "Reverse pec deck|machine",
            "Cable rear-delt fly|cable",
            "Chest-supported rear-delt raise|dumbbells",
        ],
    ),
    "curl": (
        "Biceps",
        ["Brachialis"],
        "Supinated elbow flexion",
        "Elbow flexion with forearm supinated",
        "Direct supinated elbow-flexor work",
        [
            "Preacher curl|machine",
            "Bayesian cable curl|cable",
            "Standing cable curl|cable",
            "Dumbbell curl|dumbbells",
            "Incline dumbbell curl|dumbbells",
            "EZ bar curl|barbell",
        ],
    ),
    "hammer": (
        "Brachialis",
        ["Biceps", "Forearms"],
        "Neutral-grip elbow flexion",
        "Elbow flexion with neutral forearm",
        "Complementary neutral-grip elbow-flexor work",
        [
            "Dumbbell hammer curl|dumbbells",
            "Rope hammer curl|cable",
            "Cross-body hammer curl|dumbbells",
            "Cable hammer curl|cable",
        ],
    ),
    "wrist": (
        "Forearms",
        [],
        "Wrist flexion",
        "Wrist flexion with forearm supported",
        "Direct wrist-flexor work",
        [
            "Cable wrist curl|cable",
            "Dumbbell wrist curl|dumbbells",
            "Barbell wrist curl|barbell",
        ],
    ),
    "wrist_extension": (
        "Forearms",
        [],
        "Wrist extension",
        "Wrist extension",
        "Optional wrist-extensor work",
        ["Dumbbell wrist extension|dumbbells", "Cable wrist extension|cable"],
    ),
    "squat": (
        "Quads",
        ["Glutes", "Adductors"],
        "Knee-dominant squat",
        "Knee and hip extension",
        "Primary knee-dominant lower-body movement",
        [
            "Hack squat|machine",
            "Pendulum squat|machine",
            "Smith machine squat|smith",
            "Barbell squat|barbell",
            "Leg press|machine",
            "Bulgarian split squat|dumbbells",
            "Bodyweight squat|bodyweight",
        ],
    ),
    "hinge": (
        "Hamstrings",
        ["Glutes", "Spinal erectors"],
        "Hip hinge",
        "Hip extension with relatively stable knee angle",
        "Hip-dominant posterior-chain work",
        [
            "Romanian deadlift|barbell",
            "Smith machine Romanian deadlift|smith",
            "Dumbbell Romanian deadlift|dumbbells",
            "Hip-dominant back extension|machine",
        ],
    ),
    "leg_curl": (
        "Hamstrings",
        [],
        "Knee flexion",
        "Knee flexion",
        "Hamstring knee-flexion function",
        [
            "Seated leg curl|machine",
            "Lying leg curl|machine",
            "Standing leg curl|machine",
            "Sliding leg curl|bodyweight",
        ],
    ),
    "leg_extension": (
        "Quads",
        [],
        "Knee extension",
        "Knee extension",
        "Direct quadriceps work",
        ["Machine leg extension|machine", "Single-leg leg extension|machine"],
    ),
    "calf": (
        "Calves",
        [],
        "Straight-knee plantar flexion",
        "Ankle plantar flexion with knee relatively extended",
        "Calf training with gastrocnemius contribution",
        [
            "Standing calf raise|machine",
            "Leg press calf raise|machine",
            "Dumbbell standing calf raise|dumbbells",
            "Bodyweight calf raise|bodyweight",
        ],
    ),
    "bent_calf": (
        "Calves",
        [],
        "Bent-knee plantar flexion",
        "Ankle plantar flexion with knee flexed",
        "Optional bent-knee calf work; different gastrocnemius length",
        ["Seated calf raise|machine", "Seated dumbbell calf raise|dumbbells"],
    ),
    "adduction": (
        "Adductors",
        [],
        "Hip adduction",
        "Hip adduction",
        "Optional direct adductor work accounting for squats",
        [
            "Hip adductor machine|machine",
            "Cable hip adduction|cable",
            "Side-lying hip adduction|bodyweight",
        ],
    ),
    "abs": (
        "Abdominals",
        [],
        "Trunk flexion",
        "Spinal/trunk flexion",
        "Loaded abdominal trunk-flexion function",
        [
            "Cable crunch|cable",
            "Machine abdominal crunch|machine",
            "Weighted decline crunch|dumbbells",
            "Floor crunch|bodyweight",
        ],
    ),
    "reverse_abs": (
        "Abdominals",
        ["Hip flexors"],
        "Posterior pelvic tilt",
        "Posterior pelvic tilt with hip flexion",
        "Optional pelvic movement; differs from loaded trunk flexion",
        ["Reverse crunch|bodyweight", "Hanging knee raise|pullup"],
    ),
}
EXERCISES = []
for role, (primary, secondary, pattern, joints, function, variants) in ROLES.items():
    for i, v in enumerate(variants):
        name, equipment = v.split("|")
        key = f"{role}-{i}"
        tracked = role in FORM_ROLE_VIEWS
        stable = equipment in {"machine", "smith", "cable"}
        EXERCISES.append(
            dict(
                id=key,
                name=name,
                role=role,
                primary=[primary],
                secondary=secondary,
                pattern=pattern,
                joint_actions=joints,
                equipment=[equipment],
                stability="Externally supported" if stable else "Self-stabilized",
                difficulty="Moderate" if stable else "Technique dependent",
                function=function,
                resistance=(
                    "Cable direction and pulley geometry dependent"
                    if equipment == "cable"
                    else (
                        "Gravity and limb orientation dependent"
                        if equipment in {"dumbbells", "barbell", "bodyweight"}
                        else "Machine geometry dependent; not independently measured"
                    )
                ),
                tracking="Experimental rule-based" if tracked else "Manual logging",
                camera_angles=[FORM_ROLE_VIEWS[role]] if tracked else [],
                setup="Choose a comfortable setup, stabilize the equipment, and rehearse with a light load.",
                technique=f"Use a controlled, repeatable range for {pattern.lower()}. Stop at technical failure if position cannot be maintained.",
                limitations="Individual anatomy and equipment geometry alter mechanics. Camera measurements are two-dimensional estimates.",
                biomechanics=joints,
                alternatives=[],
            )
        )
BY_ID = {e["id"]: e for e in EXERCISES}
for e in EXERCISES:
    e["alternatives"] = [
        x["id"] for x in EXERCISES if x["role"] == e["role"] and x["id"] != e["id"]
    ]
