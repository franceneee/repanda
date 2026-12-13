// Add categories here; the picker tabs and custom-exercise selector follow automatically.
// Keep IDs stable because saved exercises refer to them.
export const EXERCISE_CATEGORIES = [
  {
    id: "legs",
    label: "Legs",
    keywords:
      /leg|squat|deadlift|lunge|calf|glute|hamstring|quad|hip|abduct|adduct/i,
    exercises: [
      "Seated leg press",
      "Leg curl",
      "Leg extension",
      "Goblet squat",
      "Romanian deadlift",
      "Hip abduction",
      "Hip adduction",
    ],
  },
  {
    id: "arms",
    label: "Arms",
    keywords: /arm|shoulder|chest|back|row|pulldown|biceps|triceps/i,
    exercises: [
      "Lat pulldown",
      "Chest press",
      "Seated row",
      "Shoulder press",
      "Dumbbell row",
      "Biceps curl",
      "Triceps pushdown",
    ],
  },
  {
    id: "abs",
    label: "Abs",
    keywords: /abs|abdominal|crunch|core/i,
    exercises: ["Abdominal crunch"],
  },
];

export const EXERCISES = EXERCISE_CATEGORIES.flatMap(
  (category) => category.exercises,
);

export function exerciseGroup(name, savedGroup) {
  const exact = EXERCISE_CATEGORIES.find((category) =>
    category.exercises.some(
      (exercise) => exercise.toLowerCase() === name.trim().toLowerCase(),
    ),
  );
  if (exact) return exact.id;
  // Repair the previous automatic arms classification for hip machines.
  if (/abduct|adduct/i.test(name) && !/shoulder|arm/i.test(name)) return "legs";
  if (savedGroup) return savedGroup;
  // Specific upper-body names take precedence over general abduction/adduction terms.
  if (/shoulder|arm/i.test(name)) return "arms";
  return (
    EXERCISE_CATEGORIES.find((category) => category.keywords?.test(name))?.id ||
    EXERCISE_CATEGORIES[0].id
  );
}
