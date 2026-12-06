/** Fields shared by every operation. */
interface Common {
  symbols: string[];
  /** Symbols declared positive (radii, heights), as in the SymPy oracle. */
  positive?: string[];
}

/** Operations of the CAS API (docs/03 «API CAS»), with their JSON arguments. */
export interface CasOps {
  echo: { expr: string } & Common;
  simplify: { expr: string } & Common;
  equal: { a: string; b: string } & Common;
  diff: { expr: string; var: string; order?: number } & Common;
  jacobian: { exprs: string[]; vars: string[] } & Common;
  /** `bounds`: [var, lo, hi] innermost first; [var] alone = indefinite. */
  integrate: { expr: string; bounds: string[][] } & Common;
  series: { expr: string; var: string; point?: string; order?: number } & Common;
  solve: { eqs: string[]; vars: string[] } & Common;
  matrixExp: { matrix: string[][]; t?: string } & Common;
}
export type CasOp = keyof CasOps;

export interface CasExpr {
  str: string;
  latex: string;
}
export interface CasResults {
  echo: CasExpr;
  simplify: CasExpr;
  equal: { equal: boolean; difference: string };
  diff: CasExpr;
  jacobian: { matrix: string[][]; latex: string; rank: number; det?: CasExpr };
  integrate: CasExpr;
  series: CasExpr;
  solve: { solutions: Record<string, string>[] };
  matrixExp: { matrix: string[][]; latex: string; eigenvalues: Record<string, number> };
}

export interface CasRequest {
  seq: number;
  op: CasOp | 'init';
  args?: unknown;
}
/** Worker replies: `result` is the parsed `{ok, result|error}` payload of the Python side. */
export interface CasReply {
  seq: number;
  ok: boolean;
  result?: unknown;
  error?: string;
  ms: number;
}
