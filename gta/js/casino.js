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
  // with its own buttons. Money moves through GAME.addCash, so the save and
  // HUD tick for free.
  var ui = null, game = null, bj = null, paid = false, betAmount = 100, lastResult = '';
  var slotsGlyph = { cherry: 'CERI', bar: 'BAR', seven: '7', diamond: '◆', gator: 'GATOR' };

  function cashNow() { return GAME.player ? GAME.player.cash : 0; }
  function money(n) { return '$' + Number(n).toLocaleString('id-ID'); }
  function afford(n) { return cashNow() >= n; }
  function isOpen() { return !!(ui && ui.style.display !== 'none'); }

  function ensureUI() {
    if (ui) return;
    var css = document.createElement('style');
    css.textContent = [
      '#lucky-gull-table{position:fixed;inset:0;z-index:5000;display:none;align-items:center;justify-content:center;background:rgba(4,8,12,.78);font-family:inherit;color:#f6e9c8}',
      '#lucky-gull-table .lgt-panel{width:min(760px,94vw);max-height:92vh;overflow:auto;background:linear-gradient(160deg,#12352b,#081b16);border:2px solid #d8b24a;border-radius:14px;box-shadow:0 24px 80px #000; padding:18px}',
      '#lucky-gull-table .lgt-head{display:flex;align-items:center;gap:12px;border-bottom:1px solid #6f5a24;padding-bottom:10px;margin-bottom:12px}',
      '#lucky-gull-table .lgt-head strong{flex:1;color:#ffdc73;letter-spacing:2px}',
      '#lucky-gull-table .lgt-tabs{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}',
      '#lucky-gull-table button{cursor:pointer;background:#1d4b3d;color:#f6e9c8;border:1px solid #b99336;border-radius:7px;padding:8px 12px;font:inherit}',
      '#lucky-gull-table button:hover:not(:disabled){background:#2d6b56}',
      '#lucky-gull-table button:disabled{opacity:.38;cursor:not-allowed}',
      '#lucky-gull-table button.on{background:#b99336;color:#10231c}',
      '#lucky-gull-table .lgt-body{min-height:210px}',
      '#lucky-gull-table .lgt-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:10px 0}',
      '#lucky-gull-table .lgt-card{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;width:46px;height:64px;margin-right:5px;border-radius:6px;background:#f7f3e8;color:#151515;font-weight:700;border:1px solid #c8b68a;line-height:1.05}',
      '#lucky-gull-table .lgt-card b{font-size:22px}',
      '#lucky-gull-table .lgt-card.red{color:#b81e2c}',
      '#lucky-gull-table .lgt-card.back{background:#7a1f33;color:#ffdc73}',
      '#lucky-gull-table .lgt-label{opacity:.75;font-size:12px;letter-spacing:1px}',
      '#lucky-gull-table .lgt-status{margin-top:12px;padding:10px;border-top:1px solid #6f5a24;color:#ffe08a;min-height:38px}',
      '#lucky-gull-table .lgt-reels{display:flex;gap:12px;justify-content:center;margin:18px 0}',
      '#lucky-gull-table .lgt-reel{width:110px;height:96px;display:flex;align-items:center;justify-content:center;background:#f7f3e8;color:#15251e;border-radius:10px;font-size:20px;font-weight:700;letter-spacing:1px}',
      '#lucky-gull-table .lgt-pocket{display:inline-flex;width:34px;height:34px;align-items:center;justify-content:center;border-radius:50%;color:#fff;font-weight:700;margin-left:6px}',
      '#lucky-gull-table .lgt-pocket.red{background:#b52230}#lucky-gull-table .lgt-pocket.black{background:#151515}#lucky-gull-table .lgt-pocket.green{background:#23734a}',
      '#lucky-gull-table .lgt-grid{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}',
      '#lucky-gull-table input{background:#0c211b;color:#f6e9c8;border:1px solid #b99336;border-radius:6px;padding:8px;width:92px}'
    ].join('\n');
    document.head.appendChild(css);
    ui = document.createElement('div');
    ui.id = 'lucky-gull-table';
    ui.innerHTML = '<div class="lgt-panel">' +
      '<div class="lgt-head"><strong>THE LUCKY GULL</strong><span id="lgt-cash"></span>' +
      '<button data-act="close">TUTUP</button></div>' +
      '<div class="lgt-tabs">' +
      '<button data-act="switch" data-game="blackjack">BLACKJACK</button>' +
      '<button data-act="switch" data-game="roulette">ROULETTE</button>' +
      '<button data-act="switch" data-game="slots">SLOTS</button></div>' +
      '<div id="lgt-body" class="lgt-body"></div>' +
      '<div id="lgt-status" class="lgt-status"></div></div>';
    document.body.appendChild(ui);
    ui.addEventListener('click', onClick);
    document.addEventListener('keydown', function (e) {
      if (isOpen() && (e.key === 'Escape' || e.code === 'Escape')) { e.stopPropagation(); close(); }
    }, true);
  }

  function q(id) { return document.getElementById(id); }
  function betRow() {
    var h = '<div class="lgt-label">TARUHAN</div><div class="lgt-row">';
    for (var i = 0; i < rules.slots.BETS.length; i++) {
      h += '<button data-act="bet" data-v="' + rules.slots.BETS[i] + '" class="' + (betAmount === rules.slots.BETS[i] ? 'on' : '') + '">' +
        money(rules.slots.BETS[i]) + '</button>';
    }
    return h + '</div>';
  }
  function cardHTML(c, hidden) {
    if (hidden) return '<span class="lgt-card back">?</span>';
    var red = rules.cards.isRed(c);
    return '<span class="lgt-card' + (red ? ' red' : '') + '">' + c.rank + '<b>' + rules.cards.SUIT_SYMBOL[c.suit] + '</b></span>';
  }
  function cardsHTML(cards, hideSecond) {
    var h = '';
    for (var i = 0; i < cards.length; i++) h += cardHTML(cards[i], hideSecond && i === 1);
    return h;
  }

  function renderBlackjack() {
    var s = bj.state, h = betRow();
    if (s.phase === 'betting') {
      return h + '<div class="lgt-label">Dealer berdiri di soft 17. Blackjack bayar 3:2.</div>' +
        '<div class="lgt-row"><button data-act="deal"' + (afford(betAmount) ? '' : ' disabled') + '>BAGI KARTU</button></div>';
    }
    h += '<div class="lgt-label">DEALER</div><div>' + cardsHTML(s.dealer, s.holeHidden) + '</div>';
    for (var i = 0; i < s.hands.length; i++) {
      var hand = s.hands[i];
      h += '<div class="lgt-label">TANGAN ' + (i + 1) + ' · ' + money(hand.bet) + (i === s.active && s.phase === 'player' ? ' · GILIRAN' : '') + '</div>' +
        '<div>' + cardsHTML(hand.cards, false) + '</div>';
    }
    if (s.phase === 'player') {
      var a = bj.activeHand();
      h += '<div class="lgt-row"><button data-act="hit">HIT</button><button data-act="stand">STAND</button>' +
        '<button data-act="double"' + (bj.canDouble() && afford(a.bet) ? '' : ' disabled') + '>DOUBLE</button>' +
        '<button data-act="split"' + (bj.canSplit() && afford(a.bet) ? '' : ' disabled') + '>SPLIT</button></div>';
    } else {
      h += '<div class="lgt-row"><button data-act="again">PUTAR LAGI</button></div>';
    }
    return h;
  }
  function renderRoulette() {
    var h = betRow() + '<div class="lgt-label">PILIH TARUHAN · bayar mengikuti meja Amerika (0 dan 00)</div><div class="lgt-grid">' +
      '<button data-act="rbet" data-kind="red">MERAH 1:1</button>' +
      '<button data-act="rbet" data-kind="black">HITAM 1:1</button>' +
      '<button data-act="rbet" data-kind="odd">GANJIL 1:1</button>' +
      '<button data-act="rbet" data-kind="even">GENAP 1:1</button>' +
      '<button data-act="rbet" data-kind="low">1-18</button>' +
      '<button data-act="rbet" data-kind="high">19-36</button>';
    for (var d = 0; d < 3; d++) h += '<button data-act="rbet" data-kind="dozen" data-index="' + d + '">LUSIN ' + (d + 1) + '</button>';
    for (var c = 0; c < 3; c++) h += '<button data-act="rbet" data-kind="column" data-index="' + c + '">KOLOM ' + (c + 1) + '</button>';
    h += '</div><div class="lgt-row"><span class="lgt-label">LURUS</span>' +
      '<input id="lgt-number" placeholder="0-36 / 00">' +
      '<button data-act="rstraight">TARUH ' + money(betAmount) + '</button></div>';
    return h;
  }
  function renderSlots() {
    var reels = ['?', '?', '?'];
    return betRow() + '<div class="lgt-reels">' +
      '<div class="lgt-reel">' + reels[0] + '</div><div class="lgt-reel">' + reels[1] + '</div><div class="lgt-reel">' + reels[2] + '</div></div>' +
      '<div class="lgt-row" style="justify-content:center"><button data-act="sslots"' + (afford(betAmount) ? '' : ' disabled') + '>TARIK TUAS · ' + money(betAmount) + '</button></div>';
  }
  function refreshHeader() {
    if (!isOpen()) return;
    q('lgt-cash').textContent = 'KAS ' + money(cashNow());
    q('lgt-status').textContent = lastResult;
  }
  function render() {
    if (!isOpen()) return;
    refreshHeader();
    var tabs = ui.querySelectorAll('[data-act="switch"]'), i;
    for (i = 0; i < tabs.length; i++) tabs[i].className = tabs[i].getAttribute('data-game') === game ? 'on' : '';
    q('lgt-body').innerHTML = game === 'blackjack' ? renderBlackjack() : game === 'roulette' ? renderRoulette() : renderSlots();
  }
  function nope(msg) {
    lastResult = msg || 'Uangmu tidak cukup.';
    if (GAME.audio && GAME.audio.crash) GAME.audio.crash(0.12);
    if (GAME.haptics && GAME.haptics.deny) GAME.haptics.deny();
    render();
  }
  function WIN(payout, msg) {
    if (payout > 0) {
      GAME.addCash(payout);
      if (GAME.audio && GAME.audio.sting) GAME.audio.sting('win');
      if (GAME.haptics && GAME.haptics.win) GAME.haptics.win();
      GAME.track('casino-win');
    } else {
      if (GAME.audio && GAME.audio.crash) GAME.audio.crash(0.2);
      if (GAME.haptics && GAME.haptics.deny) GAME.haptics.deny();
      GAME.track('casino-loss');
    }
    lastResult = msg;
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
      notes.push(res.hands[i].outcome === 'blackjack' ? 'BLACKJACK' : res.hands[i].outcome.toUpperCase());
    }
    WIN(payout, 'Dealer ' + res.dealerTotal + ' · ' + notes.join(' / ') + (payout > 0 ? ' · +' + money(payout) : ''));
  }
  function actBJ(act) {
    var hand;
    if (act === 'deal') {
      if (!afford(betAmount)) return nope();
      GAME.addCash(-betAmount);
      paid = false;
      bj.deal(betAmount);
      lastResult = '';
      if (bj.state.phase === 'settled') settleBJ();
    } else if (act === 'hit') {
      bj.hit();
      if (bj.state.phase === 'settled') settleBJ();
    } else if (act === 'stand') {
      bj.stand();
      settleBJ();
    } else if (act === 'double') {
      hand = bj.activeHand();
      if (!bj.canDouble() || !afford(hand.bet)) return nope();
      GAME.addCash(-hand.bet);
      bj.double();
      if (bj.state.phase === 'settled') settleBJ();
    } else if (act === 'split') {
      hand = bj.activeHand();
      if (!bj.canSplit() || !afford(hand.bet)) return nope();
      GAME.addCash(-hand.bet);
      bj.split();
      if (bj.state.phase === 'settled') settleBJ();
    } else if (act === 'again') {
      newTable();
      lastResult = '';
    }
    render();
  }
  function actRoulette(btn) {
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
    if (!rules.roulette.isValidBet(bet)) return nope('Taruhan tidak sah.');
    if (!afford(betAmount)) return nope();
    GAME.addCash(-betAmount);
    outcome = rules.roulette.spin(Math.random);
    res = rules.roulette.settle([bet], outcome);
    if (res.returned) GAME.addCash(res.returned);
    label = rules.roulette.pocketLabel(outcome);
    WIN(res.returned, 'Keluar ' + label + ' (' + rules.roulette.pocketColor(outcome) + ') · ' +
      (res.returned ? '+' + money(res.returned) : 'kalah') + ' · ' + rules.roulette.describeBet(bet));
    render();
  }
  function actSlots() {
    if (!afford(betAmount)) return nope();
    GAME.addCash(-betAmount);
    var res = rules.slots.spin(betAmount, Math.random), cells = ui.querySelectorAll('.lgt-reel'), i;
    for (i = 0; i < cells.length && i < res.reels.length; i++) cells[i].textContent = slotsGlyph[res.reels[i]];
    WIN(res.payout, res.label + (res.payout ? ' · +' + money(res.payout) : ' · kalah'));
    // Do not rebuild the body: the three reels must stay visible after the spin.
    refreshHeader();
  }
  function onClick(e) {
    var t = e.target;
    while (t && t !== ui && !t.getAttribute('data-act')) t = t.parentNode;
    if (!t || t === ui) return;
    var act = t.getAttribute('data-act'), v = Number(t.getAttribute('data-v'));
    if (act === 'close') return close();
    if (act === 'switch') { game = t.getAttribute('data-game'); if (game === 'blackjack') newTable(); lastResult = ''; return render(); }
    if (act === 'bet') { betAmount = v; return render(); }
    if (game === 'blackjack') return actBJ(act);
    if (game === 'roulette') {
      if (act === 'rbet' || act === 'rstraight') return actRoulette(t);
      return;
    }
    if (game === 'slots' && act === 'sslots') return actSlots();
  }

  function open(which) {
    ensureUI();
    game = which === 'roulette' || which === 'slots' ? which : 'blackjack';
    betAmount = 100;
    lastResult = '';
    if (game === 'blackjack') newTable();
    ui.style.display = 'flex';
    render();
    return game;
  }
  function close() { if (ui) ui.style.display = 'none'; game = null; }

  return { rules: rules, open: open, close: close, isOpen: isOpen };
})();
