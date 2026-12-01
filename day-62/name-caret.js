/* 01.12.2026 (Астамур: «мигающая чёрточка нужна вместо подчёркивания… нужно правило, потому что это везде»).
   Правило дизайн-системы «Название на месте»: у поля, где пишут или меняют название прямо на экране, нет линии и полоски снизу.
   Пока поле пустое и в нём курсор, белая чёрточка мигает перед подсказкой «Название» (слова ещё нет, Астамур 01.12.2026, 17:55);
   начал печатать — подсказка исчезает, дальше обычный белый курсор в конце текста.
   Поле новой шкалы (#dpNewArc) рисует такую чёрточку само, даже до нажатия (day-periods.css). */
(() => {
  'use strict';
  const SEL = 'input.dp-fname:not(#dpNewArc), input.dp-nmi, input.tpNameIn, input.dp-tagin, input.scTitle';
  const ctx = document.createElement('canvas').getContext('2d');
  let bar = null, field = null, raf = 0;

  function ensureBar() {
    if (bar) return bar;
    const st = document.createElement('style');
    st.textContent = '#dayNameCaret{position:fixed;z-index:2147483000;width:2px;border-radius:1px;pointer-events:none;display:none;animation:dayNameCaret 1.06s steps(1) infinite}' +
      '@keyframes dayNameCaret{50%{opacity:0}}';
    document.head.appendChild(st);
    bar = document.createElement('i');
    bar.id = 'dayNameCaret';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    return bar;
  }

  function hide() {
    if (bar) bar.style.display = 'none';
    if (field) field.style.caretColor = '';
  }

  function place() {
    raf = 0;
    const i = field;
    if (!i || document.activeElement !== i || i.value || !i.placeholder || !i.isConnected) { hide(); return; }
    const cs = getComputedStyle(i);
    const r = i.getBoundingClientRect();
    if (!r.width) { hide(); return; }
    ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    const ls = parseFloat(cs.letterSpacing) || 0;
    const w = ctx.measureText(i.placeholder).width + ls * i.placeholder.length;
    const left = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
    const right = parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth);
    const box = r.width - left - right;
    const tw = Math.min(w, box);
    const align = cs.textAlign;
    const start = align === 'center' ? (box - tw) / 2 : (align === 'right' || align === 'end') ? box - tw : 0;
    const fs = parseFloat(cs.fontSize), h = Math.round(fs * 1.15);
    const b = ensureBar();
    b.style.left = Math.round(r.left + left + start - 3) + 'px';   // 01.12.2026 (Астамур): перед подсказкой — слова ещё нет
    b.style.top = Math.round(r.top + (r.height - h) / 2) + 'px';
    b.style.height = h + 'px';
    b.style.background = cs.color;
    b.style.display = 'block';
    i.style.caretColor = 'transparent';   // настоящий курсор у iPhone в пустом поле по центру — его прячем, видна наша чёрточка перед подсказкой
    raf = requestAnimationFrame(place);   // экран прокручивается и поле растёт — чёрточка едет вместе с ним
  }

  function start(e) {
    const i = e.target;
    if (!(i instanceof HTMLInputElement) || !i.matches(SEL)) return;
    if (field && field !== i) field.style.caretColor = '';
    field = i;
    if (!raf) raf = requestAnimationFrame(place);
  }

  document.addEventListener('focusin', start);
  document.addEventListener('input', start);
  document.addEventListener('focusout', () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } hide(); field = null; });
})();
