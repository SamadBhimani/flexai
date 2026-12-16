export function angle(
  a: any,
  b: any,
  c: any,
  width?: number,
  height?: number,
): number | null;
export class RepCounter {
  constructor(role: string);
  reps: any[];
  reset(): void;
  sample(
    value: number | null,
    visibility: number,
    t: number,
  ): { angle: number | null; reps: any[]; status: string };
}
export function measurement(
  landmarks: any[],
  role: string,
  width: number,
  height: number,
): { value: number | null; visibility: number };
