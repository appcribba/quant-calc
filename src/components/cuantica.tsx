import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { C, CalcError, isPartial } from "@/lib/calc/complex";
import { EXPERIMENTS } from "@/lib/calc/constants";
import { evaluate, type AngleMode } from "@/lib/calc/eval";
import {
  backspaceExpr,
  formatComplex,
  formatPolar,
  machineComplex,
  machineReal,
  pretty,
  toggleTrailingSign,
} from "@/lib/calc/format";
import { ket0, type Qubit } from "@/lib/calc/qubit";
import { QubitPanel } from "@/components/qubit-panel";
import { TapePanel, type HistItem } from "@/components/tape-panel";

const WELCOME_EXPR = "e^(i*pi/4)";
const WELCOME_VALUE = evaluate(WELCOME_EXPR, { angle: "DEG", ans: new C(0) });
const STORE_KEY = "cuantica-v1";

type Tab = "calc" | "qubit" | "cinta";
type Kind = "fresh" | "chain" | "glue";
type Shift = { second: boolean; hyp: boolean; angle: AngleMode };
type Tone = "num" | "fn" | "op" | "eq" | "util";

type Actions = {
  insert: (text: string, kind: Kind) => void;
  fn: (name: string) => void;
  tenPower: () => void;
  clear: () => void;
  back: () => void;
  commit: () => void;
  sign: () => void;
  exponent: () => void;
  dot: () => void;
  cycleAngle: () => void;
  toggleSecond: () => void;
  toggleHyp: () => void;
  consumeSecond: () => void;
  consumeHyp: () => void;
};

type KeyDef = {
  id: string;
  tone: Tone;
  span?: 2;
  reacts?: boolean;
  label: (s: Shift) => string;
  run: (s: Shift, api: Actions) => void;
};

function trigName(base: "sin" | "cos" | "tan", s: Shift): string {
  if (s.hyp && s.second) return `a${base}h`;
  if (s.hyp) return `${base}h`;
  if (s.second) return `a${base}`;
  return base;
}

function trigLabel(base: "sin" | "cos" | "tan", s: Shift): string {
  const inv = s.second ? "⁻¹" : "";
  return (s.hyp ? `${base}h` : base) + inv;
}

