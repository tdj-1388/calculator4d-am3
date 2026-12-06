"""Oracolo SymPy per i casi d'oro di docs/06-casi-test.md.
Uso: python3 tests/golden/casi_verificati.py [output.json]   (richiede sympy)
Ogni chk(nome, ottenuto, atteso) confronta simbolicamente; exit code 1 se un caso fallisce.
"""
from sympy import *
x,y,z,t,th,r,a,s=symbols('x y z t theta r a s',real=True); R,h=symbols('R h',positive=True)
out=[]
def chk(name,got,exp):
    d=simplify(got-exp); ok=(d.is_zero_matrix if hasattr(d,'is_zero_matrix') else d==0)
    out.append((name,ok,got)); print(('OK ' if ok else 'XX ')+name, '->', got)

# T1 24/01/2025 Es1 area
rho=3-2*sin(2*th)
chk('T1 area curva polare', integrate(rho**2,(th,0,pi))/2, 11*pi/2)
g=Matrix([rho*cos(th),rho*sin(th)]); gp=g.diff(th)
P=g.subs(th,pi/2); v=gp.subs(th,pi/2)
chk('T1 tangente: punto', P, Matrix([0,3])); chk('T1 tangente: direzione',v,Matrix([-3,4]))
# extremes of x-y on A: boundary curve values
F=(g[0]-g[1]); crit=[pi*3/4]
vals=[F.subs(th,c) for c in crit]+[3,-3]
chk('T1 min x-y', Min(*vals), -5*sqrt(2)); chk('T1 max x-y', Max(*vals), 3)
# numeric brute force check on A (polar region 0<=rho'<=rho(th))
import math, random
best=(1e9,-1e9)
for i in range(400):
  for j in range(41):
    T=math.pi*i/399; RR=(3-2*math.sin(2*T))*j/40
    val=RR*math.cos(T)-RR*math.sin(T); best=(min(best[0],val),max(best[1],val))
print('   brute force min/max', best, -5*math.sqrt(2))

# T2 24/01/2025 Es2 volume E: x^2+y^2<=z<=1-x^2, x,y>=0
V=integrate(integrate(1-2*x**2-y**2,(y,0,sqrt(1-2*x**2))),(x,0,sqrt(2)/2))
chk('T2 volume E', simplify(V), sqrt(2)*pi/16)
chk('T2 div F=(y,-x,0)', diff(y,x)+diff(-x,y), 0)
# area of C (plane xz between z=x^2 and 1-x^2) = sqrt2/3 per soluzioni "= √2/3"
chk('T2 area C', integrate(1-2*x**2,(x,0,sqrt(2)/2)), sqrt(2)/3)

# T3 22/01/2024 Es1 g=sqrt(x^2+y^2)-2x-y ; f=3x+y on K
gg=sqrt(x**2+y**2)-2*x-y
chk('T3 P in Gamma', gg.subs({x:0,y:-1}), 2)
chk('T3 grad g(P)', Matrix([gg.diff(x),gg.diff(y)]).subs({x:0,y:-1}), Matrix([-2,-2]))
for nm,pt in [('A',(-Rational(2,3),0)),('Q',(-Rational(4,5),Rational(3,5)))]:
    chk('T3 '+nm+' in Gamma', gg.subs({x:pt[0],y:pt[1]}),2)
chk('T3 f(A)', (3*x+y).subs({x:-Rational(2,3),y:0}), -2)
chk('T3 f(P)', (3*x+y).subs({x:0,y:-1}), -1)
chk('T3 f(Q)', (3*x+y).subs({x:-Rational(4,5),y:Rational(3,5)}), -Rational(9,5))

# T4 07/02/2025 g=log(x^2+y^2)-2x+y
g4=log(x**2+y**2)-2*x+y
chk('T4 g(P)=-2', simplify(g4.subs({x:Rational(3,5),y:-Rational(4,5)})), -2)
chk('T4 grad g(P)', simplify(Matrix([g4.diff(x),g4.diff(y)]).subs({x:Rational(3,5),y:-Rational(4,5)})), Matrix([-Rational(4,5),-Rational(3,5)]))
# Q(1,0): implicit y(x), y'(1), y''(1)
yx=Function('Y')(x)
G=g4.subs(y,yx); d1=G.diff(x); d2=d1.diff(x)
Y1=solve(d1.subs(yx,0).subs(x,1).subs(Derivative(yx,x),symbols('p')),symbols('p'))
p,q=symbols('p q')
e1=d1.subs(Derivative(yx,(x,2)),q).subs(Derivative(yx,x),p).subs(yx,0).subs(x,1)
p1=solve(e1,p)[0]
e2=d2.subs(Derivative(yx,(x,2)),q).subs(Derivative(yx,x),p).subs(yx,0).subs(x,1).subs(p,p1)
q1=solve(e2,q)[0]
chk("T4 Q y'(1)",p1,0); chk("T4 Q y''(1)",q1,2)

