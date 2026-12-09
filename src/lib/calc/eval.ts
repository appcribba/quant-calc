import {
  C,
  CalcError,
  acosC,
  acoshC,
  asinC,
  asinhC,
  atanC,
  atanhC,
  cbrtC,
  cosC,
  coshC,
  expC,
  factorial,
  gamma,
  logC,
  sinC,
  sinhC,
  sqrtC,
  tanC,
  tanhC,
} from "@/lib/calc/complex";
import {
  ALPHA,
  C_LIGHT,
  EPS0,
  G,
  H,
  HBAR,
  KB,
  ME,
  MP,
  MU0,
  NA,
  PHI,
  QE,
  RGAS,
  SIGMA,
  U_AMU,
} from "@/lib/calc/constants";

export type AngleMode = "DEG" | "RAD" | "GRAD";

export type EvalCtx = {
  angle: AngleMode;
  ans: C;
};

const FUNCS = new Set([
  "sin", "cos", "tan", "asin", "acos", "atan",
  "sinh", "cosh", "tanh", "asinh", "acosh", "atanh",
  "ln", "log", "log10", "log2", "exp",
  "sqrt", "cbrt", "abs", "re", "im", "arg", "conj",
  "floor", "ceil", "round", "gamma",
]);

type Tok =
  | { k: "n"; v: number }
  | { k: "id"; v: string }
  | { k: "op"; v: "+" | "-" | "*" | "/" | "^" }
  | { k: "post"; v: "!" | "%" }
  | { k: "lp" }
  | { k: "rp" };

function normalize(src: string): string {
  return src
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi")
    .replace(/φ/g, "phi")
    .replace(/τ/g, "tau")
    .replace(/ℏ/g, "hbar")
    .replace(/\s+/g, "");
}

function tokenize(input: string): Tok[] {
  const s = normalize(input);
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if ((c >= "0" && c <= "9") || c === ".") {
      const start = i;
      let sawDigit = c !== ".";
      let sawDot = c === ".";
      i++;
      while (i < s.length) {
        const d = s[i];
        if (d >= "0" && d <= "9") {
          sawDigit = true;
          i++;
          continue;
        }
        if (d === "." && !sawDot) {
          sawDot = true;
          i++;
          continue;
        }
        break;
      }
      if (!sawDigit) throw new CalcError("Expresión incompleta", true);
      if (s[i] === "E") {
        let j = i + 1;
        if (s[j] === "+" || s[j] === "-") j++;
        if (j < s.length && s[j] >= "0" && s[j] <= "9") {
          while (j < s.length && s[j] >= "0" && s[j] <= "9") j++;
          i = j;
        }
      }
      const n = Number(s.slice(start, i));
      if (!Number.isFinite(n)) throw new CalcError("Número no válido", false);
      out.push({ k: "n", v: n });
      continue;
    }
    if (c === "E") throw new CalcError("Exponente incompleto", true);
    if ((c >= "a" && c <= "z") || (c >= "A" && c <= "Z")) {
      let j = i + 1;
      while (j < s.length && /[A-Za-z0-9]/.test(s[j])) j++;
      out.push({ k: "id", v: s.slice(i, j) });
      i = j;
      continue;
    }
    if (c === "+" || c === "-" || c === "*" || c === "/" || c === "^") {
      out.push({ k: "op", v: c });
      i++;
      continue;
    }
    if (c === "!" || c === "%") {
      out.push({ k: "post", v: c });
      i++;
      continue;
    }
    if (c === "(") {
      out.push({ k: "lp" });
      i++;
      continue;
    }
    if (c === ")") {
      out.push({ k: "rp" });
      i++;
      continue;
    }
    throw new CalcError("Carácter no válido", false);
  }
  return implicit(out);
}

function endsValue(t: Tok): boolean {
  return t.k === "n" || t.k === "rp" || t.k === "post" || t.k === "id";
}

function startsValue(t: Tok): boolean {
  return t.k === "n" || t.k === "lp" || t.k === "id";
}

function implicit(toks: Tok[]): Tok[] {
  const out: Tok[] = [];
  for (const cur of toks) {
    const prev = out[out.length - 1];
    if (prev && endsValue(prev) && startsValue(cur)) {
      const call = prev.k === "id" && cur.k === "lp" && FUNCS.has(prev.v);
      if (!call) out.push({ k: "op", v: "*" });
    }
    out.push(cur);
  }
  return out;
}

function toRad(z: C, mode: AngleMode): C {
  if (mode === "DEG") return z.mul(new C(Math.PI / 180, 0));
  if (mode === "GRAD") return z.mul(new C(Math.PI / 200, 0));
  return z;
}

function fromRad(z: C, mode: AngleMode): C {
  if (mode === "DEG") return z.mul(new C(180 / Math.PI, 0));
  if (mode === "GRAD") return z.mul(new C(200 / Math.PI, 0));
  return z;
}

function realOnly(z: C, name: string): number {
  if (!z.isReal()) throw new CalcError(`${name} solo admite reales`, false);
  return z.re;
}

function constants(ans: C): Record<string, C> {
  return {
    pi: new C(Math.PI, 0),
    e: new C(Math.E, 0),
    phi: new C(PHI, 0),
    tau: new C(2 * Math.PI, 0),
    i: new C(0, 1),
    ans: ans,
    h: new C(H, 0),
    hbar: new C(HBAR, 0),
    c: new C(C_LIGHT, 0),
    kB: new C(KB, 0),
    NA: new C(NA, 0),
    G: new C(G, 0),
    eps0: new C(EPS0, 0),
    mu0: new C(MU0, 0),
    me: new C(ME, 0),
    mp: new C(MP, 0),
    qe: new C(QE, 0),
    alpha: new C(ALPHA, 0),
    Rgas: new C(RGAS, 0),
    sigma: new C(SIGMA, 0),
    u: new C(U_AMU, 0),
  };
}