const KEYS: KeyDef[] = [
  { id: "2nd", tone: "util", label: () => "2nd", run: (_s, api) => api.toggleSecond() },
  { id: "hyp", tone: "util", label: () => "hyp", run: (_s, api) => api.toggleHyp() },
  { id: "ang", tone: "util", label: (s) => s.angle, run: (_s, api) => api.cycleAngle() },
  { id: "lp", tone: "fn", label: () => "(", run: (_s, api) => api.insert("(", "fresh") },
  { id: "rp", tone: "fn", label: () => ")", run: (_s, api) => api.insert(")", "glue") },
  { id: "ac", tone: "op", label: () => "AC", run: (_s, api) => api.clear() },
  {
    id: "sin",
    tone: "fn",
    reacts: true,
    label: (s) => trigLabel("sin", s),
    run: (s, api) => {
      api.fn(trigName("sin", s));
      api.consumeSecond();
      if (s.hyp) api.consumeHyp();
    },
  },
  {
    id: "cos",
    tone: "fn",
    reacts: true,
    label: (s) => trigLabel("cos", s),
    run: (s, api) => {
      api.fn(trigName("cos", s));
      api.consumeSecond();
      if (s.hyp) api.consumeHyp();
    },
  },
  {
    id: "tan",
    tone: "fn",
    reacts: true,
    label: (s) => trigLabel("tan", s),
    run: (s, api) => {
      api.fn(trigName("tan", s));
      api.consumeSecond();
      if (s.hyp) api.consumeHyp();
    },
  },
  {
    id: "ln",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "eˣ" : "ln"),
    run: (s, api) => {
      api.fn(s.second ? "exp" : "ln");
      api.consumeSecond();
    },
  },
  {
    id: "log",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "10ˣ" : "log"),
    run: (s, api) => {
      if (s.second) api.tenPower();
      else api.fn("log");
      api.consumeSecond();
    },
  },
  { id: "bk", tone: "util", label: () => "⌫", run: (_s, api) => api.back() },
  {
    id: "x2",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "x³" : "x²"),
    run: (s, api) => {
      api.insert(s.second ? "^(3)" : "^(2)", "chain");
      api.consumeSecond();
    },
  },
  {
    id: "xy",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "ʸ√x" : "xʸ"),
    run: (s, api) => {
      api.insert(s.second ? "^(1/" : "^", "chain");
      api.consumeSecond();
    },
  },
  {
    id: "sqrt",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "∛" : "√"),
    run: (s, api) => {
      api.fn(s.second ? "cbrt" : "sqrt");
      api.consumeSecond();
    },
  },
  {
    id: "fact",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "Γ" : "n!"),
    run: (s, api) => {
      if (s.second) api.fn("gamma");
      else api.insert("!", "chain");
      api.consumeSecond();
    },
  },
  {
    id: "abs",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "arg" : "|x|"),
    run: (s, api) => {
      api.fn(s.second ? "arg" : "abs");
      api.consumeSecond();
    },
  },
  {
    id: "inv",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "z*" : "1/x"),
    run: (s, api) => {
      if (s.second) api.fn("conj");
      else api.insert("^(-1)", "chain");
      api.consumeSecond();
    },
  },
  { id: "7", tone: "num", label: () => "7", run: (_s, api) => api.insert("7", "fresh") },
  { id: "8", tone: "num", label: () => "8", run: (_s, api) => api.insert("8", "fresh") },
  { id: "9", tone: "num", label: () => "9", run: (_s, api) => api.insert("9", "fresh") },
  { id: "mul", tone: "op", label: () => "×", run: (_s, api) => api.insert("*", "chain") },
  { id: "div", tone: "op", label: () => "÷", run: (_s, api) => api.insert("/", "chain") },
  { id: "ans", tone: "fn", label: () => "Ans", run: (_s, api) => api.insert("Ans", "fresh") },
  { id: "4", tone: "num", label: () => "4", run: (_s, api) => api.insert("4", "fresh") },
  { id: "5", tone: "num", label: () => "5", run: (_s, api) => api.insert("5", "fresh") },
  { id: "6", tone: "num", label: () => "6", run: (_s, api) => api.insert("6", "fresh") },
  { id: "add", tone: "op", label: () => "+", run: (_s, api) => api.insert("+", "chain") },
  { id: "sub", tone: "op", label: () => "−", run: (_s, api) => api.insert("-", "chain") },
  { id: "pct", tone: "fn", label: () => "%", run: (_s, api) => api.insert("%", "chain") },
  { id: "1", tone: "num", label: () => "1", run: (_s, api) => api.insert("1", "fresh") },
  { id: "2", tone: "num", label: () => "2", run: (_s, api) => api.insert("2", "fresh") },
  { id: "3", tone: "num", label: () => "3", run: (_s, api) => api.insert("3", "fresh") },
  {
    id: "pi",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "φ" : "π"),
    run: (s, api) => {
      api.insert(s.second ? "phi" : "pi", "fresh");
      api.consumeSecond();
    },
  },
  {
    id: "e",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "ℏ" : "e"),
    run: (s, api) => {
      api.insert(s.second ? "hbar" : "e", "fresh");
      api.consumeSecond();
    },
  },
  {
    id: "i",
    tone: "fn",
    reacts: true,
    label: (s) => (s.second ? "α" : "i"),
    run: (s, api) => {
      api.insert(s.second ? "alpha" : "i", "fresh");
      api.consumeSecond();
    },
  },
  { id: "sgn", tone: "num", label: () => "±", run: (_s, api) => api.sign() },
  { id: "0", tone: "num", label: () => "0", run: (_s, api) => api.insert("0", "fresh") },
  { id: "dot", tone: "num", label: () => ".", run: (_s, api) => api.dot() },
  { id: "exp", tone: "fn", label: () => "EXP", run: (_s, api) => api.exponent() },
  { id: "eq", tone: "eq", span: 2, label: () => "=", run: (_s, api) => api.commit() },
];

