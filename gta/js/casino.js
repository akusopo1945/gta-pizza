// Lucky Gull table games. The rules are ported from LEONIDA's pure casino
// module (src/casino/*.ts) into ES5 so this project stays build-free. No DOM,
// no Three, no audio in here: every random source is injected, so the rules
// can be driven from headless tests with a fixed rng.
GAME.casino = (function () {
  var rules = {};

  // ---------------------------------------------------------------- cards ---
  var SUITS = ['S', 'H', 'D', 'C'];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var SUIT_SYMBOL = { S: '\u2660', H: '\u2665', D: '\u2666', C: '\u2663' };

  function parseCard(code) {
    var text = String(code).replace(/^\s+|\s+$/g, '').toUpperCase();
    var suit = text.charAt(text.length - 1);
    var rank = text.slice(0, -1);
    if (rank === 'T') rank = '10';
    if (SUITS.indexOf(suit) < 0 || RANKS.indexOf(rank) < 0) throw new Error('bad card code ' + code);
    return { rank: rank, suit: suit };
  }
  function cardCode(c) { return c.rank + c.suit; }
  function isRed(c) { return c.suit === 'H' || c.suit === 'D'; }
  function rankValue(rank) {
    if (rank === 'A') return 11;
    if (rank === 'K' || rank === 'Q' || rank === 'J') return 10;
    return parseInt(rank, 10);
  }
  function handValue(cards, out) {
    out = out || { total: 0, soft: false };
    var total = 0, aces = 0, i, v;
    for (i = 0; i < cards.length; i++) {
      v = rankValue(cards[i].rank);
      total += v;
      if (v === 11) aces++;
    }
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    out.total = total;
    out.soft = aces > 0;
    return out;
  }
  function isTwentyOne(cards) { return handValue(cards).total === 21; }

  function Shoe(decks, rng, reshuffleFraction) {
    this.decks = decks;
    this.rng = rng || Math.random;
    this.reshuffleFraction = reshuffleFraction === undefined ? 0.25 : reshuffleFraction;
    this.stock = [];
    this.forced = [];
    this.shuffledMidHand = false;
    this.shuffle();
  }
  Shoe.prototype.getTotal = function () { return this.decks * 52; };
  Shoe.prototype.getRemaining = function () { return this.stock.length + this.forced.length; };
  Shoe.prototype.needsShuffle = function () { return this.stock.length <= this.getTotal() * this.reshuffleFraction; };
  Shoe.prototype.shuffle = function () {
    var stock = this.stock, d, s, r, i, j, tmp;
    stock.length = 0;
    for (d = 0; d < this.decks; d++) {
      for (s = 0; s < SUITS.length; s++) {
        for (r = 0; r < RANKS.length; r++) stock.push({ rank: RANKS[r], suit: SUITS[s] });
      }
    }
    for (i = stock.length - 1; i > 0; i--) {
      j = Math.floor(this.rng() * (i + 1));
      tmp = stock[i]; stock[i] = stock[j]; stock[j] = tmp;
    }
  };
  Shoe.prototype.force = function (cards) {
    this.forced.length = 0;
    for (var i = 0; i < cards.length; i++) this.forced.push(typeof cards[i] === 'string' ? parseCard(cards[i]) : cards[i]);
  };
  Shoe.prototype.clearForced = function () { this.forced.length = 0; };
  Shoe.prototype.draw = function () {
    if (this.forced.length) return this.forced.shift();
    if (!this.stock.length) { this.shuffle(); this.shuffledMidHand = true; }
    return this.stock.pop();
  };
  rules.cards = {
    SUITS: SUITS, RANKS: RANKS, SUIT_SYMBOL: SUIT_SYMBOL,
    parseCard: parseCard, cardCode: cardCode, isRed: isRed,
    rankValue: rankValue, handValue: handValue, isTwentyOne: isTwentyOne, Shoe: Shoe
  };

  // ------------------------------------------------------------ blackjack ---
  var BLACKJACK_DECKS = 6;
  var BLACKJACK_RESHUFFLE_FRACTION = 0.25;
  var BLACKJACK_PAYS = 1.5;
  var DEALER_STANDS_AT = 17;

  function payoutFor(outcome, bet) {
    if (outcome === 'blackjack') return bet + Math.floor(bet * BLACKJACK_PAYS);
    if (outcome === 'win') return bet * 2;
    if (outcome === 'push') return bet;
    return 0;
  }
  function Blackjack(limits, rng, shoe) {
    this.limits = limits;
    this.shoe = shoe || new Shoe(BLACKJACK_DECKS, rng || Math.random, BLACKJACK_RESHUFFLE_FRACTION);
    this.state = { phase: 'betting', hands: [], active: 0, dealer: [], holeHidden: true };
    this.scratch = { total: 0, soft: false };
    this.resolution = null;
  }
  Blackjack.prototype.isValidBet = function (bet) {
    return bet === Math.floor(bet) && bet >= this.limits.min && bet <= this.limits.max;
  };
  Blackjack.prototype.activeHand = function () { return this.state.hands[this.state.active]; };
  Blackjack.prototype.dealerUpCard = function () { return this.state.dealer[0]; };
  Blackjack.prototype.wagered = function () {
    var sum = 0;
    for (var i = 0; i < this.state.hands.length; i++) sum += this.state.hands[i].bet;
    return sum;
  };
  Blackjack.prototype.deal = function (bet) {
    if (this.state.phase !== 'betting') throw new Error('blackjack: round in progress');
    if (!this.isValidBet(bet)) throw new Error('blackjack: bet outside limits');
    var shuffled = false;
    if (this.shoe.needsShuffle()) { this.shoe.shuffle(); shuffled = true; }
    this.shoe.shuffledMidHand = false;
    this.resolution = null;
    var s = this.state;
    s.hands.length = 0; s.dealer.length = 0; s.active = 0; s.holeHidden = true;
    var hand = { cards: [], bet: bet, doubled: false, fromSplit: false, done: false, natural: false };
    s.hands.push(hand);
    hand.cards.push(this.shoe.draw());
    s.dealer.push(this.shoe.draw());
    hand.cards.push(this.shoe.draw());
    s.dealer.push(this.shoe.draw());
    var playerNatural = handValue(hand.cards, this.scratch).total === 21;
    var dealerNatural = handValue(s.dealer, this.scratch).total === 21;
    if (playerNatural || dealerNatural) {
      hand.natural = playerNatural; hand.done = true; s.holeHidden = false; s.phase = 'settled';
    } else s.phase = 'player';
    return { shuffled: shuffled };
  };
  Blackjack.prototype.canHit = function () {
    return this.state.phase === 'player' && !this.activeHand().done;
  };
  Blackjack.prototype.canStand = function () { return this.canHit(); };
  Blackjack.prototype.canDouble = function () {
    if (!this.canHit()) return false;
    var h = this.activeHand();
    return h.cards.length === 2 && !h.doubled;
  };
  Blackjack.prototype.canSplit = function () {
    if (!this.canHit()) return false;
    var h = this.activeHand();
    if (h.fromSplit || h.cards.length !== 2 || this.state.hands.length > 1) return false;
    return rankValue(h.cards[0].rank) === rankValue(h.cards[1].rank);
  };
  Blackjack.prototype.advance = function () {
    var s = this.state;
    while (s.active < s.hands.length && s.hands[s.active].done) s.active++;
    if (s.active < s.hands.length) return;
    s.active = s.hands.length - 1;
    this.playDealer();
  };
  Blackjack.prototype.playDealer = function () {
    var s = this.state, i, anyLive = false;
    s.holeHidden = false;
    for (i = 0; i < s.hands.length; i++) if (handValue(s.hands[i].cards, this.scratch).total <= 21) anyLive = true;
    if (anyLive) {
      while (handValue(s.dealer, this.scratch).total < DEALER_STANDS_AT) s.dealer.push(this.shoe.draw());
    }
    s.phase = 'settled';
  };
  Blackjack.prototype.hit = function () {
    if (!this.canHit()) throw new Error('blackjack: cannot hit');
    var h = this.activeHand(), card = this.shoe.draw();
    h.cards.push(card);
    if (handValue(h.cards, this.scratch).total >= 21) h.done = true;
    this.advance();
    return card;
  };
  Blackjack.prototype.stand = function () {
    if (!this.canStand()) throw new Error('blackjack: cannot stand');
    this.activeHand().done = true;
    this.advance();
  };
  Blackjack.prototype.double = function () {
    if (!this.canDouble()) throw new Error('blackjack: cannot double');
    var h = this.activeHand(), card;
    h.bet *= 2; h.doubled = true;
    card = this.shoe.draw();
    h.cards.push(card); h.done = true;
    this.advance();
    return card;
  };
  Blackjack.prototype.split = function () {
    if (!this.canSplit()) throw new Error('blackjack: cannot split');
    var s = this.state, first = this.activeHand();
    var moved = first.cards.pop();
    var second = { cards: [moved], bet: first.bet, doubled: false, fromSplit: true, done: false, natural: false };
    first.fromSplit = true;
    s.hands.push(second);
    first.cards.push(this.shoe.draw());
    second.cards.push(this.shoe.draw());
    if (moved.rank === 'A') { first.done = true; second.done = true; }
    else {
      if (handValue(first.cards, this.scratch).total === 21) first.done = true;
      if (handValue(second.cards, this.scratch).total === 21) second.done = true;
    }
    this.advance();
  };
  Blackjack.prototype.resolve = function () {
    if (this.state.phase !== 'settled') throw new Error('blackjack: round not finished');
    if (this.resolution) return this.resolution;
    var s = this.state, i, total, outcome, payout;
    var dealerTotal = handValue(s.dealer, this.scratch).total;
    var dealerNatural = s.dealer.length === 2 && dealerTotal === 21;
    var hands = [], net = 0;
    for (i = 0; i < s.hands.length; i++) {
      var h = s.hands[i];
      total = handValue(h.cards, this.scratch).total;
      if (total > 21) outcome = 'bust';
      else if (h.natural) outcome = dealerNatural ? 'push' : 'blackjack';
      else if (dealerNatural) outcome = 'lose';
      else if (dealerTotal > 21 || total > dealerTotal) outcome = 'win';
      else if (total === dealerTotal) outcome = 'push';
      else outcome = 'lose';
      payout = payoutFor(outcome, h.bet);
      net += payout - h.bet;
      hands.push({ outcome: outcome, bet: h.bet, payout: payout, total: total });
    }
    this.resolution = { hands: hands, dealerTotal: dealerTotal, net: net };
    return this.resolution;
  };
  Blackjack.prototype.reset = function () {
    var s = this.state;
    s.phase = 'betting'; s.hands.length = 0; s.dealer.length = 0;
    s.active = 0; s.holeHidden = true; this.resolution = null;
  };
  rules.blackjack = {
    DECKS: BLACKJACK_DECKS, PAYS: BLACKJACK_PAYS,
    Table: Blackjack, payoutFor: payoutFor
  };

  // -------------------------------------------------------------- roulette ---
  var DOUBLE_ZERO = 37, POCKET_COUNT = 38;
  var RED_NUMBERS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  var WHEEL_ORDER = [
    0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, DOUBLE_ZERO,
    27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2
  ];
  var ROULETTE_ODDS = {
    straight: 35, split: 17, street: 11, corner: 8,
    red: 1, black: 1, odd: 1, even: 1, low: 1, high: 1,
    dozen: 2, column: 2
  };
  function pocketLabel(p) { return p === DOUBLE_ZERO ? '00' : String(p); }
  function pocketColor(p) {
    if (p === 0 || p === DOUBLE_ZERO) return 'green';
    return RED_NUMBERS.indexOf(p) >= 0 ? 'red' : 'black';
  }
  function isValidPocket(p) { return p === Math.floor(p) && p >= 0 && p < POCKET_COUNT; }
  function isZero(p) { return p === 0 || p === DOUBLE_ZERO; }
  function gridPos(n) { return { col: Math.floor((n - 1) / 3), row: (n - 1) % 3 }; }
  function validSplit(a, b) {
    if (isZero(a) || isZero(b)) {
      if (isZero(a) && isZero(b)) return a !== b;
      var zero = isZero(a) ? a : b, n = isZero(a) ? b : a;
      return zero === 0 ? (n === 1 || n === 2) : (n === 2 || n === 3);
    }
    var pa = gridPos(a), pb = gridPos(b);
    return (pa.col === pb.col && Math.abs(pa.row - pb.row) === 1) ||
      (pa.row === pb.row && Math.abs(pa.col - pb.col) === 1);
  }
  function isValidBet(bet) {
    if (!bet || bet.amount !== Math.floor(bet.amount) || bet.amount <= 0) return false;
    var p, sorted, g;
    switch (bet.kind) {
      case 'straight': case 'split': case 'street': case 'corner':
        p = bet.pockets || [];
        var need = { straight: 1, split: 2, street: 3, corner: 4 }[bet.kind];
        if (p.length !== need) return false;
        for (var i = 0; i < p.length; i++) if (!isValidPocket(p[i]) || p.indexOf(p[i]) !== i) return false;
        if (bet.kind === 'straight') return true;
        if (bet.kind === 'split') return validSplit(p[0], p[1]);
        sorted = p.slice().sort(function (a, b) { return a - b; });
        for (i = 0; i < sorted.length; i++) if (isZero(sorted[i])) return false;
        if (bet.kind === 'street') return sorted[0] % 3 === 1 && sorted[1] === sorted[0] + 1 && sorted[2] === sorted[0] + 2;
        g = gridPos(sorted[0]);
        return g.row < 2 && g.col < 11 && sorted[1] === sorted[0] + 1 && sorted[2] === sorted[0] + 3 && sorted[3] === sorted[0] + 4;
      case 'dozen': case 'column':
        return bet.index === 0 || bet.index === 1 || bet.index === 2;
      default:
        return true;
    }
  }
  function betCovers(bet, outcome) {
    switch (bet.kind) {
      case 'straight': case 'split': case 'street': case 'corner':
        return bet.pockets.indexOf(outcome) >= 0;
      case 'red': return pocketColor(outcome) === 'red';
      case 'black': return pocketColor(outcome) === 'black';
      case 'odd': return !isZero(outcome) && outcome % 2 === 1;
      case 'even': return !isZero(outcome) && outcome % 2 === 0;
      case 'low': return outcome >= 1 && outcome <= 18;
      case 'high': return outcome >= 19 && outcome <= 36;
      case 'dozen': return !isZero(outcome) && Math.floor((outcome - 1) / 12) === bet.index;
      case 'column': return !isZero(outcome) && (outcome - 1) % 3 === bet.index;
    }
    return false;
  }
  function settle(bets, outcome) {
    if (!isValidPocket(outcome)) throw new Error('roulette: bad outcome');
    var perBet = [], returned = 0, wagered = 0, i, win;
    for (i = 0; i < bets.length; i++) {
      wagered += bets[i].amount;
      win = betCovers(bets[i], outcome) ? bets[i].amount * (ROULETTE_ODDS[bets[i].kind] + 1) : 0;
      perBet.push(win); returned += win;
    }
    return { perBet: perBet, returned: returned, wagered: wagered, net: returned - wagered };
  }
  function spinRoulette(rng) { return Math.min(POCKET_COUNT - 1, Math.floor((rng || Math.random)() * POCKET_COUNT)); }
  function pocketAngle(p) {
    var idx = WHEEL_ORDER.indexOf(p);
    return ((idx < 0 ? 0 : idx) / WHEEL_ORDER.length) * Math.PI * 2;
  }
  function describeBet(bet) {
    switch (bet.kind) {
      case 'straight': return 'Straight ' + pocketLabel(bet.pockets[0]);
      case 'split': case 'street': case 'corner':
        var names = [], i;
        for (i = 0; i < bet.pockets.length; i++) names.push(pocketLabel(bet.pockets[i]));
        return bet.kind.charAt(0).toUpperCase() + bet.kind.slice(1) + ' ' + names.join('-');
      case 'dozen': return 'Dozen ' + (bet.index * 12 + 1) + '-' + (bet.index * 12 + 12);
      case 'column': return 'Column ' + (bet.index + 1);
      case 'low': return '1-18';
      case 'high': return '19-36';
      default: return bet.kind.charAt(0).toUpperCase() + bet.kind.slice(1);
    }
  }
  rules.roulette = {
    DOUBLE_ZERO: DOUBLE_ZERO, POCKET_COUNT: POCKET_COUNT, WHEEL_ORDER: WHEEL_ORDER,
    ODDS: ROULETTE_ODDS, pocketLabel: pocketLabel, pocketColor: pocketColor,
    isValidPocket: isValidPocket, isValidBet: isValidBet, betCovers: betCovers,
    settle: settle, spin: spinRoulette, pocketAngle: pocketAngle, describeBet: describeBet
  };

  // ----------------------------------------------------------------- slots ---
  var SLOT_SYMBOLS = ['cherry', 'bar', 'seven', 'diamond', 'gator'];
  // Match the Lucky Gull's existing wheel stakes instead of LEONIDA's chip
  // denominations, so a spin means something in this city's wallet.
  var SLOT_BETS = [100, 500, 2000];
  var REEL_WEIGHTS = [
    { cherry: 3, bar: 8, seven: 1, diamond: 1, gator: 3 },
    { cherry: 9, bar: 1, seven: 4, diamond: 1, gator: 1 },
    { cherry: 1, bar: 8, seven: 4, diamond: 1, gator: 2 }
  ];
  var SLOT_PAYTABLE = {
    twoCherries: 2, threeCherries: 5, threeBars: 10,
    threeSevens: 50, threeGators: 100, threeDiamonds: 500
  };
  function totalWeight(reel) {
    var w = REEL_WEIGHTS[reel], sum = 0;
    for (var i = 0; i < SLOT_SYMBOLS.length; i++) sum += w[SLOT_SYMBOLS[i]];
    return sum;
  }
  function isValidSlotBet(bet) { return SLOT_BETS.indexOf(bet) >= 0; }
  function pickSymbol(rng, reel) {
    var w = REEL_WEIGHTS[reel], roll = rng() * totalWeight(reel);
    for (var i = 0; i < SLOT_SYMBOLS.length; i++) {
      roll -= w[SLOT_SYMBOLS[i]];
      if (roll < 0) return SLOT_SYMBOLS[i];
    }
    return SLOT_SYMBOLS[SLOT_SYMBOLS.length - 1];
  }
  function evaluateSlots(reels, bet) {
    if (!isValidSlotBet(bet)) throw new Error('slots: bad bet');
    var a = reels[0], b = reels[1], c = reels[2];
    var multiplier = 0, label = 'No win', jackpot = false;
    if (a === b && b === c) {
      if (a === 'diamond') { multiplier = SLOT_PAYTABLE.threeDiamonds; label = 'JACKPOT! Tiga berlian'; jackpot = true; }
      else if (a === 'gator') { multiplier = SLOT_PAYTABLE.threeGators; label = 'Tiga buaya'; }
      else if (a === 'seven') { multiplier = SLOT_PAYTABLE.threeSevens; label = 'Tiga tujuh'; }
      else if (a === 'bar') { multiplier = SLOT_PAYTABLE.threeBars; label = 'Tiga bar'; }
      else if (a === 'cherry') { multiplier = SLOT_PAYTABLE.threeCherries; label = 'Tiga ceri'; }
    } else {
      var cherries = (a === 'cherry' ? 1 : 0) + (b === 'cherry' ? 1 : 0) + (c === 'cherry' ? 1 : 0);
      if (cherries === 2) { multiplier = SLOT_PAYTABLE.twoCherries; label = 'Dua ceri'; }
    }
    return { reels: reels, bet: bet, multiplier: multiplier, payout: multiplier * bet, label: label, jackpot: jackpot };
  }
  function spinSlots(bet, rng) {
    if (!isValidSlotBet(bet)) throw new Error('slots: bad bet');
    return evaluateSlots([pickSymbol(rng, 0), pickSymbol(rng, 1), pickSymbol(rng, 2)], bet);
  }
  rules.slots = {
    SYMBOLS: SLOT_SYMBOLS, BETS: SLOT_BETS, PAYTABLE: SLOT_PAYTABLE,
    isValidBet: isValidSlotBet, pickSymbol: pickSymbol,
    evaluate: evaluateSlots, spin: spinSlots
  };

  // -------------------------------------------------------------- table UI ---
  // The shop overlay stays open underneath; this is a second, higher layer
  // with 3D perspective tables, animated Roulette wheel, 3D mechanical Slots + lever, and Web Audio SFX.
  var ui = null, game = null, bj = null, paid = false, betAmount = 100, lastResult = '';
  var busy = false, rouAngle = 0, rouBallAng = 0, rouBallRad = 108, rouLastNum = null, rouRaf = 0;
  var slotsGlyph = {
    cherry: { ico: '🍒', lbl: 'CERI', col: '#ff5c7a' },
    bar:    { ico: 'BAR', lbl: 'BAR', col: '#ffd166' },
    seven:  { ico: '7', lbl: 'SEVEN', col: '#ff4fa8' },
    diamond:{ ico: '💎', lbl: 'BERLIAN', col: '#38e8ff' },
    gator:  { ico: '🐊', lbl: 'GATOR', col: '#4ade80' }
  };
  var SLOT_KEYS = ['cherry', 'bar', 'seven', 'diamond', 'gator'];
  var WHEEL_ORDER = [
    0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1,
    37, 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2
  ];

  // Lightweight procedural casino Web Audio SFX (0 KB downloads)
  var casCtx = null;
  function getSfxCtx() {
    if (GAME.audio && GAME.audio.muted) return null;
    if (!casCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) try { casCtx = new AC(); } catch (e) {}
    }
    if (casCtx && casCtx.state === 'suspended') { try { casCtx.resume(); } catch (e) {} }
    return casCtx;
  }
  function beep(freq, dur, vol, type, slide) {
    var c = getSfxCtx();
    if (!c) return;
    var t = c.currentTime;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol || 0.08, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  var sfx = {
    chip: function () { beep(2200, 0.055, 0.07, 'triangle', 1650); },
    card: function () { beep(520, 0.06, 0.05, 'sawtooth', 180); },
    tick: function () { beep(1400, 0.028, 0.045, 'square', 900); },
    stop: function (i) { beep(340 + i * 110, 0.09, 0.09, 'triangle', 220 + i * 60); },
    lose: function () { beep(170, 0.22, 0.08, 'sawtooth', 95); },
    win: function (big) {
      var notes = big ? [523, 659, 784, 1046, 1318] : [523, 659, 784];
      notes.forEach(function (n, idx) { setTimeout(function () { beep(n, 0.2, 0.09, 'triangle', n * 1.02); }, idx * 85); });
    }
  };

  function cashNow() { return GAME.player ? GAME.player.cash : 0; }
  function money(n) { return GAME.fmtRp ? GAME.fmtRp(n) : ('Rp ' + Number(n).toLocaleString('id-ID') + 'K'); }
  function afford(n) { return cashNow() >= n; }
  function isOpen() { return !!(ui && ui.style.display !== 'none'); }
  function q(id) { return document.getElementById(id); }

  function ensureUI() {
    if (ui) return;
    var css = document.createElement('style');
    css.textContent = [
      '#lucky-gull-table{position:fixed;inset:0;z-index:5000;display:none;align-items:center;justify-content:center;background:rgba(4,6,14,.82);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-family:"Segoe UI",system-ui,sans-serif;color:#f6e9c8}',
      '#lucky-gull-table .lgt-panel{position:relative;width:min(860px,95vw);max-height:93vh;overflow-y:auto;overflow-x:hidden;background:radial-gradient(circle at 50% 0%,#183f33,#071612 75%);border:2px solid rgba(216,178,74,.85);border-radius:18px;box-shadow:0 28px 90px rgba(0,0,0,.85),inset 0 0 40px rgba(255,215,100,.08);padding:18px 20px}',
      '#lucky-gull-table .lgt-head{display:flex;align-items:center;gap:12px;border-bottom:1px solid rgba(216,178,74,.35);padding-bottom:10px;margin-bottom:12px}',
      '#lucky-gull-table .lgt-head strong{flex:1;font-size:18px;letter-spacing:2.5px;background:linear-gradient(90deg,#fff,#ffd76a,#ff4fa8);-webkit-background-clip:text;background-clip:text;color:transparent}',
      '#lucky-gull-table #lgt-cash{font-family:ui-monospace,monospace;font-weight:800;font-size:15px;color:#8dffd8;padding:4px 10px;border-radius:8px;background:rgba(0,0,0,.35);border:1px solid rgba(141,255,216,.3)}',
      '#lucky-gull-table .lgt-tabs{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}',
      '#lucky-gull-table button{cursor:pointer;background:rgba(24,68,54,.9);color:#f6e9c8;border:1px solid rgba(216,178,74,.65);border-radius:9px;padding:8px 14px;font:inherit;font-weight:700;font-size:13px;transition:transform .12s,background .15s,box-shadow .15s}',
      '#lucky-gull-table button:hover:not(:disabled){background:#296c56;transform:translateY(-1px);box-shadow:0 4px 14px rgba(0,0,0,.35)}',
      '#lucky-gull-table button:disabled{opacity:.38;cursor:not-allowed}',
      '#lucky-gull-table button.on{background:linear-gradient(135deg,#ffd76a,#d89b28);color:#121914;border-color:#fff2b3;box-shadow:0 0 18px rgba(255,215,106,.45)}',
      '#lucky-gull-table .lgt-chip{border-radius:999px!important;padding:6px 13px!important;border:2px dashed rgba(255,255,255,.55)!important;box-shadow:0 4px 0 rgba(0,0,0,.45)}',
      '#lucky-gull-table .lgt-stage{perspective:950px;margin:10px 0}',
      '#lucky-gull-table .lgt-felt{background:radial-gradient(ellipse at 50% 45%,#1a5943,#0b2b20 82%);border:3px solid rgba(216,178,74,.55);border-radius:16px;padding:16px 18px;transform:rotateX(7deg);box-shadow:0 18px 40px rgba(0,0,0,.55),inset 0 0 36px rgba(0,0,0,.45);transition:box-shadow .25s}',
      '#lucky-gull-table .lgt-felt.win{box-shadow:0 0 35px rgba(255,215,106,.65),inset 0 0 30px rgba(255,215,106,.25)}',
      '#lucky-gull-table .lgt-felt.bust{animation:lgtShake .36s ease;box-shadow:0 0 30px rgba(255,70,90,.6)}',
      '@keyframes lgtShake{0%,100%{transform:rotateX(7deg) translateX(0)}25%{transform:rotateX(7deg) translateX(-8px)}75%{transform:rotateX(7deg) translateX(8px)}}',
      '#lucky-gull-table .lgt-cards{display:flex;gap:8px;flex-wrap:wrap;min-height:84px;align-items:center;margin:6px 0 10px}',
      '#lucky-gull-table .lgt-card{display:inline-flex;flex-direction:column;align-items:center;justify-content:space-between;width:58px;height:82px;padding:6px 5px;border-radius:8px;background:linear-gradient(155deg,#fffef9,#ece3cc);color:#141418;font-weight:800;font-size:15px;border:1px solid #cbb684;box-shadow:0 8px 16px rgba(0,0,0,.45);transform-style:preserve-3d;animation:lgtDeal .34s cubic-bezier(.2,.8,.2,1) both}',
      '#lucky-gull-table .lgt-card b{font-size:26px;line-height:1}',
      '#lucky-gull-table .lgt-card.red{color:#c41e3a}',
      '#lucky-gull-table .lgt-card.back{background:repeating-linear-gradient(45deg,#7a1630,#7a1630 6px,#991f3f 6px,#991f3f 12px);color:#ffd76a;justify-content:center;font-size:22px;border-color:#ffd76a}',
      '@keyframes lgtDeal{0%{opacity:0;transform:translateY(-32px) rotateY(180deg) scale(.82)}100%{opacity:1;transform:translateY(0) rotateY(0deg) scale(1)}}',
      '#lucky-gull-table .lgt-chipstack{display:inline-flex;align-items:center;gap:8px;padding:5px 12px;border-radius:999px;background:rgba(0,0,0,.38);border:1px solid rgba(255,215,106,.45);font-size:12px;color:#ffd76a}',
      '#lucky-gull-table .lgt-stack-vis{display:inline-flex;flex-direction:column-reverse;gap:1px;vertical-align:middle}',
      '#lucky-gull-table .lgt-stack-vis i{display:block;width:16px;height:4px;border-radius:2px;background:#ffd76a;border:1px solid #7a4b00}',
      '#lucky-gull-table .lgt-label{opacity:.78;font-size:11.5px;letter-spacing:1.4px;text-transform:uppercase;color:#cde4d8}',
      '#lucky-gull-table .lgt-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}',
      '#lucky-gull-table .lgt-rou-wrap{display:grid;grid-template-columns:265px 1fr;gap:16px;align-items:center}',
      '#lucky-gull-table .lgt-wheel-box{position:relative;width:260px;height:260px;margin:0 auto;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 16px 28px rgba(0,0,0,.65))}',
      '#lucky-gull-table .lgt-wheel-num{position:absolute;padding:4px 10px;border-radius:999px;background:rgba(8,12,20,.88);border:1px solid #ffd76a;color:#fff;font-weight:900;font-size:16px;pointer-events:none}',
      '#lucky-gull-table .lgt-grid{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}',
      '#lucky-gull-table .lgt-btn-red{background:#9b1b2c!important;border-color:#ff7b8e!important}',
      '#lucky-gull-table .lgt-btn-blk{background:#181a24!important;border-color:#94a3b8!important}',
      '#lucky-gull-table .lgt-slot-cab{position:relative;display:flex;align-items:center;justify-content:center;gap:18px;padding:18px;border-radius:16px;background:linear-gradient(180deg,#251138,#120920);border:2px solid #ff4fa8;box-shadow:0 18px 42px rgba(0,0,0,.65),0 0 28px rgba(255,79,168,.28)}',
      '#lucky-gull-table .lgt-slot-cab.jackpot{animation:lgtPulse .45s infinite alternate;border-color:#ffd76a;box-shadow:0 0 42px rgba(255,215,106,.8)}',
      '@keyframes lgtPulse{from{box-shadow:0 0 24px rgba(255,79,168,.6)}to{box-shadow:0 0 46px rgba(56,232,255,.85)}}',
      '#lucky-gull-table .lgt-reels{display:flex;gap:12px;justify-content:center;perspective:600px}',
      '#lucky-gull-table .lgt-reel{width:112px;height:118px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:linear-gradient(180deg,#d8ceb4 0%,#fffdf5 24%,#fffdf5 76%,#cbbda0 100%);color:#141824;border-radius:12px;border:3px solid #d8b24a;box-shadow:inset 0 12px 18px rgba(0,0,0,.28),inset 0 -12px 18px rgba(0,0,0,.28),0 8px 20px rgba(0,0,0,.5);font-weight:900;transition:transform .16s}',
      '#lucky-gull-table .lgt-reel .r-ico{font-size:38px;line-height:1}',
      '#lucky-gull-table .lgt-reel .r-lbl{font-size:11px;letter-spacing:1.4px;opacity:.78}',
      '#lucky-gull-table .lgt-reel.spin{filter:blur(1.4px);transform:scaleY(1.04) rotateX(14deg)}',
      '#lucky-gull-table .lgt-reel.suspense{border-color:#38e8ff;box-shadow:0 0 24px rgba(56,232,255,.85)}',
      '#lucky-gull-table .lgt-lever{width:32px;height:114px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;cursor:pointer;position:relative;user-select:none}',
      '#lucky-gull-table .lgt-lever-rod{width:8px;height:76px;background:linear-gradient(90deg,#94a3b8,#fff,#64748b);border-radius:4px;margin-top:16px;transform-origin:bottom center;transition:transform .22s ease}',
      '#lucky-gull-table .lgt-lever-knob{width:28px;height:28px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff85b3,#c81d4e);border:2px solid #ffd76a;position:absolute;top:0;transition:transform .22s ease;box-shadow:0 6px 14px rgba(0,0,0,.5)}',
      '#lucky-gull-table .lgt-lever.pulled .lgt-lever-rod{transform:scaleY(.35)}',
      '#lucky-gull-table .lgt-lever.pulled .lgt-lever-knob{transform:translateY(52px)}',
      '#lucky-gull-table .lgt-coins{position:absolute;inset:0;pointer-events:none;overflow:hidden;border-radius:16px}',
      '#lucky-gull-table .lgt-coin{position:absolute;top:-24px;font-size:20px;animation:lgtCoinFall 1.1s linear forwards}',
      '@keyframes lgtCoinFall{0%{transform:translateY(0) rotateY(0deg);opacity:1}100%{transform:translateY(340px) rotateY(720deg);opacity:0}}',
      '#lucky-gull-table .lgt-status{margin-top:12px;padding:10px 12px;border-radius:10px;background:rgba(0,0,0,.35);border:1px solid rgba(216,178,74,.32);color:#ffe08a;min-height:40px;font-size:13.5px;font-weight:600}',
      '#lucky-gull-table input{background:#0c211b;color:#f6e9c8;border:1px solid #d8b24a;border-radius:8px;padding:8px;width:96px;font-weight:700}',
      '@media(max-width:720px){#lucky-gull-table .lgt-rou-wrap{grid-template-columns:1fr}}'
    ].join('\n');
    document.head.appendChild(css);
    ui = document.createElement('div');
    ui.id = 'lucky-gull-table';
    ui.innerHTML = '<div class="lgt-panel">' +
      '<div class="lgt-coins" id="lgt-coins"></div>' +
      '<div class="lgt-head"><strong>THE LUCKY GULL · 3D CASINO</strong><span id="lgt-cash"></span>' +
      '<button data-act="close">TUTUP [Esc]</button></div>' +
      '<div class="lgt-tabs">' +
      '<button data-act="switch" data-game="blackjack">🃏 BLACKJACK</button>' +
      '<button data-act="switch" data-game="roulette">🎡 ROULETTE 3D</button>' +
      '<button data-act="switch" data-game="slots">🎰 SLOTS 3D</button></div>' +
      '<div id="lgt-body" class="lgt-body"></div>' +
      '<div id="lgt-status" class="lgt-status"></div></div>';
    document.body.appendChild(ui);
    ui.addEventListener('click', onClick);
    document.addEventListener('keydown', function (e) {
      if (!isOpen()) return;
      if (e.key === 'Escape' || e.code === 'Escape') { e.stopPropagation(); if (!busy) close(); }
      else if (e.code === 'Space' && !busy && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
        if (game === 'slots') actSlots();
        else if (game === 'blackjack' && bj && bj.state.phase === 'betting') actBJ('deal');
        else if (game === 'blackjack' && bj && bj.state.phase === 'settled') actBJ('again');
      }
    }, true);
  }

  function spawnCoins(count) {
    var box = q('lgt-coins');
    if (!box) return;
    for (var i = 0; i < (count || 16); i++) {
      (function (idx) {
        setTimeout(function () {
          var c = document.createElement('span');
          c.className = 'lgt-coin';
          c.textContent = '🪙';
          c.style.left = (8 + Math.random() * 84) + '%';
          c.style.animationDuration = (0.85 + Math.random() * 0.5) + 's';
          box.appendChild(c);
          setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 1500);
        }, idx * 45);
      })(i);
    }
  }

  function betRow() {
    var h = '<div class="lgt-label">PILIH CHIP TARUHAN</div><div class="lgt-row">';
    for (var i = 0; i < rules.slots.BETS.length; i++) {
      h += '<button data-act="bet" data-v="' + rules.slots.BETS[i] + '" class="lgt-chip ' + (betAmount === rules.slots.BETS[i] ? 'on' : '') + '">' +
        money(rules.slots.BETS[i]) + '</button>';
    }
    return h + '</div>';
  }

  function chipStackHTML(amt) {
    var chips = Math.max(1, Math.min(7, Math.ceil(amt / 250)));
    var bars = '';
    for (var i = 0; i < chips; i++) bars += '<i></i>';
    return '<span class="lgt-chipstack"><span class="lgt-stack-vis">' + bars + '</span>TARUHAN: <b>' + money(amt) + '</b></span>';
  }

  function cardHTML(c, hidden, idx) {
    var delay = (idx || 0) * 70;
    if (hidden) return '<span class="lgt-card back" style="animation-delay:' + delay + 'ms">★</span>';
    var red = rules.cards.isRed(c);
    var sym = rules.cards.SUIT_SYMBOL[c.suit];
    return '<span class="lgt-card' + (red ? ' red' : '') + '" style="animation-delay:' + delay + 'ms"><span>' + c.rank + '</span><b>' + sym + '</b></span>';
  }

  function refreshHeader() {
    if (!ui) return;
    q('lgt-cash').textContent = money(cashNow());
    var tabs = ui.querySelectorAll('[data-act="switch"]');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-game') === game);
    q('lgt-status').textContent = lastResult || 'Pilih chip dan mulai bermain — semua transaksi dalam Rupiah (K / Jt).';
  }

  // ---------- 3D Canvas Roulette Wheel Renderer ----------
  function drawRouletteWheel() {
    var cv = q('lgt-wheel');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var W = cv.width, H = cv.height, cx = W / 2, cy = H / 2;
    ctx.clearRect(0, 0, W, H);

    // Outer mahogany wood rim
    var rim = ctx.createRadialGradient(cx, cy, 98, cx, cy, 126);
    rim.addColorStop(0, '#5a2e1a');
    rim.addColorStop(0.6, '#3a1a0e');
    rim.addColorStop(1, '#1c0b06');
    ctx.fillStyle = rim;
    ctx.beginPath(); ctx.arc(cx, cy, 126, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d8b24a'; ctx.lineWidth = 3; ctx.stroke();

    // Spinning 38 pockets
    var slice = (Math.PI * 2) / WHEEL_ORDER.length;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rouAngle);
    for (var i = 0; i < WHEEL_ORDER.length; i++) {
      var p = WHEEL_ORDER[i];
      var col = rules.roulette.pocketColor(p);
      var a0 = i * slice - slice / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 106, a0, a0 + slice);
      ctx.closePath();
      ctx.fillStyle = col === 'green' ? '#1f8a4c' : col === 'red' ? '#b81d30' : '#141720';
      ctx.fill();
      ctx.strokeStyle = 'rgba(216,178,74,.65)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Pocket number
      ctx.save();
      ctx.rotate(i * slice);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 8.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rules.roulette.pocketLabel(p), 94, 0);
      ctx.restore();
    }
    // Inner brass cone & turret
    var cone = ctx.createRadialGradient(0, 0, 8, 0, 0, 74);
    cone.addColorStop(0, '#ffe89a');
    cone.addColorStop(0.45, '#b88628');
    cone.addColorStop(1, '#26140c');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.stroke();
    // Turret spokes
    for (var k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(-2, -32, 4, 64);
    }
    ctx.restore();

    // Bouncing ivory ball
    var bx = cx + Math.cos(rouBallAng) * rouBallRad;
    var by = cy + Math.sin(rouBallAng) * rouBallRad;
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath(); ctx.arc(bx + 2, by + 3, 6.2, 0, Math.PI * 2); ctx.fill();
    var bg = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 6);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
  }

  function render() {
    refreshHeader();
    var body = q('lgt-body');
    if (game === 'blackjack') {
      var st = bj.state, isPlayerTurn = st.phase === 'player', hideHole = !!st.holeHidden, feltCls = 'lgt-felt';
      if (st.phase === 'settled' && lastResult.indexOf('+') >= 0) feltCls += ' win';
      else if (st.phase === 'settled' && lastResult.indexOf('BUST') >= 0) feltCls += ' bust';
      var dVal = hideHole && st.dealer.length ? rules.cards.rankValue(st.dealer[0].rank) + ' + ?' : (st.dealer.length ? rules.cards.handValue(st.dealer).total : 0);
      var h = betRow() + '<div class="lgt-stage"><div class="' + feltCls + '">' +
        '<div class="lgt-row" style="justify-content:space-between"><span class="lgt-label">DEALER · ' + dVal + '</span>' + chipStackHTML(st.phase === 'betting' ? betAmount : bj.wagered()) + '</div>' +
        '<div class="lgt-cards">';
      for (var d = 0; d < st.dealer.length; d++) h += cardHTML(st.dealer[d], hideHole && d === 1, d);
      if (!st.dealer.length) h += '<span class="lgt-label" style="opacity:.6">Pilih chip lalu tekan BAGIKAN KARTU untuk memulai ronde.</span>';
      h += '</div>';
      for (var hi = 0; hi < st.hands.length; hi++) {
        var hand = st.hands[hi], hv = rules.cards.handValue(hand.cards).total, isAct = isPlayerTurn && hi === st.active;
        h += '<div class="lgt-label" style="' + (isAct ? 'color:#ffd76a;opacity:1;font-weight:800' : '') + '">' +
          (isAct ? '▶ ' : '') + 'TANGAN ANDA' + (st.hands.length > 1 ? ' #' + (hi + 1) : '') +
          ' · TOTAL ' + hv + (hv > 21 ? ' (BUST!)' : hv === 21 && hand.cards.length === 2 ? ' (BLACKJACK!)' : '') +
          '</div><div class="lgt-cards">';
        for (var c = 0; c < hand.cards.length; c++) h += cardHTML(hand.cards[c], false, c);
        h += '</div>';
      }
      h += '<div class="lgt-row">';
      if (st.phase === 'betting') h += '<button class="on" data-act="deal">🃏 BAGIKAN KARTU (' + money(betAmount) + ') [Space]</button>';
      else if (isPlayerTurn) {
        h += '<button class="on" data-act="hit">HIT (+Kartu)</button>' +
          '<button data-act="stand">STAND (Tahan)</button>' +
          '<button data-act="double"' + (bj.canDouble() && afford(bj.activeHand().bet) ? '' : ' disabled') + '>DOUBLE DOWN</button>' +
          '<button data-act="split"' + (bj.canSplit() && afford(bj.activeHand().bet) ? '' : ' disabled') + '>SPLIT</button>';
      } else {
        h += '<button class="on" data-act="again">🃏 RONDE BARU [Space]</button>';
      }
      h += '</div></div></div>' +
        '<details style="margin-top:8px;padding:8px 12px;border-radius:10px;background:rgba(0,0,0,.32);border:1px solid rgba(216,178,74,.28);font-size:12px;line-height:1.5;color:#d6e6dc" open>' +
        '<summary style="cursor:pointer;font-weight:800;color:#ffd76a;letter-spacing:1px">📖 PANDUAN BLACKJACK</summary>' +
        '<div style="margin-top:6px">' +
        '<b>Tujuan:</b> Kumpulkan total kartu sedekat mungkin ke <b>21</b> tanpa melewatinya (<b>&gt;21 = Bust/Kalah</b>) dan lebih tinggi dari Dealer.<br>' +
        '<b>Nilai Kartu:</b> 2–10 sesuai angka · <b>J/Q/K = 10</b> · <b>As (A) = 1 atau 11</b> otomatis.<br>' +
        '<b>Aksi:</b> <b>HIT</b> = tambah kartu · <b>STAND</b> = tahan &amp; giliran Dealer (berhenti di 17) · <b>DOUBLE</b> = 2× taruhan + 1 kartu terakhir · <b>SPLIT</b> = pisah 2 kartu bernilai sama · <b>Blackjack 21 (2 kartu awal)</b> bayar <b>3:2</b>.' +
        '</div></details>';
      body.innerHTML = h;
    } else if (game === 'roulette') {
      var badgeTxt = rouLastNum !== null ? rules.roulette.pocketLabel(rouLastNum) : '3D';
      body.innerHTML = betRow() +
        '<div class="lgt-rou-wrap">' +
        '<div class="lgt-wheel-box"><canvas id="lgt-wheel" width="260" height="260"></canvas><div class="lgt-wheel-num" id="lgt-wnum">' + badgeTxt + '</div></div>' +
        '<div>' +
        '<div class="lgt-label">TARUHAN LUAR (1:1)</div><div class="lgt-grid">' +
        '<button class="lgt-btn-red" data-act="rbet" data-kind="red">MERAH</button>' +
        '<button class="lgt-btn-blk" data-act="rbet" data-kind="black">HITAM</button>' +
        '<button data-act="rbet" data-kind="even">GENAP</button>' +
        '<button data-act="rbet" data-kind="odd">GANJIL</button>' +
        '<button data-act="rbet" data-kind="low">1–18</button>' +
        '<button data-act="rbet" data-kind="high">19–36</button></div>' +
        '<div class="lgt-label">LUSIN &amp; KOLOM (2:1)</div><div class="lgt-grid">' +
        '<button data-act="rbet" data-kind="dozen" data-index="0">1–12</button>' +
        '<button data-act="rbet" data-kind="dozen" data-index="1">13–24</button>' +
        '<button data-act="rbet" data-kind="dozen" data-index="2">25–36</button>' +
        '<button data-act="rbet" data-kind="column" data-index="0">Kol 1</button>' +
        '<button data-act="rbet" data-kind="column" data-index="1">Kol 2</button>' +
        '<button data-act="rbet" data-kind="column" data-index="2">Kol 3</button></div>' +
        '<div class="lgt-label">ANGKA PAS (35:1)</div><div class="lgt-row">' +
        '<input id="lgt-number" placeholder="0–36 / 00" />' +
        '<button class="on" data-act="rstraight" data-kind="straight">PUTAR RODA</button></div>' +
        '</div></div>';
      drawRouletteWheel();
    } else if (game === 'slots') {
      body.innerHTML = betRow() +
        '<div class="lgt-slot-cab" id="lgt-slot-cab">' +
        '<div class="lgt-reels">' +
        '<div class="lgt-reel"><span class="r-ico">💎</span><span class="r-lbl">BERLIAN</span></div>' +
        '<div class="lgt-reel"><span class="r-ico">7</span><span class="r-lbl">SEVEN</span></div>' +
        '<div class="lgt-reel"><span class="r-ico">🍒</span><span class="r-lbl">CERI</span></div></div>' +
        '<div class="lgt-lever" id="lgt-lever" data-act="sslots" title="Tarik Tuas / Space"><div class="lgt-lever-knob"></div><div class="lgt-lever-rod"></div></div>' +
        '</div>' +
        '<div class="lgt-row" style="justify-content:center;margin-top:14px">' +
        '<button class="on" data-act="sslots">🎰 TARIK TUAS · PUTAR (' + money(betAmount) + ') [Space]</button></div>';
    }
  }

  function WIN(amount, text) {
    lastResult = text;
    if (amount > 0) {
      GAME.addCash(amount);
      sfx.win(amount >= betAmount * 3);
      if (amount >= betAmount * 2) spawnCoins(amount >= betAmount * 5 ? 28 : 14);
      if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
    } else {
      sfx.lose();
    }
  }
  function nope(text) {
    lastResult = text || 'Saldo tidak cukup (' + money(cashNow()) + ').';
    sfx.lose();
    refreshHeader();
  }
  function newTable() {
    bj = new rules.blackjack.Table({ min: 100, max: 2000 }, Math.random);
    paid = false;
  }
  function settleBJ() {
    if (paid) return;
    paid = true;
    var res = bj.resolve(), payout = 0, notes = [], i;
    for (i = 0; i < res.hands.length; i++) {
      payout += res.hands[i].payout;
      notes.push(res.hands[i].outcome === 'blackjack' ? 'BLACKJACK!' : res.hands[i].outcome.toUpperCase());
    }
    WIN(payout, 'Dealer ' + res.dealerTotal + ' · ' + notes.join(' / ') + (payout > 0 ? ' · +' + money(payout) : ''));
  }

  function actBJ(act) {
    if (busy) return;
    var hand;
    if (act === 'deal') {
      if (!afford(betAmount)) return nope();
      GAME.addCash(-betAmount);
      sfx.card();
      paid = false;
      bj.deal(betAmount);
      lastResult = '';
      if (bj.state.phase === 'settled') settleBJ();
    } else if (act === 'hit') {
      sfx.card();
      bj.hit();
      if (bj.state.phase === 'settled') settleBJ();
    } else if (act === 'stand') {
      sfx.card();
      busy = true;
      lastResult = 'Dealer membuka kartu...';
      refreshHeader();
      setTimeout(function () {
        busy = false;
        bj.stand();
        settleBJ();
        render();
      }, 420);
      return;
    } else if (act === 'double') {
      hand = bj.activeHand();
      if (!bj.canDouble() || !afford(hand.bet)) return nope();
      GAME.addCash(-hand.bet);
      sfx.chip(); sfx.card();
      bj.double();
      if (bj.state.phase === 'settled') settleBJ();
    } else if (act === 'split') {
      hand = bj.activeHand();
      if (!bj.canSplit() || !afford(hand.bet)) return nope();
      GAME.addCash(-hand.bet);
      sfx.chip(); sfx.card();
      bj.split();
      if (bj.state.phase === 'settled') settleBJ();
    } else if (act === 'again') {
      sfx.card();
      newTable();
      lastResult = '';
    }
    render();
  }

  function actRoulette(btn) {
    if (busy) return;
    var kind = btn.getAttribute('data-kind'), idx = btn.getAttribute('data-index');
    var bet, input, raw, outcome, res, label;
    if (kind === 'straight') {
      input = q('lgt-number');
      raw = input ? input.value.replace(/^\s+|\s+$/g, '') : '';
      outcome = raw === '00' ? rules.roulette.DOUBLE_ZERO : Number(raw);
      bet = { kind: 'straight', pockets: [outcome], amount: betAmount };
    } else if (kind === 'dozen' || kind === 'column') {
      bet = { kind: kind, index: Number(idx), amount: betAmount };
    } else {
      bet = { kind: kind, amount: betAmount };
    }
    if (!rules.roulette.isValidBet(bet)) return nope('Taruhan angka tidak sah (0–36 atau 00).');
    if (!afford(betAmount)) return nope();
    GAME.addCash(-betAmount);
    sfx.chip();
    outcome = rules.roulette.spin(Math.random);
    res = rules.roulette.settle([bet], outcome);
    label = rules.roulette.pocketLabel(outcome);

    // Animate 3D spinning wheel + counter-rotating bouncing ivory ball landing in exact pocket!
    busy = true;
    lastResult = '🎡 Roda berputar... menunggu bola berhenti!';
    refreshHeader();
    var pIdx = WHEEL_ORDER.indexOf(outcome);
    var slice = (Math.PI * 2) / WHEEL_ORDER.length;
    var startT = performance.now(), dur = 2500;
    var w0 = rouAngle, wEnd = w0 + Math.PI * 6 + Math.random() * Math.PI * 2;
    var targetBall = wEnd + pIdx * slice;
    var b0 = targetBall + Math.PI * 10;
    var lastTickStep = -1;

    function animWheel(now) {
      var p = Math.min(1, (now - startT) / dur);
      var ease = 1 - Math.pow(1 - p, 3.2);
      rouAngle = w0 + (wEnd - w0) * ease;
      rouBallAng = b0 + (targetBall - b0) * ease;
      var bounce = p > 0.72 ? Math.abs(Math.sin((p - 0.72) * 32)) * (1 - p) * 26 : 0;
      rouBallRad = 112 - ease * 24 + bounce;
      var tickStep = Math.floor(ease * 34);
      if (tickStep !== lastTickStep && p < 0.96) { lastTickStep = tickStep; sfx.tick(); }
      drawRouletteWheel();
      if (p < 1 && isOpen() && game === 'roulette') {
        rouRaf = requestAnimationFrame(animWheel);
      } else {
        busy = false;
        rouLastNum = outcome;
        var wn = q('lgt-wnum');
        if (wn) wn.textContent = label;
        var colId = rules.roulette.pocketColor(outcome) === 'red' ? 'Merah' : rules.roulette.pocketColor(outcome) === 'black' ? 'Hitam' : 'Hijau';
        WIN(res.returned, '🎡 Keluar ' + label + ' (' + colId + ') · ' +
          (res.returned ? 'MENANG +' + money(res.returned) : 'Kalah') + ' · ' + rules.roulette.describeBet(bet));
        refreshHeader();
      }
    }
    rouRaf = requestAnimationFrame(animWheel);
  }

  function setReelEl(el, key) {
    var g = slotsGlyph[key] || slotsGlyph.cherry;
    el.innerHTML = '<span class="r-ico" style="color:' + g.col + '">' + g.ico + '</span><span class="r-lbl">' + g.lbl + '</span>';
  }

  function actSlots() {
    if (busy) return;
    if (!afford(betAmount)) return nope();
    GAME.addCash(-betAmount);
    sfx.chip();
    busy = true;
    var res = rules.slots.spin(betAmount, Math.random);
    var cells = ui.querySelectorAll('.lgt-reel');
    var lever = q('lgt-lever'), cab = q('lgt-slot-cab');
    if (cab) cab.classList.remove('jackpot');
    if (lever) { lever.classList.add('pulled'); setTimeout(function () { lever.classList.remove('pulled'); }, 260); }
    lastResult = '🎰 Gulungan berputar...';
    refreshHeader();

    var timers = [];
    var nearMiss = res.reels[0] === res.reels[1];
    var stopAt = [650, 1180, nearMiss ? 2050 : 1620];

    for (var i = 0; i < cells.length; i++) {
      (function (idx) {
        cells[idx].classList.add('spin');
        cells[idx].classList.remove('suspense');
        timers[idx] = setInterval(function () {
          setReelEl(cells[idx], SLOT_KEYS[Math.floor(Math.random() * SLOT_KEYS.length)]);
          if (idx === 0) sfx.tick();
        }, 65);
        setTimeout(function () {
          clearInterval(timers[idx]);
          cells[idx].classList.remove('spin');
          cells[idx].classList.remove('suspense');
          setReelEl(cells[idx], res.reels[idx]);
          sfx.stop(idx);
          if (idx === 1 && nearMiss && cells[2]) {
            cells[2].classList.add('suspense');
            lastResult = '⚡ Hampir 3 sama! Menunggu gulungan terakhir...';
            refreshHeader();
          }
          if (idx === 2) {
            busy = false;
            if (res.payout >= betAmount * 5 && cab) cab.classList.add('jackpot');
            WIN(res.payout, '🎰 ' + res.label + (res.payout ? ' · MENANG +' + money(res.payout) + '!' : ' · Kalah, tarik lagi!'));
            refreshHeader();
          }
        }, stopAt[idx]);
      })(i);
    }
  }

  function onClick(e) {
    var t = e.target;
    while (t && t !== ui && !t.getAttribute('data-act')) t = t.parentNode;
    if (!t || t === ui) return;
    var act = t.getAttribute('data-act'), v = Number(t.getAttribute('data-v'));
    if (act === 'close') { if (!busy) close(); return; }
    if (busy) return;
    if (act === 'switch') {
      sfx.chip();
      game = t.getAttribute('data-game');
      if (game === 'blackjack') newTable();
      lastResult = '';
      return render();
    }
    if (act === 'bet') { sfx.chip(); betAmount = v; return render(); }
    if (game === 'blackjack') return actBJ(act);
    if (game === 'roulette') {
      if (act === 'rbet' || act === 'rstraight') return actRoulette(t);
      return;
    }
    if (game === 'slots' && act === 'sslots') return actSlots();
  }

  function open(which) {
    ensureUI();
    busy = false;
    game = which === 'roulette' || which === 'slots' ? which : 'blackjack';
    betAmount = 100;
    lastResult = '';
    if (game === 'blackjack') newTable();
    ui.style.display = 'flex';
    render();
    return game;
  }
  function close() {
    if (rouRaf) { cancelAnimationFrame(rouRaf); rouRaf = 0; }
    busy = false;
    if (ui) ui.style.display = 'none';
    game = null;
  }

  return { rules: rules, open: open, close: close, isOpen: isOpen };
})();
