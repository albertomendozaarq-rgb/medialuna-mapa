"""Endereza el mural de los baños desde la foto y limpia lo que lo tapa. Uso: python3 mural.py foto.jpg"""
import sys, cv2, numpy as np
from pathlib import Path
im = cv2.imread(sys.argv[1]); k = im.shape[1] / 2212; im = cv2.convertScaleAbs(im, alpha=1)
# limpieza: cada estorbo se cubre con la pintura vecina, desplazada en horizontal
def parche(x0, y0, x1, y1, dx, dy=0):
    a = [int(q * k) for q in (x0, y0, x1, y1)]; sx, sy = int(dx * k), int(dy * k); src = im[a[1] + sy:a[3] + sy, a[0] + sx:a[2] + sx].copy(); h, w = src.shape[:2]; m = np.full((h, w), 255, np.uint8); im[:] = cv2.seamlessClone(src, im, m, ((a[0] + a[2]) // 2, (a[1] + a[3]) // 2), cv2.NORMAL_CLONE)
def soga(pts, g=17):
    m = np.zeros(im.shape[:2], np.uint8); p = np.array([[x * k, y * k] for x, y in pts], np.int32); cv2.polylines(m, [p], False, 255, int(g * k)); im[:] = cv2.inpaint(im, m, 5, cv2.INPAINT_TELEA)
soga([(980, 1165), (1040, 1200), (1120, 1222), (1235, 1236), (1330, 1230), (1420, 1205), (1495, 1178)]); soga([(980, 1228), (1050, 1268), (1130, 1292), (1235, 1306), (1330, 1302), (1420, 1275), (1495, 1240)])
soga([(1560, 1185), (1620, 1212), (1700, 1232), (1760, 1236)]); soga([(1560, 1250), (1620, 1280), (1700, 1304), (1760, 1310)]); soga([(1000, 1180), (1028, 1290)], 14); soga([(900, 1160), (880, 1280), (912, 1272)], 16); soga([(1452, 1240), (1480, 1215)], 16); soga([(1575, 1190), (1600, 1290)], 14)
parche(1226, 1092, 1298, 1190, 166); parche(1226, 1180, 1298, 1336, 420); parche(905, 1130, 986, 1320, -52); parche(1486, 1150, 1570, 1320, 92)
W, H, R = 1024, 592, 300                                                # muro 3.8 × 2.2 m y tímpano de 1.1 m, a 269 px/m
q = np.float32([(850, 1312), (1744, 1312), (857, 650), (1745, 694)]) * k; d = np.float32([(0, R + H), (W, R + H), (0, R), (W, R)]); T = cv2.getPerspectiveTransform(q, d); print('cúspide', cv2.perspectiveTransform(np.float32([[[1345 * k, 430 * k]]]), T))
o = cv2.warpPerspective(im, T, (W, R + H), flags=cv2.INTER_AREA).astype(np.float32) / 255
o = np.clip(o * 1.12, 0, 1) ** .92; cv2.imwrite(str(Path(__file__).parent / 'fuentes/mural-banos.jpg'), (o * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
a = cv2.imread(sys.argv[1])
for n, (x0, y0, x1, y1) in {'damas': (643, 814, 684, 926), 'familiar': (386, 830, 414, 926)}.items():
    c = a[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)]; c = cv2.resize(c, (128, 200), interpolation=cv2.INTER_CUBIC); cv2.imwrite(str(Path(__file__).parent / f'fuentes/cuadro-{n}.jpg'), cv2.convertScaleAbs(c, alpha=1.5), [cv2.IMWRITE_JPEG_QUALITY, 88])
