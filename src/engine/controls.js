import * as THREE from 'three';
import { U } from './materials.js';

export class ArchitecturalControls {
  constructor(camera, domElement) {
    this.cam = camera;
    this.dom = domElement;

    // Architectural eye level & wide Atrium perspective entry
    this.eyeHeight = 1.66;
    this.targetPos = new THREE.Vector3(0, this.eyeHeight, 7.2);
    this.cam.position.copy(this.targetPos);

    this.yaw = 0; // facing -Z down the monumental Atrium
    this.targetYaw = 0;
    this.pitch = 0.03;
    this.targetPitch = 0.03;
    this.lensShiftY = 0;
    this.targetLensShiftY = 0;

    // Prologue lock & interaction tracking
    this.isLocked = true;
    this.hasInteracted = false;

    // Mouse & Parallax
    this.mouseNorm = new THREE.Vector2(0, 0);
    this.isDragging = false;
    this.lastMouse = new THREE.Vector2();
    this.dragStartTime = 0;
    this.dragStartPos = new THREE.Vector2();

    // Movement keys
    this.keys = { w: false, a: false, s: false, d: false };
    this.moveSpeed = 4.4;
    this.glideTarget = null;

    // Floor picking
    this.raycaster = new THREE.Raycaster();
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (this.isLocked) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') { this.keys.w = true; this.hasInteracted = true; }
      if (k === 's' || k === 'arrowdown') { this.keys.s = true; this.hasInteracted = true; }
      if (k === 'a' || k === 'arrowleft') { this.keys.a = true; this.hasInteracted = true; }
      if (k === 'd' || k === 'arrowright') { this.keys.d = true; this.hasInteracted = true; }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') this.keys.w = false;
      if (k === 's' || k === 'arrowdown') this.keys.s = false;
      if (k === 'a' || k === 'arrowleft') this.keys.a = false;
      if (k === 'd' || k === 'arrowright') this.keys.d = false;
    });

    this.dom.addEventListener('pointermove', (e) => {
      const rect = this.dom.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      this.mouseNorm.set(nx, ny);

      if (this.isLocked) return;

      if (this.isDragging) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse.set(e.clientX, e.clientY);

        if (Math.hypot(dx, dy) > 1.5) this.hasInteracted = true;
        this.targetYaw -= dx * 0.0028;

        // Architectural lens shift: vertical motion shifts the lens first to preserve parallel verticals
        const shiftDelta = dy * 0.0018;
        if (Math.abs(this.targetLensShiftY + shiftDelta) < 0.32) {
          this.targetLensShiftY += shiftDelta;
        } else {
          this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.0012, -0.38, 0.38);
        }
      }

      this.updateCursorFloorHit();
    });

    this.dom.addEventListener('pointerdown', (e) => {
      if (this.isLocked) return;
      if (e.button === 0) {
        this.isDragging = true;
        this.lastMouse.set(e.clientX, e.clientY);
        this.dragStartTime = performance.now();
        this.dragStartPos.set(e.clientX, e.clientY);
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (this.isDragging) {
        this.isDragging = false;
        if (this.isLocked) return;
        const dist = Math.hypot(e.clientX - this.dragStartPos.x, e.clientY - this.dragStartPos.y);
        const elapsed = performance.now() - this.dragStartTime;
        if (dist < 6 && elapsed < 350) {
          this.hasInteracted = true;
          this.onFloorClick();
        }
      }
    });

    this.dom.addEventListener('wheel', (e) => {
      if (this.isLocked) return;
      this.hasInteracted = true;
      const fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const delta = Math.sign(e.deltaY) * -1.8;
      this.targetPos.addScaledVector(fwd, delta);
      this.glideTarget = null;
    }, { passive: true });
  }

  updateCursorFloorHit() {
    this.raycaster.setFromCamera(this.mouseNorm, this.cam);
    const hitPoint = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(this.floorPlane, hitPoint);
    if (hit) {
      U.uCursor.value.set(hitPoint.x, hitPoint.y, hitPoint.z, 1.0);
    } else {
      U.uCursor.value.w = 0.0;
    }
  }

  onFloorClick() {
    this.raycaster.setFromCamera(this.mouseNorm, this.cam);
    const hitPoint = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(this.floorPlane, hitPoint);
    if (hit) {
      this.glideTarget = new THREE.Vector3(hitPoint.x, this.eyeHeight, hitPoint.z);
    }
  }

  teleportTo(x, y, z, yaw = 0, pitch = 0.02) {
    this.targetPos.set(x, y, z);
    this.cam.position.set(x, y, z);
    this.yaw = yaw;
    this.targetYaw = yaw;
    this.pitch = pitch;
    this.targetPitch = pitch;
    this.lensShiftY = 0;
    this.targetLensShiftY = 0;
    this.glideTarget = null;
  }

  constrainPosition(pos) {
    if (pos.x > 300.0) {
      const dx = pos.x - 400.0;
      const dz = pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 12.6) {
        const k = 12.6 / d;
        pos.x = 400.0 + dx * k;
        pos.z = dz * k;
      }
      pos.y = this.eyeHeight;
    } else if (pos.x < -14.5 && pos.z < -20.0) {
      pos.y = this.eyeHeight;
    } else {
      pos.x = THREE.MathUtils.clamp(pos.x, -12.6, 12.6);
      pos.z = THREE.MathUtils.clamp(pos.z, -57.5, 20.0);
      pos.y = this.eyeHeight;
    }
  }

  update(dt, elapsedTime = 0) {
    if (this.isLocked) {
      // Gentle breathing preview behind the prologue veil
      const swayX = Math.sin(elapsedTime * 0.22) * 0.45;
      const swayZ = 7.2 + Math.cos(elapsedTime * 0.18) * 0.6;
      this.cam.position.set(swayX, this.eyeHeight + 0.08, swayZ);
      this.cam.rotation.set(0.03 + Math.sin(elapsedTime * 0.2) * 0.008, Math.sin(elapsedTime * 0.16) * 0.035, 0);
      this.cam.updateProjectionMatrix();
      this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
      return;
    }

    const fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);

    const moveDir = new THREE.Vector3();
    if (this.keys.w) moveDir.add(fwd);
    if (this.keys.s) moveDir.sub(fwd);
    if (this.keys.d) moveDir.add(right);
    if (this.keys.a) moveDir.sub(right);

    if (moveDir.lengthSq() > 0) {
      moveDir.normalize();
      this.targetPos.addScaledVector(moveDir, this.moveSpeed * dt);
      this.glideTarget = null;
    }

    if (this.glideTarget) {
      const d = this.targetPos.distanceTo(this.glideTarget);
      if (d < 0.1) {
        this.glideTarget = null;
      } else {
        const step = Math.min(d, this.moveSpeed * 1.5 * dt);
        const dir = this.glideTarget.clone().sub(this.targetPos).normalize();
        this.targetPos.addScaledVector(dir, step);
      }
    }

    this.constrainPosition(this.targetPos);

    const smooth = Math.min(1, dt * 7.5);
    this.cam.position.lerp(this.targetPos, smooth);

    this.yaw += (this.targetYaw - this.yaw) * smooth;
    this.pitch += (this.targetPitch - this.pitch) * smooth;
    this.lensShiftY += (this.targetLensShiftY - this.lensShiftY) * smooth;

    const parallaxYaw = this.mouseNorm.x * 0.045;
    const parallaxPitch = this.mouseNorm.y * 0.028;

    this.cam.rotation.set(0, 0, 0);
    this.cam.rotation.y = this.yaw + parallaxYaw;
    this.cam.rotation.x = this.pitch + parallaxPitch;

    this.cam.updateProjectionMatrix();
    this.cam.projectionMatrix.elements[9] += this.lensShiftY;
    this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
  }
}
