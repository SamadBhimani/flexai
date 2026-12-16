export function heightParts(cm) {
  if (cm == null || !Number.isFinite(Number(cm)))
    return { feet: "", inches: "" };
  const total = Math.round(Number(cm) / 2.54);
  return { feet: String(Math.floor(total / 12)), inches: String(total % 12) };
}
export function heightCm(feet, inches) {
  if (feet === "" && inches === "") return null;
  return (
    Math.round((Number(feet || 0) * 12 + Number(inches || 0)) * 2.54 * 100) /
    100
  );
}
