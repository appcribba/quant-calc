import assert from "node:assert/strict";
import { C } from "./complex.ts";
import { evaluate, type EvalCtx } from "./eval.ts";
import { apply, bloch, GATE, ket0, preset } from "./qubit.ts";

const deg = { angle: "DEG" as const, ans: new C(0) };
const rad = { angle: "RAD" as const, ans: new C(0) };

function ev(s: string, ctx: EvalCtx = deg) {
  return evaluate(s, ctx).snap(1e-8);
}

function close(z: C, re: number, im = 0, eps = 1e-8) {
  assert.ok(Math.abs(z.re - re) < eps, `${z.re} != ${re} (im ${z.im})`);
  assert.ok(Math.abs(z.im - im) < eps, `im ${z.im} != ${im}`);
}

close(ev("2+2"), 4);
close(ev("2+3*4"), 14);
close(ev("(2+3)*4"), 20);
close(ev("2^3^2"), 512);
close(ev("5!"), 120);
close(ev("(3+2)!"), 120);
close(ev("3+5!"), 123);
close(ev("50%"), 0.5);
close(ev("sin(30)"), 0.5);
close(ev("cos(60)"), 0.5);
close(ev("tan(45)"), 1);
close(ev("asin(0.5)"), 30);
close(ev("ln(e)"), 1);
close(ev("log(1000)"), 3);
close(ev("log2(8)"), 3);
close(ev("sqrt(2)^2"), 2);
close(ev("cbrt(-8)"), -2);
close(ev("2pi"), 2 * Math.PI);
close(ev("i*i"), -1);
close(ev("(1+2i)*(1-2i)"), 5);
const euler = evaluate("e^(i*pi)+1", rad);
assert.ok(euler.abs() < 1e-9, `euler ${euler.abs()}`);
close(ev("abs(3+4i)"), 5);
close(ev("2^-3"), 0.125);
close(ev("sinh(0)"), 0);

let threw = false;
try {
  ev("1/0");
} catch {
  threw = true;
}
assert.equal(threw, true);

const alpha = ev("qe^2/(4*pi*eps0*hbar*c)");
const a0 = ev("alpha");
assert.ok(Math.abs(alpha.re - a0.re) / a0.re < 1e-6, `alpha ${alpha.re} vs ${a0.re}`);

const hbar = ev("h/(2*pi)");
const hb = ev("hbar");
assert.ok(Math.abs(hbar.re - hb.re) / hb.re < 1e-12);

const phase = ev("e^(i*pi/4)", rad);
close(phase, Math.SQRT1_2, Math.SQRT1_2, 1e-10);

let q = apply(ket0(), GATE.H);
let b = bloch(q);
assert.ok(Math.abs(b.x - 1) < 1e-9 && Math.abs(b.z) < 1e-9, `H|0> bloch ${b.x},${b.y},${b.z}`);
q = apply(ket0(), GATE.X);
b = bloch(q);
assert.ok(Math.abs(b.z + 1) < 1e-9, `X|0> z ${b.z}`);
q = apply(preset("|+⟩"), GATE.Z);
b = bloch(q);
assert.ok(Math.abs(b.x + 1) < 1e-9, `Z|+> x ${b.x}`);
q = apply(preset("|+⟩"), GATE.S);
b = bloch(q);
assert.ok(Math.abs(b.y - 1) < 1e-9, `S|+> y ${b.y} x ${b.x}`);

console.log("engine ok", phase.re, phase.im, "alpha", alpha.re);
