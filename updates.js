/* Check for update, version number and What's new.
   The same file is used in each of Gluminou's apps; keep the copies identical.

   The page defines, before loading this file:
     const APP_RELEASE="1.2.0";          version people see
     const APP_DATE="2026-11-21";        day that version was pushed (Hong Kong date)
     const APP_VERSION="202611211200";   build stamp, equal to "v" in version.json
   Optional: <div id="app-updates"></div> where the section goes; without it the
   section is added at the end of the page.
   Optional: window.APP_FOOTER_LINKS = [{label, href}] or a function returning that list:
   links shown in the opened part of the footer (behind the gear), none by default.
   Read at every redraw, so the app can translate the labels or add a link later.
   Optional: window.APP_ADULT_GATE = function (go) {...}: an adult check the app supplies
   (a question for grown-ups); the gear opens the footer only once it calls go(). sync.js
   uses it too, for Disconnect. None by default: the gear opens straight away.
   Optional: window.APP_UPDATE_BAR_OK = function () {...}: returns false while the floating Update bar would be in the
   way (a game, a test); the bar then waits, and shows again on the next hashchange or 'appupdatebar' event. Always
   true by default. The footer keeps its Update button.
   Words follow <html lang>: French (fr…), Simplified Chinese (zh…), English otherwise; sync.js does the same.
   Files next to the page: version.json {v, version, date, notes} and
   changelog.json [{version, date, notes}], both written by tools/release.mjs.

   A freshly opened app loads a newer build straight away (once per build, so a
   stale cache can't loop). An app that is already open shows an Update bar. */
