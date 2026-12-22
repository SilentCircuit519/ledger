// ===== widgets.js：核心小工具、版面畫布、拖曳排序、外觀 =====
(function () {
  var fmt = L.fmt, esc = L.esc;

  // ---- 外觀（核心個人化） ----
  L.ACCENTS = {
    green: ['墨綠', '#1f6f5c', '#e4f0ec'], indigo: ['靛藍', '#3d4fb8', '#e8eafa'], coral: ['珊瑚', '#d0603f', '#fbebe5'],
    graphite: ['石墨', '#2a2d31', '#ececec'], plum: ['梅紫', '#7b4fa6', '#f1eaf8']
  };
  L.applyAppearance = function () {
    var s = L.S.settings, a = L.ACCENTS[s.accent] || L.ACCENTS.green, r = document.documentElement;
    r.style.setProperty('--accent', a[1]); r.style.setProperty('--accent-soft', a[2]);
    r.dataset.density = s.density || 'cozy'; r.dataset.radius = s.radius || 'round';
  };

  // ---- 版面操作 ----
  L.curPage = function () {
    var ly = L.S.layout;
    return ly.pages.find(function (p) { return p.id === ly.current; }) || ly.pages[0];
  };
  L.addWidgetToCurrent = function (type, size) {
    var pg = L.curPage();
    if (pg.widgets.some(function (w) { return w.type === type; })) return null;
    var id = 'w' + Date.now() + Math.floor(Math.random() * 1000);
    pg.widgets.push({ id: id, type: type, size: size || L.widgetTypes[type].defaultSize });
    L.save();
    return id;
  };

  // ---- 核心小工具 ----
  function monthTotals(ym) { return { inc: L.sum(ym, 'income'), exp: L.sum(ym, 'expense') }; }
  var core = {
    balance: { name: '本月結餘', desc: '收入減支出', sizes: ['s', 'm'], defaultSize: 'm', render: function (_, inst) {
      var t = monthTotals(L.curYM), net = t.inc - t.exp;
      return '<div class="w-t">' + (+L.curYM.slice(5)) + ' 月結餘</div><div class="big num ' + (net < 0 ? 'neg' : '') + '">' + fmt(net) + '</div>' +
        (inst.size === 'm' ? '<div class="split"><div><span>收入</span><b class="num pos">' + fmt(t.inc) + '</b></div><div><span>支出</span><b class="num">' + fmt(t.exp) + '</b></div></div>'
          : '<div class="foot">支出 ' + fmt(t.exp) + '</div>');
    } },
    today: { name: '今日支出', desc: '今天花了多少', sizes: ['s'], defaultSize: 's', render: function () {
      var list = L.S.transactions.filter(function (t) { return t.type === 'expense' && t.date === L.TODAY; });
      return '<div class="w-t">今日支出</div><div class="big num">' + fmt(list.reduce(function (s, t) { return s + t.amount; }, 0)) + '</div><div class="foot">' + list.length + ' 筆</div>';
    } },
    'month-compare': { name: '跟上月比', desc: '本月支出和上月同期比較', sizes: ['s'], defaultSize: 's', render: function () {
      var day = L.TODAY.slice(8), prev = L.shiftYM(L.curYM, -1);
      var now = L.sum(L.curYM, 'expense');
      var before = L.S.transactions.reduce(function (s, t) { return t.type === 'expense' && t.date.startsWith(prev) && t.date.slice(8) <= day ? s + t.amount : s; }, 0);
      var diff = before ? Math.round((now - before) / before * 100) : 0;
      return '<div class="w-t">跟上月同期比</div><div class="big num ' + (diff > 0 ? 'neg' : 'pos') + '">' + (diff > 0 ? '+' : '') + diff + '%</div><div class="foot">上月同期 ' + fmt(before) + '</div>';
    } },
    'quick-add': { name: '快速記帳', desc: '不用換頁，直接在這裡記一筆', sizes: ['m'], defaultSize: 'm', render: function () {
      return '<div class="w-t">快速記一筆支出</div><div class="qa"><input id="qa-amt" type="number" inputmode="decimal" placeholder="金額">' +
        '<select id="qa-cat">' + L.S.categories.filter(function (c) { return c.type === 'expense'; }).map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') + '</select>' +
        '<button data-action="qa-save">記</button></div>';
    } },
    accounts: { name: '帳戶餘額', desc: '每個帳戶現在有多少錢', sizes: ['s', 'm'], defaultSize: 'm', render: function (_, inst) {
      var total = L.S.accounts.reduce(function (s, a) { return s + L.balance(a.id); }, 0);
      if (inst.size === 's') return '<div class="w-t">總資產</div><div class="big num">' + fmt(total) + '</div><div class="foot">' + L.S.accounts.length + ' 個帳戶</div>';
      return '<div class="w-t">帳戶餘額 <span class="num">合計 ' + fmt(total) + '</span></div>' + L.S.accounts.map(function (a) {
        var b = L.balance(a.id); return '<div class="rec-item"><span>' + esc(a.name) + '</span><b class="num ' + (b < 0 ? 'neg' : '') + '">' + fmt(b) + '</b></div>';
      }).join('');
    } },
    recent: { name: '最近紀錄', desc: '最新的幾筆收支', sizes: ['m', 'l'], defaultSize: 'm', render: function (_, inst) {
      var list = L.S.transactions.slice().sort(L.byNewest).slice(0, inst.size === 'l' ? 10 : 5);
      return '<div class="w-t">最近紀錄 <button class="link" data-action="nav:records">全部</button></div>' + (list.map(L.txRow).join('') || '<p class="muted">還沒有紀錄</p>');
    } },
    'category-top': { name: '分類排行', desc: '本月哪些分類花最多', sizes: ['m', 'l'], defaultSize: 'm', render: function (_, inst) {
      var by = {}, total = 0;
      L.S.transactions.forEach(function (t) { if (t.type === 'expense' && t.date.startsWith(L.curYM)) { by[t.categoryId] = (by[t.categoryId] || 0) + t.amount; total += t.amount; } });
      var arr = Object.keys(by).map(function (k) { return [+k, by[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, inst.size === 'l' ? 10 : 4);
      var max = arr.length ? arr[0][1] : 1;
      return '<div class="w-t">本月分類排行</div>' + (arr.map(function (x) {
        return '<div class="hbar"><span>' + esc(L.cat(x[0]).name) + '</span><div class="track"><i style="width:' + (x[1] / max * 100) + '%"></i></div><b class="num">' + fmt(x[1]) + '</b></div>';
      }).join('') || '<p class="muted">這個月還沒有支出</p>');
    } }
  };
  Object.keys(core).forEach(function (k) { core[k].module = null; L.registerWidget(k, core[k]); });

  // ---- 畫布 ----
  var SZ = { s: '小', m: '中', l: '大' };
  L.renderCanvas = function () {
    var pg = L.curPage(), editing = L.ui.editing;
    var ws = pg.widgets.filter(function (w) { return L.widgetAvailable(w.type); });
    var html = ws.map(function (w) {
      var def = L.widgetTypes[w.type];
      if (def.sizes.indexOf(w.size) < 0) w.size = def.defaultSize;
      var api = def.module ? L.api(def.module) : null;
      var inner = L.safe(def.module || w.type, function () { return def.render(api, w); });
      var ctl = '<button class="ctl rm" data-action="w-rm:' + w.id + '" title="移除">×</button>' +
        (def.sizes.length > 1 ? '<div class="ctl sz">' + def.sizes.map(function (s) {
          return '<button class="' + (w.size === s ? 'on' : '') + '" data-action="w-size:' + w.id + ':' + s + '">' + SZ[s] + '</button>';
        }).join('') + '</div>' : '');
      return '<div class="w ' + w.size + '" data-wid="' + w.id + '">' + ctl + inner + '</div>';
    }).join('');
    if (!ws.length && !editing) html = '<div class="empty">這個頁面還沒有小工具<br>點右上角「編輯」開始排版</div>';
    if (editing) html += '<button class="add-tile" data-action="w-pick">＋ 新增小工具</button>';
    return '<div class="canvas" id="canvas">' + html + '</div>';
  };

  // ---- 拖曳排序（編輯模式） ----
  // 做法：按住後產生一個跟著手指走的「分身」，原本的位置變成虛線空位；
  // 判斷位置用「排好之後的座標」而不是動畫中的座標，避免來回跳動。
  var drag = null, EASE = 'cubic-bezier(.2,.8,.2,1)';
  function items(canvas) { return Array.prototype.filter.call(canvas.children, function (c) { return c.classList.contains('w'); }); }
  function pageRect(el) { var r = el.getBoundingClientRect(); return { l: r.left + scrollX, t: r.top + scrollY, w: r.width, h: r.height }; }
  function cacheRects() { drag.rects = items(drag.canvas).map(function (el) { return { el: el, r: pageRect(el) }; }); }

  function reorder(mutate) {
    var list = items(drag.canvas), before = list.map(function (el) { return el.getBoundingClientRect(); });
    mutate();
    cacheRects();
    list.forEach(function (el, i) {
      var now = el.getBoundingClientRect(), dx = before[i].left - now.left, dy = before[i].top - now.top;
      if (dx || dy) el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 240, easing: EASE });
    });
    L.fx.buzz(4);
  }

  function hitTest() {
    var ph = drag.el, canvas = drag.canvas;
    var others = drag.rects.filter(function (o) { return o.el !== ph; });
    if (!others.length) return;
    // 偵測點：往上拖用分身的上緣、往下拖用下緣，長條小工具也能輕鬆拖到最上面
    var g = drag.ghost.getBoundingClientRect(), inset = Math.min(28, g.height / 3);
    var py = (drag.dir < 0 ? g.top + inset : drag.dir > 0 ? g.bottom - inset : drag.y) + scrollY;
    var px = drag.x + scrollX;
    var dragFull = !ph.classList.contains('s');
    function isFull(el) { return !el.classList.contains('s'); }
    function move(ref) { // ref = 要插在誰前面（null 表示最後）
      if (ph.nextElementSibling === ref || (ref === null && others[others.length - 1].el.nextElementSibling === ph)) return;
      if (ref === ph) return;
      reorder(function () { canvas.insertBefore(ph, ref || others[others.length - 1].el.nextSibling); });
    }

    var first = others[0], last = others[others.length - 1];
    if (py < first.r.t || (dragFull && py < first.r.t + Math.min(first.r.h / 2, 40))) return move(first.el);   // 拖到最上面
    if (py > last.r.t + last.r.h) return move(null);                                  // 拖到最下面

    var hit = others.find(function (o) { return px >= o.r.l && px <= o.r.l + o.r.w && py >= o.r.t && py <= o.r.t + o.r.h; })
      || others.find(function (o) { return py >= o.r.t && py <= o.r.t + o.r.h; });   // 手指在空白處時，用同一列來判斷
    if (!hit) return;
    var upper = py < hit.r.t + hit.r.h / 2;
    if (dragFull || isFull(hit.el)) {
      // 長條：以「整列」為單位，插在這一列的前面或後面
      var row = others.filter(function (o) { return Math.abs(o.r.t - hit.r.t) < 4; });
      if (upper) move(row[0].el);
      else { var after = row[row.length - 1].el.nextElementSibling; move(after === ph ? ph.nextElementSibling : after); }
    } else {
      var left = px < hit.r.l + hit.r.w / 2;
      if (left) move(hit.el);
      else { var nx = hit.el.nextElementSibling; move(nx === ph ? ph.nextElementSibling : nx); }
    }
  }

  function autoScroll() {
    if (!drag || !drag.started) return;
    var edge = 110, bottom = innerHeight - 150, v = 0;
    if (drag.y < edge) v = -Math.ceil((edge - drag.y) / 5);
    else if (drag.y > bottom) v = Math.ceil((drag.y - bottom) / 5);
    if (v) { drag.dir = v < 0 ? -1 : 1; scrollBy(0, v); hitTest(); }
    drag.raf = requestAnimationFrame(autoScroll);
  }

  function start() {
    var el = drag.el, r = el.getBoundingClientRect();
    drag.started = true;
    if (drag.press) drag.press.cancel();
    drag.ox = drag.sx - r.left; drag.oy = drag.sy - r.top;
    var g = el.cloneNode(true);
    g.classList.remove('w-new', 'w-pulse', 'w-drop');
    g.classList.add('drag-ghost');
    g.style.width = r.width + 'px'; g.style.height = r.height + 'px';
    g.style.left = r.left + 'px'; g.style.top = r.top + 'px';
    document.body.appendChild(g);
    drag.ghost = g;
    drag.lift = g.animate([{ transform: 'scale(1) rotate(0)' }, { transform: 'scale(1.05) rotate(1.2deg)' }], { duration: 220, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' });
    el.classList.add('ph');
    drag.canvas.classList.add('is-dragging');
    cacheRects();
    L.fx.buzz(12);
    drag.raf = requestAnimationFrame(autoScroll);
  }

  document.addEventListener('pointerdown', function (e) {
    if (!L.ui.editing || drag) return;
    var w = e.target.closest('#canvas .w');
    if (!w || e.target.closest('.ctl')) return;
    e.preventDefault();
    drag = { el: w, canvas: L.$('#canvas'), sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, started: false, id: e.pointerId };
    // 按下去先縮一點，讓用戶知道「抓到了」
    drag.press = w.animate([{ transform: 'scale(1)' }, { transform: 'scale(.96)' }], { duration: 140, easing: EASE, fill: 'forwards' });
    // 按住不動 250ms 也直接拿起來
    drag.timer = setTimeout(function () { if (drag && !drag.started) start(); }, 250);
  });

  document.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dy = e.clientY - drag.y;
    if (Math.abs(dy) > 1) drag.dir = dy < 0 ? -1 : 1;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.started) {
      if (Math.abs(drag.x - drag.sx) + Math.abs(drag.y - drag.sy) < 6) return;
      clearTimeout(drag.timer); start();
    }
    e.preventDefault();
    drag.ghost.style.left = (drag.x - drag.ox) + 'px';
    drag.ghost.style.top = (drag.y - drag.oy) + 'px';
    hitTest();
  }, { passive: false });
  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    var d = drag; drag = null;
    clearTimeout(d.timer); cancelAnimationFrame(d.raf);
    if (!d.started) {
      // 只是點一下：彈回原狀
      if (d.press) d.press.cancel();
      d.el.animate([{ transform: 'scale(.96)' }, { transform: 'scale(1.02)' }, { transform: 'scale(1)' }], { duration: 260, easing: EASE });
      return;
    }
    // 分身飛回空位，再放下
    var target = d.el.getBoundingClientRect(), g = d.ghost;
    var dx = target.left - parseFloat(g.style.left), dy = target.top - parseFloat(g.style.top);
    if (d.lift) d.lift.cancel();
    var fly = g.animate([
      { transform: 'scale(1.05) rotate(1.2deg)' },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1) rotate(0)' }
    ], { duration: 220, easing: EASE, fill: 'forwards' });
    fly.onfinish = function () {
      g.remove();
      d.el.classList.remove('ph');
      d.canvas.classList.remove('is-dragging');
      d.el.animate([{ transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      L.fx.flash(d.el);
    };
    var order = items(d.canvas).map(function (el) { return el.dataset.wid; });
    var pg = L.curPage();
    pg.widgets.sort(function (a, b) {
      var ia = order.indexOf(a.id), ib = order.indexOf(b.id);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    });
    L.save(); L.fx.buzz(10);
  }
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
})();
