/** SI values. ℏ is exactly h/2π so the identity chip matches the constant. */
export const H = 6.62607015e-34;
export const HBAR = H / (2 * Math.PI);
export const QE = 1.602176634e-19;
export const C_LIGHT = 299792458;
export const KB = 1.380649e-23;
export const NA = 6.02214076e23;
export const G = 6.6743e-11;
export const EPS0 = 8.8541878128e-12;
export const MU0 = 1.25663706212e-6;
export const ME = 9.1093837015e-31;
export const MP = 1.67262192369e-27;
export const ALPHA = 7.2973525693e-3;
export const RGAS = 8.314462618;
export const SIGMA = 5.670374419e-8;
export const U_AMU = 1.6605390666e-27;
export const PHI = (1 + Math.sqrt(5)) / 2;

export type ConstantInfo = {
  id: string;
  symbol: string;
  name: string;
  group: "Matemáticas" | "Cuántica" | "Universo";
};

export const CATALOG: ConstantInfo[] = [
  { id: "pi", symbol: "π", name: "Pi", group: "Matemáticas" },
  { id: "e", symbol: "e", name: "Número de Euler", group: "Matemáticas" },
  { id: "phi", symbol: "φ", name: "Proporción áurea", group: "Matemáticas" },
  { id: "tau", symbol: "τ", name: "Tau · 2π", group: "Matemáticas" },
  { id: "i", symbol: "i", name: "Unidad imaginaria", group: "Matemáticas" },
  { id: "h", symbol: "h", name: "Constante de Planck", group: "Cuántica" },
  { id: "hbar", symbol: "ℏ", name: "Planck reducido", group: "Cuántica" },
  { id: "alpha", symbol: "α", name: "Estructura fina", group: "Cuántica" },
  { id: "qe", symbol: "qₑ", name: "Carga elemental", group: "Cuántica" },
  { id: "me", symbol: "mₑ", name: "Masa del electrón", group: "Cuántica" },
  { id: "mp", symbol: "mₚ", name: "Masa del protón", group: "Cuántica" },
  { id: "c", symbol: "c", name: "Velocidad de la luz", group: "Universo" },
  { id: "G", symbol: "G", name: "Constante de gravitación", group: "Universo" },
  { id: "kB", symbol: "kᵦ", name: "Constante de Boltzmann", group: "Universo" },
  { id: "NA", symbol: "Nₐ", name: "Número de Avogadro", group: "Universo" },
  { id: "eps0", symbol: "ε₀", name: "Permitividad del vacío", group: "Universo" },
  { id: "mu0", symbol: "μ₀", name: "Permeabilidad del vacío", group: "Universo" },
  { id: "sigma", symbol: "σ", name: "Stefan–Boltzmann", group: "Universo" },
  { id: "Rgas", symbol: "R", name: "Constante de los gases", group: "Universo" },
  { id: "u", symbol: "u", name: "Unidad de masa atómica", group: "Universo" },
];

export const EXPERIMENTS: { id: string; label: string; expr: string; note: string }[] = [
  { id: "phase", label: "e^(iπ/4)", expr: "e^(i*pi/4)", note: "Fase de un octavo de vuelta" },
  { id: "euler", label: "Euler", expr: "e^(i*pi)+1", note: "e^(iπ) + 1 = 0" },
  { id: "alpha", label: "α", expr: "qe^2/(4*pi*eps0*hbar*c)", note: "α = qₑ² / (4πε₀ℏc)" },
  { id: "compton", label: "Compton", expr: "h/(me*c)", note: "Longitud de Compton del electrón" },
  { id: "photon", label: "Fotón 550", expr: "h*c/(550E-9)", note: "Energía de un fotón verde, en julios" },
  { id: "hbar", label: "ℏ", expr: "h/(2*pi)", note: "ℏ = h / 2π" },
];
