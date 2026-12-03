// TO.DO Landscape Engine · Navegación tipo mapa / juego de parques
// ------------------------------------------------------------------------
// Gestos:
//   Táctil:  1 dedo desplaza · pellizco acerca/aleja · 2 dedos giran e inclinan
//   Ratón:   arrastrar desplaza · botón derecho (o Mayús/⌘ + arrastrar) gira
//            e inclina · rueda o pellizco del trackpad acerca hacia el cursor
//   Teclado: flechas o WASD desplazan · Mayús + flechas giran e inclinan ·
//            + / − (o RePág / AvPág) acercan y alejan
//
// Comportamiento:
//  · El punto de giro sigue la altura real del terreno (INEGI).
//  · Al acercarse, la vista se inclina poco a poco hacia el horizonte (como
//    en Google Earth): acercar también es «bajar» la cámara. Si el usuario
//    inclina a mano, se respeta su inclinación.
//  · No hay un tope en el que la rueda o el pellizco dejen de responder: al
//    llegar a la distancia mínima, o si el relieve se interpone, seguir
//    acercando AVANZA sobre el terreno en la dirección de la vista.
import * as T from 'three';

export const NAV_HINT = '1 dedo mueve · pellizca para acercar · 2 dedos giran e inclinan · doble toque acerca';
export const NAV_HINT_MOUSE = 'Arrastra o usa las flechas para mover · rueda para acercar · botón derecho o Mayús + arrastrar para girar';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const NAV_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract', 'PageUp', 'PageDown'];

export class GroundNavigation {
  constructor({ camera, controls, heightAt, bounds, clearance = 1.7 }) {
    Object.assign(this, { camera, controls, heightAt, bounds, clearance });
    const c = controls;
    c.enableDamping = true;
    c.dampingFactor = 0.12;
    c.zoomToCursor = true;
    c.screenSpacePanning = false;
    c.minDistance = 2.5;
    c.maxDistance = 1400;
    c.minPolarAngle = 0.05;
    c.maxPolarAngle = Math.PI * 0.475;
    this.applySpeeds();
    this.last = performance.now();
    this.keys = new Set();
    this.shift = false;
    this.lastDistance = c.getDistance();
    this.lastPolar = c.getPolarAngle();
    this.zoomActivity = 0;
    this.manualTilt = 0;
    this.interacting = false;
    c.addEventListener('start', () => { this.interacting = true; });
    c.addEventListener('end', () => { this.interacting = false; });
    this.bindKeys();
    this.bindWheel();
  }

  applySpeeds() {
    const coarse = matchMedia('(pointer: coarse)').matches, c = this.controls;
    c.rotateSpeed = coarse ? 0.75 : 0.7;
    c.zoomSpeed = coarse ? 1.1 : 1.15;
    c.panSpeed = coarse ? 1.25 : 1.1;
  }

  setMode(navigate) {
    const c = this.controls;
    c.mouseButtons.LEFT = navigate ? T.MOUSE.PAN : null;
    c.mouseButtons.MIDDLE = T.MOUSE.DOLLY;
    c.mouseButtons.RIGHT = T.MOUSE.ROTATE;
    c.touches.ONE = navigate ? T.TOUCH.PAN : null;
    c.touches.TWO = T.TOUCH.DOLLY_ROTATE;
    this.applySpeeds();
  }

  bindKeys() {
    const typing = () => {
      const a = document.activeElement;
      return (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) || document.querySelector('dialog[open]');
    };
    window.addEventListener('keydown', e => {
      if (e.key === 'Shift') this.shift = true;
      if (typing() || e.ctrlKey || e.metaKey || e.altKey || !NAV_KEYS.includes(e.code)) return;
      e.preventDefault();
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', e => {
      if (e.key === 'Shift') this.shift = false;
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.shift = false; });
  }

  // Rueda / pellizco de trackpad: en la distancia mínima, acercar avanza.
  bindWheel() {
    this.controls.domElement.addEventListener('wheel', e => {
      this.zoomActivity = 1;
      if (e.deltaY < 0 && this.controls.getDistance() <= this.controls.minDistance * 1.25)
        this.walk(Math.min(14, 1.5 + -e.deltaY * 0.03));
    }, { passive: true });
  }

