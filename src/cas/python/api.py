"""CAS API of calcolatrice-an3 (runs inside Pyodide, SymPy).

Every operation takes and returns plain JSON. Expressions arrive as SymPy text produced by the
TypeScript printer (`core/expr/sympy.ts`); they are evaluated with a whitelist namespace and no
builtins. Results carry `str` (re-parsable by `fromSympyStr`) and `latex`.
"""
import json
import sympy as sp
from sympy import (Integer, Rational, Float, pi, E, oo, sin, cos, tan, cot, sec, csc, sinh, cosh,
                   tanh, asin, acos, atan, exp, log, sqrt, Abs, Min, Max, sign, atan2,
                   Eq, Le, Lt, Ge, Gt, Matrix, Symbol)

_NAMES = dict(Integer=Integer, Rational=Rational, Float=Float, pi=pi, E=E, oo=oo, sin=sin, cos=cos,
              tan=tan, cot=cot, sec=sec, csc=csc, sinh=sinh, cosh=cosh, tanh=tanh, asin=asin,
              acos=acos, atan=atan, exp=exp, log=log, sqrt=sqrt, Abs=Abs, Min=Min, Max=Max,
              sign=sign, atan2=atan2, Eq=Eq, Le=Le, Lt=Lt, Ge=Ge, Gt=Gt,
              Matrix=Matrix)


def _env(a):
    # user symbols override SymPy names (beta, gamma, E ...): they are always plain Symbols;
    # `positive` lists the ones declared positive (radii, heights), as in the SymPy oracle
    pos = set(a.get("positive", []))
    return {s: (Symbol(s, positive=True) if s in pos else Symbol(s)) for s in a["symbols"]}


def _sym(a, name):
    return _env(a).get(name) or Symbol(name)


def _parse(text, a):
    return eval(text, {"__builtins__": {}}, {**_NAMES, **_env(a)})


def _out(e):
    return {"str": str(e), "latex": sp.latex(e, ln_notation=True)}


def _bounds(items, a):
    out = []
    for it in items:
        v = _sym(a, it[0])
        if len(it) == 3:
            out.append((v, _parse(it[1], a), _parse(it[2], a)))
        else:
            out.append((v,))
    return out


def op_echo(a):
    return _out(_parse(a["expr"], a))


def op_simplify(a):
    return _out(sp.simplify(_parse(a["expr"], a)))


def op_equal(a):
    """Exact equality test of two expressions (simplify(a-b) == 0), used to verify results."""
    d = sp.simplify(_parse(a["a"], a) - _parse(a["b"], a))
    return {"equal": bool(d == 0), "difference": str(d)}


def op_diff(a):
    return _out(sp.diff(_parse(a["expr"], a), _sym(a, a["var"]), a.get("order", 1)))


def op_jacobian(a):
    F = Matrix([_parse(e, a) for e in a["exprs"]])
    J = F.jacobian([_sym(a, v) for v in a["vars"]])
    J = J.applyfunc(sp.simplify)
    out = {"matrix": [[str(x) for x in J.row(i)] for i in range(J.rows)],
           "latex": sp.latex(J), "rank": int(J.rank())}
    if J.rows == J.cols:
        d = sp.simplify(J.det())
        out["det"] = _out(d)
    return out


def op_integrate(a):
    """Iterated integral: `bounds` lists [var, lo, hi] innermost first (SymPy order); a bound-less
    entry [var] gives an indefinite integral."""
    r = sp.integrate(_parse(a["expr"], a), *_bounds(a["bounds"], a))
    if r.has(sp.Integral):
        raise ValueError("Integrale non risolto in forma chiusa")
    return _out(sp.simplify(r))


def op_series(a):
    r = sp.series(_parse(a["expr"], a), _sym(a, a["var"]), _parse(a.get("point", "Integer(0)"), a),
                  a.get("order", 6)).removeO()
    return _out(r)


def op_solve(a):
    vs = [_sym(a, v) for v in a["vars"]]
    sol = sp.solve([_parse(e, a) for e in a["eqs"]], vs, dict=True)
    return {"solutions": [{str(k): str(v) for k, v in d.items()} for d in sol]}


def op_matrixExp(a):
    A = Matrix([[_parse(x, a) for x in row] for row in a["matrix"]])
    t = _sym(a, a.get("t", "t"))
    M = sp.simplify((A * t).exp())
    return {"matrix": [[str(x) for x in M.row(i)] for i in range(M.rows)], "latex": sp.latex(M),
            "eigenvalues": {str(k): int(v) for k, v in A.eigenvals().items()}}


_OPS = {k[3:]: v for k, v in list(globals().items()) if k.startswith("op_")}


def call(request_json):
    """Entry point: JSON in, JSON out. Never raises."""
    try:
        req = json.loads(request_json)
        fn = _OPS.get(req["op"])
        if fn is None:
            return json.dumps({"ok": False, "error": "Operazione sconosciuta: " + str(req["op"])})
        return json.dumps({"ok": True, "result": fn(req["args"])})
    except Exception as e:  # noqa: BLE001 - reported to the caller
        return json.dumps({"ok": False, "error": type(e).__name__ + ": " + str(e)})
