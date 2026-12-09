import type { C } from "@/lib/calc/complex";
import type { AngleMode } from "@/lib/calc/eval";

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";

function sup(n: number): string {
  return String(n)
    .split("")
    .map((ch) => (ch === "-" ? "⁻" : SUP[Number(ch)]))
    .join("");
}

export function formatReal(n: number, sci: boolean, digits = 12): string {
  if (!Number.isFinite(n)) return n > 0 ? "∞" : "−∞";
  if (Object.is(n, -0) || n === 0) return "0";
  const neg = n < 0;
  const a = Math.abs(n);
  const useSci = sci || a >= 1e10 || a < 1e-6;
  const sign = neg ? "−" : "";
  if (!useSci) {
    const p = Math.min(digits, 12);
    return sign + Number(a.toPrecision(p)).toString();
  }
  let exp = Math.floor(Math.log10(a));
  let mant = a / 10 ** exp;
  if (mant >= 9.999999999) {
    mant = 1;
    exp += 1;
  }
  const p = Math.min(digits, 10);
  let ms = Number(mant.toPrecision(p)).toString();
  if (Number(ms) >= 10) {
    ms = "1";
    exp += 1;
  }
  return `${sign}${ms}×10${sup(exp)}`;
}

export function formatComplex(z0: C, sci: boolean, digits = 12): string {
  const z = z0.snap();
  if (z.isReal()) return formatReal(z.re, sci, digits);
  const re0 = z.re;
  const im = z.im;
  const imAbs = formatReal(Math.abs(im), sci, digits);
  const imBody = imAbs === "1" ? "i" : `${imAbs}i`;
  if (re0 === 0) return im < 0 ? `−${imBody}` : imBody;
  const reStr = formatReal(re0, sci, digits);
  return im < 0 ? `${reStr} − ${imBody}` : `${reStr} + ${imBody}`;
}

export function formatPolar(z: C, mode: AngleMode): string {
  const r = formatReal(z.snap().abs(), false, 8);
  let ang = z.arg();
  if (mode === "DEG") ang = (ang * 180) / Math.PI;
  if (mode === "GRAD") ang = (ang * 200) / Math.PI;
  const unit = mode === "RAD" ? " rad" : mode === "GRAD" ? " gon" : "°";
  return `${r} ∠ ${formatReal(ang, false, 8)}${unit}`;
}

const WORDS: [string, string][] = [
  ["hbar", "ℏ"],
  ["eps0", "ε₀"],
  ["mu0", "μ₀"],
  ["alpha", "α"],
  ["sigma", "σ"],
  ["Rgas", "R"],
  ["rgas", "R"],
  ["sqrt", "√"],
  ["cbrt", "∛"],
  ["gamma", "Γ"],
  ["phi", "φ"],
  ["tau", "τ"],
  ["kB", "kᵦ"],
  ["kb", "kᵦ"],
  ["NA", "Nₐ"],
  ["na", "Nₐ"],
  ["qe", "qₑ"],
  ["me", "mₑ"],
  ["mp", "mₚ"],
  ["pi", "π"],
];

export function pretty(expr: string): string {
  let s = expr;
  for (const [word, to] of WORDS) {
    s = s.replace(new RegExp(`(?<![A-Za-z0-9])${word}(?![A-Za-z0-9])`, "g"), to);
  }
  s = s.replace(/\*/g, "×").replace(/\//g, "÷");
  s = s.replace(/E-/g, "E§").replace(/-/g, "−").replace(/E§/g, "E−");
  return s;
}

/** Round-trip form the parser understands (exponent marker is E, not e). */
export function machineReal(n: number): string {
  if (!Number.isFinite(n) || n === 0) return "0";
  const neg = n < 0;
  const a = Math.abs(n);
  const body = (mant: string) => (neg ? `-${mant}` : mant);
  if (a >= 1e10 || a < 1e-6) {
    const exp = Math.floor(Math.log10(a));
    const mant = Number((a / 10 ** exp).toPrecision(12)).toString();
    return `${body(mant)}E${exp}`;
  }
  return body(Number(a.toPrecision(12)).toString());
}

export function machineComplex(z0: C): string {
  const z = z0.snap();
  if (z.isReal()) return machineReal(z.re);
  const re = machineReal(z.re);
  const im = machineReal(Math.abs(z.im));
  const term = `${im}*i`;
  if (z.re === 0) return z.im < 0 ? `(-${term})` : `(${term})`;
  return `(${re}${z.im < 0 ? "-" : "+"}${term})`;
}

export function toggleTrailingSign(expr: string): string {
  const m = expr.match(/^(.*?)(\d+\.?\d*(?:E[+-]?\d+)?|\.\d+(?:E[+-]?\d+)?)$/);
  if (!m) {
    if (expr.endsWith("-")) return expr.slice(0, -1);
    return expr + "-";
  }
  const head = m[1];
  const num = m[2];
  if (head.endsWith("-")) {
    const pre = head.slice(0, -1);
    if (pre === "" || /[+\-*/^(,E]$/.test(pre)) return pre + num;
  }
  return `${head}-${num}`;
}

const BACKSPACE_BLOCKS = [
  "asinh(", "acosh(", "atanh(", "asin(", "acos(", "atan(",
  "sinh(", "cosh(", "tanh(", "sqrt(", "cbrt(", "gamma(",
  "floor(", "ceil(", "round(", "log10(", "log2(",
  "conj(", "abs(", "sin(", "cos(", "tan(", "exp(", "arg(",
  "ln(", "log(", "re(", "im(",
  "hbar", "eps0", "mu0", "alpha", "sigma", "Rgas", "rgas",
  "phi", "tau", "Ans", "kB", "kb", "qe", "me", "mp", "NA", "na", "pi",
  "^(1/", "^(-1)", "^(2)", "^(3)",
].sort((a, b) => b.length - a.length);

export function backspaceExpr(expr: string): string {
  const hit = BACKSPACE_BLOCKS.find((block) => expr.endsWith(block));
  if (hit) return expr.slice(0, -hit.length);
  return expr.slice(0, -1);
}
