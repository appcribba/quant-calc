import { C } from "@/lib/calc/complex";

export type Qubit = { a: C; b: C };
export type Gate = [C, C, C, C];

const S2 = 1 / Math.sqrt(2);

export function ket0(): Qubit {
  return { a: new C(1, 0), b: new C(0, 0) };
}

export function normalize(q: Qubit): Qubit {
  const n = Math.hypot(q.a.re, q.a.im, q.b.re, q.b.im);
  if (n === 0) return ket0();
  const inv = new C(1 / n, 0);
  let a = q.a.mul(inv);
  let b = q.b.mul(inv);
  const phase = a.abs() > 1e-12 ? -a.arg() : -b.arg();
  const p = C.polar(1, phase);
  a = a.mul(p).snap();
  b = b.mul(p).snap();
  return { a, b };
}

export function apply(q: Qubit, m: Gate): Qubit {
  return normalize({
    a: m[0].mul(q.a).add(m[1].mul(q.b)),
    b: m[2].mul(q.a).add(m[3].mul(q.b)),
  });
}

export function bloch(q: Qubit): { x: number; y: number; z: number } {
  const prod = q.a.conj().mul(q.b);
  return {
    x: 2 * prod.re,
    y: 2 * prod.im,
    z: q.a.abs() ** 2 - q.b.abs() ** 2,
  };
}

export function probs(q: Qubit): { p0: number; p1: number } {
  const p0 = q.a.abs() ** 2;
  return { p0, p1: 1 - p0 };
}

const c = (re: number, im = 0) => new C(re, im);

export const GATE: Record<string, Gate> = {
  H: [c(S2), c(S2), c(S2), c(-S2)],
  X: [c(0), c(1), c(1), c(0)],
  Y: [c(0), c(0, -1), c(0, 1), c(0)],
  Z: [c(1), c(0), c(0), c(-1)],
  S: [c(1), c(0), c(0), c(0, 1)],
  T: [c(1), c(0), c(0), C.polar(1, Math.PI / 4)],
  "S†": [c(1), c(0), c(0), c(0, -1)],
  "T†": [c(1), c(0), c(0), C.polar(1, -Math.PI / 4)],
};

export function rotX(theta: number): Gate {
  const c0 = Math.cos(theta / 2);
  const s = Math.sin(theta / 2);
  return [c(c0), c(0, -s), c(0, -s), c(c0)];
}

export function rotY(theta: number): Gate {
  const c0 = Math.cos(theta / 2);
  const s = Math.sin(theta / 2);
  return [c(c0), c(-s), c(s), c(c0)];
}

export function rotZ(theta: number): Gate {
  return [C.polar(1, -theta / 2), c(0), c(0), C.polar(1, theta / 2)];
}

export function preset(name: "|0⟩" | "|1⟩" | "|+⟩" | "|−⟩" | "|i⟩" | "|−i⟩"): Qubit {
  switch (name) {
    case "|0⟩":
      return ket0();
    case "|1⟩":
      return normalize({ a: c(0), b: c(1) });
    case "|+⟩":
      return normalize({ a: c(S2), b: c(S2) });
    case "|−⟩":
      return normalize({ a: c(S2), b: c(-S2) });
    case "|i⟩":
      return normalize({ a: c(S2), b: c(0, S2) });
    case "|−i⟩":
      return normalize({ a: c(S2), b: c(0, -S2) });
  }
}
