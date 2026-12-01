"""Endireita uma foto de massa tirada em ângulo (3/4) para vista de cima.
Meça na foto a elipse externa (CO) e a do miolo plano (CI) e ajuste abaixo.
uso: python3 scripts/unwarp_dough.py foto.webp public/assets/pizza/dough-tradicional.webp
"""
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = np.array(Image.open(src).convert('RGBA')).astype(np.float32)
H, W = im.shape[:2]
# elipses medidas na foto (centro x, centro y, semi-eixo x, semi-eixo y)
CO = (768.5, 516.5, 750.5, 452.5)   # contorno externo
CI = (780.0, 487.5, 585.0, 302.5)   # miolo plano (onde começa a parede da borda)
RHO_I = 0.78                         # raio do miolo no resultado (fração do raio externo)
N = 1024
v, u = np.mgrid[0:N, 0:N].astype(np.float32)
x = (u + 0.5) / N * 2 - 1; y = (v + 0.5) / N * 2 - 1
rho = np.sqrt(x * x + y * y); th = np.arctan2(y, x)
c, s = np.cos(th), np.sin(th)
pi_x = CI[0] + CI[2] * c; pi_y = CI[1] + CI[3] * s
po_x = CO[0] + CO[2] * c; po_y = CO[1] + CO[3] * s
inner = rho < RHO_I
k = np.where(inner, rho / RHO_I, 0)
t = np.clip((rho - RHO_I) / (1 - RHO_I), 0, 1.0)
sx = np.where(inner, CI[0] + k * CI[2] * c, pi_x + (po_x - pi_x) * t)
sy = np.where(inner, CI[1] + k * CI[3] * s, pi_y + (po_y - pi_y) * t)
# amostragem bilinear
x0 = np.clip(np.floor(sx).astype(int), 0, W - 2); y0 = np.clip(np.floor(sy).astype(int), 0, H - 2)
fx = np.clip(sx - x0, 0, 1)[..., None]; fy = np.clip(sy - y0, 0, 1)[..., None]
p = im[y0, x0] * (1 - fx) * (1 - fy) + im[y0, x0 + 1] * fx * (1 - fy) + im[y0 + 1, x0] * (1 - fx) * fy + im[y0 + 1, x0 + 1] * fx * fy
edge = np.clip((1.0 - rho) / 0.012, 0, 1)
p[..., 3] *= edge
p[rho >= 1.0] = 0
Image.fromarray(p.clip(0, 255).astype(np.uint8), 'RGBA').save(out, 'WEBP', quality=88, method=6)
print('ok')