function PhaseWave({ re, im }: { re: number; im: number }) {
  const phase = Math.atan2(im, re);
  const gain = Math.hypot(re, im) === 0 ? 0 : 1;
  const d = Array.from({ length: 49 }, (_, i) => {
    const t = (i / 48) * Math.PI * 2;
    const y = gain * Math.sin(t + phase);
    const x = (i / 48) * 120;
    const yy = 16 - y * 11;
    return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${yy.toFixed(1)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 120 32" className="h-8 w-28 shrink-0 text-phosphor" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Mark() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" className="shrink-0">
      <rect x="1" y="1" width="34" height="34" rx="10" className="fill-raised" stroke="var(--color-line)" />
      <ellipse cx="18" cy="18" rx="11" ry="4.2" fill="none" stroke="var(--color-phosphor)" strokeWidth="1.3" />
      <ellipse cx="18" cy="18" rx="11" ry="4.2" fill="none" stroke="var(--color-phosphor)" strokeWidth="1.3" transform="rotate(60 18 18)" />
      <ellipse cx="18" cy="18" rx="11" ry="4.2" fill="none" stroke="var(--color-amber)" strokeWidth="1.3" transform="rotate(120 18 18)" />
      <circle cx="18" cy="18" r="2.1" fill="var(--color-phosphor)" />
    </svg>
  );
}

export function Cuantica() {
  const [expr, setExpr] = useState(WELCOME_EXPR);
  const [ans, setAns] = useState(WELCOME_VALUE);
  const [result, setResult] = useState(WELCOME_VALUE);
  const [error, setError] = useState<string | null>(null);
  const [justEvaluated, setJustEvaluated] = useState(true);
  const [angle, setAngle] = useState<AngleMode>("DEG");
  const [sci, setSci] = useState(false);
  const [second, setSecond] = useState(false);
  const [hyp, setHyp] = useState(false);
  const [memory, setMemory] = useState(() => new C(0));
  const [history, setHistory] = useState<HistItem[]>([
    { id: "welcome", expr: WELCOME_EXPR, re: WELCOME_VALUE.re, im: WELCOME_VALUE.im },
  ]);
  const [qubit, setQubit] = useState<Qubit>(ket0);
  const [circuit, setCircuit] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("calc");
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);

  const justRef = useRef(justEvaluated);
  const exprRef = useRef(expr);
  const ansRef = useRef(ans);
  const angleRef = useRef(angle);
  const secondRef = useRef(second);
  const hypRef = useRef(hyp);
  justRef.current = justEvaluated;
  exprRef.current = expr;
  ansRef.current = ans;
  angleRef.current = angle;
  secondRef.current = second;
  hypRef.current = hyp;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        angle?: AngleMode;
        sci?: boolean;
        memory?: { re: number; im: number };
        history?: HistItem[];
        qubit?: { ar: number; ai: number; br: number; bi: number };
        circuit?: string[];
        expr?: string;
        ans?: { re: number; im: number };
        result?: { re: number; im: number };
      };
      if (saved.angle === "DEG" || saved.angle === "RAD" || saved.angle === "GRAD") setAngle(saved.angle);
      if (typeof saved.sci === "boolean") setSci(saved.sci);
      if (saved.memory) setMemory(new C(saved.memory.re, saved.memory.im));
      if (Array.isArray(saved.history)) setHistory(saved.history.slice(0, 40));
      if (saved.qubit) {
        setQubit({
          a: new C(saved.qubit.ar, saved.qubit.ai),
          b: new C(saved.qubit.br, saved.qubit.bi),
        });
      }
      if (Array.isArray(saved.circuit)) setCircuit(saved.circuit.slice(-16));
      if (typeof saved.expr === "string") setExpr(saved.expr);
      if (saved.ans) setAns(new C(saved.ans.re, saved.ans.im));
      if (saved.result) setResult(new C(saved.result.re, saved.result.im));
      setJustEvaluated(true);
      justRef.current = true;
    } catch {
      /* ignore broken local state */
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    const payload = {
      angle,
      sci,
      memory: { re: memory.re, im: memory.im },
      history: history.slice(0, 40),
      qubit: { ar: qubit.a.re, ai: qubit.a.im, br: qubit.b.re, bi: qubit.b.im },
      circuit,
      expr,
      ans: { re: ans.re, im: ans.im },
      result: { re: result.re, im: result.im },
    };
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(payload));
    } catch {
      /* storage full or blocked */
    }
  }, [ready, angle, sci, memory, history, qubit, circuit, expr, ans, result]);

  const live = useMemo(() => {
    if (!expr.trim()) return { kind: "empty" as const };
    try {
      return { kind: "ok" as const, value: evaluate(expr, { angle, ans }) };
    } catch (caught) {
      if (isPartial(caught)) return { kind: "partial" as const };
      const message = caught instanceof Error ? caught.message : "Error";
      return { kind: "err" as const, message };
    }
  }, [expr, angle, ans]);

  const shownValue = !error && live.kind === "ok" ? live.value : result;
  const figure = error
    ? error
    : live.kind === "ok"
      ? formatComplex(live.value, sci)
      : formatComplex(result, sci);
  const stale = !error && live.kind !== "ok" && expr.length > 0;
  const polar = error || shownValue.isReal() ? null : formatPolar(shownValue, angle);
  const memoryOn = memory.re !== 0 || memory.im !== 0;

  const api: Actions = {
    insert(text, kind) {
      setError(null);
      setExpr((prev) => {
        const done = justRef.current;
        justRef.current = false;
        if (!done) return prev + text;
        if (kind === "fresh") return text;
        if (kind === "chain") return `Ans${text}`;
        return prev + text;
      });
      setJustEvaluated(false);
    },
    fn(name) {
      setError(null);
      setExpr((prev) => (justRef.current ? `${name}(Ans)` : `${prev}${name}(`));
      justRef.current = false;
      setJustEvaluated(false);
    },
    tenPower() {
      setError(null);
      setExpr((prev) => (justRef.current ? "10^(Ans)" : `${prev}10^`));
      justRef.current = false;
      setJustEvaluated(false);
    },
    clear() {
      setExpr("");
      setResult(new C(0));
      setError(null);
      setSecond(false);
      setHyp(false);
      justRef.current = false;
      setJustEvaluated(false);
    },
    back() {
      setError(null);
      setExpr((prev) => backspaceExpr(prev));
      justRef.current = false;
      setJustEvaluated(false);
    },
    commit() {
      const src = exprRef.current;
      setSecond(false);
      setHyp(false);
      if (!src.trim()) return;
      try {
        const value = evaluate(src, { angle: angleRef.current, ans: ansRef.current }).snap();
        if (!Number.isFinite(value.re) || !Number.isFinite(value.im)) {
          throw new CalcError("Resultado demasiado grande", false);
        }
        setAns(value);
        setResult(value);
        setError(null);
        justRef.current = true;
        setJustEvaluated(true);
        setHistory((items) =>
          [{ id: `${Date.now()}`, expr: src, re: value.re, im: value.im }, ...items].slice(0, 40),
        );
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : "Error";
        setError(message);
        justRef.current = false;
        setJustEvaluated(false);
      }
    },
    sign() {
      if (justRef.current) {
        const next = ansRef.current.neg().snap();
        setAns(next);
        setResult(next);
        setExpr(machineComplex(next));
        setError(null);
        return;
      }
      setExpr((prev) => toggleTrailingSign(prev));
      setError(null);
    },
    exponent() {
      setError(null);
      if (justRef.current && ansRef.current.isReal()) {
        setExpr(`${machineReal(ansRef.current.re)}E`);
        justRef.current = false;
        setJustEvaluated(false);
        return;
      }
      setExpr((prev) => (justRef.current ? "Ans*10^(" : `${prev}E`));
      justRef.current = false;
      setJustEvaluated(false);
    },
    dot() {
      if (justRef.current) {
        setExpr("0.");
        justRef.current = false;
        setJustEvaluated(false);
        setError(null);
        return;
      }
      const tail = exprRef.current.match(/(?:\d*\.?\d*)$/);
      if (tail && tail[0].includes(".")) return;
      setExpr((prev) => `${prev}.`);
      setError(null);
    },
    cycleAngle() {
      setAngle((mode) => (mode === "DEG" ? "RAD" : mode === "RAD" ? "GRAD" : "DEG"));
    },
    toggleSecond() {
      setSecond((on) => !on);
    },
    toggleHyp() {
      setHyp((on) => !on);
    },
    consumeSecond() {
      setSecond(false);
    },
    consumeHyp() {
      setHyp(false);
    },
  };

  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const key = event.key;
      const actions = apiRef.current;
      if (/^[0-9]$/.test(key)) {
        event.preventDefault();
        actions.insert(key, "fresh");
        return;
      }
      if (key === "." || key === ",") {
        event.preventDefault();
        actions.dot();
        return;
      }
      if (key === "+" || key === "-" || key === "*" || key === "/" || key === "^") {
        event.preventDefault();
        actions.insert(key, "chain");
        return;
      }
      if (key === "Enter" || key === "=") {
        event.preventDefault();
        actions.commit();
        return;
      }
      if (key === "Backspace") {
        event.preventDefault();
        actions.back();
        return;
      }
      if (key === "Escape") {
        event.preventDefault();
        actions.clear();
        return;
      }
      if (key === "(") {
        event.preventDefault();
        actions.insert("(", "fresh");
        return;
      }
      if (key === ")") {
        event.preventDefault();
        actions.insert(")", "glue");
        return;
      }
      if (key === "!" || key === "%") {
        event.preventDefault();
        actions.insert(key, "chain");
        return;
      }
      if (key === "E") {
        event.preventDefault();
        actions.exponent();
        return;
      }
      if (/^[a-zA-Z]$/.test(key)) {
        event.preventDefault();
        actions.insert(key.toLowerCase(), "fresh");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function runExpr(src: string) {
    setExpr(src);
    setSecond(false);
    setHyp(false);
    setTab("calc");
    try {
      const value = evaluate(src, { angle, ans }).snap();
      setAns(value);
      setResult(value);
      setError(null);
      justRef.current = true;
      setJustEvaluated(true);
      setHistory((items) => [{ id: `${Date.now()}`, expr: src, re: value.re, im: value.im }, ...items].slice(0, 40));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Error");
      justRef.current = false;
      setJustEvaluated(false);
    }
  }

  function remember(sign: 1 | -1) {
    const value = shownValue.mul(new C(sign, 0));
    setMemory((current) => current.add(value).snap());
  }

  async function copyFigure() {
    if (error) return;
    try {
      await navigator.clipboard.writeText(figure);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  }

  const shift: Shift = { second, hyp, angle };
  const hint = second && hyp ? "segunda · hiperbólica" : second ? "segunda función" : hyp ? "hiperbólica" : "";

  const toneClass: Record<Tone, string> = {
    num: "bg-raised text-fg",
    fn: "bg-bg text-phosphor",
    op: "bg-amber-dim text-amber",
    eq: "bg-phosphor text-bg font-semibold",
    util: "bg-surface text-muted",
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-3 py-4 lg:px-6 lg:py-8">
      <header className="mb-4 flex items-center gap-3">
        <Mark />
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-balance">Cuántica</h1>
          <p className="text-sm text-muted">Calculadora científica con complejos y un qubit</p>
        </div>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
        <section className="panel p-3 sm:p-4">
          <div className="well px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-xs tracking-wide text-muted">
                {angle}
                {" · ℂ"}
                {memoryOn ? " · M" : ""}
                {second ? " · 2nd" : ""}
                {hyp ? " · hyp" : ""}
              </p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSci((on) => !on)}
                  className={
                    "h-11 rounded-full px-3 font-mono text-xs " +
                    (sci ? "bg-phosphor text-bg" : "text-muted")
                  }
                  aria-pressed={sci}
                >
                  {sci ? "SCI" : "NORM"}
                </button>
                <button
                  type="button"
                  onClick={() => void copyFigure()}
                  className="grid h-11 w-11 place-items-center rounded-full text-muted"
                  aria-label="Copiar resultado"
                >
                  {copied ? <Check className="size-4 text-phosphor" /> : <Copy className="size-4" />}
                </button>
              </div>
            </div>
            <p className="mt-2 max-h-24 min-h-10 overflow-y-auto font-mono text-sm break-all text-muted">
              {expr ? pretty(expr) : "—"}
            </p>
            <p
              className={
                error
                  ? "mt-1 font-mono text-lg text-amber"
                  : "result-figure mt-1 " + (stale ? "text-muted" : "text-phosphor")
              }
              aria-live="polite"
            >
              {figure}
            </p>
            <div className="mt-2 flex items-end justify-between gap-3">
              <p className="min-w-0 font-mono text-xs text-muted">{polar ?? "\u00a0"}</p>
              <PhaseWave re={shownValue.re} im={shownValue.im} />
            </div>
          </div>

          <div className="mt-3 flex gap-1 lg:hidden" role="tablist" aria-label="Vistas">
            {(
              [
                ["calc", "Cálculo"],
                ["qubit", "Qubit"],
                ["cinta", "Cinta"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={
                  "h-11 flex-1 rounded-full text-sm " +
                  (tab === id ? "bg-phosphor text-bg" : "bg-raised text-muted")
                }
              >
                {label}
              </button>
            ))}
          </div>

          <div className={tab === "calc" ? "mt-3 block" : "mt-3 hidden lg:block"}>
            <div className="chip-row -mx-1 flex gap-2 overflow-x-auto px-1 pb-3">
              {EXPERIMENTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => runExpr(item.expr)}
                  title={item.note}
                  className="h-11 shrink-0 rounded-full bg-phosphor-dim px-3 font-mono text-xs text-phosphor"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="mb-3 grid grid-cols-4 gap-1.5">
              <MemButton label="MC" onClick={() => setMemory(new C(0))} />
              <MemButton
                label="MR"
                onClick={() => {
                  const done = justRef.current;
                  const token = machineComplex(memory);
                  setExpr((prev) => (done ? token : prev + token));
                  justRef.current = false;
                  setJustEvaluated(false);
                  setError(null);
                }}
              />
              <MemButton label="M+" onClick={() => remember(1)} />
              <MemButton label="M−" onClick={() => remember(-1)} />
            </div>

            <p className="mb-2 h-4 text-center font-mono text-xs text-phosphor">{hint}</p>

            <div className="grid grid-cols-6 gap-1.5">
              {KEYS.map((key) => {
                const active = (key.id === "2nd" && second) || (key.id === "hyp" && hyp);
                const hot = Boolean(second && key.reacts);
                const paint = active
                  ? "bg-phosphor text-bg"
                  : hot
                    ? "bg-bg text-amber"
                    : toneClass[key.tone];
                return (
                  <button
                    key={key.id}
                    type="button"
                    onClick={() => key.run(shift, api)}
                    className={
                      "h-12 rounded-xl text-sm transition active:scale-95 hover:brightness-110 " +
                      (key.span === 2 ? "col-span-2 " : "") +
                      paint
                    }
                  >
                    {key.label(shift)}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div className={tab === "calc" ? "hidden flex-col gap-4 lg:flex" : "flex flex-col gap-4"}>
          <div className={tab === "qubit" ? "block" : "hidden lg:block"}>
            <QubitPanel
              qubit={qubit}
              circuit={circuit}
              ans={ans}
              angle={angle}
              onQubit={setQubit}
              onCircuit={setCircuit}
            />
          </div>
          <div className={tab === "cinta" ? "block" : "hidden lg:block"}>
            <TapePanel
              history={history}
              sci={sci}
              angle={angle}
              onRestore={(src) => {
                setExpr(src);
                setError(null);
                justRef.current = false;
                setJustEvaluated(false);
                setTab("calc");
              }}
              onInsert={(src) => {
                setError(null);
                setExpr((prev) => (justRef.current || prev === "" ? src : `${prev}${src}`));
                justRef.current = false;
                setJustEvaluated(false);
                setTab("calc");
              }}
              onConstant={(id) => {
                setError(null);
                setExpr((prev) => (justRef.current ? id : `${prev}${id}`));
                justRef.current = false;
                setJustEvaluated(false);
                setTab("calc");
              }}
              onClear={() => setHistory([])}
            />
          </div>
        </div>
      </div>
    </main>
  );
}

function MemButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-11 rounded-lg bg-surface font-mono text-xs text-muted hover:text-fg"
    >
      {label}
    </button>
  );
}
