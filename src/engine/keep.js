import * as THREE from 'three';
import { glassMat } from './materials.js';
import { L_GLASS } from './pipeline.js';

export class KeepInteraction {
  constructor(scene, camera, pipeline, corridor) {
    this.scene = scene;
    this.cam = camera;
    this.pipeline = pipeline;
    this.corridor = corridor;

    this.enabled = false; // Enabled only after entering palace and moving at least once
    this.charge = 0; // 0..1
    this.stillDuration = 0;
    this.lastCamPos = new THREE.Vector3();

    this.flash = 0;
    this.keptPanes = [];
    this.memoryCount = 0;

    this.chargeRing = document.getElementById('charge');
    this.cursorEl = document.getElementById('cursor');

    this.arrivalCaptured = false;
    this.arrivalTimer = 1.4;
  }

  activate() {
    this.enabled = true;
    this.stillDuration = 0;
    this.charge = 0;
    this.lastCamPos.copy(this.cam.position);
  }

  resetHold() {
    this.stillDuration = 0;
    this.charge = 0;
    this.cursorEl?.classList.remove('hold');
    if (this.chargeRing) {
      this.chargeRing.style.strokeDashoffset = '106.8';
    }
  }

  update(dt, isMoving, canCharge, onKeepTriggered) {
    if (this.flash > 0.001) {
      this.flash = Math.max(0, this.flash - dt * 2.8);
    }

    if (!this.enabled) {
      this.lastCamPos.copy(this.cam.position);
      return;
    }

    // Silent arrival capture for the Infinite Corridor once inside the palace
    if (!this.arrivalCaptured) {
      this.arrivalTimer -= dt;
      if (this.arrivalTimer <= 0) {
        this.captureArrivalMemory();
        this.arrivalCaptured = true;
      }
    }

    const posDelta = this.cam.position.distanceTo(this.lastCamPos);
    this.lastCamPos.copy(this.cam.position);

    if (canCharge && posDelta < 0.004 && !isMoving) {
      this.stillDuration += dt;
      if (this.stillDuration > 3.6) {
        this.charge += dt * 0.48;
        this.cursorEl?.classList.add('hold');
        if (this.charge >= 1.0) {
          this.stillDuration = 0;
          this.triggerKeep();
          if (onKeepTriggered) onKeepTriggered();
        }
      }
    } else {
      this.stillDuration = 0;
      this.charge = Math.max(0, this.charge - dt * 2.8);
      this.cursorEl?.classList.remove('hold');
    }

    if (this.chargeRing) {
      const offset = 106.8 * (1.0 - this.charge);
      this.chargeRing.style.strokeDashoffset = offset.toFixed(1);
    }

    this.checkPaneProximity();
  }

  triggerKeep() {
    this.charge = 0;
    this.flash = 0.85;
    this.memoryCount++;

    const W = 1024;
    const H = 576;
    const captureRT = new THREE.WebGLRenderTarget(W, H, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
    });

    this.pendingCapture = captureRT;

    const aspect = 16 / 9;
    const h = 1.8;
    const w = h * aspect;

    const mGlass = glassMat({ half: [w / 2, h / 2, 0.05], refract: 0.025 });
    mGlass.uniforms.uMemory.value = captureRT.texture;
    mGlass.uniforms.uMemoryOn.value = 1.0;

    const paneGeo = new THREE.BoxGeometry(w, h, 0.1);
    const pane = new THREE.Mesh(paneGeo, mGlass);

    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion);
    const targetPos = this.cam.position.clone().addScaledVector(fwd, 2.8);
    targetPos.y = 0.35 + h / 2;

    pane.position.copy(targetPos);
    pane.quaternion.copy(this.cam.quaternion);
    pane.layers.set(L_GLASS);

    this.scene.add(pane);
    this.keptPanes.push({
      mesh: pane,
      rt: captureRT,
      camPos: this.cam.position.clone(),
      camYaw: this.cam.rotation.y,
    });
  }

  captureArrivalMemory() {
    const W = 1024;
    const H = 576;
    const arrivalRT = new THREE.WebGLRenderTarget(W, H, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
    });

    this.pendingCapture = arrivalRT;
    if (this.corridor) {
      this.corridor.setHangingMemory(arrivalRT.texture);
    }
  }

  checkPaneProximity() {
    for (let i = this.keptPanes.length - 1; i >= 0; i--) {
      const p = this.keptPanes[i];
      const dist = this.cam.position.distanceTo(p.mesh.position);
      if (dist < 1.1) {
        const mat = p.mesh.material;
        mat.uniforms.uDissolve.value = Math.min(1.0, mat.uniforms.uDissolve.value + 0.05);
      }
    }
  }
}
