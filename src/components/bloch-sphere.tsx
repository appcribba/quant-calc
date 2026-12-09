type Pt = { x: number; y: number; d: number };

function project(px: number, py: number, pz: number): Pt {
  const ay = 0.72;
  const ax = 0.46;
  const cY = Math.cos(ay);
  const sY = Math.sin(ay);
  const x1 = cY * px + sY * py;
  const y1 = -sY * px + cY * py;
  const cX = Math.cos(ax);
  const sX = Math.sin(ax);
  const y2 = cX * y1 - sX * pz;
  const z2 = sX * y1 + cX * pz;
  return { x: x1, y: -z2, d: y2 };
}

function arc(points: { X: number; Y: number; d: number }[], front: boolean): string {
  let d = "";
  let pen = false;
  for (const p of points) {
    const on = front ? p.d >= -0.015 : p.d < -0.015;
    if (!on) {
      pen = false;
      continue;
    }
    d += `${pen ? "L" : "M"}${p.X.toFixed(2)},${p.Y.toFixed(2)}`;
    pen = true;
  }
  return d;
}

function sampleLat(theta: number): Pt[] {
  const z = Math.cos(theta);
  const r = Math.sin(theta);
  const pts: Pt[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = (i / 80) * Math.PI * 2;
    pts.push(project(r * Math.cos(t), r * Math.sin(t), z));
  }
  return pts;
}

function sampleLon(phi: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = (i / 80) * Math.PI * 2;
    pts.push(project(Math.sin(t) * Math.cos(phi), Math.sin(t) * Math.sin(phi), Math.cos(t)));
  }
  return pts;
}

export function BlochSphere({ x, y, z }: { x: number; y: number; z: number }) {
  const cx = 120;
  const cy = 118;
  const R = 78;
  const map = (p: Pt) => ({ X: cx + p.x * R, Y: cy + p.y * R, d: p.d });
  const lats = [Math.PI / 6, Math.PI / 3, Math.PI / 2, (2 * Math.PI) / 3, (5 * Math.PI) / 6].map(sampleLat);
  const lons = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map(sampleLon);

  const tip = map(project(x, y, z));
  const foot = map(project(x, y, 0));
  const origin = map(project(0, 0, 0));
  const north = map(project(0, 0, 1.18));
  const south = map(project(0, 0, -1.22));

  const wires = [...lats, ...lons];

  return (
    <svg viewBox="0 0 240 230" className="mx-auto h-56 w-full max-w-64 text-phosphor" role="img" aria-label="Esfera de Bloch">
      <circle cx={cx} cy={cy} r={R} fill="none" stroke="currentColor" strokeOpacity={0.85} strokeWidth={1.25} />
      {wires.map((pts, i) => {
        const screen = pts.map(map);
        const equator = i === 2;
        return (
          <g key={i}>
            <path d={arc(screen, false)} fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth={1} />
            <path
              d={arc(screen, true)}
              fill="none"
              stroke="currentColor"
              strokeOpacity={equator ? 0.9 : 0.55}
              strokeWidth={equator ? 1.35 : 1}
            />
          </g>
        );
      })}
      <line
        x1={tip.X}
        y1={tip.Y}
        x2={foot.X}
        y2={foot.Y}
        stroke="currentColor"
        strokeOpacity={0.35}
        strokeDasharray="2 3"
      />
      <g className="text-amber">
        <line x1={origin.X} y1={origin.Y} x2={tip.X} y2={tip.Y} stroke="currentColor" strokeWidth={1.75} />
        <circle cx={tip.X} cy={tip.Y} r={4.5} fill="currentColor" />
        <circle cx={tip.X} cy={tip.Y} r={8} fill="currentColor" opacity={0.2} />
      </g>
      <text x={north.X} y={north.Y} textAnchor="middle" fill="var(--color-muted)" fontSize="11" fontFamily="IBM Plex Mono, ui-monospace, monospace">
        |0⟩
      </text>
      <text x={south.X} y={south.Y} textAnchor="middle" fill="var(--color-muted)" fontSize="11" fontFamily="IBM Plex Mono, ui-monospace, monospace">
        |1⟩
      </text>
    </svg>
  );
}