# T5 20/08/2025 g=y e^{x+2y}+2x, P(2,-1): y'(2)=1, y''(2)=-3
g5=y*exp(x+2*y)+2*x
chk('T5 g(P)=3', g5.subs({x:2,y:-1}),3)
G=g5.subs(y,yx); d1=G.diff(x); d2=d1.diff(x)
sub=lambda e: e.subs(Derivative(yx,(x,2)),q).subs(Derivative(yx,x),p).subs(yx,-1).subs(x,2)
p1=solve(sub(d1),p)[0]; q1=solve(sub(d2).subs(p,p1),q)[0]
chk("T5 y'(2)",p1,1); chk("T5 y''(2)",q1,-3)

# T6 19/06/2025 tangent plane at P(0,1,2) of 3xyz-x^3+3y^2=3
g6=3*x*y*z-x**3+3*y**2
chk('T6 g(P)=3', g6.subs({x:0,y:1,z:2}),3)
chk('T6 grad g(P)', Matrix([g6.diff(v) for v in (x,y,z)]).subs({x:0,y:1,z:2}), Matrix([6,6,0]))

# T7 aree/volumi notevoli
u,w=symbols('u w',real=True)
sph=Matrix([R*cos(u)*sin(w),R*sin(u)*sin(w),R*cos(w)])
n=sph.diff(u).cross(sph.diff(w)); dA=simplify(sqrt(simplify(n.dot(n))))
chk('T7 area sfera', integrate(integrate(R**2*sin(w),(w,0,pi)),(u,0,2*pi)), 4*pi*R**2)
J=Matrix([r*cos(u)*sin(w),r*sin(u)*sin(w),r*cos(w)]).jacobian([r,u,w])
chk('T7 det J sferiche (convenzione corso)', simplify(J.det()), -r**2*sin(w))
chk('T7 volume palla', integrate(r**2*sin(w),(r,0,R),(w,0,pi),(u,0,2*pi)), Rational(4,3)*pi*R**3)
tor=Matrix([(R+h*cos(w))*cos(u),(R+h*cos(w))*sin(u),h*sin(w)]); nt=tor.diff(u).cross(tor.diff(w))
chk('T7 elemento area toro', simplify(nt.dot(nt)), (h*(R+h*cos(w)))**2)
chk('T7 area toro (= Guldino 4pi^2 R h)', integrate(h*(R+h*cos(w)),(w,0,2*pi),(u,0,2*pi)), 4*pi**2*R*h)
chk('T7 area laterale cono', integrate(integrate(r*sqrt(1+h**2/R**2),(r,0,R)),(u,0,2*pi)).simplify(), pi*R*sqrt(R**2+h**2))
chk('T7 integrale gaussiano', integrate(exp(-x**2),(x,-oo,oo)), sqrt(pi))
chk('T7 area cardioide rho=a(1+cos)', integrate(a**2*(1+cos(u))**2,(u,0,2*pi))/2, Rational(3,2)*pi*a**2)

# T8 EDO lineari
A=Matrix([[0,-5],[1,4]]); chk('T8 autovalori', Matrix(sorted(A.eigenvals().keys(),key=lambda e: im(e))), Matrix([2-I,2+I]))
B=Matrix([[0,4],[1,0]]); sol=(B*t).exp()*Matrix([2,-1])
chk('T8 soluzione (4y,x) dato (2,-1)', simplify(sol), Matrix([2*exp(-2*t),-exp(-2*t)]))
chk('T8 soluzione verifica ODE', simplify(sol.diff(t)-B*sol), Matrix([0,0]))
chk('T8 det e^{tA}=e^{t tr A}', simplify((A*t).exp().det()), exp(4*t))

# T9 Lotka-Volterra integrale primo: x'=x(a-by), y'=y(-c+dx)
A_,B_,C_,D_=symbols('alpha beta gamma delta',positive=True)
X,Yv=symbols('X Y',positive=True)
H=D_*X-C_*log(X)+B_*Yv-A_*log(Yv)
chk('T9 LV dH/dt=0', simplify(H.diff(X)*X*(A_-B_*Yv)+H.diff(Yv)*Yv*(-C_+D_*X)),0)

# T10 Dini: Taylor implicita x^2+y^2=1 vicino (0,1): y=1-x^2/2-x^4/8
yi=sqrt(1-x**2); chk('T10 Taylor implicita cerchio ord 4', series(yi,x,0,5).removeO(), 1-x**2/2-x**4/8)

print(sum(o[1] for o in out),'/',len(out),'OK')
import json,sys
json.dump([{'caso':n,'ok':bool(o),'valore':str(v)} for n,o,v in out], open(sys.argv[1] if len(sys.argv)>1 else 'casi_attesi.json','w'), indent=1, ensure_ascii=False)
if not all(o for _,o,_ in out): sys.exit(1)