  forwardOnGround() {
    const f = new T.Vector3().subVectors(this.controls.target, this.camera.position);
    f.y = 0;
    if (f.lengthSq() < 1e-6) f.set(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0);
    return f.lengthSq() < 1e-6 ? f.set(0, 0, -1) : f.normalize();
  }
  translate(dx, dz) {
    this.controls.target.x += dx; this.controls.target.z += dz;
    this.camera.position.x += dx; this.camera.position.z += dz;
  }
  walk(meters) {
    const f = this.forwardOnGround();
    this.translate(f.x * meters, f.z * meters);
  }

  // Llamar en cada cuadro ANTES de controls.update().
  update() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const { controls: c, camera, bounds: b, keys } = this;
    const dist = c.getDistance(), polar = c.getPolarAngle();

    if (keys.size) {
      const speed = T.MathUtils.clamp(dist * 0.9, 6, 420) * dt;
      const f = this.forwardOnGround(), r = new T.Vector3(-f.z, 0, f.x);
      let mf = 0, mr = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) mf += 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) mf -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) mr += 1;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) mr -= 1;
      if (this.shift) {
        if (mr) c._rotateLeft(mr * 1.1 * dt);
        if (mf) { c._rotateUp(mf * 0.9 * dt); this.manualTilt = now; }
      } else if (mf || mr) {
        this.translate((f.x * mf + r.x * mr) * speed, (f.z * mf + r.z * mr) * speed);
      }
      const zin = keys.has('Equal') || keys.has('NumpadAdd') || keys.has('PageUp');
      const zout = keys.has('Minus') || keys.has('NumpadSubtract') || keys.has('PageDown');
      if (zin !== zout) {
        this.zoomActivity = 1;
        const offset = new T.Vector3().subVectors(camera.position, c.target);
        const next = offset.length() * Math.pow(zin ? 0.3 : 3.2, dt);
        if (zin && next <= c.minDistance) this.walk(speed * 0.6);
        else camera.position.copy(c.target).add(offset.setLength(T.MathUtils.clamp(next, c.minDistance, c.maxDistance)));
      }
    }

    // Inclinación manual detectada (giro con botón derecho / dos dedos).
    const zoomChange = Math.abs(dist - this.lastDistance) / Math.max(1, this.lastDistance);
    if (this.interacting && zoomChange < 0.002 && Math.abs(polar - this.lastPolar) > 0.002) this.manualTilt = now;
    if (zoomChange > 0.002) this.zoomActivity = 1;
    this.lastDistance = dist;
    this.lastPolar = polar;

    // Inclinación automática al acercar o alejar: lejos ≈ 49° desde la
    // vertical; a ras de suelo ≈ 81°.
    if (this.zoomActivity > 0.02 && now - this.manualTilt > 2500) {
      const t = smooth(Math.log(4), Math.log(220), Math.log(Math.max(dist, 1)));
      const desired = 1.42 + (0.86 - 1.42) * t;
      c._rotateUp(-(desired - polar) * 0.12 * this.zoomActivity);
    }
    this.zoomActivity *= 0.9;

    const nx = T.MathUtils.clamp(c.target.x, b.x0, b.x1), nz = T.MathUtils.clamp(c.target.z, b.z0, b.z1);
    if (nx !== c.target.x || nz !== c.target.z) this.translate(nx - c.target.x, nz - c.target.z);

    const ground = this.heightAt(c.target.x, c.target.z);
    const dy = (ground - c.target.y) * Math.min(1, dt * 7);
    if (Math.abs(dy) > 1e-4) { c.target.y += dy; camera.position.y += dy; }
  }

  // Llamar DESPUÉS de controls.update(). La cámara nunca entra en el relieve;
  // si eso ocurre mientras se acerca, el movimiento se convierte en avance.
  afterUpdate() {
    const { camera } = this;
    const floor = this.heightAt(camera.position.x, camera.position.z) + this.clearance;
    if (camera.position.y < floor) {
      const lift = floor - camera.position.y;
      camera.position.y = floor;
      if (this.zoomActivity > 0.3) this.walk(Math.min(6, lift * 1.5));
    }
  }
}
