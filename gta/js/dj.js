// The radio's personality. Every station on the dial is somewhere on it, a
// sound and a voice: a frequency, what it plays, a DJ, and a jingle of its
// own when you tune in. Every minute or so the songs dip and the DJ talks,
// or an ad comes on — 1986's finest — in a caption under the station's
// name and a voice that is all pitch and no words, the way the people in
// the story talk (cast.js). It is all on the music's side: MUSIC: OFF, the
// car door and mute take it with the songs.
GAME.dj = (function () {
  var enabled = false; // Silenced DJ chatter & weather commentaries per user request
  // the stations, by the name audio.js gives them
  var ID = {
    'WAVE 84': { freq: '84.3 FM', genre: 'NEW WAVE & SYNTH-POP', dj: 'JOHNNY WAVE', color: '#38e8ff',
      jingle: [64, 67, 71, 76], wave: 'sawtooth',
      voice: { base: 180, wave: 'square', cps: 40, spread: 9, formant: 1300, q: 1.6 },
      lines: [
        'This is WAVE 84, the sound of tomorrow, today. Tomorrow is mostly hairspray.',
        'If your car doesn\'t have a cassette deck, I don\'t know what to tell you. Get a new car. Steal one, I don\'t care.',
        'Somebody called in to say synthesizers aren\'t real instruments. Somebody is wrong.',
        'Johnny Wave di sini, langsung dari studio tanpa jendela dengan sejuta opini warga Malang Raya.',
        'Macet di jalur SUHAT tembus sampai Kayutangan Heritage. Mending naik motor delivery HAP Pizza. Hahaha gak mungkin anak Malang jalan kaki.',
        'Info seru rek: musik ini direkam full dari komputer rumah di Malang. Masa depan makin canggih di Malang Raya!'
      ] },
    'RIVIERA FM': { freq: '96.1 FM', genre: 'DISCO, DANGDUT & POP', dj: 'COCO RIVIERA', color: '#ffe14f',
      jingle: [72, 76, 79, 84, 79], wave: 'triangle',
      voice: { base: 300, wave: 'triangle', cps: 38, spread: 8, formant: 1600, q: 1.7 },
      lines: [
        'Riviera FM rek! Buka kaca motor helm, kencangkan volume, lupakan beban cicilan di jok belakang.',
        'Disko gak mati rek. Disko pindah ke Malang Raya terus borong HAP Pizza sekardus!',
        'Coco di sini menyapa mas-mas berjaket kurir pizza: kami lihat kamu, dan kami bangga!',
        'Cuaca hari ini terik sejuk khas Malang. Besok juga asyik. Makanya kamu betah tinggal di Malang Raya.',
        'Goyang dangdut disko itu kayak jalan santai di Kayutangan tapi ada ketukan kendangnya, bro.',
        'Kalau kamu dengar lagu ini tapi belum goyang, berarti kurang ngopi di SUHAT!'
      ] },
    'NIGHTFALL': { freq: '101.9 FM', genre: 'SLOW JAMS & LATE NIGHTS', dj: 'VELVET DEE', color: '#c86bff',
      jingle: [57, 64, 67, 72], wave: 'sine',
      voice: { base: 140, wave: 'sine', cps: 26, spread: 5, formant: 900, q: 1.4 },
      lines: [
        'Nightfall Malang. 101.9 FM. Redupkan lampu, pelankan suara, santai bareng malam syahdu di Malang Raya.',
        'Lagu ini spesial buat kamu yang lagi nyetir sendirian malam ini menembus dinginnya malam Kayutangan & Balai Kota. Kamu gak sendirian, ada suaraku di dasbor.',
        'Velvet Dee, nemenin kamu sampai matahari terbit dan alarm kerjaan bunyi.',
        'Cinta di kota ini kadang rasanya kayak aksi kejar-kejaran motor skuter.',
        'Pelan-pelan masbro. Malam ini syahdu, lagunya santai, tapi polisi patroli Kota Malang enggak santai kalau kamu ugal-ugalan.',
        'Kalau hatimu patah, telepon stasiun radio ini. Kalau kaca motormu pecah, bawa ke bengkel Sitirejo.'
      ] },
    'TAPE DECK FM': { freq: '88.8 PIRATE', genre: 'ITALO FROM THE PIER', dj: 'CAPTAIN CASSETTE', color: '#7dff6a',
      jingle: [69, 72, 76, 81, 76, 81], wave: 'square',
      voice: { base: 210, wave: 'sawtooth', cps: 44, spread: 11, formant: 1450, q: 1.5 },
      lines: [
        'Kapten Kaset kembali mengudara dari jalur penyeberangan selat Madura! Diberondong razia, tapi rekaman kasetku tetap jalan. Respect!',
        'Siaran ini gak resmi. Siaran ini gak pakai izin. Tapi siaran ini ENAK di telinga!',
        'Setiap kaset emas pizza yang kamu temukan di jalan itu musik garage asliku. Matur suwun rek!',
        'Kalau patroli tanya, bilang kamu gak pernah dengar stasiun radio bajakan ini.',
        'Italo disko: kayak disko biasa, tapi tarikan gasnya lebih ngebut kayak skuter HAP Pizza!'
      ] }
  };
  // the ads, on any station
  var ADS = [
    'Gull Downs: pacuan kuda legendaris pesisir Jawa Timur. Pasang taruhanmu di Lucky Gull.',
    'Minyak rambut Klimis Pomade Malang: rambut rapi wangi tahan angin kecepatan 100 km/jam.',
    'Vulture GT: nol ke seratus dalam hitungan kedipan. Dealer Gran Malang Motors.',
    'Es Krim Suhat: manis, dingin, dan bikin nagih. Asli favorit nongkrong mahasiswa!',
    'Punya masalah hukum? Pengacara Cak Stan Pike siap bantu. Hasil tidak dijamin karena Cak Stan bukan pengacara.',
    'Bank Simpan Pinjam Kota Malang. Tabunganmu aman tenteram bersama kami. Ojo takon terus rek.',
    'Telepon genggam koper terbaru — berat cuma 4 kg! Hubungi siapa saja sambil angkat beban.',
    'HAP PIZZA: Menu lezat keju melimpah khas Sitirejo Malang Raya! Pesan sekarang antar sampai depan pintu!'
  ];
  var talkT = 40, seg = null, caption = null, deal = {};

  function $(id) { return document.getElementById(id); }
  function titleCase(t) { return String(t).toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }); }
  function idOf(name) { return ID[name] || null; }
  // where it is on the dial, under its name, as you tune in — and its jingle
  function tuned(name) {
    var id = idOf(name), box = $('radio-popup');
    if (box) {
      box.innerHTML = '';
      box.appendChild(document.createTextNode('♪ ' + name));
      if (id) {
        var sub = document.createElement('div');
        sub.className = 'rsub';
        // (and who is on: a DJ's name in a caption meant nothing to anybody
        // who had not been told it was the radio talking)
        sub.textContent = id.freq + '  ·  ' + id.genre + '  ·  with DJ ' + titleCase(id.dj);
        sub.style.color = id.color;
        box.appendChild(sub);
      }
    }
    stopTalk();
    talkT = 20 + GAME.soundRandom() * 25;
    if (enabled && id && GAME.audio && GAME.audio.radio && GAME.audio.radio.jingle) GAME.audio.radio.jingle(id.jingle, id.wave);
  }
  // the next of a list, round it, never the same twice running
  function next(key, list) {
    var i = deal[key] === undefined ? Math.floor(GAME.soundRandom() * list.length) : (deal[key] + 1) % list.length;
    deal[key] = i;
    return list[i];
  }
  // a minute or so on: the DJ, or an ad (disabled for clean radio music)
  function segment() {
    return null;
  }
  function roaming() {
    var G = GAME;
    return !((G.missions && G.missions.active) || (G.strangers && G.strangers.busy) || (G.heist && G.heist.busy) ||
      (G.rc && G.rc.running) || (G.robbery && G.robbery.busy) || (G.guide && G.guide.step) || G.player.interior);
  }
  function stopTalk() {
    seg = null;
    var c = $('radio-talk');
    if (c) c.classList.remove('on');
  }
  function update(dt) {
    if (!enabled || !GAME.started) return;
    var P = GAME.player, R = GAME.audio && GAME.audio.radio;
    var on = P.inCar && P.state === 'alive' && R && R.audible;
    if (!on) { if (seg) stopTalk(); return; }
    if (seg) {
      // (a job started half way through an ad: the ad is over)
      if (seg.who === 'AD' && !roaming()) { stopTalk(); R.duck(1, 0.3); return; }
      seg.t += dt;
      var v = seg.voice, want = Math.floor(seg.t * v.cps / 2);
      while (seg.i < want && seg.i * 2 < seg.letters.length) { R.talk(v, seg.letters.charAt(seg.i * 2)); seg.i++; }
      if (seg.t >= seg.dur) { stopTalk(); talkT = 45 + GAME.soundRandom() * 35; }
      return;
    }
    talkT -= dt;
    if (talkT <= 0) { talkT = 50; segment(); }
  }

  return {
    update: update,
    tuned: tuned,
    segment: segment,
    get talking() { return seg ? { who: seg.who, text: seg.text } : null; },
    identity: idOf,
    roaming: roaming,
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; if (!enabled) stopTalk(); },
    ADS: ADS
  };
})();
