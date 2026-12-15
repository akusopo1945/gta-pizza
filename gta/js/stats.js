// stats.js — 100% City Completion Tracker & Achievements Modal (Gamepad + Mouse/Keyboard)
// Plain ES5 module attached to GAME.stats.
GAME.stats = (function () {
  'use strict';

  var modalEl = null, scrollEl = null, open = false;
  var padRaf = 0, padLast = 0, padGrace = 0;
  var padPrev = { a: false, b: false };

  function gather() {
    var story = (GAME.missions && GAME.missions.storyProgress) ? GAME.missions.storyProgress() : { done: 0, total: 11, actName: 'Cerita Utama' };
    var mysFound = GAME.mysteries ? GAME.mysteries.found : 0;
    var mysTotal = GAME.mysteries ? GAME.mysteries.total : 5;
    var stFound = GAME.stunts ? ((GAME.stunts.found || 0) + (GAME.stunts.islaFound || 0)) : 0;
    var stTotal = GAME.stunts ? ((GAME.stunts.total || 25) + (GAME.stunts.islaTotal || 10)) : 35;
    var tpFound = GAME.tapes ? GAME.tapes.found : 0;
    var tpTotal = GAME.tapes ? GAME.tapes.total : 12;
    var bizCount = GAME.business ? GAME.business.count : 0;
    var bizTotal = GAME.business ? GAME.business.total : 4;
    var homes = (GAME.prefs && GAME.prefs.safehouses && GAME.prefs.safehouses.length) || 1;
    var vb = (GAME.prefs && GAME.prefs.vbStats) || { wins: 0, losses: 0, meteors: 0 };
    var islaOpen = !!(GAME.isla && GAME.isla.isOpen && GAME.isla.isOpen());
    var ostOwned = !!(GAME.prefs && GAME.prefs.ostBought);
    var cash = GAME.cash || 0;

    // Weighted 100% City Completion calculation
    var pctStory = story.total > 0 ? Math.min(1, story.done / story.total) : 0;
    var pctMys   = mysTotal > 0 ? Math.min(1, mysFound / mysTotal) : 0;
    var pctStunt = stTotal > 0 ? Math.min(1, stFound / stTotal) : 0;
    var pctTape  = tpTotal > 0 ? Math.min(1, tpFound / tpTotal) : 0;
    var pctBiz   = bizTotal > 0 ? Math.min(1, bizCount / bizTotal) : 0;
    var pctVb    = (vb.wins || 0) >= 1 ? 1 : 0;
    var totalPct = Math.round(pctStory * 35 + pctMys * 20 + pctStunt * 15 + pctTape * 10 + pctBiz * 12 + pctVb * 8);

    var rank = totalPct >= 100 ? '👑 LEGENDA 100% VICE-MALANG'
      : totalPct >= 75 ? '🔥 RAJA SELAT MADURA'
      : totalPct >= 45 ? '🍕 BOS PIZZA MALANG'
      : totalPct >= 20 ? '🛵 KURIR SENIOR KAYUTANGAN'
      : '🛵 KURIR PEMULA SITIREJO';

    return {
      story: story, mysFound: mysFound, mysTotal: mysTotal,
      stFound: stFound, stTotal: stTotal, tpFound: tpFound, tpTotal: tpTotal,
      bizCount: bizCount, bizTotal: bizTotal, homes: homes,
      vb: vb, islaOpen: islaOpen, ostOwned: ostOwned, cash: cash,
      totalPct: totalPct, rank: rank
    };
  }

  function ensureUI() {
    if (modalEl) return;
    var el = document.createElement('div');
    el.id = 'city-stats-modal';
    el.style.cssText = 'position:fixed;inset:0;z-index:5300;display:none;background:rgba(4,7,16,0.90);backdrop-filter:blur(7px);align-items:center;justify-content:center;font-family:Inter,"Segoe UI",sans-serif;color:#f8fafc;';
    el.innerHTML =
      '<div id="cs-scroll" style="width:min(660px,95vw);max-height:88vh;overflow-y:auto;background:linear-gradient(160deg,#0b1122,#190e2c);border:2px solid #38e8ff;border-radius:18px;padding:22px;box-shadow:0 24px 64px rgba(0,0,0,0.88);">' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,0.14);padding-bottom:12px;margin-bottom:14px;">' +
      '    <div><div style="font-size:11px;letter-spacing:3px;color:#ff4fa8;font-weight:800;">HAP PIZZA VI · MALANG &amp; MADURA</div><div style="font-size:21px;font-weight:900;">📊 STATISTIK &amp; PENCAPAIAN KOTA</div></div>' +
      '    <button id="cs-close" style="background:#ff4fa8;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-weight:800;cursor:pointer;">TUTUP [○]</button>' +
      '  </div>' +
      '  <div id="cs-body"></div>' +
      '  <div style="text-align:center;font-size:11px;color:#94a3b8;margin-top:12px;">🎮 Stick/D-Pad: Scroll · [○] / [✕] / [Esc]: Tutup</div>' +
      '</div>';
    document.body.appendChild(el);
    modalEl = el;
    scrollEl = document.getElementById('cs-scroll');
    document.getElementById('cs-close').onclick = closeModal;
    window.addEventListener('keydown', function (ev) {
      if (open && ev.key === 'Escape') { ev.preventDefault(); closeModal(); }
    });
  }

  function barRow(icon, title, valStr, pct, col, sub) {
    return '<div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);border-radius:10px;padding:11px 13px;margin-bottom:9px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">' +
      '  <span style="font-weight:800;font-size:13px;">' + icon + ' ' + title + '</span>' +
      '  <span style="font-weight:900;font-size:13px;color:' + col + ';">' + valStr + '</span>' +
      '</div>' +
      '<div style="height:7px;background:#1e293b;border-radius:4px;overflow:hidden;">' +
      '  <div style="height:100%;width:' + Math.min(100, Math.max(0, pct)) + '%;background:' + col + ';border-radius:4px;"></div>' +
      '</div>' +
      (sub ? '<div style="font-size:11px;color:#94a3b8;margin-top:5px;">' + sub + '</div>' : '') +
      '</div>';
  }

  function openModal() {
    ensureUI();
    var d = gather();
    var fc = GAME.fmtRp ? GAME.fmtRp(d.cash) : ('Rp ' + d.cash + 'K');
    var html =
      '<div style="background:linear-gradient(90deg,rgba(56,232,255,0.16),rgba(255,79,168,0.16));border:1px solid rgba(56,232,255,0.4);border-radius:12px;padding:14px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">' +
      '  <div><div style="font-size:11px;color:#38e8ff;font-weight:800;letter-spacing:1.5px;">PERINGKAT JOHAN</div><div style="font-size:17px;font-weight:900;margin-top:2px;">' + d.rank + '</div><div style="font-size:12px;color:#cbd5e1;margin-top:3px;">💰 Saldo: <b style="color:#4ade80;">' + fc + '</b> · 🏠 Safehouse: <b>' + d.homes + '</b> · 🌉 Suramadu: <b>' + (d.islaOpen ? 'TERBUKA' : 'TERKUNCI') + '</b></div></div>' +
      '  <div style="text-align:right;"><div style="font-size:34px;font-weight:900;color:#ffe14f;line-height:1;">' + d.totalPct + '%</div><div style="font-size:10px;color:#cbd5e1;letter-spacing:1px;">PROGRES KOTA</div></div>' +
      '</div>' +
      barRow('📜', 'Cerita Utama (Babak 1–3)', d.story.done + ' / ' + d.story.total, (d.story.done / Math.max(1, d.story.total)) * 100, '#38e8ff', 'Aktif: ' + d.story.actName) +
      barRow('🕵️', 'Misteri Malang &amp; Madura', d.mysFound + ' / ' + d.mysTotal, (d.mysFound / Math.max(1, d.mysTotal)) * 100, '#ff4fa8', 'UFO Madura, Kutukan Noni 1928, Stasiun Angka, Mobil Hantu, Monster Selat') +
      barRow('🚀', 'Stunt Jump (Java + Madura)', d.stFound + ' / ' + d.stTotal, (d.stFound / Math.max(1, d.stTotal)) * 100, '#fbbf24', 'Hadiah: Monster Truck &amp; Tank Mastodon di Bandara') +
      barRow('📼', 'Kaset Rahasia Kota', d.tpFound + ' / ' + d.tpTotal, (d.tpFound / Math.max(1, d.tpTotal)) * 100, '#a855f7', 'Koleksi kaset musik retro tersebar di atap &amp; pesisir') +
      barRow('🏢', 'Properti Bisnis Kota', d.bizCount + ' / ' + d.bizTotal, (d.bizCount / Math.max(1, d.bizTotal)) * 100, '#4ade80', 'Setoran pasif laci kasir tiap hari') +
      barRow('🏐', 'Voli Pantai Vice-Malang', (d.vb.wins || 0) + ' Menang / ' + (d.vb.losses || 0) + ' Kalah', (d.vb.wins || 0) > 0 ? 100 : 0, '#38bdf8', '🔥 Total Power Meteor Spike: ' + (d.vb.meteors || 0) + '× · Easter Egg VICE VI OST: ' + (d.ostOwned ? '✅ TERBUKA' : '🔒 Belum dibeli di THREADS'));

    document.getElementById('cs-body').innerHTML = html;
    modalEl.style.display = 'flex';
    if (scrollEl) scrollEl.scrollTop = 0;
    open = true;
    GAME.shopOpen = true;
    startPadLoop();
  }

  function closeModal() {
    if (!open) return;
    open = false;
    if (modalEl) modalEl.style.display = 'none';
    GAME.shopOpen = false;
    if (padRaf) { cancelAnimationFrame(padRaf); padRaf = 0; }
  }

  function startPadLoop() {
    padGrace = 0.24;
    var gp = GAME.pad || {};
    padPrev = { a: !!gp.btnA, b: !!gp.btnB };
    padLast = performance.now();
    if (padRaf) cancelAnimationFrame(padRaf);
    function step(now) {
      if (!open) { padRaf = 0; return; }
      padRaf = requestAnimationFrame(step);
      var dt = Math.min(0.1, (now - padLast) / 1000);
      padLast = now;
      var p = GAME.pad;
      if (!p || !p.on) return;
      var a = !!p.btnA, b = !!p.btnB;
      var ja = a && !padPrev.a, jb = b && !padPrev.b;
      padPrev.a = a; padPrev.b = b;
      if (padGrace > 0) { padGrace -= dt; return; }
      var sy = (p.dpadDown ? 1 : 0) - (p.dpadUp ? 1 : 0) + (Math.abs(p.ly || 0) > 0.2 ? p.ly : 0) + (Math.abs(p.ry || 0) > 0.2 ? p.ry : 0);
      if (scrollEl && Math.abs(sy) > 0.1) scrollEl.scrollTop += sy * 520 * dt;
      if (jb || ja) closeModal();
    }
    padRaf = requestAnimationFrame(step);
  }

  return {
    open: openModal,
    close: closeModal,
    gather: gather,
    get isOpen() { return open; }
  };
})();
