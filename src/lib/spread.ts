/**
 * Marks along a line that must not touch: each stays where it is wanted unless the one before
 * it is closer than `gap`, and then it moves on just enough. They keep their order, stay
 * between `min` and `max`, and share the line evenly when it cannot give every one its gap.
 */
export function spread(wanted: number[], min: number, max: number, gap: number): number[] {
  const step = Math.min(gap, (max - min) / Math.max(1, wanted.length - 1));
  const at: number[] = [];
  for (const w of wanted) at.push(Math.max(w, at.length ? at[at.length - 1]! + step : min));
  let roof = max;
  for (let i = at.length - 1; i >= 0; i--) {
    at[i] = Math.min(at[i]!, roof);
    roof = at[i]! - step;
  }
  return at;
}
