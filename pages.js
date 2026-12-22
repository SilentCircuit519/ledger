// ===== pages.js：各個頁面 =====
(function () {
  var fmt = L.fmt, esc = L.esc;
  L.ui = { page: 'home', ym: L.curYM, filter: 'all', mcat: 'all', detail: null, editing: false };
  var WD = '日一二三四五六';

  L.newDraft = function () {
    L.draft = { type: 'expense', amount: '', categoryId: 1, accountId: 1, toAccountId: 2, date: L.TODAY, note: '' };
  };
  L.byNewest = function (a, b) { return b.date.localeCompare(a.date) || b.id - a.id; };
  L.txRow = function (t) {
    var c = L.cat(t.categoryId), isT = t.type === 'transfer';
    var title = t.note || (isT ? '轉帳' : c.name);
    var sub = isT ? L.acc(t.accountId).name + ' → ' + L.acc(t.toAccountId).name : c.name + ' · ' + L.acc(t.accountId).name;
    var sign = t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '';
    return '<button class="row" data-action="edit:' + t.id + '"><span class="dotc">' + (isT ? '轉' : esc(c.name.slice(0, 1))) + '</span><span class="t"><b>' + esc(title) +
      (t.meta && t.meta.recurring ? '<span class="tag">定期</span>' : '') + '</b><small>' + esc(sub) + ' · ' + (+t.date.slice(5, 7)) + '/' + (+t.date.slice(8)) + '</small></span>' +
      '<span class="a num ' + (t.type === 'income' ? 'pos' : isT ? 'muted' : '') + '">' + sign + fmt(t.amount).replace('−', '') + '</span></button>';
  };
  function monthNav() {
    return '<div class="month-nav"><button data-action="month:-1">‹</button><b>' + L.ymLabel(L.ui.ym) + '</b><button data-action="month:1">›</button></div>';
  }

  // ---- 首頁：用戶自己排的畫布 ----
  L.pageHome = function () {
    var ly = L.S.layout;
    var lb = L.S.settings.lastBackup, days = lb ? Math.floor((new Date(L.TODAY) - new Date(lb)) / 864e5) : null;
    var banner = (!L.ui.editing && L.S.transactions.length && (!lb || days >= 30)) ? '<button class="card muted" style="display:block;width:100%;text-align:left;padding:12px 16px" data-action="nav:settings">' + (lb ? '已經 ' + days + ' 天沒備份了' : '還沒備份過資料') + '，點這裡備份 ›</button>' : '';
    var tabs = '<div class="pages">' + ly.pages.map(function (p) {
      return '<button class="pg ' + (p.id === ly.current ? 'on' : '') + '" data-action="pg:' + p.id + '">' + esc(p.name) + '</button>';
    }).join('') + (L.ui.editing ? '<button class="pg add" data-action="pg-add">＋ 頁面</button>' : '') + '</div>';
    var hint = L.ui.editing ? '<div class="edit-hint"><span>✋ 按住拖曳排序</span><span>小／中／大 換尺寸</span><span>× 移除，可以復原</span></div>' : '';
    var welcome = (!L.ui.editing && !L.S.transactions.length) ? '<div class="card" style="padding:16px;margin-bottom:12px"><b style="font-size:16px">歡迎使用家用記帳 👋</b>' +
      '<p class="muted" style="margin:6px 0 10px;line-height:1.6">按下方的 ＋ 記下第一筆。想先試玩，可以到「設定」載入示範資料；到「模組」挑選需要的功能；按右上角「編輯」排出自己的首頁。</p>' +
      '<button class="btn primary small" data-action="nav:add">記第一筆</button></div>' : '';
    return tabs + hint + welcome + banner + L.renderCanvas();
  };

  // ---- 紀錄列表 ----
  L.pageRecords = function () {
    var ym = L.ui.ym, list = L.S.transactions.filter(function (t) { return t.date.startsWith(ym); });
    var inc = L.sum(ym, 'income'), exp = L.sum(ym, 'expense');
    if (L.ui.filter !== 'all') list = list.filter(function (t) { return t.type === L.ui.filter; });
    list.sort(L.byNewest);
    var groups = {}, order = [];
    list.forEach(function (t) { if (!groups[t.date]) { groups[t.date] = []; order.push(t.date); } groups[t.date].push(t); });
    var chips = [['all', '全部'], ['expense', '支出'], ['income', '收入'], ['transfer', '轉帳']].map(function (x) {
      return '<button class="chip ' + (L.ui.filter === x[0] ? 'on' : '') + '" data-action="filter:' + x[0] + '">' + x[1] + '</button>';
    }).join('');
    return monthNav() +
      '<div class="totals"><div><span>收入</span><b class="num pos">' + fmt(inc) + '</b></div><div><span>支出</span><b class="num">' + fmt(exp) + '</b></div><div><span>結餘</span><b class="num ' + (inc - exp < 0 ? 'neg' : '') + '">' + fmt(inc - exp) + '</b></div></div>' +
      '<div class="chips">' + chips + '</div>' +
      (order.map(function (d) {
        var dayExp = groups[d].reduce(function (s, t) { return t.type === 'expense' ? s + t.amount : s; }, 0);
        return '<div class="day"><span>' + (+d.slice(5, 7)) + ' 月 ' + (+d.slice(8)) + ' 日　週' + WD[new Date(d + 'T00:00').getDay()] + '</span><span class="num">支出 ' + fmt(dayExp) + '</span></div><div class="card">' + groups[d].map(L.txRow).join('') + '</div>';
      }).join('') || '<p class="muted" style="margin-top:20px">這個月沒有紀錄</p>');
  };

  // ---- 記一筆 ----
  function accOptions(sel) {
    return L.S.accounts.map(function (a) { return '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('');
  }
  L.pageAdd = function () {
    var d = L.draft, cats = L.S.categories.filter(function (c) { return c.type === d.type; });
    return '<div class="seg">' + [['expense', '支出'], ['income', '收入'], ['transfer', '轉帳']].map(function (x) {
      return '<button class="' + (d.type === x[0] ? 'on' : '') + '" data-action="type:' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>' +
      '<label class="amount"><span>$</span><input id="f-amount" data-bind="amount" type="number" inputmode="decimal" placeholder="0" value="' + esc(d.amount) + '"></label>' +
      L.renderSlot('record.form.extra', { draft: d }) +
      (d.type !== 'transfer' ? '<div class="cats">' + cats.map(function (c) {
        return '<button class="' + (d.categoryId === c.id ? 'on' : '') + '" data-action="cat:' + c.id + '">' + esc(c.name) + '</button>';
      }).join('') + '</div>' : '') +
      '<div class="fields">' +
      '<label class="field"><span>' + (d.type === 'transfer' ? '從' : '帳戶') + '</span><select data-bind="accountId">' + accOptions(d.accountId) + '</select></label>' +
      (d.type === 'transfer' ? '<label class="field"><span>轉到</span><select data-bind="toAccountId">' + accOptions(d.toAccountId) + '</select></label>' : '') +
      '<label class="field"><span>日期</span><input type="date" data-bind="date" value="' + d.date + '"></label>' +
      '<label class="field"><span>備註</span><input type="text" data-bind="note" placeholder="例如：午餐" value="' + esc(d.note) + '"></label>' +
      '</div>' +
      '<button class="btn primary" data-action="save-tx">' + (d.id ? '儲存修改' : '記下這筆') + '</button>' +
      (d.id ? '<button class="btn danger-ghost" data-action="delete-tx">刪除這筆紀錄</button>' : '');
  };

  // ---- 模組市場 ----
  function modItem(m) {
    var on = L.isInstalled(m.id);
    var btn = m.comingSoon ? '<span class="pill">規劃中</span>' : on ? '<span class="pill">已安裝</span>' : '<span class="pill get" data-action="install:' + m.id + '">安裝</span>';
    return '<button class="mitem ' + (m.comingSoon ? 'soon' : '') + '" data-action="detail:' + m.id + '" data-name="' + esc(m.name + m.description) + '">' +
      '<span class="mico">' + esc(m.icon) + '</span><span class="t"><b>' + esc(m.name) + '</b><small>' + esc(m.description) + '</small></span>' + btn + '</button>';
  }
  L.pageMarket = function () {
    var cats = ['all'].concat(Object.keys(L.CAT_LABEL));
    var list = L.catalog.filter(function (m) { return L.ui.mcat === 'all' || m.category === L.ui.mcat; });
    list.sort(function (a, b) { return (a.comingSoon ? 1 : 0) - (b.comingSoon ? 1 : 0); });
    var bundles = L.BUNDLES.filter(function (b) { return b.ids.some(function (id) { return !L.isInstalled(id); }); });
    return bundles.map(function (b, i) {
      return '<div class="bundle"><div><h4>' + b.name + '</h4><p>' + b.desc + '</p></div><button data-action="bundle:' + i + '">全部安裝</button></div>';
    }).join('') +
      '<input id="market-search" class="search" placeholder="搜尋模組">' +
      '<div class="chips">' + cats.map(function (c) {
        return '<button class="chip ' + (L.ui.mcat === c ? 'on' : '') + '" data-action="mcat:' + c + '">' + (c === 'all' ? '全部' : L.CAT_LABEL[c]) + '</button>';
      }).join('') + '</div>' +
      '<div class="mlist">' + list.map(modItem).join('') + '</div>';
  };

  // ---- 模組詳情 ----
  L.pageDetail = function () {
    var m = L.getMod(L.ui.detail), on = L.isInstalled(m.id);
    var ws = Object.keys(L.widgetTypes).filter(function (k) { return L.widgetTypes[k].module === m.id; });
    var action = m.comingSoon ? '<button class="btn ghost" disabled>規劃中</button>'
      : on ? '<button class="btn danger-ghost" data-action="uninstall:' + m.id + '">移除模組</button>'
      : '<button class="btn primary" data-action="install:' + m.id + '">安裝</button>';
    return '<div class="dhead"><span class="mico">' + esc(m.icon) + '</span><div><h2>' + esc(m.name) + '</h2><small>' + L.CAT_LABEL[m.category] + (m.version ? ' · v' + m.version : '') + (on ? ' · 已安裝' : '') + '</small></div></div>' +
      '<p style="margin-bottom:16px;font-size:15px;line-height:1.6">' + esc(m.description) + '</p>' +
      (on ? '' : action) +
      (m.features ? '<div class="dsec"><h4>功能</h4><ul>' + m.features.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>' : '') +
      (ws.length ? '<div class="dsec"><h4>提供的小工具</h4>' + ws.map(function (k) { return '<div class="perm">' + esc(L.widgetTypes[k].name) + ' <span class="muted">· ' + esc(L.widgetTypes[k].desc) + '</span></div>'; }).join('') + '</div>' : '') +
      (m.comingSoon ? '' : '<div class="dsec"><h4>這個模組會</h4>' + (m.permissions.length ? m.permissions.map(function (p) { return '<div class="perm">' + L.PERM_LABEL[p] + '</div>'; }).join('') : '<div class="perm muted">不需要存取你的資料</div>') + '</div>') +
      (on ? '<div class="dsec"><h4>設定</h4>' + L.renderModuleSettings(m.id) + '</div>' : '') +
      (m.changelog ? '<div class="dsec"><h4>更新紀錄</h4>' + m.changelog.map(function (c) { return '<div class="perm">v' + c[0] + '　' + esc(c[1]) + '</div>'; }).join('') + '</div>' : '') +
      (on ? '<div class="dsec">' + action + '</div>' : '');
  };

  // ---- 設定 ----
  function opt(label, key, choices) {
    return '<div class="opt"><span>' + label + '</span><div class="chipset">' + choices.map(function (c) {
      return '<button class="chip ' + (L.S.settings[key] === c[0] ? 'on' : '') + '" data-action="set:' + key + ':' + c[0] + '">' + c[1] + '</button>';
    }).join('') + '</div></div>';
  }
  L.pageSettings = function () {
    var ids = L.installedIds();
    return '<div class="sec" style="margin-top:4px">外觀</div><div class="card">' +
      '<div class="opt"><span>主色</span><div class="swatches">' + Object.keys(L.ACCENTS).map(function (k) {
        return '<button class="swatch ' + (L.S.settings.accent === k ? 'on' : '') + '" style="background:' + L.ACCENTS[k][1] + '" title="' + L.ACCENTS[k][0] + '" data-action="set:accent:' + k + '"></button>';
      }).join('') + '</div></div>' +
      opt('間距', 'density', [['cozy', '舒適'], ['compact', '緊湊']]) +
      opt('圓角', 'radius', [['round', '圓'], ['sharp', '方']]) + '</div>' +

      '<div class="sec">帳戶</div><div class="card">' +
      L.S.accounts.map(function (a) { return '<div class="rec-item"><span>' + esc(a.name) + '</span><b class="num">' + fmt(L.balance(a.id)) + '</b></div>'; }).join('') + '</div>' +
      '<div class="form-card"><label class="field"><span>名稱</span><input id="acc-name" placeholder="新帳戶，例如：郵局"></label>' +
      '<label class="field"><span>初始餘額</span><input id="acc-init" type="number" inputmode="decimal" value="0"></label></div>' +
      '<button class="btn small" data-action="add-account">新增帳戶</button>' +

      '<div class="sec">已安裝的模組</div>' +
      (ids.map(function (id) {
        var m = L.getMod(id);
        return '<div class="mod-row"><div class="mod-row-head"><b>' + esc(m.name) + '</b><button class="link" data-action="uninstall:' + id + '">移除</button></div>' + L.renderModuleSettings(id) + '</div>';
      }).join('') || '<button class="card muted" style="display:block;width:100%;text-align:left;padding:14px 16px" data-action="nav:market">還沒有安裝模組，去模組市場看看 ›</button>') +

      '<div class="sec">備份與還原</div>' +
      '<p class="muted" style="margin-bottom:10px">資料只存在這台裝置的瀏覽器裡。' + (L.S.settings.lastBackup ? '上次備份：' + L.S.settings.lastBackup : '目前還沒有備份過。') + '</p>' +
      '<button class="btn" data-action="export">匯出備份檔</button>' +
      '<label class="btn" style="cursor:pointer">從備份檔還原<input id="import-file" type="file" accept=".json,application/json" hidden></label>' +

      '<div class="sec">資料</div>' +
      '<button class="btn" data-action="demo">載入示範資料（先試玩看看）</button>' +
      '<button class="btn danger-ghost" data-action="reset">清除所有資料</button>' +
      '<p class="muted" style="text-align:center;margin-top:14px">家用記帳 v1.0.0</p>';
  };
})();
