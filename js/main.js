// Rám dveří a ovládací panel reagují na štípnutí i klik myší.
AFRAME.registerComponent('door-control', {
  init: function () {
    this.el.addEventListener('click', () => {
      const door = this.el.parentElement;
      const game = door.parentElement.components['game-state'];
      if (!game || game.phase === 'end') return;
      const closed = door.dataset.closed !== 'true';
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
  }
});

// Výběr směru, pohyb nepřítele a vyhodnocení kola.
AFRAME.registerComponent('enemy-attack', {
  tick: function (time) {
    const root = this.el.parentElement;
    const game = root.components['game-state'];
    if (!game || !this.el.sceneEl.hasLoaded || game.phase === 'end') return;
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
    if (progress < 1) return;

    // Zavřené dveře zastaví nepřítele, otevřené znamenají prohru.
    const defended = game.target.dataset.closed === 'true';
    if (defended) {
      game.score += 1;
      this.el.setAttribute('visible', false);
    } else {
      this.el.object3D.position.set(p.x * 0.8, 0.05, p.z * 0.8);
    }
    const won = game.score >= 10;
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
