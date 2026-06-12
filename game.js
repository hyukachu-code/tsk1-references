'use strict';

/* ===== 데이터 ===== */
const TYPES = {
  mu:    { label: '무(武)', cls: 'type-mu' },
  ji:    { label: '지(智)', cls: 'type-ji' },
  jeong: { label: '정(政)', cls: 'type-jeong' },
};
// 상성: key가 value를 이김 (무 ▶ 정 ▶ 지 ▶ 무)
const BEATS = { mu: 'jeong', jeong: 'ji', ji: 'mu' };

const CARDS = [
  { id: 'general_standard',   name: '정규 장수',     type: 'mu',    power: 74, img: '_anchors/anchor_general_standard.png' },
  { id: 'general_elite',      name: '정예 장수',     type: 'mu',    power: 86, img: '_anchors/anchor_general_elite.png' },
  { id: 'general_veteran',    name: '노장',          type: 'mu',    power: 80, img: '_anchors/anchor_general_veteran.png' },
  { id: 'warrior_giant',      name: '거구의 맹장',   type: 'mu',    power: 92, img: '_anchors/anchor_warrior_giant.png' },
  { id: 'warrior_youth',      name: '소년 무사',     type: 'mu',    power: 66, img: '_anchors/anchor_warrior_youth.png' },
  { id: 'scholar_young',      name: '젊은 학사',     type: 'ji',    power: 68, img: '_anchors/anchor_scholar_young.png' },
  { id: 'scholar_elder',      name: '원로 학자',     type: 'ji',    power: 82, img: '_anchors/anchor_scholar_elder.png' },
  { id: 'scholar_refined',    name: '단아한 문사',   type: 'ji',    power: 76, img: '_anchors/anchor_scholar_refined.png' },
  { id: 'scholar_refined_2',  name: '청수한 문사',   type: 'ji',    power: 72, img: '_anchors/anchor_scholar_refined_2.png' },
  { id: 'special_strategist', name: '천재 책사',     type: 'ji',    power: 94, img: '_anchors/anchor_special_strategist.png' },
  { id: 'official_cunning',   name: '교활한 관료',   type: 'jeong', power: 84, img: '_anchors/anchor_official_cunning.png' },
  { id: 'chieftain_tribal',   name: '부족장',        type: 'jeong', power: 76, img: '_anchors/anchor_chieftain_tribal.png' },
  { id: 'hybrid_youth',       name: '문무겸비 청년', type: 'jeong', power: 80, img: '_anchors/anchor_hybrid_youth.png' },
  { id: 'warlord_brutal',     name: '포악한 군벌',   type: 'jeong', power: 90, img: '_anchors/anchor_warlord_brutal.png' },
];
const byId = id => CARDS.find(c => c.id === id);

const HAND_SIZE = 5;
const TOTAL_ROUNDS = 5;
const STARTER_DECK = ['general_standard', 'warrior_youth', 'scholar_young', 'scholar_refined', 'chieftain_tribal', 'hybrid_youth'];
const DIFF_LABELS = { easy: '쉬움', normal: '보통', hard: '어려움' };

/* ===== 저장 ===== */
const SAVE_KEY = 'samgukCardBattle.v1';

function defaultSave() {
  return {
    owned: [...STARTER_DECK],
    stats: { games: 0, w: 0, l: 0, d: 0, streak: 0, best: 0 },
    difficulty: 'normal',
    muted: false,
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const s = { ...defaultSave(), ...JSON.parse(raw) };
    s.owned = s.owned.filter(id => byId(id));
    if (s.owned.length === 0) s.owned = [...STARTER_DECK];
    return s;
  } catch {
    return defaultSave();
  }
}

let save = loadSave();
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
}

/* ===== 효과음 (WebAudio 합성, 에셋 불필요) ===== */
let audioCtx = null;
function tone(freq, dur, delay = 0, type = 'triangle', vol = 0.12) {
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + dur);
}
function sfx(name) {
  if (save.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    switch (name) {
      case 'click':     tone(600, 0.06); break;
      case 'flip':      tone(320, 0.08, 0, 'square', 0.06); break;
      case 'roundWin':  tone(660, 0.1); tone(880, 0.14, 0.09); break;
      case 'roundLose': tone(330, 0.12); tone(220, 0.18, 0.1); break;
      case 'draw':      tone(440, 0.12); break;
      case 'fanfare':   [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, i * 0.12)); break;
      case 'defeat':    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.2, i * 0.14, 'sawtooth', 0.07)); break;
      case 'reward':    [784, 988, 1175].forEach((f, i) => tone(f, 0.15, i * 0.08)); break;
    }
  } catch {}
}

/* ===== 공용 헬퍼 ===== */
const $ = id => document.getElementById(id);

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function cardHTML(card) {
  const t = TYPES[card.type];
  return `<img src="${card.img}" alt="${card.name}">
    <div class="name">${card.name}</div>
    <div class="meta"><span class="${t.cls}">${t.label}</span><span>⚡${card.power}</span></div>`;
}

