// Rám dveří a ovládací panel reagují na štípnutí i klik myší.
AFRAME.registerComponent('door-control', {
  init: function () {
    this.el.addEventListener('click', () => {
      const door = this.el.parentElement;
      const game = door.parentElement.components['game-state'];
      if (!game || game.phase === 'end') return;
      const closed = door.dataset.closed !== 'true';
      game.sound(closed ? 'close' : 'open', true);
      door.dataset.closed = String(closed);
      door.querySelector('.door-panel').setAttribute('visible', closed);
      door.querySelector('.door-label').setAttribute('value', closed ? 'OTEVRIT' : 'ZAVRIT');
    });
  }
});

// Společný stav hry pro všechny dveře a nepřítele.
AFRAME.registerComponent('game-state', {
  init: function () {
    this.score = 0;
    this.phase = 'waiting';
    this.nextAttack = null;
    this.attackStart = 0;
    this.target = null;
    this.scareUntil = 0;
    this.nextStep = 0;
    this.audio = null;
    this.voices = new Set();
    // Prohlížeč vyžaduje první gesto uživatele pro povolení zvuku.
    this.unlock = () => {
      try {
        if (!this.audio) {
          const Audio = window.AudioContext || window.webkitAudioContext;
          if (!Audio) return;
          this.audio = new Audio();
          this.master = this.audio.createGain();
          this.master.gain.value = 0.24;
          const limiter = this.audio.createDynamicsCompressor();
          this.master.connect(limiter);
          limiter.connect(this.audio.destination);
        }
        if (this.audio.state === 'suspended') this.audio.resume().catch(() => {});
      } catch (_) {}
    };
    document.addEventListener('pointerdown', this.unlock);
    document.addEventListener('keydown', this.unlock);
    this.el.sceneEl.addEventListener('enter-vr', this.unlock);
  },
  remove: function () {
    document.removeEventListener('pointerdown', this.unlock);
    document.removeEventListener('keydown', this.unlock);
    this.el.sceneEl.removeEventListener('enter-vr', this.unlock);
    if (this.audio) this.audio.close().catch(() => {});
  },
  // Syntetické zvuky bez stahování nahrávek, s omezenou hlasitostí.
  sound: function (type, gesture = false) {
    if (gesture) this.unlock();
    const ctx = this.audio;
    if (!ctx || (ctx.state !== 'running' && !gesture) || !this.master) return;
    const now = ctx.currentTime;
    const play = (from, to, duration, volume, wave, delay = 0) => {
      const t = now + delay;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + duration);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.025, duration / 3));
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain); gain.connect(this.master);
      this.voices.add(osc);
      osc.onended = () => { this.voices.delete(osc); osc.disconnect(); gain.disconnect(); };
      osc.start(t); osc.stop(t + duration + 0.01);
    };
    const noise = (duration, volume, frequency) => {
      const count = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, count, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < count; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
      source.buffer = buffer;
      filter.type = 'lowpass'; filter.frequency.value = frequency;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      source.connect(filter); filter.connect(gain); gain.connect(this.master);
      this.voices.add(source);
      source.onended = () => { this.voices.delete(source); source.disconnect(); filter.disconnect(); gain.disconnect(); };
      source.start(now);
    };
    if (type === 'close') { play(150, 48, 0.32, 0.35, 'triangle'); noise(0.24, 0.22, 1000); }
    if (type === 'open') { play(65, 160, 0.23, 0.25, 'triangle'); noise(0.16, 0.15, 700); }
    if (type === 'alarm') { play(440, 680, 0.22, 0.2, 'triangle'); play(680, 440, 0.22, 0.2, 'triangle', 0.28); }
    if (type === 'step') { play(95, 38, 0.16, 0.3, 'sine'); noise(0.13, 0.16, 450); }
    if (type === 'blocked') { play(100, 34, 0.4, 0.45, 'triangle'); noise(0.35, 0.35, 850); }
    if (type === 'scare') { noise(0.7, 0.48, 2300); play(510, 165, 0.68, 0.34, 'sawtooth'); play(110, 42, 0.65, 0.45, 'triangle'); }
    if (type === 'win') { [330, 440, 550, 660].forEach((f, i) => play(f, f, 0.22, 0.24, 'sine', i * 0.15)); }
    if (type === 'restart') play(280, 520, 0.22, 0.22, 'sine');
  }
});

