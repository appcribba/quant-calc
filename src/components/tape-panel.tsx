import { C } from "@/lib/calc/complex";
import { CATALOG, type ConstantInfo } from "@/lib/calc/constants";
import type { AngleMode } from "@/lib/calc/eval";
import { evaluate } from "@/lib/calc/eval";
import { formatComplex, machineComplex, pretty } from "@/lib/calc/format";

export type HistItem = {
  id: string;
  expr: string;
  re: number;
  im: number;
};

const GROUPS: ConstantInfo["group"][] = ["Matemáticas", "Cuántica", "Universo"];

export function TapePanel({
  history,
  sci,
  angle,
  onRestore,
  onInsert,
  onConstant,
  onClear,
}: {
  history: HistItem[];
  sci: boolean;
  angle: AngleMode;
  onRestore: (expr: string) => void;
  onInsert: (expr: string) => void;
  onConstant: (id: string) => void;
  onClear: () => void;
}) {
  return (
    <section className="panel flex flex-col gap-4 p-3 sm:p-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs tracking-widest text-amber">CINTA</p>
          <h2 className="text-lg font-medium">Historial</h2>
        </div>
        <button
          type="button"
          onClick={onClear}
          disabled={history.length === 0}
          className="h-10 rounded-full px-3 text-sm text-muted disabled:opacity-40"
        >
          Vaciar
        </button>
      </header>

      {history.length === 0 ? (
        <p className="text-sm text-muted">Cada igual queda anotado aquí.</p>
      ) : (
        <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto">
          {history.map((item) => {
            const shown = formatComplex(new C(item.re, item.im), sci, 8);
            return (
              <li key={item.id} className="flex items-stretch gap-1">
                <button
                  type="button"
                  onClick={() => onRestore(item.expr)}
                  className="min-w-0 flex-1 rounded-lg px-2 py-2 text-left hover:bg-raised"
                >
                  <span className="block truncate font-mono text-xs text-muted">{pretty(item.expr)}</span>
                  <span className="block truncate font-mono text-sm text-fg">{shown}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onInsert(machineComplex(new C(item.re, item.im)))}
                  className="rounded-lg px-2 font-mono text-xs text-phosphor hover:bg-raised"
                  aria-label={`Insertar ${shown}`}
                >
                  usar
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div>
        <p className="font-mono text-xs tracking-widest text-phosphor">CONSTANTES</p>
        <p className="text-sm text-muted">Toca para insertar el símbolo en la expresión.</p>
      </div>

      <div className="flex max-h-80 flex-col gap-3 overflow-y-auto pr-1">
        {GROUPS.map((group) => (
          <div key={group}>
            <p className="mb-1 text-xs text-muted">{group}</p>
            <ul className="flex flex-col">
              {CATALOG.filter((item) => item.group === group).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onConstant(item.id)}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-raised"
                  >
                    <span className="w-8 shrink-0 font-mono text-phosphor">{item.symbol}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-fg">{item.name}</span>
                      <span className="block truncate font-mono text-xs text-muted">{valueOf(item.id, sci)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-muted">
        % divide entre 100, no es un porcentaje comercial. EXP escribe E (2E3 = 2000); la e suelta es el número de Euler.
        Seno, coseno y tangente usan el modo {angle === "DEG" ? "grados" : angle === "RAD" ? "radianes" : "gonios"}. La rama de logaritmo y potencia es la principal.
      </p>
    </section>
  );
}

function valueOf(id: string, sci: boolean): string {
  try {
    return formatComplex(evaluate(id, { angle: "RAD", ans: new C(0) }), sci, 6);
  } catch {
    return id;
  }
}
