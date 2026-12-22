// ===== modules.js：所有模組（每個模組未來會是 modules/ 下的一個資料夾） =====
// 模組可以提供：小工具（widgets）、事件（hooks）、插槽畫面（slots）、按鈕動作（actions）
(function () {
  var fmt = L.fmt, esc = L.esc;

  // ---------- 預算提醒 ----------
  L.register({
    id: 'budget-alert', name: '預算提醒', icon: '預', category: 'budget', version: '1.0.0',
    description: '設定每月預算，快超支時提醒你',
    features: ['新增「預算進度」小工具', '算出這個月每天還能花多少', '花費達 80% 和 100% 時跳出提醒'],
    permissions: ['transactions:read', 'notify'], requires: [],
    defaultSettings: { limit: 3000000 }, changelog: [['1.0.0', '第一版']],
    impl: {
      onInstall: function () { L.addWidgetToCurrent('budget', 'm'); },
      hooks: {
        'transaction:added': function (tx, api) {
          if (tx.type !== 'expense' || !tx.date.startsWith(L.curYM)) return;
          var spent = api.transactions.sumMonth('expense'), lim = api.settings.limit, before = spent - tx.amount;
          if (before < lim && spent >= lim) api.notify('本月支出已超過預算 ' + fmt(lim));
          else if (before < lim * .8 && spent >= lim * .8) api.notify('本月預算已用掉 80%');
        }
      },
      widgets: {
        budget: {
          name: '預算進度', desc: '本月花了多少、還能花多少', sizes: ['s', 'm'], defaultSize: 'm',
          render: function (api, inst) {
            var lim = api.settings.limit, spent = api.transactions.sumMonth('expense');
            var pct = lim ? Math.round(spent / lim * 100) : 0, over = spent > lim;
            var p = L.curYM.split('-').map(Number), left = L.dim(p[0], p[1]) - (+L.TODAY.slice(8)) + 1;
            var meter = '<div class="meter"><i style="width:' + Math.min(100, pct) + '%" class="' + (over ? 'over' : pct >= 80 ? 'warn' : '') + '"></i></div>';
            if (inst.size === 's') return '<div class="w-t">預算</div><div class="big num ' + (over ? 'neg' : '') + '">' + pct + '%</div>' + meter +
              '<div class="foot">' + (over ? '超支 ' + fmt(spent - lim) : '剩 ' + fmt(lim - spent)) + '</div>';
            return '<div class="w-t">本月預算 <span>' + fmt(spent) + ' / ' + fmt(lim) + '</span></div>' +
              '<div class="big num ' + (over ? 'neg' : '') + '">' + (over ? '超支 ' + fmt(spent - lim) : fmt(lim - spent)) + '</div>' + meter +
              '<div class="foot">' + (over ? '已超過預算 ' + (pct - 100) + '%' : '剩下 ' + left + ' 天，每天可花 ' + fmt(Math.floor((lim - spent) / left))) + '</div>';
          }
        }
      },
      slots: {
        'settings.panel': function (api) {
          return '<div class="form-card"><label class="field"><span>每月預算</span><input id="budget-limit" type="number" inputmode="numeric" value="' + api.settings.limit / 100 + '"></label></div>' +
            '<button class="btn small" data-action="mod:budget-alert:save">儲存</button>';
        }
      },
      actions: {
        save: function (api) {
          var v = parseFloat(L.$('#budget-limit').value);
          if (!(v > 0)) return L.toast('請輸入大於 0 的金額');
          api.saveSettings({ limit: Math.round(v * 100) }); api.notify('預算已更新');
        }
      }
    }
  });

  // ---------- 定期收支 ----------
  function runRecurring(api) {
    var n = 0, day = +L.TODAY.slice(8), p = L.curYM.split('-').map(Number);
    api.settings.items.forEach(function (it) {
      if (day >= it.day && api.storage.get('done:' + it.id) !== L.curYM) {
        api.transactions.add({ type: it.type, amount: it.amount, categoryId: it.categoryId, accountId: it.accountId,
          date: L.curYM + '-' + L.pad(Math.min(it.day, L.dim(p[0], p[1]))), note: it.name, meta: { recurring: it.id } });
        api.storage.set('done:' + it.id, L.curYM); n++;
      }
    });
    if (n) api.notify('已自動記上 ' + n + ' 筆定期收支');
  }
  L.register({
    id: 'recurring', name: '定期收支', icon: '定', category: 'auto', version: '1.0.0',
    description: '房租、訂閱、薪水，每月自動幫你記',
    features: ['設定每月固定的收入或支出', '到了指定日期，打開 App 就會自動記上', '新增「定期收支」小工具'],
    permissions: ['transactions:read', 'transactions:write', 'notify'], requires: [],
    defaultSettings: { items: [
      { id: 'r1', name: '房租', type: 'expense', amount: 1500000, categoryId: 5, accountId: 2, day: 1 },
      { id: 'r2', name: 'Netflix', type: 'expense', amount: 39000, categoryId: 4, accountId: 3, day: 15 }
    ] },
    changelog: [['1.0.0', '第一版']],
    impl: {
      onInstall: function (api) { runRecurring(api); L.addWidgetToCurrent('recurring-list', 'm'); },
      hooks: { 'app:ready': function (_, api) { runRecurring(api); } },
      widgets: {
        'recurring-list': {
          name: '定期收支', desc: '本月固定項目記了沒', sizes: ['m'], defaultSize: 'm',
          render: function (api) {
            var items = api.settings.items;
            return '<div class="w-t">本月定期收支</div>' + (items.length ? items.map(function (it) {
              var done = api.storage.get('done:' + it.id) === L.curYM;
              return '<div class="rec-item"><span>' + esc(it.name) + ' <span class="muted">· 每月 ' + it.day + ' 日 · ' + (done ? '已記' : '未到') + '</span></span><b class="num">' + fmt(it.amount) + '</b></div>';
            }).join('') : '<p class="muted">到設定新增定期項目</p>');
          }
        }
      },
      slots: {
        'settings.panel': function (api) {
          var cats = api.categories(), accs = api.accounts();
          return api.settings.items.map(function (it) {
            return '<div class="rec-item"><span>' + esc(it.name) + ' · ' + fmt(it.amount) + ' · 每月 ' + it.day + ' 日</span><button data-action="mod:recurring:remove" data-id="' + it.id + '">刪除</button></div>';
          }).join('') +
            '<div class="form-card" style="margin-top:10px">' +
            '<label class="field"><span>名稱</span><input id="rec-name" placeholder="例如：手機費"></label>' +
            '<label class="field"><span>金額</span><input id="rec-amount" type="number" inputmode="decimal"></label>' +
            '<label class="field"><span>每月幾日</span><input id="rec-day" type="number" min="1" max="31" value="1"></label>' +
            '<label class="field"><span>分類</span><select id="rec-cat">' + cats.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + (c.type === 'income' ? '（收入）' : '') + '</option>'; }).join('') + '</select></label>' +
            '<label class="field"><span>帳戶</span><select id="rec-acc">' + accs.map(function (a) { return '<option value="' + a.id + '">' + esc(a.name) + '</option>'; }).join('') + '</select></label>' +
            '</div><button class="btn small" data-action="mod:recurring:add">新增定期項目</button>';
        }
      },
      actions: {
        add: function (api) {
          var name = L.$('#rec-name').value.trim(), amount = parseFloat(L.$('#rec-amount').value), day = parseInt(L.$('#rec-day').value, 10);
          var cid = +L.$('#rec-cat').value, c = api.categories().find(function (x) { return x.id === cid; });
          if (!name || !(amount > 0) || !(day >= 1 && day <= 31)) return L.toast('請填好名稱、金額和日期');
          var items = api.settings.items.concat([{ id: 'r' + Date.now(), name: name, type: c.type, amount: Math.round(amount * 100), categoryId: cid, accountId: +L.$('#rec-acc').value, day: day }]);
          api.saveSettings({ items: items }); runRecurring(api); L.render();
        },
        remove: function (api, el) {
          api.saveSettings({ items: api.settings.items.filter(function (x) { return x.id !== el.dataset.id; }) });
        }
      }
    }
  });

  // ---------- 圖表分析 ----------
  var PAL = ['var(--accent)', '#d4513b', '#d9982b', '#5b7aa6', '#8d6a9f', '#6f8f72', '#a4a7aa', '#b5835a'];
  L.register({
    id: 'charts', name: '圖表分析', icon: '圖', category: 'report', version: '1.0.0',
    description: '圓餅圖和趨勢圖，一眼看懂錢花去哪',
    features: ['新增三種小工具：支出分布、近六個月、最近 7 天', '可以放在任何頁面，自由調整大小'],
    permissions: ['transactions:read'], requires: [], defaultSettings: {},
    changelog: [['1.0.0', '第一版']],
    impl: {
      onInstall: function () { L.addWidgetToCurrent('week', 'm'); },
      widgets: {
        'donut': {
          name: '支出分布', desc: '本月各分類支出的比例', sizes: ['m', 'l'], defaultSize: 'm',
          render: function (api) {
            var by = {};
            api.transactions.list({ ym: L.curYM, type: 'expense' }).forEach(function (t) { by[t.categoryId] = (by[t.categoryId] || 0) + t.amount; });
            var arr = Object.keys(by).map(function (k) { return [+k, by[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
            var total = arr.reduce(function (s, x) { return s + x[1]; }, 0), acc = 0;
            if (!total) return '<div class="w-t">支出分布</div><p class="muted">這個月還沒有支出</p>';
            var stops = arr.map(function (x, i) { var s = acc / total * 360; acc += x[1]; return PAL[i % PAL.length] + ' ' + s + 'deg ' + (acc / total * 360) + 'deg'; }).join(',');
            return '<div class="w-t">本月支出分布</div><div class="donut-row"><div class="donut" style="background:conic-gradient(' + stops + ')"><div><small>總支出</small><b class="num">' + fmt(total) + '</b></div></div><ul class="legend">' +
              arr.map(function (x, i) { return '<li><i class="dot" style="background:' + PAL[i % PAL.length] + '"></i><span>' + esc(L.cat(x[0]).name) + '</span><em class="num">' + Math.round(x[1] / total * 100) + '%</em></li>'; }).join('') + '</ul></div>';
          }
        },
        'six-month': {
          name: '近六個月', desc: '每月收入和支出的趨勢', sizes: ['m', 'l'], defaultSize: 'm',
          render: function (api) {
            var data = [0, 1, 2, 3, 4, 5].map(function (i) { var m = L.shiftYM(L.curYM, i - 5); return { m: m, inc: api.transactions.sumMonth('income', m), exp: api.transactions.sumMonth('expense', m) }; });
            var max = Math.max.apply(null, [1].concat(data.map(function (d) { return Math.max(d.inc, d.exp); })));
            return '<div class="w-t">近六個月 <span><i class="dot" style="background:var(--accent)"></i> 收入　<i class="dot" style="background:var(--faint)"></i> 支出</span></div><div class="bars">' +
              data.map(function (d) { return '<div class="bar-col"><div class="bar-pair"><i class="b-inc" style="height:' + (d.inc / max * 100) + '%"></i><i class="b-exp" style="height:' + (d.exp / max * 100) + '%"></i></div><small>' + (+d.m.slice(5)) + '月</small></div>'; }).join('') + '</div>';
          }
        },
        'week': {
          name: '最近 7 天', desc: '每天花了多少', sizes: ['s', 'm'], defaultSize: 'm',
          render: function (api, inst) {
            var days = [6, 5, 4, 3, 2, 1, 0].map(function (i) { return L.shiftDate(L.TODAY, -i); }), by = {};
            api.transactions.list({ type: 'expense', since: days[0] }).forEach(function (t) { by[t.date] = (by[t.date] || 0) + t.amount; });
            var max = Math.max.apply(null, [1].concat(days.map(function (d) { return by[d] || 0; })));
            var total = days.reduce(function (s, d) { return s + (by[d] || 0); }, 0);
            return '<div class="w-t">最近 7 天' + (inst.size === 'm' ? '<span class="num">' + fmt(total) + '</span>' : '') + '</div>' +
              (inst.size === 's' ? '<div class="mid num" style="margin-bottom:6px">' + fmt(total) + '</div>' : '') +
              '<div class="week">' + days.map(function (d) { return '<div class="' + (d === L.TODAY ? 'today' : '') + '"><i style="height:' + ((by[d] || 0) / max * 100) + '%"></i>' + (inst.size === 'm' ? '<small>' + (+d.slice(8)) + '</small>' : '') + '</div>'; }).join('') + '</div>';
          }
        }
      }
    }
  });

  // ---------- 快速範本 ----------
  function templates(api) {
    var m = {};
    api.transactions.list({ type: 'expense', since: L.shiftDate(L.TODAY, -90) }).forEach(function (t) {
      if (!t.note) return;
      var k = t.note + '|' + t.categoryId;
      if (!m[k]) m[k] = { note: t.note, categoryId: t.categoryId, accountId: t.accountId, amount: t.amount, date: t.date, n: 0 };
      m[k].n++;
      if (t.date >= m[k].date) { m[k].amount = t.amount; m[k].date = t.date; m[k].accountId = t.accountId; }
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6);
  }
  L.register({
    id: 'quick-templates', name: '快速範本', icon: '快', category: 'input', version: '1.0.0',
    description: '常記的項目一鍵記下，兩秒完成',
    features: ['自動找出你最近 90 天最常記的項目', '新增「常用項目」小工具，在首頁按一下就記好', '記帳頁也會出現快捷按鈕'],
    permissions: ['transactions:read', 'transactions:write', 'form'], requires: [], defaultSettings: {},
    changelog: [['1.0.0', '第一版']],
    impl: {
      onInstall: function () { L.addWidgetToCurrent('templates', 'm'); },
      widgets: {
        templates: {
          name: '常用項目', desc: '按一下就用上次的金額記一筆', sizes: ['m'], defaultSize: 'm',
          render: function (api) {
            var list = templates(api);
            return '<div class="w-t">常用項目 <span>按一下直接記</span></div><div class="chipset">' + (list.map(function (t, i) {
              return '<button class="chip" data-action="mod:quick-templates:record" data-i="' + i + '">' + esc(t.note) + ' <span class="num">' + fmt(t.amount) + '</span></button>';
            }).join('') || '<p class="muted">記幾筆之後就會出現</p>') + '</div>';
          }
        }
      },
      slots: {
        'record.form.extra': function (api, ctx) {
          if (ctx.draft.type !== 'expense' || ctx.draft.id) return '';
          var list = templates(api);
          if (!list.length) return '';
          return '<div class="qt-label">常用項目</div><div class="qt">' + list.map(function (t, i) {
            return '<button data-action="mod:quick-templates:fill" data-i="' + i + '">' + esc(t.note) + ' ' + fmt(t.amount) + '</button>';
          }).join('') + '</div>';
        }
      },
      actions: {
        fill: function (api, el) {
          var t = templates(api)[+el.dataset.i];
          api.ui.fillForm({ type: 'expense', categoryId: t.categoryId, accountId: t.accountId, amount: String(t.amount / 100), note: t.note });
        },
        record: function (api, el) {
          var t = templates(api)[+el.dataset.i];
          api.transactions.add({ type: 'expense', amount: t.amount, categoryId: t.categoryId, accountId: t.accountId, date: L.TODAY, note: t.note });
          L.toast('已記下 ' + t.note + ' ' + fmt(t.amount)); L.render();
        }
      }
    }
  });

  // ---------- 規劃中的模組（市場展示用） ----------
  [
    { id: 'savings-goal', name: '存錢目標', icon: '存', category: 'budget', description: '設定目標金額，追蹤存錢進度' },
    { id: 'multi-currency', name: '多幣別', icon: '幣', category: 'input', description: '出國旅遊時用外幣記帳，自動換算' },
    { id: 'e-invoice', name: '發票載具匯入', icon: '票', category: 'auto', description: '從手機條碼載具自動匯入消費' }
  ].forEach(function (m) { m.comingSoon = true; m.permissions = []; L.register(m); });

  L.BUNDLES = [{ name: '家庭記帳入門組合', desc: '預算提醒、定期收支、圖表分析', ids: ['budget-alert', 'recurring', 'charts'] }];
})();