// Výběr směru, pohyb nepřítele a vyhodnocení kola.
AFRAME.registerComponent('enemy-attack', {
  tick: function (time) {
    const root = this.el.parentElement;
    const game = root.components['game-state'];
    if (!game || !this.el.sceneEl.hasLoaded) return;
    if (game.phase === 'end') {
      if (game.scareUntil && time >= game.scareUntil) {
        this.el.setAttribute('visible', false);
        game.scareUntil = 0;
      }
      return;
    }
    const doors = root.querySelectorAll('.door');
    if (doors.length !== 4) return;

    // První útok až po krátké době na rozhlédnutí.
    if (game.nextAttack === null) game.nextAttack = time + 3000;

    if (game.phase === 'waiting') {
      if (time < game.nextAttack) return;
      const index = Math.floor(Math.random() * doors.length);
      game.target = doors[index];
      game.attackStart = time;
      game.phase = 'attacking';
      game.nextStep = time + 250;
      game.sound('alarm');
      game.target.querySelector('.warning').setAttribute('material', 'color', '#ff303d');
      const names = ['A', 'B', 'C', 'D'];
      for (const door of doors) {
        door.querySelector('.status').setAttribute('value', 'UTOK: DVERE ' + names[index]);
      }
      const p = game.target.object3D.position;
      this.el.object3D.position.set(p.x * 2, 0.05, p.z * 2);
      this.el.object3D.rotation.y = game.target.object3D.rotation.y;
      this.el.setAttribute('visible', true);
      return;
    }

    const progress = Math.min(1, (time - game.attackStart) / 2500);
    const p = game.target.object3D.position;
    this.el.object3D.position.set(p.x * (2 - progress), 0.05, p.z * (2 - progress));
    if (progress < 1) {
      if (time >= game.nextStep) {
        game.sound('step');
        game.nextStep = time + 510 - progress * 230;
      }
      this.el.object3D.position.y = 0.05 + Math.abs(Math.sin(progress * Math.PI * 8)) * 0.08;
      return;
    }

    // Zavřené dveře zastaví nepřítele, otevřené znamenají prohru.
    const defended = game.target.dataset.closed === 'true';
    if (defended) {
      game.score += 1;
      game.sound('blocked');
      this.el.setAttribute('visible', false);
    } else {
      // Krátký jumpscare před skutečným pohledem hráče, bez pohybu kamery nebo blikání.
      const camera = this.el.sceneEl.camera;
      if (camera) {
        const eye = camera.getWorldPosition(new THREE.Vector3());
        const ahead = camera.getWorldDirection(new THREE.Vector3());
        const face = eye.clone().addScaledVector(ahead, 0.85);
        const origin = face.clone().sub(new THREE.Vector3(0, 1.52, 0));
        root.object3D.worldToLocal(origin);
        this.el.object3D.position.copy(origin);
        const localEye = root.object3D.worldToLocal(eye.clone());
        this.el.object3D.rotation.y = Math.atan2(localEye.x - origin.x, localEye.z - origin.z);
      } else {
        this.el.object3D.position.set(p.x * 0.38, 0.05, p.z * 0.38);
      }
      game.scareUntil = time + 850;
      game.sound('scare');
    }
    const won = game.score >= 10;
    if (won) game.sound('win');
    game.phase = (!defended || won) ? 'end' : 'waiting';
    game.nextAttack = time + 1500;
    const message = !defended ? 'PROHRA' : won ? 'VYHRA!' : 'UBRANENO';
    const names = ['A', 'B', 'C', 'D'];
    for (let i = 0; i < doors.length; i++) {
      const door = doors[i];
      door.querySelector('.score').setAttribute('value', names[i] + ' | ' + game.score + '/10');
      door.querySelector('.status').setAttribute('value', message);
      door.querySelector('.warning').setAttribute('material', 'color', defended ? '#32e88a' : '#ff303d');
      if (defended) {
        door.dataset.closed = 'false';
        door.querySelector('.door-panel').setAttribute('visible', false);
        door.querySelector('.door-label').setAttribute('value', 'ZAVRIT');
      }
    }
  }
});

// Restart vrátí hru do výchozího stavu bez opuštění VR.
AFRAME.registerComponent('restart-control', {
  init: function () {
    this.el.addEventListener('click', () => {
      const root = this.el.parentElement.parentElement;
      const game = root.components['game-state'];
      if (!game) return;

      for (const voice of game.voices) { try { voice.stop(); } catch (_) {} }
      game.voices.clear();
      game.scareUntil = 0;
      game.nextStep = 0;
      game.sound('restart', true);
      game.score = 0;
      game.phase = 'waiting';
      game.nextAttack = null;
      game.attackStart = 0;
      game.target = null;

      const enemy = root.querySelector('#nepritel');
      enemy.setAttribute('visible', false);
      enemy.object3D.position.set(0, 0, 0);
      enemy.object3D.rotation.y = 0;

      const names = ['A', 'B', 'C', 'D'];
      root.querySelectorAll('.door').forEach((door, i) => {
        door.dataset.closed = 'false';
        door.querySelector('.door-panel').setAttribute('visible', false);
        door.querySelector('.door-label').setAttribute('value', 'ZAVRIT');
        door.querySelector('.warning').setAttribute('material', 'color', '#32e88a');
        door.querySelector('.score').setAttribute('value', names[i] + ' | 0/10');
        door.querySelector('.status').setAttribute('value', 'PRIPRAV SE');
      });
    });
  }
});
