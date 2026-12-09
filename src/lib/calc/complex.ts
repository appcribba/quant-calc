export class CalcError extends Error {
  readonly partial: boolean;

  constructor(message: string, partial: boolean) {
    super(message);
    this.name = "CalcError";
    this.partial = partial;
  }
}

export function isPartial(error: unknown): boolean {
  return error instanceof CalcError && error.partial;
}

/** Complex number. Principal branch for log / power. */
export class C {
  readonly re: number;
  readonly im: number;

  constructor(re: number, im = 0) {
    this.re = Object.is(re, -0) ? 0 : re;
    this.im = Object.is(im, -0) ? 0 : im;
  }

  static polar(r: number, theta: number): C {
    return new C(r * Math.cos(theta), r * Math.sin(theta));
  }

  abs(): number {
    return Math.hypot(this.re, this.im);
  }

  arg(): number {
    return Math.atan2(this.im, this.re);
  }

  isReal(eps = 1e-10): boolean {
    const mag = this.abs();
    if (mag === 0) return true;
    return Math.abs(this.im) <= eps * mag;
  }

  /** Drop a component that is numerical dust next to the other. Never floors tiny reals to 0. */
  snap(eps = 1e-11): C {
    const mag = this.abs();
    if (mag === 0) return new C(0, 0);
    const re = Math.abs(this.re) <= eps * mag ? 0 : this.re;
    const im = Math.abs(this.im) <= eps * mag ? 0 : this.im;
    return new C(re, im);
  }

  neg(): C {
    return new C(-this.re, -this.im);
  }

  conj(): C {
    return new C(this.re, -this.im);
  }

  add(o: C): C {
    return new C(this.re + o.re, this.im + o.im);
  }

  sub(o: C): C {
    return new C(this.re - o.re, this.im - o.im);
  }

  mul(o: C): C {
    return new C(
      this.re * o.re - this.im * o.im,
      this.re * o.im + this.im * o.re,
    );
  }

  div(o: C): C {
    const d = o.re * o.re + o.im * o.im;
    if (d === 0) throw new CalcError("División por cero", false);
    return new C(
      (this.re * o.re + this.im * o.im) / d,
      (this.im * o.re - this.re * o.im) / d,
    );
  }

  pow(o: C): C {
    if (this.abs() === 0) {
      if (o.abs() === 0) return new C(1, 0);
      if (o.re > 0) return new C(0, 0);
      throw new CalcError("Potencia indefinida", false);
    }
    return expC(o.mul(logC(this)));
  }
}

export function expC(z: C): C {
  const e = Math.exp(z.re);
  if (!Number.isFinite(e)) throw new CalcError("Resultado demasiado grande", false);
  return new C(e * Math.cos(z.im), e * Math.sin(z.im));
}

export function logC(z: C): C {
  const r = z.abs();
  if (r === 0) throw new CalcError("Logaritmo de cero", false);
  return new C(Math.log(r), Math.atan2(z.im, z.re));
}

export function sqrtC(z: C): C {
  if (z.isReal() && z.re < 0) return new C(0, Math.sqrt(-z.re));
  return z.pow(new C(0.5, 0));
}

export function cbrtC(z: C): C {
  if (z.isReal()) return new C(Math.cbrt(z.re), 0);
  return z.pow(new C(1 / 3, 0));
}

export function sinC(z: C): C {
  return new C(
    Math.sin(z.re) * Math.cosh(z.im),
    Math.cos(z.re) * Math.sinh(z.im),
  );
}

export function cosC(z: C): C {
  return new C(
    Math.cos(z.re) * Math.cosh(z.im),
    -Math.sin(z.re) * Math.sinh(z.im),
  );
}

export function tanC(z: C): C {
  return sinC(z).div(cosC(z));
}

export function asinC(z: C): C {
  const i = new C(0, 1);
  const inner = sqrtC(new C(1, 0).sub(z.mul(z))).add(i.mul(z));
  return logC(inner).mul(new C(0, -1));
}

export function acosC(z: C): C {
  return new C(Math.PI / 2, 0).sub(asinC(z));
}

export function atanC(z: C): C {
  const i = new C(0, 1);
  const iz = i.mul(z);
  const one = new C(1, 0);
  const ratio = one.add(iz).div(one.sub(iz));
  return new C(0, -0.5).mul(logC(ratio));
}

export function sinhC(z: C): C {
  return expC(z).sub(expC(z.neg())).div(new C(2, 0));
}

export function coshC(z: C): C {
  return expC(z).add(expC(z.neg())).div(new C(2, 0));
}

export function tanhC(z: C): C {
  return sinhC(z).div(coshC(z));
}

export function asinhC(z: C): C {
  return logC(z.add(sqrtC(z.mul(z).add(new C(1, 0)))));
}

export function acoshC(z: C): C {
  const one = new C(1, 0);
  return logC(z.add(sqrtC(z.sub(one)).mul(sqrtC(z.add(one)))));
}

export function atanhC(z: C): C {
  const one = new C(1, 0);
  return logC(one.add(z).div(one.sub(z))).mul(new C(0.5, 0));
}

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
];

function gammaReal(z: number): number {
  if (z < 0.5) {
    const s = Math.sin(Math.PI * z);
    if (s === 0) throw new CalcError("Factorial indefinido", false);
    return Math.PI / (s * gammaReal(1 - z));
  }
  let x = LANCZOS[0];
  const zz = z - 1;
  for (let i = 1; i < LANCZOS.length; i++) x += LANCZOS[i] / (zz + i);
  const t = zz + LANCZOS.length - 1.5;
  return Math.sqrt(2 * Math.PI) * Math.pow(t, zz + 0.5) * Math.exp(-t) * x;
}

export function factorial(z: C): C {
  if (!z.isReal()) throw new CalcError("El factorial solo admite reales", false);
  const n = z.re;
  const nearest = Math.round(n);
  if (n < 0 && Math.abs(n - nearest) < 1e-10) {
    throw new CalcError("Factorial de entero negativo", false);
  }
  if (Math.abs(n - nearest) < 1e-10 && nearest >= 0) {
    if (nearest > 170) throw new CalcError("Factorial demasiado grande", false);
    let f = 1;
    for (let k = 2; k <= nearest; k++) f *= k;
    return new C(f, 0);
  }
  if (n > 170) throw new CalcError("Factorial demasiado grande", false);
  const g = gammaReal(n + 1);
  if (!Number.isFinite(g)) throw new CalcError("Factorial indefinido", false);
  return new C(g, 0);
}

export function gamma(z: C): C {
  if (!z.isReal()) throw new CalcError("Γ solo admite reales", false);
  const g = gammaReal(z.re);
  if (!Number.isFinite(g)) throw new CalcError("Γ indefinida", false);
  return new C(g, 0);
}
