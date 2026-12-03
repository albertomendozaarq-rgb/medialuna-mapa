// TO.DO Landscape Engine · Navegación tipo mapa / juego de parques
// ------------------------------------------------------------------------
// Problemas que resuelve (reportados al navegar el mapa):
//  · Un dedo sólo giraba alrededor de un punto fijo: ahora un dedo (o el
//    botón izquierdo) DESPLAZA sobre el terreno, como en un mapa.
//  · El desplazamiento con dos dedos era casi nulo: se movía en el plano de
//    la pantalla (subiendo o bajando la cámara) en lugar de sobre el suelo.
//  · La cámara se «atoraba»: el punto de giro tenía una altura fija y
//    quedaba enterrado bajo las lomas o flotando sobre las cañadas. Ahora el
//    punto de giro sigue la altura real del terreno (INEGI), así acercar,
//    bajar y girar ocurren siempre sobre el suelo que se está mirando.
//
// Gestos resultantes:
//   Táctil:  1 dedo desplaza · pellizco acerca/aleja · 2 dedos giran e inclinan
//   Ratón:   arrastrar desplaza · botón derecho (o Mayús/⌘ + arrastrar) gira
//            e inclina · rueda o pellizco del trackpad acerca hacia el cursor
//   Teclado: flechas desplazan
import * as T from 'three';

export const NAV_HINT = '1 dedo mueve · pellizca para acercar · 2 dedos giran e inclinan · doble toque acerca';
export const NAV_HINT_MOUSE = 'Arrastra para mover · rueda para acercar · botón derecho o Mayús + arrastrar para girar';

export class GroundNavigation {
  constructor({ camera, controls, heightAt, bounds, clearance = 2.5 }) {
    Object.assign(this, { camera, controls, heightAt, bounds, clearance });
    const c = controls;
    c.enableDamping = true;
    c.dampingFactor = 0.12;        // responde más rápido que antes (0.075)
    c.zoomToCursor = true;
    c.screenSpacePanning = false;  // desplazar sobre el suelo, no en la pantalla
    c.minDistance = 4;
    c.maxDistance = 1400;
    c.minPolarAngle = 0.05;
    c.maxPolarAngle = Math.PI * 0.47; // permite bajar casi a nivel peatonal
    c.keyPanSpeed = 28;
    this.applySpeeds();
    this.last = performance.now();
  }

  applySpeeds() {
    const coarse = matchMedia('(pointer: coarse)').matches, c = this.controls;
    c.rotateSpeed = coarse ? 0.75 : 0.7;
    c.zoomSpeed = coarse ? 1.1 : 1.15;
    c.panSpeed = coarse ? 1.25 : 1.1;
  }

  // Asignación de gestos según el modo. En modos de edición el primer dedo o
  // el botón izquierdo quedan libres para pintar, mover o colocar.
  setMode(navigate) {
    const c = this.controls;
    c.mouseButtons.LEFT = navigate ? T.MOUSE.PAN : null;
    c.mouseButtons.MIDDLE = T.MOUSE.DOLLY;
    c.mouseButtons.RIGHT = T.MOUSE.ROTATE;
    c.touches.ONE = navigate ? T.TOUCH.PAN : null;
    c.touches.TWO = T.TOUCH.DOLLY_ROTATE;
    this.applySpeeds();
  }

  // Llamar en cada cuadro ANTES de controls.update().
  update() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const { controls: c, camera, bounds: b } = this;
    // Límites del área navegable: se recorta moviendo cámara y objetivo juntos,
    // así no se deforma el ángulo de la vista.
    const nx = T.MathUtils.clamp(c.target.x, b.x0, b.x1), nz = T.MathUtils.clamp(c.target.z, b.z0, b.z1);
    if (nx !== c.target.x || nz !== c.target.z) {
      camera.position.x += nx - c.target.x; camera.position.z += nz - c.target.z;
      c.target.x = nx; c.target.z = nz;
    }
    // El punto de giro sigue el terreno con suavidad.
    const ground = this.heightAt(c.target.x, c.target.z);
    const dy = (ground - c.target.y) * Math.min(1, dt * 7);
    if (Math.abs(dy) > 1e-4) { c.target.y += dy; camera.position.y += dy; }
  }

  // Llamar DESPUÉS de controls.update(): la cámara nunca entra en el terreno.
  // Si una loma se interpone, la cámara sube con suavidad en vez de frenarse.
  afterUpdate() {
    const { camera } = this;
    const floor = this.heightAt(camera.position.x, camera.position.z) + this.clearance;
    if (camera.position.y < floor) camera.position.y = floor;
  }
}
