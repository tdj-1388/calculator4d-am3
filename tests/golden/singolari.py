"""Oracolo SymPy per i punti singolari di curve di livello F(x,y)=c (ricerca di F-c = F_x = F_y = 0).
Uso: python3 tests/golden/singolari.py <output.json>   (richiede sympy; l'output va passato esplicitamente)
Espressioni nella sintassi dell'app (^ per le potenze).
"""
import json, sys
from sympy import Symbol, sympify, diff, solve, nsimplify, im

x, y = Symbol("x", real=True), Symbol("y", real=True)

CURVE = [
    # (nome, F, livello)
    ("lemniscata (x^2+y^2)^2=x^2-y^2", "(x^2+y^2)^2-(x^2-y^2)", 0),
    ("curva a 8 di Gerono x^2(1-x^2)=y^2 (lez. 08/10, r=1)", "x^2*(1-x^2)-y^2", 0),
    ("cuspide y^2=x^3", "y^2-x^3", 0),
    ("punto isolato x^2+y^2=0", "x^2+y^2", 0),
    ("incrocio x^2-y^2=0", "x^2-y^2", 0),
    ("folium di Descartes x^3+y^3=3xy", "x^3+y^3-3*x*y", 0),
    ("cubica nodale y^2=x^2(x+1)", "y^2-x^2*(x+1)", 0),
    ("cardioide cartesiana (x^2+y^2-x)^2=x^2+y^2", "(x^2+y^2-x)^2-(x^2+y^2)", 0),
    ("lemniscata traslata in (1,-1/2)", "((x-1)^2+(y+1/2)^2)^2-((x-1)^2-(y+1/2)^2)", 0),
    ("due singolarità x^2(x-1)^2=y^2", "x^2*(x-1)^2-y^2", 0),
    ("cerchio x^2+y^2=1", "x^2+y^2", 1),
    ("iperbole x^2-y^2=1", "x^2-y^2", 1),
    ("livello critico del punto sella x^2-y^2=0", "x^2-y^2", 0),
    ("ellisse x^2+4y^2=4", "x^2+4*y^2", 4),
    ("livello regolare di x^2-y^2 (c=2)", "x^2-y^2", 2),
]

out = []
for nome, expr, c in CURVE:
    F = sympify(expr.replace("^", "**"), locals={"x": x, "y": y})
    sol = solve([F - c, diff(F, x), diff(F, y)], [x, y], dict=True)
    pts = []
    for s in sol:
        px, py = s.get(x), s.get(y)
        if px is None or py is None:
            continue
        if im(px) != 0 or im(py) != 0:
            continue
        pts.append([float(px), float(py)])
    pts.sort()
    out.append({"nome": nome, "expr": expr, "level": c, "singolari": pts})
if len(sys.argv) < 2:
    sys.exit("uso: singolari.py <output.json>")
json.dump(out, open(sys.argv[1], "w"), indent=1, ensure_ascii=False)
print(f"{len(out)} curve")
