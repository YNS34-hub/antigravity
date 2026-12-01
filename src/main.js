import './style.css';
import * as THREE from 'three';
import { Pipeline } from './engine/pipeline.js';
import { U } from './engine/materials.js';
import { AudioEngine } from './engine/audio.js';
import { ArchitecturalControls } from './engine/controls.js';
import { Atrium } from './spaces/atrium.js';
import { ListeningRoom } from './spaces/listening.js';
import { InfiniteCorridor } from './spaces/corridor.js';
import { KeepInteraction } from './engine/keep.js';

class MemoryPalace {
  constructor() {
    this.canvas = document.getElementById('world');
    this.veil = document.getElementById('veil');
    this.prologueEl = document.getElementById('prologue');
    this.enterBtn = document.getElementById('enterPalace');
    this.enterSilentBtn = document.getElementById('enterSilently');
    this.placeEl = document.getElementById('place');
    this.lineEl = document.getElementById('line');
    this.lineZhEl = document.getElementById('lineZh');
    this.lineEnEl = document.getElementById('lineEn');
    this.hintEl = document.getElementById('hint');
    this.captionEl = document.getElementById('caption');
    this.soundBtn = document.getElementById('sound');
    this.soundTextEl = document.getElementById('soundText');
    this.cursorEl = document.getElementById('cursor');
    this.spaceNavBtns = Array.from(document.querySelectorAll('.space-nav__btn'));

    this.renderer = null;
    this.scene = null;
    this.cam = null;
    this.pipeline = null;
    this.controls = null;
    this.audio = null;
    this.keep = null;

    this.atrium = null;
    this.listening = null;
    this.corridor = null;

    this.hasEntered = false;
    this.activeSpace = 0; // 0 = Atrium, 1 = Listening, 2 = Corridor
    this.monolithDestination = 1; // 1 = Listening Room, 2 = Corridor
    this.fade = 0;

    this.portal = {
      active: true,
      matrix: new THREE.Matrix4(),
      plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 24.0),
      show: (_isRenderingPortal, state) => state,
    };

    this.whispers = {
      0: [
        { zh: '记忆从不服从几何。', en: 'Memory does not obey geometry.' },
        { zh: '厅堂之内，往往比外观更为辽阔。', en: 'A room can feel larger inside than outside.' },
        { zh: '建筑悬停于光与时间之中。', en: 'Architecture held in pure light and stillness.' },
      ],
      1: [
        { zh: '整座房间都在安静地聆听。', en: 'The room is listening too.' },
        { zh: '九十六道石翼随和声呼吸律动。', en: 'Stone fins breathe in harmonic rhythm.' },
        { zh: '声波正在悄然重塑石墙与光影。', en: 'Music reshaping stone and shadow.' },
      ],
      2: [
        { zh: '仿佛曾来过此处，却有某些事物已然悄变。', en: 'I have been here before, yet something changed.' },
        { zh: '向内折返的无尽回廊。', en: 'A corridor that quietly turns into itself.' },
        { zh: '你所留存的片刻记忆，正在前方等待。', en: 'The memory you kept is waiting ahead.' },
      ],
    };

