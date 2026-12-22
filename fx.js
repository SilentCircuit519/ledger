// ===== fx.js：動畫與操作回饋 =====
(function () {
  var fx = L.fx = { prevRects: {}, prevNums: {}, dir: 0, lastAction: null, forceEnter: false };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(.2,.8,.2,1)', SPRING = 'cubic-bezier(.34,1.56,.64,1)';
  function anim(el, frames, opt) { if (!reduce && el.animate) return el.animate(frames, opt); }

  // 手機震動回饋（Android 支援；iPhone 會自動忽略）
  fx.buzz = function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) {} };

  // 記錄小工具目前位置（給 FLIP 動畫用）
  fx.capture = function () {
    fx.prevRects = {};
    document.querySelectorAll('#canvas .w').forEach(function (el) { fx.prevRects[el.dataset.wid] = el.getBoundingClientRect(); });
  };

  // 數字跳動
  function parseNum(text) {
    var m = String(text).trim().match(/^([^\d]*?)([\d,]+(?:\.\d+)?)(.*)$/);
    if (!m) return null;
    var dec = (m[2].split('.')[1] || '').length;
    var v = parseFloat(m[2].replace(/,/g, ''));
    return { pre: m[1], suf: m[3], abs: v, signed: /[−-]/.test(m[1]) ? -v : v, dec: dec };
  }
  function countUp(el, from, p) {
    if (reduce) return;
    var t0 = performance.now(), dur = 650;
    function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = from + (p.abs - from) * e;
      el.textContent = p.pre + v.toLocaleString('zh-TW', { minimumFractionDigits: p.dec, maximumFractionDigits: p.dec }) + p.suf;
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function numbers(enter) {
    var page = L.ui.page;
    var targets = [];
    document.querySelectorAll('#canvas .w').forEach(function (w) {
      w.querySelectorAll('.big.num, .mid.num, .split b').forEach(function (el, i) { targets.push([el, 'w:' + w.dataset.wid + ':' + i, w]); });
    });
    document.querySelectorAll('#view .totals b').forEach(function (el, i) { targets.push([el, 't:' + page + ':' + i, null]); });
    targets.forEach(function (t) {
      var p = parseNum(t[0].textContent); if (!p) return;
      var prev = fx.prevNums[t[1]];
      if (enter) countUp(t[0], 0, p);
      else if (prev !== undefined && prev !== p.signed) {
        countUp(t[0], Math.abs(prev), p);
        if (t[2]) { t[2].classList.remove('w-pulse'); void t[2].offsetWidth; t[2].classList.add('w-pulse'); }
      }
      fx.prevNums[t[1]] = p.signed;
    });
  }

  // 每次畫面更新後播放動畫
  fx.play = function (opt) {
    var view = L.$('#view'), canvas = L.$('#canvas');
    var enter = opt.enter || fx.forceEnter;
    if (enter) {
      view.classList.add('enter');
      clearTimeout(fx._t); fx._t = setTimeout(function () { view.classList.remove('enter'); }, 1000);
      if (canvas && fx.dir) anim(canvas, [{ opacity: 0, transform: 'translateX(' + (fx.dir * 36) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
      document.querySelectorAll('#canvas .w, #canvas .add-tile').forEach(function (el, i) {
        anim(el, [{ opacity: 0, transform: 'translateY(16px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 45, easing: EASE, fill: 'backwards' });
      });
      Array.prototype.slice.call(document.querySelectorAll('#view .row, #view .mitem, #view .card, #view .mod-row')).slice(0, 16).forEach(function (el, i) {
        anim(el, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 25, easing: EASE, fill: 'backwards' });
      });
    } else if (canvas) {
      var hadPrev = Object.keys(fx.prevRects).length > 0;
      canvas.querySelectorAll('.w').forEach(function (el) {
        var prev = fx.prevRects[el.dataset.wid], now = el.getBoundingClientRect();
        if (prev) {
          var dx = prev.left - now.left, dy = prev.top - now.top, sx = prev.width / now.width, sy = prev.height / now.height;
          if (Math.abs(dx) + Math.abs(dy) > 1 || Math.abs(sx - 1) > .01 || Math.abs(sy - 1) > .01)
            anim(el, [{ transformOrigin: 'top left', transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')' }, { transformOrigin: 'top left', transform: 'none' }], { duration: 380, easing: EASE });
        } else if (hadPrev) {
          anim(el, [{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 450, easing: SPRING });
          fx.flash(el);
        }
      });
    }
    numbers(enter);
    if (fx.highlight) {
      var hl = document.querySelector('#canvas .w[data-wid="' + fx.highlight + '"]');
      if (hl) {
        fx.flash(hl);
        var r = hl.getBoundingClientRect();
        if (r.top < 70 || r.bottom > innerHeight - 140) hl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      fx.highlight = null;
    }
    if (fx.lastAction) {
      var sel = '[data-action="' + fx.lastAction.replace(/"/g, '') + '"]', hit = document.querySelector('#view ' + sel) || document.querySelector('#editbar ' + sel);
      if (hit) anim(hit, [{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 340, easing: EASE });
      fx.lastAction = null;
    }
    fx.dir = 0; fx.forceEnter = false; fx.prevRects = {};
  };

  // 移除時先縮小淡出
  fx.out = function (el, cb) {
    if (!el || reduce || !el.animate) return cb();
    var a = el.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.8)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = cb;
  };

  // 拖曳時其他小工具滑過去
  fx.flip = function (container, mutate, skip) {
    var items = Array.prototype.filter.call(container.children, function (c) { return c !== skip && c.classList.contains('w'); });
    var before = items.map(function (el) { return el.getBoundingClientRect(); });
    mutate();
    items.forEach(function (el, i) {
      var now = el.getBoundingClientRect(), dx = before[i].left - now.left, dy = before[i].top - now.top;
      if (dx || dy) anim(el, [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 260, easing: EASE });
    });
  };

  // 小工具外框亮一下（結束後移除，才不會蓋掉晃動動畫）
  fx.flash = function (el) {
    if (!el) return;
    el.classList.remove('w-drop'); void el.offsetWidth; el.classList.add('w-drop');
    clearTimeout(el._ft); el._ft = setTimeout(function () { el.classList.remove('w-drop'); }, 1000);
  };

  // 可以「復原」的提示訊息
  L.toastUndo = function (msg, undo) {
    var el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = INFO + '<span></span><button class="undo">復原</button>';
    el.children[1].textContent = msg;
    var done = false;
    el.querySelector('.undo').addEventListener('click', function (e) {
      e.stopPropagation(); if (done) return; done = true;
      el.classList.add('out'); setTimeout(function () { el.remove(); }, 260); fx.buzz(); undo();
    });
    var box = L.$('#toast'); box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 260); }, 4500);
  };

  // 提示訊息（含打勾動畫）
  var CHECK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10" opacity=".25"/><path class="ck" d="M7 12.5l3.2 3.2L17 9"/></svg>';
  var INFO = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10" opacity=".25"/><path d="M12 8v5M12 16.5v.01"/></svg>';
  L.toast = function (msg) {
    var ok = /^已|^預算已/.test(msg);
    var el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = (ok ? CHECK : INFO) + '<span></span>'; el.lastChild.textContent = msg;
    var box = L.$('#toast'); box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    if (ok) fx.buzz();
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 260); }, 2600);
  };
})();
