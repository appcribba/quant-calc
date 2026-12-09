import { useState } from "react";
import { C } from "@/lib/calc/complex";
import type { AngleMode } from "@/lib/calc/eval";
import { formatComplex, formatReal } from "@/lib/calc/format";
import {
  GATE,
  apply,
  bloch,
  preset,
  probs,
  rotX,
  rotY,
  rotZ,
  type Qubit,
} from "@/lib/calc/qubit";
import { BlochSphere } from "@/components/bloch-sphere";

type RotId = "π/4" | "π/2" | "π" | "ans";

const PRESETS = ["|0⟩", "|1⟩", "|+⟩", "|−⟩", "|i⟩", "|−i⟩"] as const;

function thetaOf(id: RotId, ans: C, angle: AngleMode): number | null {
  if (id === "π/4") return Math.PI / 4;
  if (id === "π/2") return Math.PI / 2;
  if (id === "π") return Math.PI;
  if (!ans.isReal()) return null;
  if (angle === "DEG") return (ans.re * Math.PI) / 180;
  if (angle === "GRAD") return (ans.re * Math.PI) / 200;
  return ans.re;
}

export function QubitPanel({
  qubit,
  circuit,
  ans,
  angle,
  onQubit,
  onCircuit,
}: {
  qubit: Qubit;
  circuit: string[];
  ans: C;
  angle: AngleMode;
  onQubit: (q: Qubit) => void;
  onCircuit: (steps: string[]) => void;
}) {
  const [rot, setRot] = useState<RotId>("π/2");
  const [note, setNote] = useState<string | null>(null);
  const vec = bloch(qubit);
  const { p0, p1 } = probs(qubit);
  const ansOk = ans.isReal();
  const theta = thetaOf(rot, ans, angle);

  function pushGate(label: string, next: Qubit) {
    onQubit(next);
    onCircuit([...circuit, label].slice(-16));
    setNote(null);
  }

  function setPreset(name: (typeof PRESETS)[number]) {
    onQubit(preset(name));
    onCircuit([name]);
    setNote(null);
  }

  function measure() {
    const bit = Math.random() < p0 ? 0 : 1;
    onQubit(bit === 0 ? preset("|0⟩") : preset("|1⟩"));
    onCircuit([...circuit, "M"].slice(-16));
    setNote(bit === 0 ? "Colapsó a |0⟩" : "Colapsó a |1⟩");
  }

  function rotate(axis: "Rx" | "Ry" | "Rz") {
    if (theta === null) return;
    const gate = axis === "Rx" ? rotX(theta) : axis === "Ry" ? rotY(theta) : rotZ(theta);
    const label = rot === "ans" ? `${axis}(Ans)` : `${axis}(${rot})`;
    pushGate(label, apply(qubit, gate));
  }

  const amp = (z: C) => formatComplex(z, false, 4);

  return (
    <section className="panel flex flex-col gap-3 p-3 sm:p-4">
      <header className="flex items-baseline justify-between gap-3">
        <div>
          <p className="font-mono text-xs tracking-widest text-phosphor">LAB · 1 QUBIT</p>
          <h2 className="text-lg font-medium text-fg">Esfera de Bloch</h2>
        </div>
        <p className="font-mono text-xs text-muted">
          {formatReal(vec.x, false, 3)} {formatReal(vec.y, false, 3)} {formatReal(vec.z, false, 3)}
        </p>
      </header>

      <BlochSphere x={vec.x} y={vec.y} z={vec.z} />

      <p className="font-mono text-sm leading-relaxed text-fg break-all">
        |ψ⟩ = ({amp(qubit.a)})|0⟩ + ({amp(qubit.b)})|1⟩
      </p>

      <div className="grid gap-2">
        <Prob label="|0⟩" p={p0} tone="phosphor" />
        <Prob label="|1⟩" p={p1} tone="amber" />
      </div>

      <div className="grid grid-cols-6 gap-1.5">
        {PRESETS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setPreset(name)}
            className="h-11 rounded-lg bg-raised font-mono text-xs text-fg hover:brightness-110 active:scale-95"
          >
            {name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {(["H", "X", "Y", "Z", "S", "T", "S†", "T†"] as const).map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => pushGate(name, apply(qubit, GATE[name]))}
            className="h-11 rounded-lg bg-bg font-mono text-sm text-phosphor hover:brightness-110 active:scale-95"
          >
            {name}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(["π/4", "π/2", "π", "ans"] as const).map((id) => {
          const disabled = id === "ans" && !ansOk;
          const on = rot === id;
          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              onClick={() => setRot(id)}
              className={
                "h-10 rounded-full px-3 font-mono text-xs disabled:opacity-40 " +
                (on ? "bg-phosphor text-bg" : "bg-raised text-muted")
              }
            >
              {id === "ans" ? "θ = Ans" : id}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {(["Rx", "Ry", "Rz"] as const).map((axis) => (
          <button
            key={axis}
            type="button"
            disabled={theta === null}
            onClick={() => rotate(axis)}
            className="h-11 rounded-lg bg-amber-dim font-mono text-sm text-amber disabled:opacity-40 hover:brightness-110 active:scale-95"
          >
            {axis}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-1.5">
        <button
          type="button"
          onClick={measure}
          className="h-12 rounded-xl bg-phosphor font-medium text-bg active:scale-95"
        >
          Medir
        </button>
        <button
          type="button"
          onClick={() => {
            onQubit(preset("|0⟩"));
            onCircuit([]);
            setNote(null);
          }}
          className="h-12 rounded-xl bg-raised px-4 text-sm text-fg"
        >
          |0⟩
        </button>
      </div>

      <p className="min-h-5 font-mono text-sm text-amber" aria-live="polite">
        {note ?? (ansOk ? "" : rot === "ans" ? "Ans no es real: elige un ángulo en fracciones de π." : "")}
      </p>

      <div>
        <p className="mb-1.5 font-mono text-xs tracking-widest text-muted">CIRCUITO</p>
        <div className="chip-row flex gap-1.5 overflow-x-auto">
          {circuit.length === 0 ? (
            <span className="text-sm text-muted">Aún no hay puertas.</span>
          ) : (
            circuit.map((step, i) => (
              <span key={`${step}-${i}`} className="shrink-0 rounded-full bg-raised px-2.5 py-1 font-mono text-xs text-phosphor">
                {step}
              </span>
            ))
          )}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-muted">
        Fase global fijada para que α sea real y no negativo. S y T sobre un estado ya colapsado solo cambian esa fase, así que la esfera no se mueve.
      </p>
    </section>
  );
}

function Prob({ label, p, tone }: { label: string; p: number; tone: "phosphor" | "amber" }) {
  const pct = `${(p * 100).toFixed(1)}%`;
  return (
    <div className="grid grid-cols-[2.5rem_1fr_3.2rem] items-center gap-2">
      <span className="font-mono text-xs text-muted">{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-well">
        <span
          className={"block h-full rounded-full " + (tone === "phosphor" ? "bg-phosphor" : "bg-amber")}
          style={{ width: `${Math.max(0, Math.min(1, p)) * 100}%` }}
        />
      </span>
      <span className="text-right font-mono text-xs text-fg">{pct}</span>
    </div>
  );
}
