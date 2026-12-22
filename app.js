// ===== app.js：畫面切換、操作處理、啟動 =====
(function () {
  var TITLES = { home: '記帳', records: '紀錄', add: '記一筆', market: '模組', detail: '', settings: '設定' };
  var PAGES = { home: L.pageHome, records: L.pageRecords, add: L.pageAdd, market: L.pageMarket, detail: L.pageDetail, settings: L.pageSettings };
  function ico(d) { return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; }
  var TABS = [
    ['home', ico('<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="18" height="7.5" rx="2"/>'), '版面'],
    ['records', ico('<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r=".8"/><circle cx="4" cy="12" r=".8"/><circle cx="4" cy="18" r=".8"/>'), '紀錄'],
    ['add', ico('<path d="M12 5v14M5 12h14"/>'), ''],
    ['market', ico('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>'), '模組'],
    ['settings', ico('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'), '設定']
  ];
  var lastPage = null, lastActive = null;

  L.render = function () {
    var p = L.ui.page, back = p === 'detail' ? 'market' : (p === 'add' && L.draft.id ? 'records' : null);
    var samePage = lastPage === p;
    if (samePage) L.fx.capture();
    L.$('#top').innerHTML = (back ? '<button class="ibtn" data-action="nav:' + back + '">‹</button>' : '') +
      '<h1>' + (p === 'add' && L.draft.id ? '編輯紀錄' : TITLES[p]) + '</h1>' +
      (p === 'home' ? '<button class="ibtn ' + (L.ui.editing ? 'solid' : '') + '" data-action="edit-toggle">' + (L.ui.editing ? '完成' : '編輯') + '</button>' : '');
    var view = L.$('#view');
    view.innerHTML = PAGES[p]();
    view.classList.toggle('editing', p === 'home' && L.ui.editing);
    if (lastPage !== p) { view.classList.remove('view'); void view.offsetWidth; view.classList.add('view'); lastPage = p; }
    var active = p === 'detail' ? 'market' : p;
    if (active !== lastActive) {
      lastActive = active;
      L.$('#tabbar').innerHTML = TABS.map(function (t) {
        return '<button class="' + (t[0] === 'add' ? 'plus ' : '') + (active === t[0] ? 'on' : '') + '" data-action="nav:' + t[0] + '">' + (t[0] === 'add' ? '<span>' + t[1] + '</span>' : t[1] + t[2]) + '</button>';
      }).join('');
    }
    var wantBar = p === 'home' && L.ui.editing, bar = L.$('#editbar .editbar');
    var barHtml = '<button data-action="w-pick">＋ 小工具</button><button data-action="pg-rename">改頁名</button>' +
      (L.S.layout.pages.length > 1 ? '<button data-action="pg-del">刪除頁面</button>' : '') + '<button class="done" data-action="edit-toggle">完成</button>';
    if (wantBar && bar) bar.innerHTML = barHtml;
    else if (wantBar) L.$('#editbar').innerHTML = '<div class="editbar">' + barHtml + '</div>';
    else if (bar) L.fx.out(bar, function () { L.$('#editbar').innerHTML = ''; });
    L.fx.play({ enter: !samePage });
  };

  function nav(page) {
    if (page === 'add') L.newDraft();
    if (page !== 'home') L.ui.editing = false;
    L.ui.page = page; L.render(); window.scrollTo(0, 0);
  }

  // ---- 底部彈出視窗 ----
  var modalBtns = [], modalToken = 0;
  function modal(title, body, buttons) {
    modalBtns = buttons || []; modalToken++;
    L.$('#modal').classList.remove('closing');
    L.$('#modal').innerHTML = '<div class="sheet-back" data-action="modal-close"></div><div class="sheet"><h3>' + title + '</h3>' + body +
      modalBtns.map(function (b, i) { return '<button class="btn ' + (b.cls || '') + '" data-action="modal:' + i + '">' + b.label + '</button>'; }).join('') +
      '<button class="btn ghost" data-action="modal-close">取消</button></div>';
    L.$('#modal').classList.add('open');
    var inp = L.$('#modal input.txt'); if (inp) inp.focus();
  }
  function closeModal() {
    var m = L.$('#modal'); if (!m.classList.contains('open')) return;
    var tk = ++modalToken; m.classList.add('closing');
    setTimeout(function () { if (tk !== modalToken) return; m.classList.remove('open', 'closing'); m.innerHTML = ''; }, 220);
  }

  function widgetPicker() {
    var pg = L.curPage(), used = pg.widgets.map(function (w) { return w.type; });
    var groups = {};
    Object.keys(L.widgetTypes).forEach(function (k) {
      if (!L.widgetAvailable(k)) return;
      var t = L.widgetTypes[k], g = t.module ? L.getMod(t.module).name : '內建';
      (groups[g] = groups[g] || []).push(k);
    });
    var body = Object.keys(groups).map(function (g) {
      return '<div class="pick-group">' + L.esc(g) + '</div><div class="card">' + groups[g].map(function (k) {
        var t = L.widgetTypes[k], has = used.indexOf(k) >= 0;
        return '<div class="rec-item"><span><b style="font-weight:500">' + L.esc(t.name) + '</b><br><span class="muted">' + L.esc(t.desc) + '</span></span>' +
          (has ? '<span class="muted">已加入</span>' : '<button class="pill get" style="color:var(--accent)" data-action="w-add:' + k + '">加入</button>') + '</div>';
      }).join('') + '</div>';
    }).join('') + '<button class="btn" style="margin-top:14px" data-action="nav:market">到模組市場找更多小工具 ›</button>';
    modal('新增小工具到「' + L.esc(pg.name) + '」', body, []);
  }

  function saveTx() {
    var d = L.draft, amount = Math.round(parseFloat(d.amount) * 100);
    if (!(amount > 0)) return L.toast('請輸入金額');
    if (d.type === 'transfer' && d.accountId === d.toAccountId) return L.toast('轉出和轉入帳戶不能一樣');
    var t = { type: d.type, amount: amount, accountId: d.accountId, date: d.date || L.TODAY, note: d.note.trim(),
      categoryId: d.type === 'transfer' ? null : d.categoryId, toAccountId: d.type === 'transfer' ? d.toAccountId : null };
    if (d.id) { t.id = d.id; L.updateTx(t); L.toast('已儲存修改'); nav('records'); }
    else { L.addTx(t); L.toast('已記下 ' + L.fmt(amount)); nav('home'); }
  }

  function exportData() {
    L.S.settings.lastBackup = L.TODAY; L.save();
    var blob = new Blob([JSON.stringify({ schemaVersion: 2, exportedAt: new Date().toISOString(), data: L.S }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '記帳備份-' + L.TODAY + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    L.toast('備份檔已匯出'); L.render();
  }
  function importData(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var o = JSON.parse(r.result);
        if (!o.data || !Array.isArray(o.data.transactions) || !o.data.layout) throw new Error('格式不符');
        L.S = o.data; L.save(); L.applyAppearance(); L.activateAll(); L.toast('已還原 ' + L.S.transactions.length + ' 筆紀錄'); nav('home');
      } catch (e) { L.toast('這個檔案不是有效的備份檔'); }
    };
    r.readAsText(file);
  }

  // ---- 所有點擊都在這裡處理 ----
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation();
    var parts = el.dataset.action.split(':'), a = parts[0], arg = parts.slice(1).join(':');
    var ly = L.S.layout, pg = L.curPage();
    if (a !== 'nav' && a !== 'modal-close') L.fx.lastAction = el.dataset.action;
    switch (a) {
      case 'nav': closeModal(); nav(arg); break;
      case 'edit-toggle':
        L.ui.editing = !L.ui.editing; L.fx.buzz(); L.render();
        if (L.ui.editing) { var v = L.$('#view'); v.classList.add('edit-enter'); setTimeout(function () { v.classList.remove('edit-enter'); }, 500); }
        break;
      case 'pg':
        var oi = ly.pages.indexOf(pg), ni = ly.pages.findIndex(function (x) { return x.id === arg; });
        if (ni === oi) break;
        L.fx.dir = ni > oi ? 1 : -1; L.fx.forceEnter = true;
        ly.current = arg; L.save(); L.render(); break;
      case 'pg-add':
        modal('新增頁面', '<input class="txt" id="pg-name" placeholder="頁面名稱，例如：旅行">', [{ label: '建立', cls: 'primary', fn: function (name) {
          var id = 'p' + Date.now(); ly.pages.push({ id: id, name: name || '新頁面', widgets: [] }); ly.current = id; L.save(); L.render();
        } }]); break;
      case 'pg-rename':
        modal('頁面名稱', '<input class="txt" id="pg-name" value="' + L.esc(pg.name) + '">', [{ label: '儲存', cls: 'primary', fn: function (name) {
          if (name) { pg.name = name; L.save(); L.render(); }
        } }]); break;
      case 'pg-del':
        modal('刪除「' + L.esc(pg.name) + '」頁面？', '<p>只會刪除版面，不會刪除任何收支紀錄。</p>', [{ label: '刪除', cls: 'danger', fn: function () {
          ly.pages = ly.pages.filter(function (p) { return p.id !== pg.id; }); ly.current = ly.pages[0].id; L.save(); L.render();
        } }]); break;
      case 'w-pick': widgetPicker(); break;
      case 'w-add':
        var nid = L.addWidgetToCurrent(arg); closeModal();
        L.fx.highlight = nid; L.fx.buzz(); L.render(); L.toast('已加入「' + L.widgetTypes[arg].name + '」'); break;
      case 'w-rm':
        L.fx.buzz();
        var idx = pg.widgets.findIndex(function (w) { return w.id === arg; }), removed = pg.widgets[idx], rpg = pg;
        L.fx.out(el.closest('.w'), function () {
          rpg.widgets = rpg.widgets.filter(function (w) { return w.id !== arg; }); L.save(); L.render();
          L.toastUndo('已移除「' + L.widgetTypes[removed.type].name + '」', function () {
            rpg.widgets.splice(Math.min(idx, rpg.widgets.length), 0, removed); L.save();
            L.fx.highlight = removed.id; L.render();
          });
        });
        break;
      case 'w-size':
        var sp = arg.split(':'), w = pg.widgets.find(function (x) { return x.id === sp[0]; });
        if (w && w.size !== sp[1]) { w.size = sp[1]; L.save(); L.fx.highlight = w.id; L.fx.buzz(); L.render(); } break;
      case 'qa-save':
        var v = parseFloat(L.$('#qa-amt').value);
        if (!(v > 0)) { L.toast('請輸入金額'); break; }
        var cid = +L.$('#qa-cat').value;
        L.addTx({ type: 'expense', amount: Math.round(v * 100), categoryId: cid, accountId: 1, date: L.TODAY, note: '' });
        L.toast('已記下 ' + L.cat(cid).name + ' ' + L.fmt(Math.round(v * 100))); L.render(); break;
      case 'set': var kv = arg.split(':'); L.S.settings[kv[0]] = kv[1]; L.save(); L.applyAppearance(); L.render(); break;
      case 'month': L.ui.ym = L.shiftYM(L.ui.ym, +arg); L.render(); break;
      case 'filter': L.ui.filter = arg; L.render(); break;
      case 'mcat': L.ui.mcat = arg; L.render(); break;
      case 'type':
        L.draft.type = arg;
        var first = L.S.categories.find(function (c) { return c.type === arg; });
        if (first) L.draft.categoryId = first.id;
        if (arg === 'transfer' && L.draft.toAccountId === L.draft.accountId) L.draft.toAccountId = L.S.accounts.find(function (x) { return x.id !== L.draft.accountId; }).id;
        L.render(); break;
      case 'cat': L.draft.categoryId = +arg; L.render(); break;
      case 'save-tx': saveTx(); break;
      case 'edit':
        if (L.ui.editing) break;
        var t = L.S.transactions.find(function (x) { return x.id === +arg; });
        L.draft = { id: t.id, type: t.type, amount: String(t.amount / 100), categoryId: t.categoryId || 1, accountId: t.accountId, toAccountId: t.toAccountId || 2, date: t.date, note: t.note || '' };
        L.ui.page = 'add'; L.render(); window.scrollTo(0, 0); break;
      case 'delete-tx':
        modal('刪除這筆紀錄？', '<p>刪除後無法復原。</p>', [{ label: '刪除', cls: 'danger', fn: function () { L.deleteTx(L.draft.id); L.toast('已刪除'); nav('records'); } }]); break;
      case 'detail': L.ui.detail = arg; L.ui.page = 'detail'; L.render(); window.scrollTo(0, 0); break;
      case 'install':
        if (el.classList.contains('loading')) break;
        el.classList.add('loading'); if (el.classList.contains('pill')) el.textContent = '';
        setTimeout(function () { L.install(arg); L.render(); }, 500); break;
      case 'bundle':
        if (el.classList.contains('loading')) break;
        el.classList.add('loading'); el.textContent = '安裝中…';
        setTimeout(function () {
          var b = L.BUNDLES[+arg]; b.ids.forEach(function (id) { L.install(id, true); });
          L.toast('已安裝「' + b.name + '」，小工具已加到目前的頁面'); L.render();
        }, 700); break;
      case 'uninstall':
        var m = L.getMod(arg), deps = L.dependents(arg);
        if (deps.length) { L.toast('請先移除「' + deps.map(function (x) { return L.getMod(x).name; }).join('、') + '」'); break; }
        modal('移除「' + m.name + '」？', '<p>它提供的小工具會從版面上拿掉。已經記下的收支紀錄不會被刪除。</p>', [
          { label: '移除並刪除模組資料', cls: 'danger', fn: function () { L.uninstall(arg, true); L.render(); } },
          { label: '移除但保留資料', fn: function () { L.uninstall(arg, false); L.render(); } }
        ]); break;
      case 'modal':
        var btn = modalBtns[+arg], inp = L.$('#modal input.txt'), val = inp ? inp.value.trim() : '';
        closeModal(); if (btn) btn.fn(val); break;
      case 'modal-close': closeModal(); break;
      case 'add-account':
        var name = L.$('#acc-name').value.trim(), init = parseFloat(L.$('#acc-init').value) || 0;
        if (!name) { L.toast('請輸入帳戶名稱'); break; }
        L.S.accounts.push({ id: Math.max.apply(null, L.S.accounts.map(function (x) { return x.id; })) + 1, name: name, type: 'cash', initial: Math.round(init * 100) });
        L.save(); L.toast('已新增帳戶「' + name + '」'); L.render(); break;
      case 'export': exportData(); break;
      case 'reset':
        modal('清除所有資料？', '<p>所有紀錄、帳戶、版面和已安裝的模組都會被刪除，而且無法復原。建議先匯出備份。</p>', [{ label: '全部清除', cls: 'danger', fn: function () {
          L.S = L.seed(false); L.save(); L.applyAppearance(); L.ui.editing = false; L.toast('已清除所有資料'); nav('home');
        } }]); break;
      case 'demo':
        modal('載入示範資料？', '<p>會用三個月的示範紀錄取代目前的資料，適合先試玩。要正式記帳時，再到這裡「清除所有資料」。</p>', [{ label: '載入示範資料', cls: 'primary', fn: function () {
          L.S = L.seed(true); L.save(); L.applyAppearance(); L.ui.editing = false; L.toast('已載入示範資料'); nav('home');
        } }]); break;
      case 'mod':
        // 模組自己的按鈕：mod:<模組 id>:<動作>
        var p = arg.split(':'), mod = L.getMod(p[0]), fn = mod && mod.impl.actions && mod.impl.actions[p[1]];
        if (fn) L.safe(p[0], function () { fn(L.api(p[0]), el, e); });
        break;
    }
  });

  // 表單輸入：同步到草稿；模組市場搜尋
  function onInput(e) {
    var el = e.target;
    if (el.dataset && el.dataset.bind) {
      var k = el.dataset.bind;
      L.draft[k] = /Id$/.test(k) ? +el.value : el.value;
    }
    if (el.id === 'market-search') {
      var q = el.value.trim().toLowerCase();
      document.querySelectorAll('.mitem').forEach(function (c) { c.style.display = !q || c.dataset.name.toLowerCase().indexOf(q) >= 0 ? '' : 'none'; });
    }
  }
  document.addEventListener('input', onInput);
  document.addEventListener('change', function (e) {
    onInput(e);
    if (e.target.id === 'import-file' && e.target.files[0]) importData(e.target.files[0]);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('txt')) { var b = L.$('#modal [data-action="modal:0"]'); if (b) b.click(); }
  });

  // ---- 啟動 ----
  L.S = L.load() || L.seed(false);
  L.save();
  L.applyAppearance();
  L.newDraft();
  L.activateAll();
  L.emit('app:ready');
  L.render();

  // 已加到主畫面（全螢幕）時，底部導覽列貼近螢幕下緣
  if ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone) document.body.classList.add('standalone');
  // 請瀏覽器不要自動清掉資料
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  // 離線功能
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
  // iPhone 主畫面圖示（iPhone 只吃 PNG，所以用程式畫一張）
  try {
    var c = document.createElement('canvas'); c.width = c.height = 180;
    var g = c.getContext('2d');
    g.fillStyle = '#1f6f5c'; g.fillRect(0, 0, 180, 180);
    g.fillStyle = '#ffffff';
    [[38, 38, 46, 46], [96, 38, 46, 46], [38, 96, 104, 46]].forEach(function (r) {
      g.beginPath(); if (g.roundRect) g.roundRect(r[0], r[1], r[2], r[3], 11); else g.rect(r[0], r[1], r[2], r[3]); g.fill();
    });
    var link = document.createElement('link'); link.rel = 'apple-touch-icon'; link.href = c.toDataURL('image/png');
    document.head.appendChild(link);
  } catch (e) {}
})();