const ALIAS: Record<string, string> = {
  kb: "kB",
  na: "NA",
  g: "G",
  rgas: "Rgas",
};

function callFn(name: string, args: C[], mode: AngleMode): C {
  if (args.length !== 1) throw new CalcError(`${name} espera 1 argumento`, false);
  const z = args[0];
  switch (name) {
    case "sin":
      return sinC(toRad(z, mode));
    case "cos":
      return cosC(toRad(z, mode));
    case "tan":
      return tanC(toRad(z, mode));
    case "asin":
      return fromRad(asinC(z), mode);
    case "acos":
      return fromRad(acosC(z), mode);
    case "atan":
      return fromRad(atanC(z), mode);
    case "sinh":
      return sinhC(z);
    case "cosh":
      return coshC(z);
    case "tanh":
      return tanhC(z);
    case "asinh":
      return asinhC(z);
    case "acosh":
      return acoshC(z);
    case "atanh":
      return atanhC(z);
    case "ln":
      return logC(z);
    case "log":
    case "log10":
      return logC(z).div(new C(Math.LN10, 0));
    case "log2":
      return logC(z).div(new C(Math.LN2, 0));
    case "exp":
      return expC(z);
    case "sqrt":
      return sqrtC(z);
    case "cbrt":
      return cbrtC(z);
    case "abs":
      return new C(z.abs(), 0);
    case "re":
      return new C(z.re, 0);
    case "im":
      return new C(z.im, 0);
    case "arg":
      return fromRad(new C(z.arg(), 0), mode);
    case "conj":
      return z.conj();
    case "floor":
      return new C(Math.floor(realOnly(z, "floor")), 0);
    case "ceil":
      return new C(Math.ceil(realOnly(z, "ceil")), 0);
    case "round":
      return new C(Math.round(realOnly(z, "round")), 0);
    case "gamma":
      return gamma(z);
    default:
      throw new CalcError(`Desconocido: ${name}`, false);
  }
}

export function evaluate(input: string, ctx: EvalCtx): C {
  const toks = tokenize(input);
  if (toks.length === 0) throw new CalcError("Expresión incompleta", true);
  const table = constants(ctx.ans);
  let i = 0;
  const peek = () => toks[i];
  const eat = () => toks[i++];

  function parseAdd(): C {
    let left = parseMul();
    for (;;) {
      const t = peek();
      if (!t || t.k !== "op" || (t.v !== "+" && t.v !== "-")) break;
      const op = eat() as { k: "op"; v: "+" | "-" };
      const right = parseMul();
      left = op.v === "+" ? left.add(right) : left.sub(right);
    }
    return left;
  }

  function parseMul(): C {
    let left = parsePow();
    for (;;) {
      const t = peek();
      if (!t || t.k !== "op" || (t.v !== "*" && t.v !== "/")) break;
      const op = eat() as { k: "op"; v: "*" | "/" };
      const right = parsePow();
      left = op.v === "*" ? left.mul(right) : left.div(right);
    }
    return left;
  }

  function parsePow(): C {
    const left = parseUnary();
    const t = peek();
    if (t && t.k === "op" && t.v === "^") {
      eat();
      return left.pow(parsePow());
    }
    return left;
  }

  function parseUnary(): C {
    const t = peek();
    if (t && t.k === "op" && (t.v === "+" || t.v === "-")) {
      eat();
      const v = parseUnary();
      return t.v === "-" ? v.neg() : v;
    }
    return parsePostfix();
  }

  function parsePostfix(): C {
    let v = parsePrimary();
    while (peek() && peek().k === "post") {
      const p = eat() as { k: "post"; v: "!" | "%" };
      v = p.v === "!" ? factorial(v) : v.div(new C(100, 0));
    }
    return v;
  }

  function parsePrimary(): C {
    const t = peek();
    if (!t) throw new CalcError("Expresión incompleta", true);
    if (t.k === "n") {
      eat();
      return new C(t.v, 0);
    }
    if (t.k === "lp") {
      eat();
      const v = parseAdd();
      if (!peek() || peek().k !== "rp") throw new CalcError("Paréntesis sin cerrar", true);
      eat();
      return v;
    }
    if (t.k === "id") {
      eat();
      const id = ALIAS[t.v] ?? t.v;
      if (peek() && peek().k === "lp") {
        if (!FUNCS.has(id)) throw new CalcError(`${t.v} no es una función`, false);
        eat();
        if (!peek()) throw new CalcError("Paréntesis sin cerrar", true);
        const arg = parseAdd();
        if (!peek() || peek().k !== "rp") throw new CalcError("Paréntesis sin cerrar", true);
        eat();
        return callFn(id, [arg], ctx.angle);
      }
      if (FUNCS.has(id)) throw new CalcError("Expresión incompleta", true);
      if (!(id in table)) throw new CalcError(`Desconocido: ${t.v}`, false);
      return table[id];
    }
    throw new CalcError("Expresión inválida", false);
  }

  const value = parseAdd().snap();
  if (i !== toks.length) throw new CalcError("Expresión inválida", false);
  if (!Number.isFinite(value.re) || !Number.isFinite(value.im)) {
    throw new CalcError("Resultado demasiado grande", false);
  }
  return value;
}
