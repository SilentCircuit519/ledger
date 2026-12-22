// ===== core.js：工具、資料、模組系統 =====
var L = window.L = {};

// ---- 工具 ----
L.$ = function (s) { return document.querySelector(s); };
L.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
L.pad = function (n) { return String(n).padStart(2, '0'); };
L.ymd = function (d) { return d.getFullYear() + '-' + L.pad(d.getMonth() + 1) + '-' + L.pad(d.getDate()); };
L.TODAY = L.ymd(new Date());
L.curYM = L.TODAY.slice(0, 7);
L.shiftYM = function (ym, n) {
  var p = ym.split('-').map(Number), y = p[0], m = p[1] + n;
  while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; }
  return y + '-' + L.pad(m);
};
L.shiftDate = function (ds, n) { var d = new Date(ds + 'T00:00'); d.setDate(d.getDate() + n); return L.ymd(d); };
L.ymLabel = function (ym) { var p = ym.split('-'); return p[0] + ' 年 ' + (+p[1]) + ' 月'; };
L.dim = function (y, m) { return new Date(y, m, 0).getDate(); };
// 金額一律以「分」為單位的整數儲存
L.fmt = function (c) { var v = c / 100; return (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('zh-TW', { maximumFractionDigits: 2 }); };
L.clone = function (o) { return JSON.parse(JSON.stringify(o)); };

// ---- 資料儲存 ----
var KEY = 'ledger-v1', memory = null;
L.load = function () { try { var r = localStorage.getItem(KEY); return r ? JSON.parse(r) : null; } catch (e) { return memory; } };
L.save = function () { try { localStorage.setItem(KEY, JSON.stringify(L.S)); } catch (e) { memory = L.clone(L.S); } };

// ---- 示範資料 ----
L.seed = function (demo) {
  var s = {
    schemaVersion: 1, nextId: 1,
    accounts: [
      { id: 1, name: '現金', type: 'cash', icon: '👛', initial: 300000 },
      { id: 2, name: '銀行', type: 'bank', icon: '🏦', initial: 8000000 },
      { id: 3, name: '信用卡', type: 'card', icon: '💳', initial: 0 }
    ],
    categories: [
      { id: 1, name: '餐飲', type: 'expense', icon: '🍱' }, { id: 2, name: '交通', type: 'expense', icon: '🚇' },
      { id: 3, name: '日用', type: 'expense', icon: '🧴' }, { id: 4, name: '娛樂', type: 'expense', icon: '🎬' },
      { id: 5, name: '居家', type: 'expense', icon: '🏠' }, { id: 6, name: '醫療', type: 'expense', icon: '💊' },
      { id: 7, name: '其他', type: 'expense', icon: '📦' },
      { id: 8, name: '薪水', type: 'income', icon: '💼' }, { id: 9, name: '獎金', type: 'income', icon: '🎁' },
      { id: 10, name: '其他收入', type: 'income', icon: '💰' }
    ],
    transactions: [], modules: {}, moduleData: {},
    settings: { lastBackup: null, accent: 'green', density: 'cozy', radius: 'round' },
    // 版面：用戶自己排的頁面與小工具
    layout: { current: 'p1', pages: [
      { id: 'p1', name: '總覽', widgets: [
        { id: 'w1', type: 'balance', size: 'm' }, { id: 'w2', type: 'today', size: 's' },
        { id: 'w3', type: 'month-compare', size: 's' }, { id: 'w4', type: 'quick-add', size: 'm' },
        { id: 'w5', type: 'recent', size: 'm' }] },
      { id: 'p2', name: '分析', widgets: [
        { id: 'w6', type: 'category-top', size: 'm' }, { id: 'w7', type: 'accounts', size: 'm' }] }
    ] }
  };
  var seedN = 20261222;
  function rnd() { seedN = (seedN * 1103515245 + 12345) % 2147483648; return seedN / 2147483648; }
  function amt(a, b) { return Math.round((a + rnd() * (b - a)) / 5) * 5 * 100; }
  function add(t) { t.id = s.nextId++; t.meta = {}; t.tags = []; t.createdAt = Date.now(); s.transactions.push(t); }
  [-2, -1, 0].forEach(function (off) {
    if (!demo) return;   // 正式版：空白帳本；demo = true 才產生示範資料
    var ym = L.shiftYM(L.curYM, off), p = ym.split('-').map(Number);
    var last = off === 0 ? +L.TODAY.slice(8) : L.dim(p[0], p[1]);
    for (var d = 1; d <= last; d++) {
      var date = ym + '-' + L.pad(d);
      if (d === 5) add({ type: 'income', amount: 4800000, accountId: 2, categoryId: 8, date: date, note: '薪水' });
      if (d === 6) add({ type: 'transfer', amount: 500000, accountId: 2, toAccountId: 1, date: date, note: '提款' });
      if (d === 20) add({ type: 'expense', amount: amt(1500, 2300), accountId: 2, categoryId: 5, date: date, note: '水電費' });
      if (rnd() < .85) add({ type: 'expense', amount: amt(90, 180), accountId: 1, categoryId: 1, date: date, note: '午餐' });
      if (rnd() < .5) add({ type: 'expense', amount: amt(120, 320), accountId: 3, categoryId: 1, date: date, note: '晚餐' });
      if (rnd() < .4) add({ type: 'expense', amount: amt(30, 60), accountId: 1, categoryId: 2, date: date, note: '捷運' });
      if (rnd() < .12) add({ type: 'expense', amount: amt(150, 800), accountId: 3, categoryId: 3, date: date, note: '全聯' });
      if (rnd() < .08) add({ type: 'expense', amount: amt(300, 900), accountId: 3, categoryId: 4, date: date, note: rnd() < .5 ? '電影' : 'KTV' });
      if (rnd() < .04) add({ type: 'expense', amount: amt(150, 450), accountId: 1, categoryId: 6, date: date, note: '診所' });
    }
  });
  return s;
};

// ---- 查詢 ----
L.cat = function (id) { return L.S.categories.find(function (c) { return c.id === id; }) || { name: '未分類', icon: '❔' }; };
L.acc = function (id) { return L.S.accounts.find(function (a) { return a.id === id; }) || { name: '?', icon: '' }; };
L.sum = function (ym, type) { return L.S.transactions.reduce(function (s, t) { return t.type === type && t.date.startsWith(ym) ? s + t.amount : s; }, 0); };
L.balance = function (id) {
  var a = L.acc(id), b = a.initial || 0;
  L.S.transactions.forEach(function (t) {
    if (t.type === 'income' && t.accountId === id) b += t.amount;
    else if (t.type === 'expense' && t.accountId === id) b -= t.amount;
    else if (t.type === 'transfer') { if (t.accountId === id) b -= t.amount; if (t.toAccountId === id) b += t.amount; }
  });
  return b;
};

// ---- 事件系統 ----
L.emit = function (event, payload) {
  L.installedIds().forEach(function (id) {
    var m = L.getMod(id), h = m && m.impl && m.impl.hooks && m.impl.hooks[event];
    if (h) L.safe(id, function () { h(payload, L.api(id)); });
  });
};
L.safe = function (id, fn) {
  try { return fn(); } catch (e) { console.error('[模組錯誤] ' + id, e); return '<div class="widget muted">⚠️ 模組「' + L.esc(id) + '」發生錯誤：' + L.esc(e.message) + '</div>'; }
};

// ---- 新增 / 修改 / 刪除紀錄（核心） ----
L.addTx = function (t) {
  t.id = L.S.nextId++; t.meta = t.meta || {}; t.tags = t.tags || []; t.createdAt = t.updatedAt = Date.now();
  L.S.transactions.push(t); L.save(); L.emit('transaction:added', t); return t;
};
L.updateTx = function (t) {
  var i = L.S.transactions.findIndex(function (x) { return x.id === t.id; });
  t.updatedAt = Date.now(); L.S.transactions[i] = Object.assign(L.S.transactions[i], t); L.save(); L.emit('transaction:updated', t);
};
L.deleteTx = function (id) {
  var t = L.S.transactions.find(function (x) { return x.id === id; });
  L.S.transactions = L.S.transactions.filter(function (x) { return x.id !== id; }); L.save(); L.emit('transaction:deleted', t);
};

// ---- 模組系統 ----
L.catalog = [];
L.widgetTypes = {};
// 小工具註冊：核心小工具 module 為 null；模組的小工具寫在 impl.widgets
L.registerWidget = function (type, def) { L.widgetTypes[type] = def; };
L.register = function (m) {
  L.catalog.push(m);
  var ws = m.impl && m.impl.widgets;
  if (ws) Object.keys(ws).forEach(function (k) { ws[k].module = m.id; L.registerWidget(k, ws[k]); });
};
L.widgetAvailable = function (type) { var t = L.widgetTypes[type]; return !!t && (!t.module || L.isInstalled(t.module)); };
L.getMod = function (id) { return L.catalog.find(function (m) { return m.id === id; }); };
L.installedIds = function () { return Object.keys(L.S.modules).filter(function (id) { return L.S.modules[id].enabled && L.getMod(id); }); };
L.isInstalled = function (id) { return !!(L.S.modules[id] && L.S.modules[id].enabled); };
L.PERM_LABEL = { 'transactions:read': '讀取你的收支紀錄', 'transactions:write': '自動新增收支紀錄', 'notify': '顯示提醒訊息', 'form': '幫你填寫記帳表單' };
L.CAT_LABEL = { budget: '預算管理', auto: '自動化', report: '報表分析', input: '記帳輔助' };

// 交給模組使用的 API（含權限檢查）
L.api = function (id) {
  var m = L.getMod(id);
  function need(p) { if (m.permissions.indexOf(p) < 0) throw new Error('沒有「' + (L.PERM_LABEL[p] || p) + '」的權限'); }
  return {
    fmt: L.fmt, today: L.TODAY,
    transactions: {
      list: function (f) {
        need('transactions:read'); f = f || {};
        return L.S.transactions.filter(function (t) {
          return (!f.ym || t.date.startsWith(f.ym)) && (!f.type || t.type === f.type) && (!f.since || t.date >= f.since);
        });
      },
      sumMonth: function (type, ym) { need('transactions:read'); return L.sum(ym || L.curYM, type); },
      add: function (t) { need('transactions:write'); return L.addTx(t); }
    },
    categories: function () { return L.S.categories; },
    accounts: function () { return L.S.accounts; },
    storage: {
      get: function (k) { return (L.S.moduleData[id] || {})[k]; },
      set: function (k, v) { (L.S.moduleData[id] = L.S.moduleData[id] || {})[k] = v; L.save(); },
      clear: function () { delete L.S.moduleData[id]; L.save(); }
    },
    get settings() { return (L.S.modules[id] || {}).settings || {}; },
    saveSettings: function (patch) { Object.assign(L.S.modules[id].settings, patch); L.save(); L.render(); },
    notify: function (msg) { need('notify'); L.toast(msg); },
    ui: { fillForm: function (d) { need('form'); Object.assign(L.draft, d); L.render(); } }
  };
};

L.install = function (id, quiet) {
  var m = L.getMod(id);
  if (!m || m.comingSoon || L.isInstalled(id)) return;
  (m.requires || []).forEach(function (r) { L.install(r, true); });
  L.S.modules[id] = { enabled: true, version: m.version, installedAt: Date.now(), settings: L.clone(m.defaultSettings || {}) };
  L.save();
  var api = L.api(id);
  L.safe(id, function () { if (m.impl.onActivate) m.impl.onActivate(api); });
  L.safe(id, function () { if (m.impl.onInstall) m.impl.onInstall(api); });
  if (!quiet) L.toast('✅ 已安裝「' + m.name + '」');
};
L.dependents = function (id) {
  return L.installedIds().filter(function (x) { return (L.getMod(x).requires || []).indexOf(id) >= 0; });
};
L.uninstall = function (id, deleteData) {
  var m = L.getMod(id), api = L.api(id);
  L.safe(id, function () { if (m.impl.onDeactivate) m.impl.onDeactivate(api); });
  L.safe(id, function () { if (m.impl.onUninstall) m.impl.onUninstall(api); });
  delete L.S.modules[id];
  if (deleteData) delete L.S.moduleData[id];
  // 把這個模組提供的小工具從版面上拿掉
  L.S.layout.pages.forEach(function (pg) {
    pg.widgets = pg.widgets.filter(function (w) { var t = L.widgetTypes[w.type]; return !t || t.module !== id; });
  });
  L.save(); L.toast('已移除「' + m.name + '」');
};
L.activateAll = function () {
  L.installedIds().forEach(function (id) {
    var m = L.getMod(id);
    L.safe(id, function () { if (m.impl.onActivate) m.impl.onActivate(L.api(id)); });
  });
};

// 插槽：把所有已安裝模組在某位置的畫面組合起來
L.renderSlot = function (name, ctx) {
  return L.installedIds().map(function (id) {
    var fn = L.getMod(id).impl.slots && L.getMod(id).impl.slots[name];
    if (!fn) return '';
    return L.safe(id, function () { return fn(L.api(id), ctx || {}) || ''; });
  }).join('');
};
L.renderModuleSettings = function (id) {
  var fn = L.getMod(id).impl.slots && L.getMod(id).impl.slots['settings.panel'];
  return fn ? L.safe(id, function () { return fn(L.api(id), {}); }) : '<p class="muted">這個模組沒有設定項目</p>';
};

// ---- 提示訊息 ----
L.toast = function (msg) {
  var el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  L.$('#toast').appendChild(el); setTimeout(function () { el.remove(); }, 2800);
};
