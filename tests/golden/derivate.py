"""Oracolo SymPy per core/expr: valori di f e del gradiente in punti dati.
Uso: python3 tests/golden/derivate.py <output.json>   (richiede sympy; l'output va passato esplicitamente)
Le espressioni sono scritte nella sintassi dell'app (^ per le potenze); qui sono tradotte per SymPy.
Si evitano punti dove f non è reale/differenziabile. Per le radici dispari con base negativa
(x^(1/3) in x<0) SymPy darebbe il valore complesso principale: quei casi sono verificati a mano nei test TS.
"""
import json, re, sys
from sympy import symbols, sympify, diff, N, Symbol

CASI = [
    # (espressione, variabili, punti)
    ("x^2*y+3*y", ["x", "y"], [{"x": 1.5, "y": -2.0}, {"x": -0.7, "y": 0.3}]),
    ("sin(x)*cos(y)", ["x", "y"], [{"x": 0.4, "y": 1.1}, {"x": -2.0, "y": 0.5}]),
    ("exp(x*y)", ["x", "y"], [{"x": 0.5, "y": 0.8}, {"x": -1.0, "y": 1.2}]),
    ("ln(x^2+y^2+1)", ["x", "y"], [{"x": 1.0, "y": 2.0}, {"x": -0.3, "y": 0.9}]),
    ("sqrt(x^2+y^2)", ["x", "y"], [{"x": 3.0, "y": 4.0}, {"x": -1.0, "y": 2.0}]),
    ("x/(1+y^2)", ["x", "y"], [{"x": 2.0, "y": 1.0}, {"x": -1.5, "y": 0.4}]),
    ("x^y", ["x", "y"], [{"x": 2.0, "y": 3.0}, {"x": 1.7, "y": -0.5}]),
    ("2^x*y", ["x", "y"], [{"x": 1.3, "y": 2.0}]),
    ("atan(x/y)", ["x", "y"], [{"x": 1.0, "y": 2.0}, {"x": -0.5, "y": 0.7}]),
    ("atan2(y,x)", ["x", "y"], [{"x": 1.0, "y": 2.0}, {"x": -2.0, "y": 1.0}]),
    ("tan(x)+cot(y)", ["x", "y"], [{"x": 0.3, "y": 0.9}]),
    ("sec(x)+csc(y)", ["x", "y"], [{"x": 0.3, "y": 0.9}]),
    ("sinh(x)*cosh(y)+tanh(x*y)", ["x", "y"], [{"x": 0.3, "y": -0.9}]),
    ("asin(x)+acos(y)", ["x", "y"], [{"x": 0.3, "y": -0.4}]),
    ("abs(x)*y", ["x", "y"], [{"x": -2.0, "y": 3.0}, {"x": 1.5, "y": 3.0}]),
    ("cbrt(x)+x^3", ["x"], [{"x": 8.0}, {"x": 2.5}]),
    ("x^2+y^2+z^2-1", ["x", "y", "z"], [{"x": 0.3, "y": -0.4, "z": 0.5}]),
    ("x*y*z+sin(x*z)", ["x", "y", "z"], [{"x": 0.3, "y": -0.4, "z": 0.5}]),
    ("(x^2+y^2)^(3/2)", ["x", "y"], [{"x": 1.0, "y": 2.0}]),
    ("1/(x^2+1)", ["x"], [{"x": 0.7}, {"x": -2.0}]),
    ("-x^2+3*x", ["x"], [{"x": 1.2}]),
    ("exp(-x^2-y^2)", ["x", "y"], [{"x": 0.5, "y": -0.5}]),
    ("sqrt(x)*ln(x)", ["x"], [{"x": 2.5}]),
    ("x^3*y^2-y*x", ["x", "y"], [{"x": 1.5, "y": 0.5}]),
    ("(2-x)^2*(x+1)", ["x"], [{"x": 0.3}]),
    ("min(x,y)+max(x,y)", ["x", "y"], [{"x": 1.0, "y": 2.0}]),
]

def to_sympy(s):
    s = re.sub(r"cbrt\(([^()]*)\)", r"real_root(\1, 3)", s)  # real_root senza indice restituirebbe l'argomento
    return sympify(s.replace("^", "**").replace("abs(", "Abs(")
                    .replace("arcsin", "asin").replace("sec(", "sec(").replace("min(", "Min(").replace("max(", "Max("),
                   locals={**{v: Symbol(v, real=True) for v in "xyz"},
                           "ln": __import__("sympy").log, "atan2": __import__("sympy").atan2})

out = []
for expr, vs, pts in CASI:
    f = to_sympy(expr)
    syms = [Symbol(v, real=True) for v in vs]
    grad = [diff(f, s) for s in syms]
    for p in pts:
        sub = {Symbol(k, real=True): v for k, v in p.items()}
        out.append({
            "expr": expr, "vars": vs, "point": p,
            "value": float(N(f.subs(sub), 20)),
            "grad": [float(N(g.subs(sub), 20)) for g in grad],
        })
if len(sys.argv) < 2:
    sys.exit("uso: derivate.py <output.json>")
json.dump(out, open(sys.argv[1], "w"), indent=1)
print(f"{len(out)} punti generati")