    this.init();
  }

  init() {
    window.palace = this;

    // Verify WebGL2 support gracefully
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) {
      document.getElementById('fallback')?.removeAttribute('hidden');
      document.getElementById('fallback')?.classList.add('on');
      return;
    }

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.scene = new THREE.Scene();
    this.renderer.setClearColor(0x181512, 1);

    this.cam = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 350);
    this.scene.add(this.cam);

    this.pipeline = new Pipeline(this.renderer);
    this.pipeline.resize(window.innerWidth, window.innerHeight);

    this.audio = new AudioEngine();
    this.setupAudioControls();

    this.atrium = new Atrium(this.scene);
    this.listening = new ListeningRoom(this.scene);
    this.corridor = new InfiniteCorridor(this.scene);

    this.controls = new ArchitecturalControls(this.cam, this.canvas);
    this.keep = new KeepInteraction(this.scene, this.cam, this.pipeline, this.corridor);

    this.loadProjectProjections();
    this.setupPrologue();
    this.setupSpaceNavigation();
    this.setupPointerTracking();
    this.setupDragAndDrop();

    window.addEventListener('resize', () => this.onResize());

    // Gently lift initial loading veil to reveal glowing prologue preview
    setTimeout(() => {
      this.veil?.classList.add('gone');
    }, 350);

    this.clock = new THREE.Clock();
    this.animate();
  }

  setupPrologue() {
    const enter = (withSound) => {
      if (this.hasEntered) return;
      this.hasEntered = true;
      this.prologueEl?.classList.add('is-hidden');
      document.body.classList.add('in-palace');
      this.controls.isLocked = false;
      this.keep.activate();

      if (withSound) {
        this.audio.init();
        this.audio.resume();
        this.updateSoundUI(true);
      }

      setTimeout(() => {
        this.hintEl?.classList.add('on');
        this.showWhisper('走入中庭光线深处，或驻足片刻留存视野。', 'Step into the light, or hold still to keep a moment.');
        setTimeout(() => this.hintEl?.classList.remove('on'), 8500);
      }, 650);
    };

    this.enterBtn?.addEventListener('click', () => enter(true));
    this.enterSilentBtn?.addEventListener('click', () => enter(false));
  }

  setupSpaceNavigation() {
    this.spaceNavBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetSpace = Number(btn.dataset.space);
        if (!Number.isFinite(targetSpace)) return;
        this.jumpToSpace(targetSpace);
      });
    });
  }

  jumpToSpace(targetSpace) {
    if (!this.hasEntered) {
      this.hasEntered = true;
      this.prologueEl?.classList.add('is-hidden');
      document.body.classList.add('in-palace');
      this.controls.isLocked = false;
      this.keep.activate();
    }

    this.keep.resetHold();
    this.veil?.classList.add('flash');

    setTimeout(() => {
      if (targetSpace === 0) {
        this.controls.teleportTo(0, this.controls.eyeHeight, 7.2, 0, 0.03);
        this.activeSpace = 0;
      } else if (targetSpace === 1) {
        this.controls.teleportTo(400.0, 2.05, 9.6, 0, -0.08);
        this.activeSpace = 1;
      } else if (targetSpace === 2) {
        this.controls.teleportTo(-20.0, this.controls.eyeHeight, -45.0, Math.PI / 2, 0.01);
        this.activeSpace = 2;
      }
      this.onSpaceChanged(this.activeSpace);
      this.veil?.classList.remove('flash');
    }, 210);
  }

  setupPointerTracking() {
    window.addEventListener('pointermove', (e) => {
      document.body.classList.add('has-pointer');
      if (this.cursorEl) {
        this.cursorEl.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      }
      const isInteractive = e.target instanceof Element && Boolean(e.target.closest('button, a, nav, .prologue'));
      document.body.classList.toggle('ui-hover', isInteractive);
    });

    document.addEventListener('pointerleave', () => {
      document.body.classList.remove('has-pointer');
    });
  }

  loadProjectProjections() {
    const loader = new THREE.TextureLoader();
    const textures = [
      loader.load(`${import.meta.env.BASE_URL}media/void-echo.jpg`),
      loader.load(`${import.meta.env.BASE_URL}media/giannis.jpg`),
      loader.load(`${import.meta.env.BASE_URL}media/waterline.jpg`),
      loader.load(`${import.meta.env.BASE_URL}media/afterglow.jpg`),
    ];
    textures.forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
    });
    U.uProj.value = textures;
  }

  updateSoundUI(playing) {
    if (!this.soundBtn || !this.soundTextEl) return;
    this.soundBtn.classList.toggle('is-on', playing);
    this.soundTextEl.textContent = playing ? '声景开启 · Sound on' : '声景关闭 · Sound off';
  }

  setupAudioControls() {
    this.soundBtn?.addEventListener('click', () => {
      const playing = this.audio.toggle();
      this.updateSoundUI(playing);
      if (playing) {
        this.showWhisper('建筑声景已开启。', 'The room begins to listen.');
      }
    });
  }

  setupDragAndDrop() {
    window.addEventListener('dragover', (e) => {
      e.preventDefault();
      this.cursorEl?.classList.add('hot');
    });

    window.addEventListener('dragleave', () => {
      this.cursorEl?.classList.remove('hot');
    });

    window.addEventListener('drop', (e) => {
      e.preventDefault();
      this.cursorEl?.classList.remove('hot');
      if (e.dataTransfer?.files?.[0]) {
        const file = e.dataTransfer.files[0];
        if (file.type.startsWith('audio/')) {
          this.audio.loadAudioFile(file);
          this.updateSoundUI(true);
          const cleanName = file.name.replace(/\.[^/.]+$/, '');
          this.showWhisper(`正在通过建筑声场播放：${cleanName}`, `Playing ${cleanName} through the architecture.`);
        }
      }
    });
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.pipeline.resize(w, h);
  }

  updatePortals() {
    const srcPos = new THREE.Vector3(0, 5.85, -24.0);
    const srcMat = new THREE.Matrix4().makeTranslation(srcPos.x, srcPos.y, srcPos.z);

    if (this.monolithDestination === 2) {
      // Destination: Infinite Corridor entrance at (-14.2, 5.85, -45.0), looking down -X
      const dstMat = new THREE.Matrix4()
        .makeTranslation(-14.2, 5.85, -45.0)
        .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
      this.portal.matrix.copy(dstMat).multiply(srcMat.clone().invert());
      this.portal.plane.set(new THREE.Vector3(-1, 0, 0), -14.2);
    } else {
      // Destination: Listening Room south entrance at (400, 5.85, 9.2), looking north toward center (400, 0, 0)
      const dstMat = new THREE.Matrix4().makeTranslation(400.0, 5.85, 9.2);
      this.portal.matrix.copy(dstMat).multiply(srcMat.clone().invert());
      this.portal.plane.set(new THREE.Vector3(0, 0, -1), 9.2);
    }
  }

  checkSpaceTransitions() {
    if (!this.hasEntered) return;
    const p = this.cam.position;

    // 1. Monolith portal (Atrium Z = -24.0)
    if (this.activeSpace === 0 && Math.abs(p.x) < 2.5 && p.z < -23.8 && p.z > -24.5) {
      if (this.monolithDestination === 1) {
        this.controls.teleportTo(400.0, 2.05, 9.6, 0, -0.08);
        this.activeSpace = 1;
        this.monolithDestination = 2;
        this.onSpaceChanged(1);
      } else {
        this.controls.teleportTo(-15.5, this.controls.eyeHeight, -45.0, Math.PI / 2, 0.01);
        this.activeSpace = 2;
        this.onSpaceChanged(2);
      }
    }

    // 2. Return from Listening Room portal
    if (this.activeSpace === 1 && p.x > 396 && p.x < 404 && p.z < -11.5) {
      this.controls.teleportTo(0, this.controls.eyeHeight, -21.0, 0, 0.02);
      this.activeSpace = 0;
      this.onSpaceChanged(0);
    }

    // 3. Enter corridor from Atrium slot (X < -13.2, Z around -45)
    if (this.activeSpace === 0 && p.x < -13.2 && Math.abs(p.z - (-45.0)) < 2.0) {
      this.activeSpace = 2;
      this.onSpaceChanged(2);
    }

    // 4. Corridor loop completion -> Atrium in Afterglow
    if (this.activeSpace === 2 && this.corridor.turnsCompleted >= 3) {
      const legState = U.uLegState.value[this.corridor.currentLegIndex];
      if (legState && legState.z > 0.5) {
        const lp = p.clone().applyMatrix4(U.uLeg.value[this.corridor.currentLegIndex]);
        if (lp.x > 31.0) {
          this.controls.teleportTo(0, this.controls.eyeHeight, -50.0, Math.PI, 0.02);
          this.activeSpace = 0;
          U.uAfter.value = 1.0;
          this.onSpaceChanged(0);
          this.showWhisper('殿堂在余晖中再次向你敞开。', 'The palace has returned to you in afterglow.');
        }
      }
    }

    if (this.activeSpace === 2) {
      this.corridor.updateTopology(p);
    }
  }

  onSpaceChanged(space) {
    const titles = [
      'I · 中庭  ·  THE ATRIUM',
      'II · 聆听室  ·  THE LISTENING ROOM',
      'III · 无尽回廊  ·  THE INFINITE CORRIDOR',
    ];
    if (this.placeEl) {
      this.placeEl.textContent = titles[space] || titles[0];
    }
    this.spaceNavBtns.forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.space) === space);
    });
    const list = this.whispers[space] || this.whispers[0];
    const pick = list[Math.floor(Math.random() * list.length)];
    this.showWhisper(pick.zh, pick.en);
  }

  showWhisper(zh, en = '') {
    if (!this.lineEl || !this.lineZhEl || !this.lineEnEl) return;
    this.lineZhEl.textContent = zh;
    this.lineEnEl.textContent = en;
    this.lineEl.classList.add('on');
    clearTimeout(this.whisperTimeout);
    this.whisperTimeout = setTimeout(() => {
      this.lineEl.classList.remove('on');
    }, 4800);
  }

  updateExhibitCaptions() {
    if (!this.hasEntered || this.activeSpace !== 0) {
      this.captionEl?.classList.remove('on');
      return;
    }
    const ex = this.atrium.getNearbyExhibit(this.cam.position);
    if (ex) {
      this.captionEl.href = ex.link;
      this.captionEl.innerHTML = `
        <em>${ex.role}</em>
        <b>${ex.title}</b>
        <span>${ex.sub}</span>
      `;
      this.captionEl.classList.add('on');
    } else {
      this.captionEl?.classList.remove('on');
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const dt = Math.min(this.clock.getDelta(), 0.1);
    const time = this.clock.getElapsedTime();
    U.uTime.value = time;

    this.audio.update(dt, time);
    this.controls.update(dt, time);

    this.updatePortals();
    this.checkSpaceTransitions();
    this.updateExhibitCaptions();

    this.listening.update(dt, time, this.audio.features);

    const isMoving =
      this.controls.keys.w ||
      this.controls.keys.a ||
      this.controls.keys.s ||
      this.controls.keys.d ||
      this.controls.isDragging ||
      Boolean(this.controls.glideTarget);

    this.keep.update(dt, isMoving, this.controls.hasInteracted, () => {
      this.showWhisper('此刻光影已化作玻璃中的记忆。', 'Moment kept in glass.');
    });

    const captureTarget = this.keep.pendingCapture;
    this.keep.pendingCapture = null;

    this.pipeline.render(this.scene, this.cam, {
      portal: this.portal,
      reflect: true,
      capture: captureTarget,
      charge: this.keep.charge,
      flash: this.keep.flash,
      fade: this.fade,
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new MemoryPalace();
});