// 1: a 승리 / -1: b 승리 / 0: 무승부
function judge(a, b) {
  if (a.type !== b.type) return BEATS[a.type] === b.type ? 1 : -1;
  if (a.power !== b.power) return a.power > b.power ? 1 : -1;
  return 0;
}

function winReason(winner, loser) {
  if (winner.type !== loser.type) {
    return `${TYPES[winner.type].label}이(가) ${TYPES[loser.type].label}을(를) 제압`;
  }
  return `파워 ${winner.power} > ${loser.power}`;
}

/* ===== 홈 화면 ===== */
let deckSelection = new Set();

function renderStats() {
  const s = save.stats;
  $('stat-record').textContent = `${s.w}승 ${s.d}무 ${s.l}패`;
  $('stat-streak').textContent = s.streak;
  $('stat-best').textContent = s.best;
}

function renderDifficulty() {
  document.querySelectorAll('#difficulty button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.diff === save.difficulty);
  });
}

function renderCollection() {
  const grid = $('collection');
  grid.innerHTML = '';
  CARDS.forEach(card => {
    const owned = save.owned.includes(card.id);
    const el = document.createElement('div');
    el.className = 'card' + (owned ? '' : ' locked') + (deckSelection.has(card.id) ? ' selected' : '');
    el.innerHTML = cardHTML(card);
    if (owned) {
      el.onclick = () => {
        if (deckSelection.has(card.id)) deckSelection.delete(card.id);
        else if (deckSelection.size < HAND_SIZE) deckSelection.add(card.id);
        else return;
        sfx('click');
        renderCollection();
      };
    }
    grid.appendChild(el);
  });
  $('deck-count').textContent = `${deckSelection.size}/${HAND_SIZE}`;
  $('start-btn').disabled = deckSelection.size !== HAND_SIZE;
}

function renderHome() {
  renderStats();
  renderDifficulty();
  renderCollection();
}

function showHome() {
  $('end-overlay').classList.add('hidden');
  $('battle-screen').classList.add('hidden');
  $('home-screen').classList.remove('hidden');
  renderHome();
}

/* ===== 적 AI ===== */
function enemyPick(playedCard) {
  const hand = battle.enemyHand;
  if (save.difficulty === 'easy' || hand.length === 1) {
    return hand[Math.floor(Math.random() * hand.length)];
  }
  // 남은 아군 손패를 기준으로 기대 득점이 가장 높은 카드 (정찰 기반 전략)
  const pool = battle.playerHand.length ? battle.playerHand : [playedCard];
  const best = [...hand].sort((a, b) =>
    pool.reduce((s, p) => s + judge(b, p), 0) - pool.reduce((s, p) => s + judge(a, p), 0)
  )[0];
  if (save.difficulty === 'normal') return best;
  // 어려움: 65% 확률로 방금 낸 카드를 정확히 카운터 (이길 수 있는 가장 약한 카드 사용)
  if (Math.random() < 0.65) {
    const counters = hand.filter(c => judge(c, playedCard) > 0).sort((a, b) => a.power - b.power);
    if (counters.length) return counters[0];
  }
  return best;
}

/* ===== 전투 ===== */
let battle = null;

function startBattle() {
  const playerDeck = [...deckSelection].map(byId);
  const enemyPool = CARDS.filter(c => !deckSelection.has(c.id));
  battle = {
    playerHand: [...playerDeck],
    enemyHand: shuffle(enemyPool).slice(0, HAND_SIZE),
    scoreYou: 0, scoreEnemy: 0, round: 1, locked: false,
  };
  $('home-screen').classList.add('hidden');
  $('end-overlay').classList.add('hidden');
  $('battle-screen').classList.remove('hidden');
  $('diff-label').textContent = DIFF_LABELS[save.difficulty];
  resetRoundUI('손패에서 카드를 한 장 선택하세요');
}

function updateBoard(msg) {
  $('score-you').textContent = battle.scoreYou;
  $('score-enemy').textContent = battle.scoreEnemy;
  $('round-num').textContent = Math.min(battle.round, TOTAL_ROUNDS);
  $('round-info').textContent = msg;
}

function setSlotEmpty(slotId, label) {
  const slot = $(slotId);
  slot.className = 'battle-slot';
  slot.innerHTML = label;
}

function setSlotCard(slotId, card, anim) {
  const slot = $(slotId);
  slot.className = 'battle-slot card disabled' + (anim ? ' ' + anim : '');
  slot.innerHTML = cardHTML(card);
}

function setSlotBack(slotId) {
  const slot = $(slotId);
  slot.className = '';
  slot.innerHTML = '<div class="card-back">?</div>';
}

function resetRoundUI(msg) {
  setSlotEmpty('slot-you', '아군');
  setSlotEmpty('slot-enemy', '적군');
  const banner = $('result-banner');
  banner.textContent = '';
  banner.className = 'result-banner';
  updateBoard(msg);
  renderHand();
}

function renderHand() {
  const hand = $('hand');
  hand.innerHTML = '';
  battle.playerHand.forEach(card => {
    const el = document.createElement('div');
    el.className = 'card' + (battle.locked ? ' disabled' : '');
    el.innerHTML = cardHTML(card);
    el.onclick = () => playRound(card);
    hand.appendChild(el);
  });
}

