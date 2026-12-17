/*
 * Ovládání pro Meta Quest 3 bez ovladačů (sledování rukou).
 * NEUPRAVOVAT – připravil učitel. Použití je popsané v .github/copilot-instructions.md.
 *
 *  class="clickable"  -> událost "click"     (namiř paprskem z ruky + štípni prsty; na PC klik myší na objekt)
 *  grabbable          -> události "uchopeno" / "pusteno" (chycení rukou, jen v brýlích)
 *  dotyk              -> událost "dotyk"     (dotek prstem; na PC se simuluje klikem)
 *  tlacitko           -> jako dotyk + i paprsek se štípnutím; při zmáčknutí lehce zajede a vyjede
 */

// Je hráč v brýlích (VR i AR)? Na PC a ve 2D prohlížeči Questu vrací false.
function veBrylich(scena) {
  return !!(scena.xrSession && scena.renderer && scena.renderer.xr.isPresenting);
}

// Kurzor myši: na PC i ve 2D prohlížeči Questu míří tam, kam ukazuje myš / paprsek ruky
// (ne do středu pohledu). V brýlích se vypne, tam se míří paprsky z rukou (paprsek-ruky).
AFRAME.registerComponent('kurzor-mysi', {
  schema: {
    objekty: { default: '.clickable' },
    dosah: { default: 20 }
  },
  init: function () {
    this.zapnuto = false;
    this.zapni();
  },
  zapni: function () {
    this.el.setAttribute('raycaster', { objects: this.data.objekty, far: this.data.dosah, enabled: true });
    this.el.setAttribute('cursor', { rayOrigin: 'mouse', fuse: false });
    this.zapnuto = true;
  },
  vypni: function () {
    this.el.removeAttribute('cursor');
    this.el.setAttribute('raycaster', 'enabled', false);
    this.zapnuto = false;
  },
  tick: function () {
    // Kontrola každý snímek – nezáleží na pořadí událostí enter-vr / exit-vr.
    var vr = veBrylich(this.el.sceneEl);
    if (vr && this.zapnuto) { this.vypni(); }
    if (!vr && !this.zapnuto) { this.zapni(); }
  }
});