(function () {
  if (window.__appUpdates) return; window.__appUpdates = true;
  var lang = document.documentElement.lang || '', fr = /^fr/i.test(lang), zh = /^zh/i.test(lang);
  var T = zh ? {
    version: '版本', check: '检查更新', update: '立即更新',
    checking: '正在检查…', latest: '已是最新版本。', error: '无法检查。请联网后再试。',
    updating: '正在更新…', ready: function (v) { return v ? '版本 ' + v + ' 已准备好' : '有新的更新'; },
    news: '新内容', more: '同步与更新', loading: '正在加载…', logError: '无法加载列表。请检查网络连接。', locale: 'zh-CN'
  } : fr ? {
    version: 'version', check: 'Rechercher une mise à jour', update: 'Mettre à jour',
    checking: 'Recherche…', latest: 'Vous avez la dernière version.', error: 'Impossible de vérifier. Réessayez une fois en ligne.',
    updating: 'Mise à jour…', ready: function (v) { return v ? 'La version ' + v + ' est prête' : 'Une mise à jour est prête'; },
    news: 'Nouveautés', more: 'Synchronisation et mises à jour', loading: 'Chargement…', logError: 'Liste indisponible. Vérifiez la connexion.', locale: 'fr-FR'
  } : {
    version: 'version', check: 'Check for update', update: 'Update now',
    checking: 'Checking…', latest: 'You have the latest version.', error: "Couldn't check. Try again when you're online.",
    updating: 'Updating…', ready: function (v) { return v ? 'Version ' + v + ' is ready' : 'An update is ready'; },
    news: "What's new", more: 'Sync and updates', loading: 'Loading…', logError: "Couldn't load the list. Check the connection.", locale: 'en-GB'
  };
  var REL = typeof APP_RELEASE !== 'undefined' ? APP_RELEASE : '';
  var DATE = typeof APP_DATE !== 'undefined' ? APP_DATE : '';
  var BUILD = String(typeof APP_VERSION !== 'undefined' ? APP_VERSION : '');
  var NAME = (document.querySelector('meta[name="apple-mobile-web-app-title"]') || {}).content || document.title;
  var U = { state: 'idle', latest: null, log: null, open: false, more: false };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (s) { var d = new Date(s + 'T00:00'); return isNaN(d) ? (s || '') : d.toLocaleDateString(T.locale, { day: 'numeric', month: 'short', year: 'numeric' }); };

  var css = '.au{max-width:720px;margin:0 auto;padding:6px 12px 14px;display:grid;gap:8px;justify-items:center;text-align:center;font:inherit;font-size:14px;color:inherit}' +
    '.au-line{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:2px 8px;font-size:12.5px;line-height:1.3}' +
    '.au-line .au-v,.au-line .au-sync{opacity:.75}.au-line .au-sync:empty{display:none}.au-line .au-sync:not(:empty)+.au-v::before{content:"· "}' +
    '.au-line .au-btn{min-width:0;padding:5px 12px;font-size:13px}' +
    '.au-more{display:inline-grid;place-items:center;width:30px;height:30px;border:0;border-radius:50%;background:transparent;color:inherit;opacity:.7;cursor:pointer;padding:0}' +
    '.au-more[aria-expanded="true"]{opacity:1;background:rgba(127,127,127,.15)}.au-more svg{width:18px;height:18px}' +
    '.au-more:focus-visible{outline:2px solid var(--au-accent,#0f6b5c);outline-offset:2px}' +
    '.au-box{width:100%;display:grid;gap:10px;justify-items:center}.au-box[hidden]{display:none}.au-body{display:contents}' +
    '.as.as-fold.as-quiet:not(.as-in){display:none}.au-box .as{padding:4px 0 0}' +
    '.au .au-v{opacity:.75;font-variant-numeric:tabular-nums}.au .au-v b{opacity:1;font-weight:700}' +
    '.au-btn{font:inherit;font-weight:700;font-size:14px;border-radius:10px;padding:9px 16px;cursor:pointer;min-width:200px;border:1px solid var(--au-accent,#0f6b5c);background:transparent;color:var(--au-accent,#0f6b5c)}' +
    '.au-lnk{display:inline-block;text-decoration:none;font-weight:700;font-size:14px;border-radius:10px;padding:9px 16px;min-width:200px;border:1px solid var(--au-accent,#0f6b5c);color:var(--au-accent,#0f6b5c)}' +
    '.au-lnk:focus-visible{outline:2px solid var(--au-accent,#0f6b5c);outline-offset:2px}.au-links{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}' +
    '.au-btn.au-go{background:var(--au-accent,#0f6b5c);color:#fff}.au-btn:disabled{opacity:.55;cursor:default}' +
    '.au-btn:focus-visible,.au summary:focus-visible{outline:2px solid var(--au-accent,#0f6b5c);outline-offset:2px}' +
    '.au-msg{opacity:.75;min-height:1em}.au ul{margin:0;padding-left:18px;text-align:left}' +
    '.au details{width:100%;text-align:left;border:1px solid rgba(127,127,127,.3);border-radius:12px;padding:10px 14px}' +
    '.au summary{cursor:pointer;font-weight:700}' +
    '.au-rel{padding:10px 0 4px;border-bottom:1px solid rgba(127,127,127,.25)}.au-rel:last-child{border-bottom:0}' +
    '.au-rel h4{margin:0 0 2px;font-size:14px;font-variant-numeric:tabular-nums}.au-rel h4 span{font-weight:400;opacity:.7}' +
    '.au-bar{position:fixed;left:12px;right:12px;bottom:calc(var(--au-bar-bottom,16px) + env(safe-area-inset-bottom,0px));z-index:2147483000;max-width:520px;margin:0 auto;display:none;align-items:center;gap:10px;padding:10px 12px 10px 16px;border-radius:14px;background:#15302a;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.2);font-size:14.5px}' +
    '.au-bar[data-show="true"]{display:flex}.au-bar span{flex:1}.au-bar button{font:inherit;font-weight:700;border:0;border-radius:10px;padding:8px 14px;background:#fff;color:#15302a;cursor:pointer}';

  var host, bar, line, box, body, syncHome = null;
  var GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  // The sync section folds into the line only where it sits right above the footer (an app can put it elsewhere, in its settings).
  function foldCheck() { var s = document.getElementById('app-sync'); if (s && host && !box.contains(s)) s.classList.toggle('as-fold', s.nextElementSibling === host); }
  window.addEventListener('appsyncstatus', function () { if (host) foldCheck(); });
  // Open or fold the footer. Open, the sync section (sync.js, #app-sync) moves inside it, under the line.
  function more(open) {
    U.more = open; box.hidden = !open;
    document.documentElement.classList.toggle('app-more', open);
    var s = document.getElementById('app-sync');
    if (open && s && !box.contains(s) && s.classList.contains('as-fold')) { syncHome = { p: s.parentNode, n: s.nextSibling }; box.insertBefore(s, body); s.classList.add('as-in'); }
    if (!open && s && box.contains(s)) {
      s.classList.remove('as-in');
      if (syncHome && syncHome.p && syncHome.p.isConnected) syncHome.p.insertBefore(s, syncHome.n && syncHome.n.parentNode === syncHome.p ? syncHome.n : null);
      else host.parentNode.insertBefore(s, host);
    }
    render();
  }
  function mount() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    host = document.getElementById('app-updates');
    if (!host) { host = document.createElement('footer'); host.id = 'app-updates'; document.body.appendChild(host); }
    host.classList.add('au');
    // folded by default: one line (sync state from sync.js, version, ⚙). The gear opens the rest, with the sync section.
    host.innerHTML = '<div class="au-line"></div><div class="au-box" hidden><div class="au-body"></div></div>';
    line = host.querySelector('.au-line'); box = host.querySelector('.au-box'); body = host.querySelector('.au-body');
    bar = document.createElement('div'); bar.className = 'au-bar'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span></span><button type="button">' + esc(T.update) + '</button>';
    document.body.appendChild(bar);
    bar.querySelector('button').addEventListener('click', apply);
    host.addEventListener('click', function (e) {
      if (e.target.closest('.au-more')) {
        var g = window.APP_ADULT_GATE;
        if (U.more || typeof g !== 'function') more(!U.more); else g(function () { if (!U.more) more(true); });
        return;
      }
      if (e.target.closest('.au-lnk')) { more(false); return; }
      if (e.target.closest('.au-btn')) { U.state === 'available' ? apply() : check('manual'); }
    });
    host.addEventListener('toggle', function (e) { if (e.target.tagName === 'DETAILS') { U.open = e.target.open; if (U.open && !U.log) loadLog(); } }, true);
    render();
  }
  function newVer() { var L = U.latest; return L && L.version && L.version !== REL ? L.version : ''; }
  function render() {
    if (!host) return;
    var d = body.querySelector('details'); if (d && d.open) U.open = true;
    var L = U.latest, avail = U.state === 'available' || U.state === 'updating';
    var msg = { checking: T.checking, latest: T.latest, error: T.error, updating: T.updating }[U.state] || '';
    var notes = avail && newVer() && L.notes && L.notes.length ? '<ul>' + L.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '';
    // the line keeps to the version number (the app's name is in the opened part), so it holds on one line on a phone
    line.innerHTML = '<span class="au-sync" data-as-line></span><span class="au-v" title="' + esc(NAME) + '">' + (REL ? 'v' + esc(REL) : esc(BUILD)) + '</span>' +
      (avail ? '<button type="button" class="au-btn au-go"' + (U.state === 'updating' ? ' disabled' : '') + '>' + esc(T.update) + '</button>' : '') +
      '<button type="button" class="au-more" aria-expanded="' + U.more + '" aria-label="' + esc(T.more) + '" title="' + esc(T.more) + '">' + GEAR + '</button>';
    if (window.appSync && window.appSync.paint) window.appSync.paint();
    foldCheck();
    body.innerHTML =
      '<div class="au-v"><b>' + esc(NAME) + '</b> ' + T.version + ' ' + esc(REL || BUILD) + (DATE ? ' · ' + esc(fmt(DATE)) : '') + '</div>' +
      (avail ? '<div><b>' + esc(T.ready(newVer())) + '</b></div>' + notes : '') +
      '<button type="button" class="au-btn' + (avail ? ' au-go' : '') + '"' + (U.state === 'checking' || U.state === 'updating' ? ' disabled' : '') + '>' + esc(avail ? T.update : T.check) + '</button>' +
      '<div class="au-msg" aria-live="polite">' + esc(msg) + '</div>' +
      '<details' + (U.open ? ' open' : '') + '><summary>' + esc(T.news) + '</summary><div class="au-list">' + (U.log ? logHtml() : '<p>' + esc(T.loading) + '</p>') + '</div></details>' +
      linksHtml();
    if (U.open && !U.log) loadLog();
    barShow();
    bar.querySelector('span').textContent = avail ? T.ready(newVer()) : '';
  }
  // the floating bar only where the app allows it (APP_UPDATE_BAR_OK), checked again when the screen changes
  function barOk() { try { return typeof window.APP_UPDATE_BAR_OK !== 'function' || !!window.APP_UPDATE_BAR_OK(); } catch (e) { return true; } }
  function barShow() { if (bar) bar.dataset.show = (U.state === 'available' || U.state === 'updating') && barOk() ? 'true' : 'false'; }
  window.addEventListener('hashchange', barShow);
  window.addEventListener('appupdatebar', barShow);
  // the app's own links (APP_FOOTER_LINKS), behind the gear; nothing when the app declares none
  function linksHtml() {
    var L = window.APP_FOOTER_LINKS; try { if (typeof L === 'function') L = L(); } catch (e) { L = null; }
    if (!L || !L.length) return '';
    return '<div class="au-links">' + L.filter(function (l) { return l && l.href && l.label; }).map(function (l) { return '<a class="au-lnk" href="' + esc(l.href) + '">' + esc(l.label) + '</a>'; }).join('') + '</div>';
  }
  function logHtml() {
    if (U.log === 'error') return '<p>' + esc(T.logError) + '</p>';
    return U.log.map(function (r) {
      return '<div class="au-rel"><h4>' + esc(r.version) + ' <span>· ' + esc(fmt(r.date)) + '</span></h4><ul>' +
        (r.notes || []).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>';
    }).join('');
  }
  function loadLog() {
    U.log = U.log || null;
    fetch('changelog.json?v=' + encodeURIComponent(BUILD)).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { U.log = j; }, function () { U.log = 'error'; })
      .then(function () { var l = body.querySelector('.au-list'); if (l) l.innerHTML = logHtml(); });
  }
  function check(mode) {
    if (mode === 'manual') { U.state = 'checking'; render(); }
    return fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        if (j.v && String(j.v) !== BUILD) {
          U.latest = j; U.state = 'available';
          if (mode === 'start' && new URLSearchParams(location.search).get('v') !== String(j.v)) { apply(); return; }
        } else if (mode === 'manual') U.state = 'latest';
        render();
      }, function () { if (mode === 'manual') { U.state = 'error'; render(); } });
  }
  function apply() {
    U.state = 'updating'; render();
    var go = function () { location.replace(location.pathname + '?v=' + encodeURIComponent(U.latest && U.latest.v || Date.now()) + location.hash); };
    // An app can register work to finish first (unsaved data): window.beforeAppUpdate = () => promise
    var p = typeof window.beforeAppUpdate === 'function' ? Promise.race([Promise.resolve().then(window.beforeAppUpdate), new Promise(function (r) { setTimeout(r, 4000); })]) : Promise.resolve();
    p.then(go, go);
  }
  window.appUpdates = { check: function () { return check('manual'); }, apply: apply };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  check('start');
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check('auto'); });
  setInterval(function () { if (document.visibilityState === 'visible') check('auto'); }, 900000);
})();