function playRound(card) {
  if (battle.locked) return;
  battle.locked = true;
  sfx('click');
  battle.playerHand = battle.playerHand.filter(c => c.id !== card.id);

  const enemyCard = enemyPick(card);
  battle.enemyHand = battle.enemyHand.filter(c => c.id !== enemyCard.id);

  setSlotCard('slot-you', card, 'pop-in');
  setSlotBack('slot-enemy');
  renderHand();
  updateBoard('적군이 카드를 냅니다...');

  setTimeout(() => {
    sfx('flip');
    setSlotCard('slot-enemy', enemyCard, 'flip-in');
    setTimeout(() => revealResult(card, enemyCard), 380);
  }, 650);
}

function revealResult(card, enemyCard) {
  const r = judge(card, enemyCard);
  const banner = $('result-banner');
  if (r > 0) {
    battle.scoreYou++;
    banner.textContent = '승리! ' + winReason(card, enemyCard);
    banner.className = 'result-banner show win';
    $('slot-you').classList.add('win-glow');
    $('slot-enemy').classList.add('lose-dim');
    sfx('roundWin');
  } else if (r < 0) {
    battle.scoreEnemy++;
    banner.textContent = '패배... ' + winReason(enemyCard, card);
    banner.className = 'result-banner show lose';
    $('slot-enemy').classList.add('win-glow');
    $('slot-you').classList.add('lose-dim');
    $('battlefield').classList.add('shake');
    setTimeout(() => $('battlefield').classList.remove('shake'), 450);
    sfx('roundLose');
  } else {
    banner.textContent = '무승부';
    banner.className = 'result-banner show draw';
    sfx('draw');
  }

  if (battle.round >= TOTAL_ROUNDS) {
    updateBoard('전투 종료!');
    setTimeout(endGame, 1100);
  } else {
    updateBoard('다음 라운드 준비 중...');
    setTimeout(() => {
      battle.round++;
      battle.locked = false;
      resetRoundUI('손패에서 카드를 한 장 선택하세요');
    }, 1700);
  }
}

function endGame() {
  const s = save.stats;
  s.games++;
  let result;
  if (battle.scoreYou > battle.scoreEnemy) {
    result = 'win'; s.w++; s.streak++;
    s.best = Math.max(s.best, s.streak);
  } else if (battle.scoreYou < battle.scoreEnemy) {
    result = 'lose'; s.l++; s.streak = 0;
  } else {
    result = 'draw'; s.d++;
  }

  // 승리 보상: 미보유 무장 중 무작위 1명 영입
  let reward = null;
  if (result === 'win') {
    const unowned = CARDS.filter(c => !save.owned.includes(c.id));
    if (unowned.length) {
      reward = unowned[Math.floor(Math.random() * unowned.length)];
      save.owned.push(reward.id);
    }
  }
  persist();

  const title = $('end-title');
  if (result === 'win') { title.textContent = '🏆 최종 승리!'; title.className = 'end-title win'; sfx('fanfare'); }
  else if (result === 'lose') { title.textContent = '☠ 최종 패배'; title.className = 'end-title lose'; sfx('defeat'); }
  else { title.textContent = '⚖ 최종 무승부'; title.className = 'end-title draw'; sfx('draw'); }

  $('end-score').textContent = `${battle.scoreYou} : ${battle.scoreEnemy}` +
    (s.streak >= 2 ? ` · 🔥 ${s.streak}연승` : '');

  const rewardBox = $('end-reward');
  if (reward) {
    rewardBox.classList.remove('hidden');
    $('reward-card').innerHTML = `<div class="card">${cardHTML(reward)}</div>`;
    setTimeout(() => sfx('reward'), 600);
  } else {
    rewardBox.classList.add('hidden');
  }

  $('end-overlay').classList.remove('hidden');
}

/* ===== 이벤트 바인딩 ===== */
$('difficulty').addEventListener('click', e => {
  const btn = e.target.closest('button[data-diff]');
  if (!btn) return;
  save.difficulty = btn.dataset.diff;
  persist();
  sfx('click');
  renderDifficulty();
});

$('start-btn').onclick = () => { sfx('click'); startBattle(); };

$('reset-btn').onclick = () => {
  if (!confirm('전적과 보유 무장이 모두 초기화됩니다. 계속할까요?')) return;
  save = defaultSave();
  persist();
  deckSelection = new Set();
  renderHome();
};

$('retreat-btn').onclick = () => {
  if (!confirm('전투를 포기하고 본진으로 돌아갈까요? (전적에 기록되지 않습니다)')) return;
  showHome();
};

$('again-btn').onclick = () => { sfx('click'); startBattle(); };
$('home-btn').onclick = () => { sfx('click'); showHome(); };

$('mute-btn').onclick = () => {
  save.muted = !save.muted;
  persist();
  $('mute-btn').textContent = save.muted ? '🔇' : '🔊';
  if (!save.muted) sfx('click');
};

/* ===== 초기화 ===== */
$('mute-btn').textContent = save.muted ? '🔇' : '🔊';
showHome();