// Paprsek z ruky (v brýlích) – stejný systémový paprsek jako v menu Questu (targetRaySpace).
// Štípnutí té ruky (systémová WebXR událost "select") vyvolá "click" na .clickable objektu,
// na který paprsek míří. Na cíli vznikají i "mouseenter" / "mouseleave" jako u myši na PC.
// Entita musí být přímo uvnitř #hrac (póza paprsku je v jeho souřadnicích).
AFRAME.registerComponent('paprsek-ruky', {
  schema: {
    ruka: { default: 'right', oneOf: ['left', 'right'] },
    objekty: { default: '.clickable' },
    dosah: { default: 20 },
    barva: { default: '#ffffff' },
    barvaNajeti: { default: '#4caf50' }
  },
  init: function () {
    var self = this;
    var el = this.el;
    var data = this.data;
    this.aktivni = false;
    this.session = null;
    this.cil = null;        // objekt, na který paprsek právě míří
    this.stisknuto = null;  // objekt, na kterém začalo štípnutí

    el.setAttribute('raycaster', {
      objects: data.objekty, far: data.dosah, enabled: false,
      showLine: false, lineColor: data.barva, lineOpacity: 0.8
    });

    // Tečka v místě, kam paprsek míří.
    this.tecka = document.createElement('a-sphere');
    this.tecka.setAttribute('radius', 0.012);
    this.tecka.setAttribute('material', { shader: 'flat', color: data.barvaNajeti, depthTest: false });
    this.tecka.object3D.visible = false;
    this.tecka.object3D.renderOrder = 999;
    el.sceneEl.appendChild(this.tecka);

    // Štípnutí posílá Quest jako WebXR "select". Komponentu A-Frame "cursor" nepoužíváme,
    // protože ta ve VR reaguje na štípnutí KTERÉKOLI ruky – klikaly by oba paprsky.
    this.onSelectStart = function (e) {
      if (!self.jeMojeRuka(e)) { return; }
      // Ruka je u objektu, který jde chytit – štípnutí ho chytí, neklikáme.
      if (self.drziObjekt()) { return; }
      self.stisknuto = self.cil;
      if (self.cil) { self.cil.emit('mousedown', { cursorEl: el }); }
    };
    this.onSelectEnd = function (e) {
      if (!self.jeMojeRuka(e)) { return; }
      var stisknuto = self.stisknuto;
      self.stisknuto = null;
      if (!stisknuto) { return; }
      stisknuto.emit('mouseup', { cursorEl: el });
      if (stisknuto === self.cil) { stisknuto.emit('click', { cursorEl: el }); }
    };
  },
  jeMojeRuka: function (e) {
    var zdroj = e.inputSource;
    return !!(zdroj && zdroj.hand && zdroj.handedness === this.data.ruka);
  },
  // Paprsek najel na jiný objekt (nebo z objektu sjel) – stejné události jako myš.
  nastavCil: function (novy) {
    if (novy === this.cil) { return; }
    if (this.cil) { this.cil.emit('mouseleave', { cursorEl: this.el }); }
    this.cil = novy;
    if (novy) { novy.emit('mouseenter', { cursorEl: this.el }); }
    this.el.setAttribute('raycaster', 'lineColor', novy ? this.data.barvaNajeti : this.data.barva);
  },
  drziObjekt: function () {
    var ruce = this.el.sceneEl.querySelectorAll('[hand-tracking-grab-controls]');
    for (var i = 0; i < ruce.length; i++) {
      var chyceni = ruce[i].components['hand-tracking-grab-controls'];
      if (chyceni && chyceni.data.hand === this.data.ruka && chyceni.collidedEl) { return true; }
    }
    return false;
  },
  // Při vstupu do VR / odchodu z něj přepojí posluchače na aktuální WebXR session.
  napojSession: function (session) {
    if (this.session) {
      this.session.removeEventListener('selectstart', this.onSelectStart);
      this.session.removeEventListener('selectend', this.onSelectEnd);
    }
    this.session = session;
    if (session) {
      session.addEventListener('selectstart', this.onSelectStart);
      session.addEventListener('selectend', this.onSelectEnd);
    }
  },
  nastavAktivni: function (aktivni) {
    if (aktivni === this.aktivni) { return; }
    this.aktivni = aktivni;
    this.el.setAttribute('raycaster', { enabled: aktivni, showLine: aktivni });
    if (!aktivni) {
      this.tecka.object3D.visible = false;
      this.nastavCil(null);
      this.stisknuto = null;
    }
  },
  najdiRuku: function (session) {
    var zdroje = session.inputSources;
    for (var i = 0; i < zdroje.length; i++) {
      if (zdroje[i].hand && zdroje[i].handedness === this.data.ruka) { return zdroje[i]; }
    }
    return null;
  },
  tick: function () {
    var scena = this.el.sceneEl;
    var session = veBrylich(scena) ? scena.xrSession : null;
    if (session !== this.session) { this.napojSession(session); }
    var snimek = scena.frame;
    var zdroj = session && snimek ? this.najdiRuku(session) : null;
    var poza = zdroj && snimek.getPose(zdroj.targetRaySpace, scena.renderer.xr.getReferenceSpace());
    if (!poza) { this.nastavAktivni(false); return; }
    this.nastavAktivni(true);

    var p = poza.transform.position;
    var q = poza.transform.orientation;
    this.el.object3D.position.set(p.x, p.y, p.z);
    this.el.object3D.quaternion.set(q.x, q.y, q.z, q.w);

    var raycaster = this.el.components.raycaster;
    var zasah = raycaster && raycaster.intersections[0];
    // intersectedEls dohledá entitu i u složených 3D modelů (zasažená může být jen jejich část).
    this.nastavCil(zasah ? raycaster.intersectedEls[0] : null);
    if (zasah) { this.tecka.object3D.position.copy(zasah.point); }
    this.tecka.object3D.visible = !!zasah;
  },
  remove: function () {
    this.nastavCil(null);
    this.napojSession(null);
    if (this.tecka.parentNode) { this.tecka.parentNode.removeChild(this.tecka); }
  }
});

// Přeposílá chycení/puštění z ruky na chycený objekt jako "uchopeno" / "pusteno".
AFRAME.registerSystem('uchopeni', {
  init: function () {
    // A-Frame vkládá "zápěstí" (sem se přichytí chycený objekt) přímo do scény, ne do hráče.
    // Hráč (#hrac) je ale posunutý dolů (nižší pohled), proto zápěstí přesuneme k hráči,
    // jinak by chycený objekt po chycení uskočil o posun hráče.
    var scena = this.el;
    scena.addEventListener('loaded', function () {
      var ruce = scena.querySelectorAll('[hand-tracking-grab-controls]');
      for (var i = 0; i < ruce.length; i++) {
        var ovladani = ruce[i].components['hand-tracking-controls'];
        if (ovladani && ovladani.wristObject3D) { ruce[i].object3D.parent.add(ovladani.wristObject3D); }
      }
    });
    this.el.addEventListener('grabstarted', function (evt) {
      if (!evt.target.hasAttribute('hand-tracking-grab-controls')) { return; }
      evt.detail.grabbedEl.emit('uchopeno', { ruka: evt.target });
    });
    this.el.addEventListener('grabended', function (evt) {
      if (!evt.target.hasAttribute('hand-tracking-grab-controls')) { return; }
      evt.detail.grabbedEl.emit('pusteno', { ruka: evt.target });
    });
  }
});

