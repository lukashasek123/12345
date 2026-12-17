/*
 * Vlastní komponenty aplikace. Sem píše AI agent podle PLAN.md.
 * Ukázková komponenta níže jen přepíná barvu – klidně ji smažte.
 */

AFRAME.registerComponent('zmen-barvu', {
  schema: {
    udalost: { default: 'click' }, // click | uchopeno | dotyk
    barvy: { type: 'array', default: ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f'] }
  },
  init: function () {
    var el = this.el;
    var barvy = this.data.barvy;
    var index = 0;
    el.addEventListener(this.data.udalost, function () {
      index = (index + 1) % barvy.length;
      el.setAttribute('material', 'color', barvy[index]);
    });
  }
});