// Vyvolá událost "dotyk", když se objektu dotkne kterýkoli prst (bříško i špička).
// Počítá se s tloušťkou prstu, kterou hlásí sledování rukou.
var SPICKY_PRSTU = [4, 9, 14, 19, 24]; // palec, ukazováček, prostředníček, prsteníček, malíček (WebXR)
AFRAME.registerComponent('dotyk', {
  schema: {
    okraj: { default: 0.005 } // tolerance navíc k tloušťce prstu, v metrech
  },
  init: function () {
    var el = this.el;
    this.box = new THREE.Box3();
    this.bod = new THREE.Vector3();
    this.posun = new THREE.Vector3();
    this.dotykano = false;
    this.ruce = el.sceneEl.querySelectorAll('[hand-tracking-grab-controls]');
    // Na PC (mimo VR) jde dotyk vyzkoušet kliknutím.
    el.classList.add('clickable');
    el.addEventListener('click', function () {
      if (!veBrylich(el.sceneEl)) { el.emit('dotyk'); }
    });
  },
  tick: function () {
    if (!veBrylich(this.el.sceneEl)) { return; }
    var dotyka = false;
    this.box.setFromObject(this.el.object3D).expandByScalar(this.data.okraj);
    // Zajeté tlačítko: hlídáme dotyk v klidové poloze, jinak by se s prstem
    // položeným na tlačítku mačkalo pořád dokola (zajede pryč od prstu a zase najede).
    var tlacitko = this.el.components.tlacitko;
    if (tlacitko) { this.box.translate(this.posun.set(0, tlacitko.posun, 0)); }
    for (var i = 0; i < this.ruce.length && !dotyka; i++) {
      var ruka = this.ruce[i];
      var ovladani = ruka.components['hand-tracking-controls'];
      if (!ovladani || !ovladani.hasPoses) { continue; }
      var klouby = ovladani.jointPoses;
      for (var j = 0; j < SPICKY_PRSTU.length; j++) {
        var k = SPICKY_PRSTU[j];
        var o = k * 16 + 12; // poloha v matici 4x4
        this.bod.set(klouby[o], klouby[o + 1], klouby[o + 2]);
        ruka.object3D.localToWorld(this.bod);
        // Kloub je uprostřed prstu – dotyk je, když je povrch prstu u objektu.
        var tloustka = ovladani.jointRadii[k] || 0.008;
        if (this.box.distanceToPoint(this.bod) <= tloustka) { dotyka = true; break; }
      }
    }
    if (dotyka && !this.dotykano) { this.el.emit('dotyk'); }
    this.dotykano = dotyka;
  }
});

// Tlačítko: při dotyku prstem, kliknutí paprskem z ruky (na PC kliknutím myší)
// lehce zajede a zase vyjede.
// Samo přidá "dotyk", takže stačí napsat jen atribut tlacitko a poslouchat událost "dotyk".
AFRAME.registerComponent('tlacitko', {
  schema: {
    hloubka: { default: 0.015 }, // o kolik metrů zajede
    dolu: { default: 80 },       // ms – zajetí
    nahoru: { default: 180 }     // ms – vyjetí
  },
  init: function () {
    var self = this;
    if (!this.el.hasAttribute('dotyk')) { this.el.setAttribute('dotyk', ''); }
    // V brýlích jde tlačítko zmáčknout i na dálku – paprskem z ruky a štípnutím.
    // (Na PC dělá z kliknutí dotyk už komponenta dotyk.)
    this.el.addEventListener('click', function () {
      if (veBrylich(self.el.sceneEl)) { self.el.emit('dotyk'); }
    });
    this.vychoziY = null;
    this.posun = 0; // o kolik je teď zajeté (čte komponenta dotyk)
    this.cas = -1;  // -1 = tlačítko stojí
    this.el.addEventListener('dotyk', function () {
      if (self.vychoziY === null) { self.vychoziY = self.el.object3D.position.y; }
      self.cas = 0;
    });
  },
  tick: function (t, dt) {
    if (this.cas < 0) { return; }
    var d = this.data;
    this.cas += dt;
    var posun;
    if (this.cas < d.dolu) {
      posun = this.cas / d.dolu;                      // zajíždí
    } else if (this.cas < d.dolu + d.nahoru) {
      posun = 1 - (this.cas - d.dolu) / d.nahoru;     // vyjíždí
    } else {
      posun = 0;
      this.cas = -1;                                  // hotovo
    }
    this.posun = posun * d.hloubka;
    this.el.object3D.position.y = this.vychoziY - this.posun;
  }
});
