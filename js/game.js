// --- GAME STATE ---
let gameState = {
  viewMode: '3d', // '3d' | '2d'
  adviceEnabled: true,
  logEnabled: true,
  phase: 'LEADER_SELECT',
  turn: 1,
  firstPlayer: 'player',
  isPlayerTurn: true,
  isBusy: false,
  isComboStep: false,
  comboAttacker: null,
  comboRemaining: 0,
  turnRestrictions: {
    player: { noLeaderSwitch: false, noCombo: false, blockEnemyComboNextTurn: false },
    cpu: { noLeaderSwitch: false, noCombo: false, blockEnemyComboNextTurn: false }
  },
  comboArenaCards: {
    player: [],
    cpu: []
  },
  leaderSwitchMode: false,
  leaderSwitchTargetPlayer: null,
  actionPhaseUsed: { charge: false, switch: false, lvlup: false },
  selectedActionCardIndex: null,
  chargeMode: false, switchMode: false, selectedCharSlot: null,

  player: {
    life: 20, concertoCards: [], hand: [], deck: [], trash: [], charDeck: [],
    chars: {
      leader: [{ ...INITIAL_CHAR_LV0.rover }],
      back1: [{ ...INITIAL_CHAR_LV0.jinhsi }],
      back2: [{ ...INITIAL_CHAR_LV0.sanhua }]
    },
    actionCardPlayed: null, isFacedDown: false
  },
  cpu: {
    life: 20, concertoCards: [], hand: [], deck: [], trash: [], charDeck: [],
    chars: {
      leader: [{ ...INITIAL_CHAR_LV0.rover }],
      back1: [{ ...INITIAL_CHAR_LV0.jinhsi }],
      back2: [{ ...INITIAL_CHAR_LV0.sanhua }]
    },
    actionCardPlayed: null, isFacedDown: false
  }
};

function isRoverMale(name) {
  return name === '漂泊者(男)' || name === '漂泊者（男）' || name === '漂泊者(男)' || name === '漂泊者（男）';
}

function getEffectiveVariant(charObj) {
  if (!charObj) return 'A';
  if (charObj.effectVariant) return charObj.effectVariant;
  if (typeof getLeaderVariantMeta === 'function') {
    const meta = getLeaderVariantMeta(charObj);
    if (meta && meta.variant) return meta.variant;
  }
  return 'A';
}

function getActiveLeader(playerKey) {
  const stack = gameState[playerKey]?.chars?.leader;
  if (!Array.isArray(stack) || stack.length === 0) return null;
  return stack[stack.length - 1];
}

function getLeaderStackCards(playerKey, includeTop = true) {
  const stack = gameState[playerKey]?.chars?.leader;
  if (!Array.isArray(stack) || stack.length === 0) return [];
  return includeTop ? stack.slice() : stack.slice(0, -1);
}

function getLeaderUnderCards(playerKey) {
  return getLeaderStackCards(playerKey, false);
}

function getLeaderEffectiveCards(playerKey) {
  return getLeaderStackCards(playerKey, true);
}

function isCurrentLeaderChar(playerKey, charObj = null) {
  const activeLeader = getActiveLeader(playerKey);
  if (!activeLeader) return false;
  if (!charObj) return true;
  if (charObj.id && activeLeader.id) {
    return charObj.id === activeLeader.id;
  }
  return (
    normalizeCharDisplayName(charObj.name) === normalizeCharDisplayName(activeLeader.name) &&
    charObj.level === activeLeader.level &&
    getEffectiveVariant(charObj) === getEffectiveVariant(activeLeader)
  );
}

function formatCharLabel(charObj) {
  if (!charObj) return '-';
  const v = getEffectiveVariant(charObj);
  return `${charObj.name} Lv.${charObj.level}(${v})`;
}

function extractQuotedCardNames(text) {
  if (!text || typeof text !== 'string') return [];
  const matches = [...text.matchAll(/『([^』]+)』/g)];
  return matches.map(m => m[1]);
}

function cardMatchesQuotedName(card, text) {
  if (!card) return false;
  const names = extractQuotedCardNames(text);
  if (names.length === 0) return false;
  return names.includes(card.name);
}

function attachSkillScrollGuard(cardDiv) {
  const skillEl = cardDiv?.querySelector('.card-skill');
  if (!skillEl) return;
  skillEl.addEventListener('click', (e) => e.stopPropagation());
  skillEl.addEventListener('pointerdown', (e) => e.stopPropagation());
  skillEl.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
}

// --- VIEW & ADVICE TOGGLES ---
function applyViewModeClass() {
  const is2D = gameState.viewMode === '2d';
  document.body.classList.toggle('mode-2d', is2D);
  const btn = document.getElementById('view-toggle-btn');
  if (btn) {
    btn.textContent = is2D ? '3D空間へ切替' : '2D空間へ切替';
  }
  if (!is2D && typeof onWindowResize === 'function') {
    onWindowResize();
  }
}

function toggleViewMode() {
  gameState.viewMode = (gameState.viewMode === '3d') ? '2d' : '3d';
  applyViewModeClass();
  const label = gameState.viewMode === '2d' ? '2D盤面表示' : '3D空間表示';
  log(`表示モードを【${label}】に切り替えました。`, 'highlight');
  renderUI();
}


function applyLogVisibility() {
  const enabled = gameState.logEnabled !== false;
  document.body.classList.toggle('log-hidden', !enabled);
  const log3d = document.getElementById('log-box-3d');
  const log2d = document.getElementById('log-box-2d');
  if (log3d) {
    const parent3d = log3d.closest('#log-panel, .log-panel, .log-container') || log3d;
    parent3d.style.display = enabled ? '' : 'none';
  }
  if (log2d) {
    const parent2d = log2d.closest('#log-panel, .log-panel, .log-container') || log2d;
    parent2d.style.display = enabled ? '' : 'none';
  }
  const btn = document.getElementById('log-toggle-btn');
  if (btn) {
    btn.textContent = enabled ? 'ログ: ON' : 'ログ: OFF';
  }
}

function toggleLogMode() {
  const next = !(gameState.logEnabled !== false);
  gameState.logEnabled = next;
  applyLogVisibility();
  if (next) {
    log('ログ表示を【ON】にしました。', 'highlight');
  }
}

function toggleAdviceMode() {
  gameState.adviceEnabled = !gameState.adviceEnabled;
  if (typeof updateLiveAdvisorUI === 'function') {
    updateLiveAdvisorUI();
  }
  log(`リアルタイムアドバイスを【${gameState.adviceEnabled ? 'ON' : 'OFF'}】にしました。`, 'highlight');
}

// --- CENTER TOAST & TURN BANNER ---
let toastTimer = null;
function showCenterToast(message, isInfo = false) {
  const toast = document.getElementById('center-toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.toggle('info', isInfo);
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 1600);
}

let bannerTimer = null;
function showTurnBanner(isPlayer, turnNum) {
  const banner = document.getElementById('turn-banner');
  if (!banner) return;
  banner.textContent = isPlayer ? `YOUR TURN  -  TURN ${turnNum}` : `ENEMY TURN  -  TURN ${turnNum}`;
  banner.classList.toggle('enemy', !isPlayer);
  banner.classList.add('show');
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    banner.classList.remove('show');
  }, 1150);
}

// --- GAME LOGIC (CONCERTO & TRASH SYNCED) ---
function popFromDeck(playerKey, animateTo = null) {
  const p = gameState[playerKey];
  const nameStr = playerKey === 'player' ? 'あなた' : 'CPU';

  if (p.deck.length === 0) {
    if (p.trash.length > 0) {
      const rebuiltCount = p.trash.length;
      if (gameState.viewMode === '3d' && typeof ZONE_COORDS !== 'undefined' && typeof spawnFlyingCard === 'function') {
        const fromVec = playerKey === 'player' ? ZONE_COORDS.playerTrash : ZONE_COORDS.cpuTrash;
        const toVec = playerKey === 'player' ? ZONE_COORDS.playerDeck : ZONE_COORDS.cpuDeck;
        for (let k = 0; k < Math.min(rebuiltCount, 5); k++) {
          spawnFlyingCard(null, fromVec, toVec, { faceDown: true, arcHeight: 1.8, duration: 360 });
        }
      }
      p.deck = p.trash.splice(0, rebuiltCount);
      p.deck.sort(() => Math.random() - 0.5);
      log(`【山札再構築】 ${nameStr} の山札が0枚になったため、トラッシュ(${rebuiltCount}枚)をシャッフルして山札に戻しました！`, 'highlight');
      showCenterToast(`【${nameStr}】トラッシュ${rebuiltCount}枚を山札に戻しました！`, true);
    } else {
      log(`${nameStr} の山札およびトラッシュにカードがありません。`);
      return null;
    }
  }
  const drawn = p.deck.pop();
  if (drawn && animateTo && gameState.viewMode === '3d' && typeof ZONE_COORDS !== 'undefined' && typeof spawnFlyingCard === 'function') {
    const startVec = playerKey === 'player' ? ZONE_COORDS.playerDeck : ZONE_COORDS.cpuDeck;
    const isFaceDown = (animateTo === ZONE_COORDS.cpuHand || animateTo === ZONE_COORDS.playerConcerto || animateTo === ZONE_COORDS.cpuConcerto);
    spawnFlyingCard(drawn, startVec, animateTo, { faceDown: isFaceDown, arcHeight: 2.3, duration: 420 });
  }
  updateZoneCountsUI();
  return drawn;
}

function drawCard(playerKey) {
  const targetVec = (typeof ZONE_COORDS !== 'undefined')
    ? (playerKey === 'player' ? ZONE_COORDS.playerHand : ZONE_COORDS.cpuHand)
    : null;
  const card = popFromDeck(playerKey, targetVec);
  if (card) {
    gameState[playerKey].hand.push(card);
    updateZoneCountsUI();
    return true;
  }
  return false;
}

function chargeTopDeckToConcerto(playerKey) {
  const targetVec = (typeof ZONE_COORDS !== 'undefined')
    ? (playerKey === 'player' ? ZONE_COORDS.playerConcerto : ZONE_COORDS.cpuConcerto)
    : null;
  const card = popFromDeck(playerKey, targetVec);
  if (card) {
    gameState[playerKey].concertoCards.push(card);
    updateZoneCountsUI();
    return true;
  }
  return false;
}

function spendConcerto(playerKey, amount) {
  const p = gameState[playerKey];
  for (let i = 0; i < amount; i++) {
    if (p.concertoCards.length > 0) {
      discardConcertoCardByIndex(playerKey, p.concertoCards.length - 1);
    }
  }
  updateZoneCountsUI();
}

function discardConcertoCardByIndex(playerKey, concertoIdx) {
  const p = gameState[playerKey];
  if (!p || concertoIdx < 0 || concertoIdx >= p.concertoCards.length) return null;
  const [usedCard] = p.concertoCards.splice(concertoIdx, 1);
  if (usedCard) {
    if (gameState.viewMode === '3d' && typeof ZONE_COORDS !== 'undefined' && typeof spawnFlyingCard === 'function') {
      const fromVec = playerKey === 'player' ? ZONE_COORDS.playerConcerto : ZONE_COORDS.cpuConcerto;
      const toVec = playerKey === 'player' ? ZONE_COORDS.playerTrash : ZONE_COORDS.cpuTrash;
      spawnFlyingCard(usedCard, fromVec, toVec, { faceDown: false, arcHeight: 1.6, duration: 360 });
    }
    p.trash.push(usedCard);
    updateZoneCountsUI();
  }
  return usedCard || null;
}

function chooseConcertoCardsForCost(playerKey, amount, onComplete, opts = {}) {
  if (!amount || amount <= 0) {
    if (typeof onComplete === 'function') onComplete([]);
    return;
  }

  const p = gameState[playerKey];
  if (!p || p.concertoCards.length < amount) {
    showCenterToast("コストが足りません");
    log(`協奏コスト不足 (必要:${amount}, 所持:${p ? p.concertoCards.length : 0})`);
    if (typeof onComplete === 'function') onComplete(null);
    return;
  }

  if (playerKey !== 'player') {
    const picked = [];
    for (let i = 0; i < amount; i++) {
      const topIdx = p.concertoCards.length - 1;
      const used = discardConcertoCardByIndex('cpu', topIdx);
      if (used) picked.push(used);
    }
    if (typeof onComplete === 'function') onComplete(picked);
    return;
  }

  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const selectedIndices = [];
  const cardTitleText = opts.cardName ? `「${opts.cardName}」の` : '';
  const descText = opts.description || 'コストとしてトラッシュに送る協奏エリアのカードを選択してください。';

  const renderPicker = () => {
    const cardsHTML = p.concertoCards.slice().reverse().map((card, revIdx) => {
      const realIdx = p.concertoCards.length - 1 - revIdx;
      const isSel = selectedIndices.includes(realIdx);
      const selOrder = selectedIndices.indexOf(realIdx);
      const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join('') : '';
      const badgeHTML = isSel
        ? `<div style="font-size:0.58rem; background:var(--accent-gold); color:#000; font-weight:bold; text-align:center; border-radius:3px; margin-bottom:2px;">✓ 選択中 (${selOrder + 1}/${amount})</div>`
        : (revIdx === 0
          ? `<div style="font-size:0.55rem; background:var(--accent-cyan); color:#000; font-weight:bold; text-align:center; border-radius:3px; margin-bottom:2px;">▲ 最上段</div>`
          : `<div style="font-size:0.55rem; opacity:0; margin-bottom:2px;">-</div>`);

      return `
        <div class="card" data-color="${card.color}" data-concerto-idx="${realIdx}" style="width:126px; height:164px; ${isSel ? 'outline:3px solid var(--accent-gold); transform:translateY(-6px);' : ''}">
          ${badgeHTML}
          <div class="card-header"><span>[${card.color}]</span><span>コスト:${card.cost}</span></div>
          <div class="card-title">${card.name}</div>
          <div class="card-tags">${tagStr}</div>
          <div class="card-stats"><span>速:${card.speed}</span><span>威:${card.damage}</span></div>
          <div class="card-skill">${card.skill}</div>
        </div>
      `;
    }).join('');

    content.innerHTML = `
      <div class="modal-title">${cardTitleText}協奏コスト選択（必要: ${amount}枚 / 選択中: ${selectedIndices.length}枚）</div>
      <p style="font-size:0.82rem; color:var(--text-sub);">${descText}</p>
      <div class="modal-cards">${cardsHTML}</div>
      <div style="margin-top:12px; display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
        <button class="btn btn-gold" id="concerto-cost-confirm-btn" ${selectedIndices.length === amount ? '' : 'disabled'}>この${amount}枚をコストにする</button>
        <button class="btn" id="concerto-cost-cancel-btn">キャンセル</button>
      </div>
    `;

    content.querySelectorAll('.card').forEach(cardDiv => {
      attachSkillScrollGuard(cardDiv);
      cardDiv.onclick = () => {
        const idx = Number(cardDiv.dataset.concertoIdx);
        const existingPos = selectedIndices.indexOf(idx);
        if (existingPos !== -1) {
          selectedIndices.splice(existingPos, 1);
        } else {
          if (selectedIndices.length >= amount) return;
          selectedIndices.push(idx);
        }
        renderPicker();
      };
    });

    const confirmBtn = document.getElementById('concerto-cost-confirm-btn');
    if (confirmBtn) {
      confirmBtn.onclick = () => {
        if (selectedIndices.length !== amount) return;
        const sortedDesc = [...selectedIndices].sort((a, b) => b - a);
        const spentCards = [];
        sortedDesc.forEach(idx => {
          const used = discardConcertoCardByIndex('player', idx);
          if (used) spentCards.push(used);
        });
        modal.style.display = 'none';
        if (typeof onComplete === 'function') onComplete(spentCards);
      };
    }

    const cancelBtn = document.getElementById('concerto-cost-cancel-btn');
    if (cancelBtn) {
      cancelBtn.onclick = () => {
        modal.style.display = 'none';
        if (typeof onComplete === 'function') onComplete(null);
      };
    }
  };

  renderPicker();
  modal.style.display = 'flex';
}

function animateCardMove(card, from3D, to3D, opts = {}) {
  if (gameState.viewMode === '3d' && typeof spawnFlyingCard === 'function' && from3D && to3D) {
    spawnFlyingCard(card, from3D, to3D, opts);
  }
}

function setTextIfExists(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function updateZoneCountsUI() {
  const p = gameState.player;
  const c = gameState.cpu;

  setTextIfExists('player-life-3d', `♥ ${p.life}`);
  setTextIfExists('player-concerto-3d', p.concertoCards.length);
  setTextIfExists('player-hand-count-3d', p.hand.length);
  setTextIfExists('player-deck-count-3d', p.deck.length);
  setTextIfExists('player-trash-count-3d', p.trash.length);
  setTextIfExists('player-chardeck-count-3d', p.charDeck.length);

  setTextIfExists('cpu-life-3d', `♥ ${c.life}`);
  setTextIfExists('cpu-concerto-3d', c.concertoCards.length);
  setTextIfExists('cpu-hand-count-3d', c.hand.length);
  setTextIfExists('cpu-deck-count-3d', c.deck.length);
  setTextIfExists('cpu-trash-count-3d', c.trash.length);
  setTextIfExists('cpu-chardeck-count-3d', c.charDeck.length);

  setTextIfExists('player-life-2d', `♥ ${p.life}`);
  setTextIfExists('player-concerto-2d', p.concertoCards.length);
  setTextIfExists('player-concerto-zone-2d', p.concertoCards.length);
  setTextIfExists('player-hand-count-2d', p.hand.length);
  setTextIfExists('player-deck-count-2d', p.deck.length);
  setTextIfExists('player-trash-count-2d', p.trash.length);
  setTextIfExists('player-chardeck-count-2d', p.charDeck.length);

  setTextIfExists('cpu-life-2d', `♥ ${c.life}`);
  setTextIfExists('cpu-concerto-2d', c.concertoCards.length);
  setTextIfExists('cpu-concerto-zone-2d', c.cpuConcertoZone ?? c.concertoCards.length);
  setTextIfExists('cpu-hand-count-2d', c.hand.length);
  setTextIfExists('cpu-deck-count-2d', c.deck.length);
  setTextIfExists('cpu-trash-count-2d', c.trash.length);
  setTextIfExists('cpu-chardeck-count-2d', c.charDeck.length);
}

function setMainActionLabel(text) {
  setTextIfExists('main-action-btn-3d', text);
  setTextIfExists('main-action-btn-2d', text);
}

function setArenaStatusLabel(text) {
  setTextIfExists('arena-status-3d', text);
  setTextIfExists('arena-status-2d', text);
}

function setMainActionDisabled(disabled) {
  const b3 = document.getElementById('main-action-btn-3d');
  const b2 = document.getElementById('main-action-btn-2d');
  if (b3) b3.disabled = disabled;
  if (b2) b2.disabled = disabled;
}


function showRevealedCardsToHand(playerKey, cards, durationMs = 2000, onDone = null, headerLabel = '公開カードを手札に加えます') {
  const cardList = (Array.isArray(cards) ? cards : [cards]).filter(Boolean);
  if (cardList.length === 0) {
    if (typeof onDone === 'function') onDone();
    return;
  }

  const p = gameState[playerKey];
  const isUser = playerKey === 'player';
  const ownerName = isUser ? 'あなた' : 'CPU';

  if (!isUser) {
    p.hand.push(...cardList);
    updateZoneCountsUI();
    if (typeof onDone === 'function') onDone();
    return;
  }

  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  if (!modal || !content) {
    p.hand.push(...cardList);
    updateZoneCountsUI();
    if (typeof onDone === 'function') onDone();
    return;
  }

  const isMulti = cardList.length > 1;
  const cardsHTML = cardList.map(card => {
    const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join(' ') : 'なし';
    return `
      <div class="card" data-color="${card.color}" style="width:${isMulti ? '185px' : '220px'}; height:${isMulti ? '255px' : '290px'}; padding:11px; font-size:${isMulti ? '0.78rem' : '0.86rem'}; cursor:default; transform:none; outline:2px solid var(--accent-gold);">
        <div class="card-header" style="font-size:${isMulti ? '0.84rem' : '0.95rem'};">
          <span>[${card.color}]</span>
          <span>コスト: ${card.cost}</span>
        </div>
        <div class="card-title" style="font-size:${isMulti ? '0.96rem' : '1.05rem'}; margin-top:4px;">${card.name}</div>
        <div style="font-size:0.65rem; color:#cbd5e1; margin-top:2px;">コード: ${card.code || '-'}</div>
        <div class="card-tags" style="font-size:0.65rem; white-space:normal; margin-top:4px;">${tagStr}</div>
        <div class="card-stats" style="font-size:${isMulti ? '0.8rem' : '0.88rem'}; padding:4px 7px; margin-top:6px;">
          <span>速度: ${card.speed}</span>
          <span>威力: ${card.damage}</span>
        </div>
        <div class="card-skill" style="font-size:${isMulti ? '0.7rem' : '0.78rem'}; line-height:1.32; margin-top:6px; background:rgba(0,0,0,0.35); padding:6px; border-radius:4px; flex-grow:1;">
          ${card.skill}
        </div>
      </div>
    `;
  }).join('');

  content.innerHTML = `
    <div class="modal-title">${headerLabel}（${ownerName} / ${cardList.length}枚）</div>
    <p style="font-size:0.82rem; color:var(--text-sub);">約${Math.round(durationMs / 1000)}秒間まとめて公開したあと、手札に加えます。</p>
    <div class="modal-cards" style="display:flex; justify-content:center; gap:14px; margin:16px 0;">
      ${cardsHTML}
    </div>
    <div style="font-size:0.78rem; color:var(--accent-gold);" id="reveal-countdown-text">手札へ移動中...</div>
  `;
  content.querySelectorAll('.card').forEach(attachSkillScrollGuard);
  modal.style.display = 'flex';

  const startTime = Date.now();
  const countdownEl = document.getElementById('reveal-countdown-text');
  const intervalId = setInterval(() => {
    const elapsed = Date.now() - startTime;
    const remSec = Math.max(0, Math.ceil((durationMs - elapsed) / 1000));
    if (countdownEl) {
      countdownEl.textContent = `手札に加わるまであと ${remSec} 秒...`;
    }
  }, 200);

  setTimeout(() => {
    clearInterval(intervalId);
    p.hand.push(...cardList);
    if (typeof ZONE_COORDS !== 'undefined') {
      if (typeof animateCardMove === 'function') {
        cardList.forEach(card => {
          animateCardMove(card, ZONE_COORDS.playerDeck, ZONE_COORDS.playerHand, { faceDown: false, arcHeight: 2.2, duration: 420 });
        });
      }
    }
    updateZoneCountsUI();
    renderHand();
    if (modal.style.display === 'flex') {
      modal.style.display = 'none';
    }
    if (typeof onDone === 'function') onDone();
  }, durationMs);
}

function showRevealedCardToHand(playerKey, card, durationMs = 2000, onDone = null, headerLabel = '公開カードを手札に加えます') {
  showRevealedCardsToHand(playerKey, card ? [card] : [], durationMs, onDone, headerLabel);
}

function showScanOpponentHandModal(enemyKey, onOk) {
  const enemy = gameState[enemyKey];
  const oppHand = Array.isArray(enemy?.hand) ? enemy.hand : [];
  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  if (!modal || !content) {
    if (typeof onOk === 'function') onOk();
    return;
  }

  let cardsHTML = '';
  if (oppHand.length === 0) {
    cardsHTML = '<p style="color:var(--text-sub); margin:16px 0;">相手の手札はありません。</p>';
  } else {
    cardsHTML = oppHand.map(card => {
      const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join('') : '';
      return `
        <div class="card" data-color="${card.color}" style="width:165px; height:225px; padding:10px; font-size:0.78rem; cursor:default; transform:none;">
          <div class="card-header"><span>[${card.color}]</span><span>コスト:${card.cost}</span></div>
          <div class="card-title" style="font-size:0.88rem;">${card.name}</div>
          <div class="card-tags">${tagStr}</div>
          <div class="card-stats"><span>速:${card.speed}</span><span>威:${card.damage}</span></div>
          <div class="card-skill" style="font-size:0.68rem; line-height:1.3; flex-grow:1; margin-top:4px; background:rgba(0,0,0,0.35); padding:5px; border-radius:4px;">${card.skill}</div>
        </div>
      `;
    }).join('');
  }

  content.innerHTML = `
    <div class="modal-title">【スキャン】相手の手札確認（${oppHand.length}枚）</div>
    <p style="font-size:0.82rem; color:var(--text-sub);">各カードの効果を確認したら「OK」を押してください。</p>
    <div class="modal-cards" style="gap:12px;">${cardsHTML}</div>
    <div style="margin-top:14px;">
      <button class="btn btn-gold" id="scan-ok-btn">OK</button>
    </div>
  `;
  content.querySelectorAll('.card').forEach(attachSkillScrollGuard);
  modal.style.display = 'flex';

  const okBtn = document.getElementById('scan-ok-btn');
  if (okBtn) {
    okBtn.onclick = () => {
      modal.style.display = 'none';
      if (typeof onOk === 'function') onOk();
    };
  }
}

function initGame() {
  if (typeof applyLeaderCardVariants === 'function') {
    applyLeaderCardVariants();
  }
  if (typeof init3D === 'function') {
    init3D();
  }
  applyViewModeClass();
  if (typeof ensureMatchHistory === 'function') {
    ensureMatchHistory();
  }

  const isUserFirst = Math.random() < 0.5;
  gameState.firstPlayer = isUserFirst ? 'player' : 'cpu';
  gameState.isPlayerTurn = isUserFirst;

  const firstText = isUserFirst ? "あなた (先攻)" : "CPU (先攻)";
  log(`ランダム抽せんの結果、【${firstText}】で対戦を開始します！`, 'highlight');

  gameState.player.deck = generate40ActionDeck();
  gameState.cpu.deck = generate40ActionDeck();

  gameState.player.charDeck = CHAR_DATABASE.map(c => ({ ...c }));
  gameState.cpu.charDeck = CHAR_DATABASE.map(c => ({ ...c }));

  const cpuCharKeys = ['rover', 'jinhsi', 'sanhua'];
  const cpuLeaderKey = cpuCharKeys[Math.floor(Math.random() * cpuCharKeys.length)];
  const cpuBacks = cpuCharKeys.filter(k => k !== cpuLeaderKey);
  gameState.cpu.chars.leader = [{ ...INITIAL_CHAR_LV0[cpuLeaderKey] }];
  gameState.cpu.chars.back1 = [{ ...INITIAL_CHAR_LV0[cpuBacks[0]] }];
  gameState.cpu.chars.back2 = [{ ...INITIAL_CHAR_LV0[cpuBacks[1]] }];

  for (let i = 0; i < 5; i++) {
    drawCard('player');
    drawCard('cpu');
  }

  if (gameState.viewMode === '2d' && typeof sync2DScene === 'function') {
    sync2DScene();
  } else if (typeof sync3DScene === 'function') {
    sync3DScene();
  }
  if (typeof updateLiveAdvisorUI === 'function') {
    updateLiveAdvisorUI();
  }
  ensureMobileResponsiveCSS();
  ensureLogToggleButton();
  applyLogVisibility();
  showLeaderSelectModal();
}


function ensureMobileResponsiveCSS() {
  if (document.getElementById('mobile-responsive-fix-style')) return;
  const style = document.createElement('style');
  style.id = 'mobile-responsive-fix-style';
  style.textContent = `
@media (max-width: 768px) {
  body {
    overflow-x: hidden;
  }
  /* Top bar / header compactness on mobile only */
  header, .top-bar, .header-bar, #top-bar, .hud-top {
    flex-wrap: wrap !important;
    gap: 4px !important;
    padding: 4px 6px !important;
  }
  /* Prevent narrow vertical text wrapping on title & top buttons */
  h1, .game-title, #game-title {
    font-size: 0.78rem !important;
    line-height: 1.15 !important;
    white-space: normal !important;
    max-width: 34vw;
  }
  /* Camera & log toggle bar: compact, no overlap with CPU label */
  #log-toggle-btn,
  button[class*="btn"] {
    white-space: nowrap !important;
  }
  .camera-controls, .view-controls, .toolbar-right, [class*="camera"] {
    flex-wrap: wrap !important;
    gap: 4px !important;
    max-width: 100% !important;
  }
  #log-toggle-btn {
    font-size: 0.68rem !important;
    padding: 3px 6px !important;
    min-width: auto !important;
  }
  /* Left vertical button column (2D切替 / アドバイス等) */
  .side-controls, .left-controls, .mode-controls {
    width: auto !important;
    max-width: 74px !important;
    gap: 4px !important;
  }
  .side-controls .btn, .left-controls .btn, .mode-controls .btn {
    font-size: 0.64rem !important;
    padding: 4px 5px !important;
    line-height: 1.15 !important;
    white-space: normal !important;
    word-break: keep-all !important;
  }
  /* Action phase vertical buttons (協奏チャージ / キャラ位置切替 / レベルアップ) */
  #charge-btn, #switch-btn, #lvlup-btn {
    writing-mode: horizontal-tb !important;
    font-size: 0.68rem !important;
    padding: 5px 7px !important;
    white-space: nowrap !important;
  }
  /* Player / CPU panels */
  #cpu-panel, #player-panel {
    max-width: 62vw !important;
    font-size: 0.74rem !important;
    padding: 6px 8px !important;
    z-index: 2;
  }
  /* Hand cards horizontal scroll on mobile so they don't clip */
  #player-hand {
    gap: 6px !important;
    padding: 4px 6px 8px !important;
    overflow-x: auto !important;
    -webkit-overflow-scrolling: touch;
  }
  #player-hand .card {
    flex: 0 0 112px !important;
    width: 112px !important;
    min-width: 112px !important;
    height: 148px !important;
    font-size: 0.62rem !important;
  }
}
`;
  (document.head || document.documentElement).appendChild(style);
}

function findCameraBarAnchor() {
  const candidates = Array.from(document.querySelectorAll('button, [role="button"], .btn'));
  const standardCamBtn = candidates.find(el => (el.textContent || '').replace(/\s+/g, '').includes('標準視点'));
  if (standardCamBtn) return standardCamBtn;
  const topCamBtn = candidates.find(el => (el.textContent || '').replace(/\s+/g, '').includes('真上視点'));
  if (topCamBtn) return topCamBtn;
  const arenaCamBtn = candidates.find(el => (el.textContent || '').replace(/\s+/g, '').includes('アリーナアップ'));
  if (arenaCamBtn) return arenaCamBtn;
  return null;
}

function ensureLogToggleButton() {
  let btn = document.getElementById('log-toggle-btn');
  const anchor = findCameraBarAnchor();

  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'log-toggle-btn';
    btn.type = 'button';
    btn.onclick = () => toggleLogMode();
  }

  btn.className = anchor ? anchor.className : 'btn btn-sm';
  btn.textContent = gameState.logEnabled === false ? 'ログ: OFF' : 'ログ: ON';
  btn.style.flexShrink = '0';

  if (anchor && anchor.parentNode) {
    if (btn.parentNode !== anchor.parentNode || btn.nextSibling !== anchor) {
      anchor.parentNode.insertBefore(btn, anchor);
    }
    return;
  }

  const adviceBtn = document.getElementById('advice-toggle-btn');
  const viewBtn = document.getElementById('view-toggle-btn');
  const fallbackAnchor = adviceBtn || viewBtn;
  if (fallbackAnchor && fallbackAnchor.parentNode && !btn.parentNode) {
    fallbackAnchor.parentNode.insertBefore(btn, fallbackAnchor);
  }
}

function showLeaderSelectModal() {
  gameState.phase = 'LEADER_SELECT';
  setTextIfExists('phase-display', '初期リーダー選択');

  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const firstStr = gameState.firstPlayer === 'player' ? '【あなた (先攻)】' : '【CPU (先攻)】';

  const candidates = [
    { key: 'rover', char: INITIAL_CHAR_LV0.rover },
    { key: 'jinhsi', char: INITIAL_CHAR_LV0.jinhsi },
    { key: 'sanhua', char: INITIAL_CHAR_LV0.sanhua }
  ];

  let cardsHTML = '';
  candidates.forEach(item => {
    const c = item.char;
    const v = getEffectiveVariant(c);
    cardsHTML += `
      <div class="card char-card" style="width:185px; height:225px; padding:10px; border:2px solid var(--accent-gold);" onclick="selectInitialLeader('${item.key}')">
        <div class="card-header" style="font-size:0.85rem;">
          <span style="color:var(--accent-gold);">Lv.${c.level}(${v})</span>
          <span>${c.name}</span>
        </div>
        <div style="font-size:0.65rem; color:#cbd5e1; margin-top:2px;">${c.code}</div>
        <div style="background:rgba(243,198,105,0.16); border:1px solid rgba(243,198,105,0.45); border-radius:4px; padding:6px; margin-top:8px; flex-grow:1; display:flex; flex-direction:column; justify-content:center;">
          <div style="font-size:0.65rem; color:var(--accent-gold); font-weight:bold; margin-bottom:4px;">★ 初期リーダー効果（リーダー時発動）</div>
          <div class="card-skill" style="font-size:0.74rem; color:#ffffff; line-height:1.35;">${c.leaderSkill}</div>
        </div>
        <div class="btn btn-gold btn-sm" style="margin-top:8px; text-align:center;">このキャラで開始</div>
      </div>
    `;
  });

  content.innerHTML = `
    <div class="modal-title">初期リーダー選択 ${firstStr}</div>
    <p style="font-size:0.85rem; color:var(--text-sub);">最初に場の中央（リーダー枠）に出撃させるキャラクターを選択してください。</p>
    <div class="modal-cards" style="gap:14px;">${cardsHTML}</div>
  `;

  content.querySelectorAll('.card').forEach(attachSkillScrollGuard);
  modal.style.display = 'flex';
}

function selectInitialLeader(leaderKey) {
  if (gameState.phase !== 'LEADER_SELECT') return;
  const allKeys = ['rover', 'jinhsi', 'sanhua'];
  const backKeys = allKeys.filter(k => k !== leaderKey);

  gameState.player.chars.leader = [{ ...INITIAL_CHAR_LV0[leaderKey] }];
  gameState.player.chars.back1 = [{ ...INITIAL_CHAR_LV0[backKeys[0]] }];
  gameState.player.chars.back2 = [{ ...INITIAL_CHAR_LV0[backKeys[1]] }];

  const chosenName = INITIAL_CHAR_LV0[leaderKey].name;
  log(`初期リーダーに【${chosenName}】を選択しました！`, 'highlight');
  if (typeof recordMatchEvent === 'function') {
    recordMatchEvent({ text: `初期リーダーに「${chosenName}」を選択` });
  }

  gameState.phase = 'MULLIGAN';
  setTextIfExists('phase-display', '初期マリガン');
  renderUI();
  showMulliganModal();
}

function generate40ActionDeck() {
  let deck = [];
  ACTION_CARD_TEMPLATES.forEach(tpl => {
    for (let i = 0; i < tpl.count; i++) {
      deck.push({ ...tpl, uid: Math.random().toString(36).substr(2, 9) });
    }
  });
  return deck.sort(() => Math.random() - 0.5);
}

function appendLogToBox(box, msg, type = '') {
  if (!box) return;
  const entry = document.createElement('div');
  entry.className = 'log-entry';
  if (type === 'highlight') entry.classList.add('log-highlight');
  if (type === 'damage') entry.classList.add('log-damage');
  entry.textContent = `> ${msg}`;
  box.appendChild(entry);
  box.scrollTop = box.scrollHeight;
}

function log(msg, type = '') {
  if (gameState.logEnabled === false) return;
  appendLogToBox(document.getElementById('log-box-3d'), msg, type);
  appendLogToBox(document.getElementById('log-box-2d'), msg, type);
}

function renderUI() {
  const phaseMap = {
    'LEADER_SELECT': '初期リーダー選択',
    'MULLIGAN': '初期マリガン', 'ACTION_PHASE': 'アクションフェイズ',
    'BATTLE_SET': gameState.isComboStep ? `連撃ステップ (残${gameState.comboRemaining}回 / スキップ可)` : '対抗フェイズ',
    'BATTLE_RESOLVE': '対抗判定・解決', 'END_PHASE': 'ターン終了'
  };

  const turnText = gameState.isPlayerTurn ? '【あなたのターン】' : '【CPUのターン】';
  setTextIfExists('phase-display', `${turnText} ${phaseMap[gameState.phase] || gameState.phase}`);

  setTextIfExists('player-name-label-3d', `あなた (男漂預組) ${gameState.isPlayerTurn ? '★TP' : ''}`);
  setTextIfExists('cpu-name-label-3d', `CPU (ライバル) ${!gameState.isPlayerTurn ? '★TP' : ''}`);

  const pPanel = document.getElementById('player-panel');
  const cPanel = document.getElementById('cpu-panel');
  if (pPanel) pPanel.classList.toggle('active', gameState.isPlayerTurn);
  if (cPanel) cPanel.classList.toggle('active', !gameState.isPlayerTurn);

  updateZoneCountsUI();

  const isUserTurnAction = gameState.isPlayerTurn && gameState.phase === 'ACTION_PHASE' && !gameState.isBusy;
  document.getElementById('charge-btn').disabled = !isUserTurnAction || gameState.actionPhaseUsed.charge;
  document.getElementById('switch-btn').disabled = !isUserTurnAction || gameState.actionPhaseUsed.switch;
  document.getElementById('lvlup-btn').disabled = !isUserTurnAction || gameState.actionPhaseUsed.lvlup;

  setMainActionDisabled(gameState.isBusy || (gameState.phase === 'ACTION_PHASE' && !gameState.isPlayerTurn));

  let statusText = "対抗フェイズ準備";
  if (gameState.phase === 'ACTION_PHASE') {
    statusText = gameState.isPlayerTurn
      ? (gameState.switchMode ? "盤面のキャラ2体を選択して交代" : (gameState.chargeMode ? "手札からチャージするカードを選択" : "アクションフェイズ行動選択"))
      : "CPUアクションフェイズ進行中";
  } else if (gameState.phase === 'BATTLE_SET') {
    if (gameState.isComboStep) {
      statusText = gameState.selectedActionCardIndex !== null
        ? `連撃(残${gameState.comboRemaining}回)：追撃カード選択中`
        : `連撃(残${gameState.comboRemaining}回)：伏せるかスキップして確定`;
    } else {
      statusText = "対抗：手札から伏せるカードを選択";
    }
  } else if (gameState.phase === 'BATTLE_RESOLVE') {
    statusText = "対抗判定解決中...";
  } else if (gameState.phase === 'END_PHASE') {
    statusText = "ターン終了待機";
  }
  setArenaStatusLabel(statusText);

  renderHand();

  if (gameState.viewMode === '2d' && typeof sync2DScene === 'function') {
    sync2DScene();
  } else if (typeof sync3DScene === 'function') {
    sync3DScene();
  }
  if (typeof updateLiveAdvisorUI === 'function') {
    updateLiveAdvisorUI();
  }
  ensureMobileResponsiveCSS();
  ensureLogToggleButton();
  applyLogVisibility();
}

function renderHand() {
  const container = document.getElementById('player-hand');
  container.innerHTML = '';

  gameState.player.hand.forEach((card, index) => {
    const cardDiv = document.createElement('div');
    cardDiv.className = 'card';
    cardDiv.setAttribute('data-color', card.color);

    if (index === gameState.selectedActionCardIndex) {
      cardDiv.style.transform = 'translateY(-12px)';
      cardDiv.style.outline = '2px solid var(--accent-gold)';
    }

    const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join('') : '';

    cardDiv.innerHTML = `
      <div class="card-header">
        <span>[${card.color}]</span>
        <span>コスト:${card.cost}</span>
      </div>
      <div class="card-title">${card.name}</div>
      <div class="card-tags">${tagStr}</div>
      <div class="card-stats">
        <span>速:${card.speed}</span>
        <span>威:${card.damage}</span>
      </div>
      <div class="card-skill">${card.skill}</div>
    `;

    attachSkillScrollGuard(cardDiv);
    cardDiv.onclick = () => handleHandCardClick(index);
    container.appendChild(cardDiv);
  });
}

function openDeckInfoModal(targetPlayer) {
  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const p = gameState[targetPlayer];
  const targetName = targetPlayer === 'player' ? 'あなた' : 'CPU';
  const arenaCount = p.actionCardPlayed ? 1 : 0;
  const total = p.deck.length + p.hand.length + p.trash.length + p.concertoCards.length + arenaCount;

  content.innerHTML = `
    <div class="modal-title">${targetName} のアクションカード分布状況</div>
    <div class="stacked-card-info" style="font-size:0.88rem; line-height:1.8;">
      <div>・山札の残り枚数：<strong>${p.deck.length}枚</strong></div>
      <div>・手札の枚数：<strong>${p.hand.length}枚</strong></div>
      <div>・トラッシュの枚数：<strong>${p.trash.length}枚</strong></div>
      <div>・協奏エリアの枚数：<strong>${p.concertoCards.length}枚</strong></div>
      <div>・場（アリーナ）に出ている枚数：<strong>${arenaCount}枚</strong></div>
      <hr style="border-color:var(--border-color); margin:6px 0;">
      <div style="color:var(--accent-gold);">合計カード枚数：<strong>${total}枚 / 40枚</strong></div>
    </div>
    <p style="font-size:0.75rem; color:var(--text-sub); margin-bottom:12px;">※山札が0枚になると、トラッシュのカードが自動でシャッフルされ山札に戻ります。</p>
    <button class="btn" onclick="document.getElementById('modal-overlay').style.display='none'">閉じる</button>
  `;
  modal.style.display = 'flex';
}

function openArenaCardModal(ownerKey) {
  const ownerObj = gameState[ownerKey];
  const card = ownerObj.actionCardPlayed;
  if (!card) return;

  if (ownerKey === 'cpu' && ownerObj.isFacedDown) {
    log("CPUの伏せカードはまだオープンされていないため確認できません。");
    return;
  }

  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const ownerName = ownerKey === 'player' ? 'あなた' : 'CPU';
  const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join(' ') : 'なし';

  content.innerHTML = `
    <div class="modal-title">${ownerName} のアクションカード詳細</div>
    <div style="display:flex; justify-content:center; margin: 16px 0;">
      <div class="card" data-color="${card.color}" style="width:230px; height:305px; padding:14px; font-size:0.9rem; cursor:default; transform:none;">
        <div class="card-header" style="font-size:1rem;">
          <span>[${card.color}]</span>
          <span>コスト: ${card.cost}</span>
        </div>
        <div class="card-title" style="font-size:1.1rem; margin-top:6px;">${card.name}</div>
        <div style="font-size:0.7rem; color:#cbd5e1; margin-top:2px;">コード: ${card.code}</div>
        <div class="card-tags" style="font-size:0.72rem; white-space:normal; margin-top:6px;">${tagStr}</div>
        <div class="card-stats" style="font-size:0.95rem; padding:6px 10px; margin-top:8px;">
          <span>速度: ${card.speed}</span>
          <span>威力: ${card.damage}</span>
        </div>
        <div class="card-skill" style="font-size:0.82rem; line-height:1.4; margin-top:8px; background:rgba(0,0,0,0.35); padding:8px; border-radius:4px; flex-grow:1;">
          ${card.skill}
        </div>
      </div>
    </div>
    <button class="btn" onclick="document.getElementById('modal-overlay').style.display='none'">閉じる</button>
  `;
  content.querySelectorAll('.card').forEach(attachSkillScrollGuard);
  modal.style.display = 'flex';
}

function openConcertoModal(targetPlayer) {
  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const concerto = targetPlayer === 'player' ? gameState.player.concertoCards : gameState.cpu.concertoCards;
  const targetName = targetPlayer === 'player' ? 'あなた' : 'CPU';

  let cardsHTML = '';
  if (concerto.length === 0) {
    cardsHTML = '<p style="color:var(--text-sub);">協奏エリアにカードはありません。</p>';
  } else {
    concerto.slice().reverse().forEach((card, idx) => {
      const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join('') : '';
      const topBadge = idx === 0
        ? '<div style="font-size:0.55rem; background:var(--accent-cyan); color:#000; font-weight:bold; text-align:center; border-radius:3px; margin-bottom:2px;">▲ 最上段 (次回消費)</div>'
        : '';
      cardsHTML += `
        <div class="card" data-color="${card.color}" style="width:122px; height:158px;">
          ${topBadge}
          <div class="card-header"><span>[${card.color}]</span><span>コスト:${card.cost}</span></div>
          <div class="card-title">${card.name}</div>
          <div class="card-tags">${tagStr}</div>
          <div class="card-stats"><span>速:${card.speed}</span><span>威:${card.damage}</span></div>
          <div class="card-skill">${card.skill}</div>
        </div>
      `;
    });
  }

  content.innerHTML = `
    <div class="modal-title">${targetName} の協奏エリア一覧 (${concerto.length}枚)</div>
    <p style="font-size:0.78rem; color:var(--text-sub);">※コスト支払い時は上から順にトラッシュへ送られます</p>
    <div class="modal-cards">${cardsHTML}</div>
    <button class="btn" onclick="document.getElementById('modal-overlay').style.display='none'">閉じる</button>
  `;
  content.querySelectorAll('.card').forEach(attachSkillScrollGuard);
  modal.style.display = 'flex';
}

function openTrashModal(targetPlayer) {
  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const trash = targetPlayer === 'player' ? gameState.player.trash : gameState.cpu.trash;
  const targetName = targetPlayer === 'player' ? 'あなた' : 'CPU';

  let cardsHTML = '';
  if (trash.length === 0) {
    cardsHTML = '<p style="color:var(--text-sub);">トラッシュにカードはありません。</p>';
  } else {
    trash.slice().reverse().forEach(card => {
      const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join('') : '';
      cardsHTML += `
        <div class="card" data-color="${card.color}" style="width:122px; height:152px;">
          <div class="card-header"><span>[${card.color}]</span><span>コスト:${card.cost}</span></div>
          <div class="card-title">${card.name}</div>
          <div class="card-tags">${tagStr}</div>
          <div class="card-stats"><span>速:${card.speed}</span><span>威:${card.damage}</span></div>
          <div class="card-skill">${card.skill}</div>
        </div>
      `;
    });
  }

  content.innerHTML = `
    <div class="modal-title">${targetName} のトラッシュ一覧 (${trash.length}枚)</div>
    <div class="modal-cards">${cardsHTML}</div>
    <button class="btn" onclick="document.getElementById('modal-overlay').style.display='none'">閉じる</button>
  `;
  content.querySelectorAll('.card').forEach(attachSkillScrollGuard);
  modal.style.display = 'flex';
}

function openCharDeckModal(targetPlayer) {
  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const deck = targetPlayer === 'player' ? gameState.player.charDeck : gameState.cpu.charDeck;
  const targetName = targetPlayer === 'player' ? 'あなた' : 'CPU';

  let cardsHTML = '';
  if (deck.length === 0) {
    cardsHTML = '<p style="color:var(--text-sub);">キャラデッキは空です。</p>';
  } else {
    deck.forEach(c => {
      const v = getEffectiveVariant(c);
      cardsHTML += `
        <div class="card char-card" style="width:122px; height:150px;">
          <div class="card-header"><span>Lv.${c.level}(${v})</span><span>${c.name}</span></div>
          <div style="font-size:0.55rem; color:var(--accent-gold); text-align:left;">${c.code}</div>
          <div class="card-skill" style="font-size:0.6rem; color:#f1f5f9; text-align:left; margin-top:2px;"><b>[効果]</b> ${c.leaderSkill}</div>
        </div>
      `;
    });
  }

  content.innerHTML = `
    <div class="modal-title">${targetName} のキャラデッキ一覧 (${deck.length}枚)</div>
    <div class="modal-cards">${cardsHTML}</div>
    <button class="btn" onclick="document.getElementById('modal-overlay').style.display='none'">閉じる</button>
  `;
  content.querySelectorAll('.card').forEach(attachSkillScrollGuard);
  modal.style.display = 'flex';
}

function openStackedCharModal(charStack, isLeader) {
  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');

  let listHTML = '';
  charStack.forEach((c, idx) => {
    const v = getEffectiveVariant(c);
    const normName = normalizeCharDisplayName(c.name);
    const isNonLeaderEnter = (typeof isNonLeaderEnterCard === 'function' && isNonLeaderEnterCard(c)) ||
      (normName === '散華' && c.level === 1 && v === 'A') ||
      (isRoverMale(normName) && c.level === 1 && v === 'B');
    const statusLabel = isLeader
      ? (idx === charStack.length - 1 ? '★リーダー最表層 (リーダー効果有効)' : '（下敷き）')
      : (isNonLeaderEnter ? '（後衛枠：登場/LVUP時効果は発動可・LSは不発）' : '（後衛枠：リーダー効果は不発）');
    listHTML += `
      <div class="stacked-card-info">
        <div style="display:flex; justify-content:space-between; font-weight:bold; color:var(--accent-gold);">
          <span>${c.name} Lv.${c.level} [カード${v} / ${c.code}]</span>
          <span>${statusLabel}</span>
        </div>
        <div style="font-size:0.75rem; margin-top:4px;"><strong>効果:</strong> ${c.leaderSkill}</div>
        <div style="font-size:0.75rem; color:#cbd5e1;"><strong>固有スキル:</strong> ${c.skill}</div>
      </div>
    `;
  });

  content.innerHTML = `
    <div class="modal-title">${isLeader ? 'リーダー' : 'キャラ'}重なり効果一覧 (全${charStack.length}枚)</div>
    <div style="margin: 15px 0;">${listHTML}</div>
    <button class="btn" onclick="document.getElementById('modal-overlay').style.display='none'">閉じる</button>
  `;
  modal.style.display = 'flex';
}

function showMulliganModal() {
  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const firstStr = gameState.firstPlayer === 'player' ? '【あなた (先攻)】' : '【CPU (先攻)】';

  content.innerHTML = `
    <div class="modal-title">初期マリガン ${firstStr}</div>
    <p style="font-size:0.85rem; color:var(--text-sub);">山札に戻して引き直すカードを選択してください（クリックで選択・解除）。</p>
    <div class="modal-cards" id="mulligan-cards"></div>
    <button class="btn btn-gold" id="mulligan-confirm-btn" onclick="confirmMulligan()">決定してバトル開始</button>
  `;

  const cardsContainer = document.getElementById('mulligan-cards');
  gameState.player.hand.forEach((card, idx) => {
    const cardDiv = document.createElement('div');
    cardDiv.className = 'card';
    cardDiv.setAttribute('data-color', card.color);
    cardDiv.dataset.selected = "false";

    const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join('') : '';

    cardDiv.innerHTML = `
      <div class="card-header">
        <span>[${card.color}]</span>
        <span>コスト:${card.cost}</span>
      </div>
      <div class="card-title">${card.name}</div>
      <div class="card-tags">${tagStr}</div>
      <div class="card-stats">
        <span>速:${card.speed}</span>
        <span>威:${card.damage}</span>
      </div>
      <div class="card-skill">${card.skill}</div>
    `;

    attachSkillScrollGuard(cardDiv);
    cardDiv.onclick = () => {
      const isSel = cardDiv.dataset.selected === "true";
      cardDiv.dataset.selected = !isSel;
      cardDiv.style.outline = !isSel ? '3px solid var(--red-color)' : 'none';
      cardDiv.style.transform = !isSel ? 'translateY(-6px)' : 'none';
    };
    cardsContainer.appendChild(cardDiv);
  });

  modal.style.display = 'flex';
}

function confirmMulligan() {
  if (gameState.phase !== 'MULLIGAN' || gameState.isBusy) return;
  gameState.isBusy = true;

  const cardsContainer = document.getElementById('mulligan-cards');
  const children = cardsContainer.children;
  let keepHand = [];
  let returnedCards = [];

  for (let i = 0; i < children.length; i++) {
    if (children[i].dataset.selected === "true") {
      returnedCards.push(gameState.player.hand[i]);
    } else {
      keepHand.push(gameState.player.hand[i]);
    }
  }

  gameState.player.hand = keepHand;

  if (returnedCards.length > 0) {
    gameState.player.deck.push(...returnedCards);
    gameState.player.deck.sort(() => Math.random() - 0.5);

    for (let i = 0; i < returnedCards.length; i++) {
      drawCard('player');
    }
    log(`マリガンで ${returnedCards.length} 枚のカードを入れ替えました。`);
    if (typeof recordMatchEvent === 'function') {
      recordMatchEvent({ text: `マリガンで ${returnedCards.length} 枚入れ替え` });
    }
  } else {
    log("マリガンなしで手札をキープしました。");
  }

  document.getElementById('modal-overlay').style.display = 'none';
  log("1ターン目を開始します。");
  startTurn();
}

function startTurn() {
  const prevRestrictions = gameState.turnRestrictions || {
    player: { noLeaderSwitch: false, noCombo: false, blockEnemyComboNextTurn: false },
    cpu: { noLeaderSwitch: false, noCombo: false, blockEnemyComboNextTurn: false }
  };
  gameState.turnRestrictions = {
    player: {
      noLeaderSwitch: false,
      noCombo: Boolean(prevRestrictions.cpu?.blockEnemyComboNextTurn),
      blockEnemyComboNextTurn: false
    },
    cpu: {
      noLeaderSwitch: false,
      noCombo: Boolean(prevRestrictions.player?.blockEnemyComboNextTurn),
      blockEnemyComboNextTurn: false
    }
  };
  gameState.comboArenaCards = { player: [], cpu: [] };
  gameState.phase = 'ACTION_PHASE';
  gameState.isComboStep = false;
  gameState.comboAttacker = null;
  gameState.comboRemaining = 0;
  gameState.leaderSwitchMode = false;
  gameState.leaderSwitchTargetPlayer = null;
  gameState.actionPhaseUsed = { charge: false, switch: false, lvlup: false };
  gameState.selectedActionCardIndex = null;
  gameState.player.actionCardPlayed = null;
  gameState.cpu.actionCardPlayed = null;
  gameState.player.isFacedDown = false;
  gameState.cpu.isFacedDown = false;

  showTurnBanner(gameState.isPlayerTurn, gameState.turn);

  const tpText = gameState.isPlayerTurn ? 'あなた' : 'CPU';
  log(`--- ターン ${gameState.turn} (${tpText}のターン / アクションフェイズ) ---`, 'highlight');
  if (typeof recordTurnSnapshot === 'function') {
    recordTurnSnapshot(`${tpText}のターン開始`);
  }

  const isFirstTurnOfGame = (gameState.turn === 1);
  const isFirstPlayerTurn = (isFirstTurnOfGame && gameState.isPlayerTurn === (gameState.firstPlayer === 'player'));

  if (gameState.isPlayerTurn) {
    const drawAmount = isFirstPlayerTurn ? 1 : 2;
    for (let i = 0; i < drawAmount; i++) {
      drawCard('player');
    }
    log(`ターンプレイヤー (あなた) が山札から ${drawAmount} 枚ドローしました。`);
    gameState.isBusy = false;
    setMainActionLabel("対抗フェイズへ");
    renderUI();
  } else {
    const drawAmount = isFirstPlayerTurn ? 1 : 2;
    for (let i = 0; i < drawAmount; i++) {
      drawCard('cpu');
    }
    log(`ターンプレイヤー (CPU) が山札から ${drawAmount} 枚ドローしました。`);
    gameState.isBusy = true;
    setMainActionLabel("CPU思考中...");
    renderUI();

    setTimeout(() => {
      runCpuActionPhase();
    }, 1000);
  }
}

function runCpuActionPhase() {
  if (gameState.cpu.hand.length >= 4 && gameState.cpu.concertoCards.length < 2) {
    const charged = gameState.cpu.hand.pop();
    if (typeof ZONE_COORDS !== 'undefined') {
      animateCardMove(charged, ZONE_COORDS.cpuHand, ZONE_COORDS.cpuConcerto, { faceDown: true, arcHeight: 2.0, duration: 420 });
    }
    gameState.cpu.concertoCards.push(charged);
    log("CPUが手札1枚を協奏エリアにチャージしました。(協奏+1)");
  }

  let leader = gameState.cpu.chars.leader[gameState.cpu.chars.leader.length - 1];
  let upg = gameState.cpu.charDeck.find(c => normalizeCharDisplayName(c.name) === normalizeCharDisplayName(leader.name) && c.level === leader.level + 1)
    || gameState.cpu.charDeck.find(c => normalizeCharDisplayName(c.name) === normalizeCharDisplayName(leader.name) && c.level === leader.level && c.id !== leader.id);
  if (upg && gameState.cpu.hand.length >= upg.level) {
    for (let i = 0; i < upg.level; i++) {
      const discarded = gameState.cpu.hand.pop();
      if (typeof ZONE_COORDS !== 'undefined') {
        animateCardMove(discarded, ZONE_COORDS.cpuHand, ZONE_COORDS.cpuTrash, { faceDown: false, arcHeight: 1.8, duration: 380 });
      }
      gameState.cpu.trash.push(discarded);
    }
    const idx = gameState.cpu.charDeck.indexOf(upg);
    gameState.cpu.chars.leader.push(upg);
    gameState.cpu.charDeck.splice(idx, 1);
    log(`CPUの ${formatCharLabel(upg)} にレベルアップ！`);
    applyOnEnterOrLevelUpLeaderEffect('cpu', upg, 'leader');
  }

  log("CPUがアクションフェイズを終了し、対抗フェイズへ移行します。");
  gameState.phase = 'BATTLE_SET';
  gameState.isBusy = false;
  setMainActionLabel("カードを伏せて対抗");
  renderUI();
}

function toggleChargeMode() {
  if (gameState.isBusy || !gameState.isPlayerTurn || gameState.phase !== 'ACTION_PHASE') return;
  gameState.chargeMode = !gameState.chargeMode;
  gameState.switchMode = false;
  renderUI();
}

function toggleSwitchMode() {
  if (gameState.isBusy || !gameState.isPlayerTurn || gameState.phase !== 'ACTION_PHASE') return;
  gameState.switchMode = !gameState.switchMode;
  gameState.chargeMode = false;
  gameState.selectedCharSlot = null;
  if (gameState.switchMode) {
    log("フィールド上のキャラカードを2枚クリックして入れ替えてください。", 'highlight');
  }
  renderUI();
}

function handleHandCardClick(index) {
  if (gameState.isBusy) return;

  if (gameState.phase === 'ACTION_PHASE' && gameState.isPlayerTurn) {
    if (gameState.chargeMode) {
      const chargedCard = gameState.player.hand.splice(index, 1)[0];
      if (typeof ZONE_COORDS !== 'undefined') {
        animateCardMove(chargedCard, ZONE_COORDS.playerHand, ZONE_COORDS.playerConcerto, { faceDown: true, arcHeight: 2.2, duration: 420 });
      }
      gameState.player.concertoCards.push(chargedCard);
      gameState.actionPhaseUsed.charge = true;
      gameState.chargeMode = false;
      log(`「${chargedCard.name}」を協奏エリアにチャージしました。(協奏+1)`, 'highlight');
      if (typeof recordMatchEvent === 'function') {
        recordMatchEvent({ text: `「${chargedCard.name}」を協奏チャージ` });
      }
      renderUI();
      return;
    }
  }

  if (gameState.phase === 'BATTLE_SET') {
    if (gameState.isComboStep && gameState.comboAttacker === 'cpu') {
      log("CPUの連撃中のため、カードを出せません。");
      return;
    }
    const card = gameState.player.hand[index];
    if (card.cost > gameState.player.concertoCards.length) {
      showCenterToast("コストが足りません");
      log(`協奏コスト不足 (必要:${card.cost}, 所持:${gameState.player.concertoCards.length})`);
      return;
    }
    gameState.selectedActionCardIndex = (gameState.selectedActionCardIndex === index) ? null : index;
    if (gameState.isComboStep && gameState.comboAttacker === 'player') {
      setMainActionLabel(gameState.selectedActionCardIndex !== null ? "追撃カードを伏せる" : "連撃をスキップ");
    }
    renderUI();
  }
}

function handleCharClickForSwitch(slotKey) {
  if (gameState.isBusy || !gameState.switchMode || !gameState.isPlayerTurn) return;

  if (!gameState.selectedCharSlot) {
    gameState.selectedCharSlot = slotKey;
    renderUI();
  } else if (gameState.selectedCharSlot !== slotKey) {
    const temp = gameState.player.chars[gameState.selectedCharSlot];
    gameState.player.chars[gameState.selectedCharSlot] = gameState.player.chars[slotKey];
    gameState.player.chars[slotKey] = temp;

    gameState.actionPhaseUsed.switch = true;
    gameState.switchMode = false;
    gameState.selectedCharSlot = null;
    const newLeader = getActiveLeader('player');
    log(`キャラ配置を変更しました。現在のリーダーは「${formatCharLabel(newLeader)}」です。`, 'highlight');
    if (typeof recordMatchEvent === 'function') {
      recordMatchEvent({ text: `キャラ位置を入れ替え（リーダー: ${formatCharLabel(newLeader)}）` });
    }
    renderUI();
  }
}

let currentLevelUpData = { slotKey: null, upgChar: null, selectedIndices: [] };

function openLevelUpModal() {
  if (gameState.isBusy || gameState.actionPhaseUsed.lvlup || !gameState.isPlayerTurn || gameState.phase !== 'ACTION_PHASE') return;

  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');

  let optionsHTML = '';
  ['leader', 'back1', 'back2'].forEach(slot => {
    const current = gameState.player.chars[slot][gameState.player.chars[slot].length - 1];
    const upgrades = gameState.player.charDeck.filter(c =>
      normalizeCharDisplayName(c.name) === normalizeCharDisplayName(current.name) &&
      (c.level === current.level || c.level === current.level + 1) &&
      c.id !== current.id
    );
    upgrades.forEach(upg => {
      const v = getEffectiveVariant(upg);
      const worksOffLeader = (typeof isNonLeaderEnterCard === 'function' && isNonLeaderEnterCard(upg));
      const slotNote = slot === 'leader'
        ? '（リーダー枠）'
        : (worksOffLeader ? '（後衛枠：登場/LVUP時効果は発動可）' : '（後衛枠：リーダー効果は不発）');
      optionsHTML += `
        <button class="btn" style="margin:6px; padding:10px 14px; text-align:left; width:100%; max-width:560px; line-height:1.45;" onclick="openLevelUpDiscardModal('${slot}', '${upg.id}')">
          <div style="display:flex; justify-content:space-between; align-items:center; color:var(--accent-gold); font-size:0.84rem;">
            <span><strong>${current.name}</strong> (Lv.${current.level} ➔ Lv.${upg.level}${upg.level === current.level ? ' 同一Lv重ね' : ''} [カード${v}]) ${slotNote}</span>
            <span>手札消費: ${upg.level}枚</span>
          </div>
          <div style="font-size:0.74rem; color:#f8fafc; margin-top:4px;">効果：${upg.leaderSkill}</div>
          <div style="font-size:0.74rem; color:#bae6fd; margin-top:2px;">スキル：${upg.skill}</div>
        </button>
      `;
    });
  });

  if (!optionsHTML) optionsHTML = '<p style="color: var(--text-sub);">レベルアップ可能なキャラがありません。</p>';

  content.innerHTML = `
    <div class="modal-title">キャラのレベルアップ</div>
    <div style="margin: 15px 0; display:flex; flex-direction:column; align-items:center;">${optionsHTML}</div>
    <button class="btn" onclick="document.getElementById('modal-overlay').style.display='none'">閉じる</button>
  `;

  modal.style.display = 'flex';
}

function openLevelUpDiscardModal(slotKey, upgCharId) {
  const upgCharIndex = gameState.player.charDeck.findIndex(c => c.id === upgCharId);
  const upgChar = gameState.player.charDeck[upgCharIndex];

  if (gameState.player.hand.length < upgChar.level) {
    alert(`手札が不足しています (必要: ${upgChar.level}枚)`);
    return;
  }

  currentLevelUpData = { slotKey, upgChar, upgCharIndex, selectedIndices: [] };

  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const v = getEffectiveVariant(upgChar);

  content.innerHTML = `
    <div class="modal-title">${upgChar.name} Lv.${upgChar.level}(${v}) へレベルアップ</div>
    <p style="font-size:0.85rem; color:var(--text-sub);">コストとして捨てる手札を <strong style="color:var(--accent-gold);">${upgChar.level}枚</strong> 選択してください。</p>
    <div class="modal-cards" id="lvlup-discard-cards"></div>
    <div style="margin-top:10px;">
      <button class="btn btn-gold" id="lvlup-confirm-btn" onclick="confirmLevelUpWithDiscard()" disabled>レベルアップを実行</button>
      <button class="btn" onclick="openLevelUpModal()">戻る</button>
    </div>
  `;

  const container = document.getElementById('lvlup-discard-cards');
  gameState.player.hand.forEach((card, idx) => {
    const cardDiv = document.createElement('div');
    cardDiv.className = 'card';
    cardDiv.setAttribute('data-color', card.color);
    cardDiv.dataset.index = idx;
    cardDiv.dataset.selected = "false";

    const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join('') : '';

    cardDiv.innerHTML = `
      <div class="card-header"><span>[${card.color}]</span><span>コスト:${card.cost}</span></div>
      <div class="card-title">${card.name}</div>
      <div class="card-tags">${tagStr}</div>
      <div class="card-stats"><span>速:${card.speed}</span><span>威:${card.damage}</span></div>
      <div class="card-skill">${card.skill}</div>
    `;

    attachSkillScrollGuard(cardDiv);
    cardDiv.onclick = () => {
      const isSel = cardDiv.dataset.selected === "true";
      if (!isSel) {
        if (currentLevelUpData.selectedIndices.length >= upgChar.level) return;
        cardDiv.dataset.selected = "true";
        cardDiv.style.outline = '3px solid var(--accent-gold)';
        currentLevelUpData.selectedIndices.push(idx);
      } else {
        cardDiv.dataset.selected = "false";
        cardDiv.style.outline = 'none';
        currentLevelUpData.selectedIndices = currentLevelUpData.selectedIndices.filter(i => i !== idx);
      }

      document.getElementById('lvlup-confirm-btn').disabled = (currentLevelUpData.selectedIndices.length !== upgChar.level);
    };

    container.appendChild(cardDiv);
  });

  modal.style.display = 'flex';
}

function applyOnEnterOrLevelUpLeaderEffect(playerKey, charObj, placedSlotKey = 'leader') {
  if (!charObj) return;

  const p = gameState[playerKey];
  const stack = p?.chars?.[placedSlotKey];
  const activeCardsInStack = Array.isArray(stack) && stack.length > 0 ? stack : [charObj];
  const slotLabel = placedSlotKey === 'leader' ? 'リーダー' : '後衛';
  const placedNormName = normalizeCharDisplayName(charObj.name);

  const queue = [];

  // 1. 登場時（キャラデッキから乗っけたカード自身）
  const newNormName = placedNormName;
  const newVariant = getEffectiveVariant(charObj);
  if (newNormName === '散華' && charObj.level === 1 && newVariant === 'A' && p.trash.length > 0) {
    queue.push({ type: 'sanhua_1a', card: charObj, triggerReason: '登場時' });
  }
  if (isRoverMale(newNormName) && charObj.level === 1 && newVariant === 'B') {
    queue.push({ type: 'rover_1b', card: charObj, triggerReason: '登場時' });
  }

  // 2. レベルアップ時（すでに重なっていた下敷きカードに、同キャラが乗ってレベルアップした時のみ）
  const underCards = activeCardsInStack.slice(0, -1);
  const seenUnder = new Set();
  underCards.forEach(uCard => {
    if (!uCard) return;
    if (normalizeCharDisplayName(uCard.name) !== placedNormName) return;
    const key = uCard.id || `${normalizeCharDisplayName(uCard.name)}_${uCard.level}_${getEffectiveVariant(uCard)}`;
    if (seenUnder.has(key)) return;
    seenUnder.add(key);

    const uNormName = normalizeCharDisplayName(uCard.name);
    const uVariant = getEffectiveVariant(uCard);
    if (uNormName === '散華' && uCard.level === 1 && uVariant === 'A' && p.trash.length > 0) {
      queue.push({ type: 'sanhua_1a', card: uCard, triggerReason: 'レベルアップ時' });
    }
    if (isRoverMale(uNormName) && uCard.level === 1 && uVariant === 'B') {
      queue.push({ type: 'rover_1b', card: uCard, triggerReason: 'レベルアップ時' });
    }
  });

  if (queue.length === 0) return;

  const runQueue = (idx) => {
    if (idx >= queue.length) return;
    const item = queue[idx];
    const normName = normalizeCharDisplayName(item.card.name);
    const variant = getEffectiveVariant(item.card);

    if (item.type === 'sanhua_1a') {
      if (playerKey === 'player') {
        const modal = document.getElementById('modal-overlay');
        const content = document.getElementById('modal-content');
        const cardsHTML = p.trash.slice().reverse().map((card, rIdx) => {
          const realIdx = p.trash.length - 1 - rIdx;
          return `
            <div class="card" data-color="${card.color}" style="width:122px; height:148px;" onclick="selectTrashToConcerto(${realIdx})">
              <div class="card-header"><span>[${card.color}]</span><span>コス:${card.cost}</span></div>
              <div class="card-title">${card.name}</div>
              <div class="card-stats"><span>速:${card.speed}</span><span>威:${card.damage}</span></div>
              <div class="card-skill">${card.skill}</div>
            </div>
          `;
        }).join('');

        window.__onTrashToConcertoDone = () => runQueue(idx + 1);
        content.innerHTML = `
          <div class="modal-title">${normName} Lv.${item.card.level}(${variant})（${slotLabel} / ${item.triggerReason}）：トラッシュから1枚を協奏エリアに置く</div>
          <p style="font-size:0.82rem; color:var(--text-sub);">協奏エリアに置くカードをクリックしてください（またはスキップ）。</p>
          <div class="modal-cards">${cardsHTML}</div>
          <button class="btn" onclick="skipTrashToConcerto()">置かない（スキップ）</button>
        `;
        content.querySelectorAll('.card').forEach(attachSkillScrollGuard);
        modal.style.display = 'flex';
      } else {
        const picked = p.trash.pop();
        if (picked) {
          p.concertoCards.push(picked);
          log(`【${normName} Lv.${item.card.level}(${variant}) / ${slotLabel}・${item.triggerReason}】 CPUがトラッシュから「${picked.name}」を協奏エリアに置きました。`);
          updateZoneCountsUI();
        }
        runQueue(idx + 1);
      }
      return;
    }

    if (item.type === 'rover_1b') {
      const topCard = popFromDeck(playerKey, null);
      if (topCard) {
        log(`【${normName} Lv.${item.card.level}(${variant}) / ${slotLabel}・${item.triggerReason}】 デッキの上から1枚（「${topCard.name}」）を公開し、手札に加えます！`, 'highlight');
        showRevealedCardsToHand(playerKey, [topCard], 2000, () => {
          runQueue(idx + 1);
        }, `【${normName} Lv.${item.card.level}(${variant})・${item.triggerReason}】1枚公開して手札に加えます`);
        return;
      }
      runQueue(idx + 1);
    }
  };

  runQueue(0);
}

function skipTrashToConcerto() {
  document.getElementById('modal-overlay').style.display = 'none';
  renderUI();
  const cb = window.__onTrashToConcertoDone;
  window.__onTrashToConcertoDone = null;
  if (typeof cb === 'function') cb();
}

function selectTrashToConcerto(trashIdx) {
  const p = gameState.player;
  if (trashIdx < 0 || trashIdx >= p.trash.length) return;
  const [picked] = p.trash.splice(trashIdx, 1);
  if (picked) {
    p.concertoCards.push(picked);
    log(`【散華 Lv.1(A)】 トラッシュから「${picked.name}」を協奏エリアに置きました！`, 'highlight');
    updateZoneCountsUI();
  }
  document.getElementById('modal-overlay').style.display = 'none';
  renderUI();
  const cb = window.__onTrashToConcertoDone;
  window.__onTrashToConcertoDone = null;
  if (typeof cb === 'function') cb();
}

function confirmLevelUpWithDiscard() {
  if (gameState.isBusy || gameState.actionPhaseUsed.lvlup) return;
  const { slotKey, upgChar, upgCharIndex, selectedIndices } = currentLevelUpData;

  selectedIndices.sort((a, b) => b - a);
  selectedIndices.forEach(idx => {
    const discarded = gameState.player.hand.splice(idx, 1)[0];
    if (typeof ZONE_COORDS !== 'undefined') {
      animateCardMove(discarded, ZONE_COORDS.playerHand, ZONE_COORDS.playerTrash, { faceDown: false, arcHeight: 1.8, duration: 380 });
    }
    gameState.player.trash.push(discarded);
  });

  gameState.player.chars[slotKey].push(upgChar);
  gameState.player.charDeck.splice(upgCharIndex, 1);

  gameState.actionPhaseUsed.lvlup = true;
  document.getElementById('modal-overlay').style.display = 'none';
  const prevChar = gameState.player.chars[slotKey][gameState.player.chars[slotKey].length - 2];
  const isSameLv = prevChar && prevChar.level === upgChar.level;
  log(`手札${upgChar.level}枚を消費して、${formatCharLabel(upgChar)} [${upgChar.code}] へ${isSameLv ? '同一Lv重ね（レベルアップ）' : 'レベルアップ'}！`, 'highlight');
  if (typeof recordMatchEvent === 'function') {
    recordMatchEvent({ text: `${formatCharLabel(upgChar)} にレベルアップ` });
  }
  renderUI();
  applyOnEnterOrLevelUpLeaderEffect('player', upgChar, slotKey);
}

function discardHandToEightModal(onDone) {
  const p = gameState.player;
  const excess = p.hand.length - 8;
  if (excess <= 0) {
    if (typeof onDone === 'function') onDone();
    return;
  }

  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  if (!modal || !content) {
    while (p.hand.length > 8) {
      const discarded = p.hand.pop();
      if (typeof ZONE_COORDS !== 'undefined') {
        animateCardMove(discarded, ZONE_COORDS.playerHand, ZONE_COORDS.playerTrash, { faceDown: false, arcHeight: 1.8, duration: 380 });
      }
      p.trash.push(discarded);
    }
    updateZoneCountsUI();
    if (typeof onDone === 'function') onDone();
    return;
  }

  const selectedIndices = [];

  const renderDiscardPicker = () => {
    const cardsHTML = p.hand.map((card, idx) => {
      const isSel = selectedIndices.includes(idx);
      const order = selectedIndices.indexOf(idx);
      const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join('') : '';
      return `
        <div class="card" data-color="${card.color}" data-hand-idx="${idx}" style="width:126px; height:164px; ${isSel ? 'outline:3px solid var(--red-color); transform:translateY(-6px);' : ''}">
          <div style="font-size:0.56rem; background:${isSel ? 'var(--red-color)' : 'rgba(15,23,42,0.75)'}; color:#fff; font-weight:bold; text-align:center; border-radius:3px; margin-bottom:2px;">
            ${isSel ? `破棄選択 (${order + 1}/${excess})` : '保持'}
          </div>
          <div class="card-header"><span>[${card.color}]</span><span>コスト:${card.cost}</span></div>
          <div class="card-title">${card.name}</div>
          <div class="card-tags">${tagStr}</div>
          <div class="card-stats"><span>速:${card.speed}</span><span>威:${card.damage}</span></div>
          <div class="card-skill">${card.skill}</div>
        </div>
      `;
    }).join('');

    content.innerHTML = `
      <div class="modal-title">ターン終了時：手札上限調整（現在 ${p.hand.length}枚 → 8枚）</div>
      <p style="font-size:0.82rem; color:var(--text-sub);">トラッシュに捨てるカードを <strong>${excess}枚</strong> 選択してください（選択中: ${selectedIndices.length}/${excess}枚）。</p>
      <div class="modal-cards">${cardsHTML}</div>
      <div style="margin-top:12px;">
        <button class="btn btn-gold" id="end-discard-confirm-btn" ${selectedIndices.length === excess ? '' : 'disabled'}>選択した${excess}枚を捨てる</button>
      </div>
    `;

    content.querySelectorAll('.card').forEach(cardDiv => {
      attachSkillScrollGuard(cardDiv);
      cardDiv.onclick = () => {
        const idx = Number(cardDiv.dataset.handIdx);
        const pos = selectedIndices.indexOf(idx);
        if (pos !== -1) {
          selectedIndices.splice(pos, 1);
        } else {
          if (selectedIndices.length >= excess) return;
          selectedIndices.push(idx);
        }
        renderDiscardPicker();
      };
    });

    const confirmBtn = document.getElementById('end-discard-confirm-btn');
    if (confirmBtn) {
      confirmBtn.onclick = () => {
        if (selectedIndices.length !== excess) return;
        const sortedDesc = [...selectedIndices].sort((a, b) => b - a);
        const discardedNames = [];
        sortedDesc.forEach(idx => {
          const [discarded] = p.hand.splice(idx, 1);
          if (discarded) {
            if (typeof ZONE_COORDS !== 'undefined') {
              animateCardMove(discarded, ZONE_COORDS.playerHand, ZONE_COORDS.playerTrash, { faceDown: false, arcHeight: 1.8, duration: 380 });
            }
            p.trash.push(discarded);
            discardedNames.push(`「${discarded.name}」`);
          }
        });
        log(`ターン終了時の手札上限調整で ${discardedNames.join('、')} を捨てました（残り${p.hand.length}枚）。`, 'highlight');
        updateZoneCountsUI();
        renderHand();
        modal.style.display = 'none';
        if (typeof onDone === 'function') onDone();
      };
    }
  };

  renderDiscardPicker();
  modal.style.display = 'flex';
}

function advanceTurnAfterEndPhase() {
  while (gameState.cpu.hand.length > 8) {
    const discarded = gameState.cpu.hand.pop();
    if (typeof ZONE_COORDS !== 'undefined') {
      animateCardMove(discarded, ZONE_COORDS.cpuHand, ZONE_COORDS.cpuTrash, { faceDown: false, arcHeight: 1.8, duration: 380 });
    }
    gameState.cpu.trash.push(discarded);
  }

  gameState.turn++;
  gameState.isPlayerTurn = !gameState.isPlayerTurn;
  startTurn();
}

function runEndPhaseAndAdvanceTurn() {
  if (gameState.isBusy) return;
  gameState.isBusy = true;
  applyTurnEndLeaderSkills('player');
  applyTurnEndLeaderSkills('cpu');

  const finishEndPhase = () => advanceTurnAfterEndPhase();
  if (gameState.player.hand.length > 8) {
    discardHandToEightModal(finishEndPhase);
    return;
  }
  finishEndPhase();
}

function handleMainButtonClick() {
  if (gameState.isBusy) return;

  if (gameState.phase === 'ACTION_PHASE' && gameState.isPlayerTurn) {
    gameState.phase = 'BATTLE_SET';
    gameState.chargeMode = false;
    gameState.switchMode = false;
    setMainActionLabel("カードを伏せて対抗");
    log("--- 対抗フェイズ --- 手札から伏せるカードを選択してください。", 'highlight');
    renderUI();
  } else if (gameState.phase === 'BATTLE_SET') {
    executeBattleSequence();
  } else if (gameState.phase === 'END_PHASE') {
    runEndPhaseAndAdvanceTurn();
  }
}

function applyTurnEndLeaderSkills(playerType) {
  const stackCards = getLeaderEffectiveCards(playerType);
  if (stackCards.length === 0) return;

  stackCards.forEach((leader, idx) => {
    if (!leader) return;
    const normName = normalizeCharDisplayName(leader.name);
    const variant = getEffectiveVariant(leader);
    const posLabel = idx === stackCards.length - 1 ? 'リーダー' : 'リーダー下敷き';

    if (normName === '散華' && leader.level >= 2 && variant === 'B') {
      chargeTopDeckToConcerto(playerType);
      log(`【${posLabel}時・各ターン終了時:散華 Lv.2(B)】 デッキの上から1枚を協奏エリアに置きました。`, 'highlight');
    }

    if (isRoverMale(normName) && leader.level >= 2 && variant === 'B') {
      drawCard(playerType);
      log(`【${posLabel}時・各ターン終了時:${normName} Lv.2(B)】 カードを1枚引きました。`, 'highlight');
    }
  });
}

function cpuSelectActionCard(allowSkip = false) {
  if (allowSkip && gameState.cpu.hand.length <= 2) {
    gameState.cpu.actionCardPlayed = null;
    gameState.cpu.isFacedDown = false;
    return;
  }
  let playable = gameState.cpu.hand.filter(c => c.cost <= gameState.cpu.concertoCards.length);
  if (playable.length > 0) {
    playable.sort((a,b) => b.damage - a.damage);
    const chosen = playable[0];
    const idx = gameState.cpu.hand.indexOf(chosen);
    gameState.cpu.actionCardPlayed = gameState.cpu.hand.splice(idx, 1)[0];
    spendConcerto('cpu', chosen.cost);
    gameState.cpu.isFacedDown = true;
    if (typeof ZONE_COORDS !== 'undefined') {
      animateCardMove(gameState.cpu.actionCardPlayed, ZONE_COORDS.cpuHand, ZONE_COORDS.cpuArena, { faceDown: true, arcHeight: 1.6, duration: 400 });
    }
  } else {
    gameState.cpu.actionCardPlayed = null;
    gameState.cpu.isFacedDown = false;
  }
}

function offerLeaderSwitchChoice(pKey, onComplete, opts = {}) {
  if (gameState.turnRestrictions?.[pKey]?.noLeaderSwitch) {
    log(`【制限】 このターン中はリーダーを入れ替えることができません。`);
    if (typeof onComplete === 'function') onComplete(null);
    return;
  }

  const leader = getActiveLeader(pKey);
  if (!leader || !isCurrentLeaderChar(pKey, leader)) {
    if (typeof onComplete === 'function') onComplete(null);
    return;
  }

  const p = gameState[pKey];
  const requiredCharNorm = opts.requiredCharName ? normalizeCharDisplayName(opts.requiredCharName) : null;

  let candidateSlots = ['back1', 'back2'].filter(s => p.chars[s] && p.chars[s].length > 0);
  if (requiredCharNorm) {
    candidateSlots = candidateSlots.filter(s => {
      const topChar = p.chars[s][p.chars[s].length - 1];
      return normalizeCharDisplayName(topChar.name) === requiredCharNorm;
    });
  }

  if (candidateSlots.length === 0) {
    if (typeof onComplete === 'function') onComplete(null);
    return;
  }

  if (pKey === 'player') {
    const modal = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content');
    const btnsHTML = candidateSlots.map(slot => {
      const topChar = p.chars[slot][p.chars[slot].length - 1];
      return `
        <button class="btn btn-gold" style="margin:6px;" onclick="executeLeaderSwitch('${slot}')">
          ${formatCharLabel(topChar)} とリーダー交代
        </button>
      `;
    }).join('');

    const titleText = opts.title || '【リーダー時】散華 Lv.2(A)：リーダーを切り替えてもよい';
    const descText = opts.description || '交代するキャラを選択するか、現在のリーダーを維持してください。';
    const skipText = opts.skipLabel || '切り替えない';

    content.innerHTML = `
      <div class="modal-title">${titleText}</div>
      <p style="font-size:0.84rem; color:var(--text-sub);">${descText}</p>
      <div style="margin:14px 0; display:flex; flex-direction:column; align-items:center;">${btnsHTML}</div>
      <button class="btn" onclick="skipLeaderSwitch()">${skipText}</button>
    `;
    modal.style.display = 'flex';
    window.__pendingLeaderSwitchComplete = onComplete;
  } else {
    const chosenSlot = candidateSlots[0];
    const temp = p.chars.leader;
    p.chars.leader = p.chars[chosenSlot];
    p.chars[chosenSlot] = temp;
    const newLeader = getActiveLeader('cpu');
    log(`【リーダー切替】 CPUの新しいリーダーは「${formatCharLabel(newLeader)}」になりました！`, 'highlight');
    renderUI();
    if (typeof onComplete === 'function') onComplete(newLeader);
  }
}

function executeLeaderSwitch(slotKey) {
  const p = gameState.player;
  const temp = p.chars.leader;
  p.chars.leader = p.chars[slotKey];
  p.chars[slotKey] = temp;
  const newLeader = getActiveLeader('player');
  log(`【リーダー切替】 新しいリーダーは「${formatCharLabel(newLeader)}」になりました！`, 'highlight');
  document.getElementById('modal-overlay').style.display = 'none';
  renderUI();
  const cb = window.__pendingLeaderSwitchComplete;
  window.__pendingLeaderSwitchComplete = null;
  if (typeof cb === 'function') cb(newLeader);
}

function skipLeaderSwitch() {
  document.getElementById('modal-overlay').style.display = 'none';
  renderUI();
  const cb = window.__pendingLeaderSwitchComplete;
  window.__pendingLeaderSwitchComplete = null;
  if (typeof cb === 'function') cb(null);
}

function executeBattleSequence() {
  if (gameState.isBusy || gameState.phase !== 'BATTLE_SET') return;
  gameState.isBusy = true;

  const canPlayerPlaySelectedCard = () => {
    if (gameState.selectedActionCardIndex === null) return false;
    if (gameState.isComboStep && gameState.comboAttacker !== 'player') return false;
    const candidate = gameState.player.hand[gameState.selectedActionCardIndex];
    if (!candidate) return false;
    if (candidate.cost > gameState.player.concertoCards.length) {
      showCenterToast("コストが足りません");
      log(`協奏コスト不足 (必要:${candidate.cost}, 所持:${gameState.player.concertoCards.length})`);
      return false;
    }
    return true;
  };

  const commitPlayerPlayedCard = (playedCard, isComboPush) => {
    if (playedCard) {
      gameState.player.actionCardPlayed = playedCard;
      gameState.player.isFacedDown = true;
      if (isComboPush) {
        gameState.comboArenaCards.player.push(playedCard);
      } else {
        gameState.comboArenaCards.player = [playedCard];
      }
      if (typeof ZONE_COORDS !== 'undefined') {
        animateCardMove(playedCard, ZONE_COORDS.playerHand, ZONE_COORDS.playerArena, { faceDown: true, arcHeight: 1.6, duration: 400 });
      }
    } else {
      gameState.player.actionCardPlayed = null;
      gameState.player.isFacedDown = false;
      if (!isComboPush) {
        gameState.comboArenaCards.player = [];
      }
    }
  };

  const proceedAfterCardsSet = () => {
    gameState.selectedActionCardIndex = null;
    setMainActionLabel("カードオープン中...");
    renderUI();

    setTimeout(() => {
      try {
      gameState.player.isFacedDown = false;
      gameState.cpu.isFacedDown = false;
      gameState.phase = 'BATTLE_RESOLVE';
      log("伏せられていたカードを表にしました！", 'highlight');
      renderHand();
      if (gameState.viewMode === '2d' && typeof sync2DScene === 'function') {
        sync2DScene();
      } else if (typeof sync3DScene === 'function') {
        sync3DScene();
      }

      const pCard = gameState.player.actionCardPlayed;
      const cCard = gameState.cpu.actionCardPlayed;

      const turnPlayerKey = gameState.isPlayerTurn ? 'player' : 'cpu';
      const nonTurnPlayerKey = gameState.isPlayerTurn ? 'cpu' : 'player';

      let pDmgReduce = 0;
      let cDmgReduce = 0;
      let forceDraw = false;

      let pSpeed = pCard ? pCard.speed : 0;
      let cSpeed = cCard ? cCard.speed : 0;
      let pBonusDmg = 0;
      let cBonusDmg = 0;

      const isLeaderSkillActiveForCard = (pKey, card) => {
        if (!card || !card.leaderSkillRequired) return true;
        const leader = getActiveLeader(pKey);
        if (!leader || !isCurrentLeaderChar(pKey, leader)) return false;
        if (!card.chara) return true;
        return normalizeCharDisplayName(leader.name) === normalizeCharDisplayName(card.chara);
      };

      const getActionAreaCardCount = (pKey) => {
        const list = gameState.comboArenaCards?.[pKey];
        if (Array.isArray(list) && list.length > 0) return list.length;
        return gameState[pKey].actionCardPlayed ? 1 : 0;
      };

      const runCardEffects = (timing, pKey, extraCtx = {}) => {
        const card = gameState[pKey].actionCardPlayed;
        if (!card || !Array.isArray(card.effects)) return;
        if (!isLeaderSkillActiveForCard(pKey, card)) return;

        const isUser = pKey === 'player';
        const leader = getActiveLeader(pKey);

        const ctx = {
          pKey,
          isUser,
          actorName: isUser ? 'あなた' : 'CPU',
          card,
          leader,
          matchesQuotedCard: (txt) => cardMatchesQuotedName(card, txt),
          addSpeed: (val) => {
            if (isUser) pSpeed += val; else cSpeed += val;
          },
          addBonusDamage: (val) => {
            if (isUser) pBonusDmg += val; else cBonusDmg += val;
          },
          setForceDraw: (val) => {
            forceDraw = val;
          },
          ...extraCtx
        };

        card.effects.forEach(eff => {
          if (eff.timing !== timing) return;
          if (typeof eff.when === 'function' && !eff.when(ctx)) return;
          const handler = EFFECT_HANDLERS[eff.type];
          if (handler) {
            handler(ctx, eff.amount, eff.label, eff.logType);
          }
        });
      };

      log("スキル効果を順番に解決します。");

      const pendingPostJudgeReveals = [];
      let pendingScanEnemyKey = null;

      const resolveCounterEffect = (pKey) => {
        const card = gameState[pKey].actionCardPlayed;
        const isUser = pKey === 'player';
        const enemyKey = isUser ? 'cpu' : 'player';
        if (!card) return;

        if (card.leaderSkillRequired && !isLeaderSkillActiveForCard(pKey, card)) {
          log(`【リーダースキル条件未達】 「${card.name}」は ${card.chara} がリーダーでないためリーダースキルを発動できません。`);
          return;
        }

        if (card.code === 'SD02-013') {
          if (isUser) pDmgReduce += 1; else cDmgReduce += 1;
        }

        // 天幕を突き破る驚龍：対抗/連撃：このターン中、自分は連撃できない
        if (card.name === '天幕を突き破る驚龍') {
          gameState.turnRestrictions[pKey].noCombo = true;
          log(`【${card.name}】 このターン中、${isUser ? 'あなた' : 'CPU'} は連撃できません。`, 'highlight');
        }

        // 龍憑の天舞：対抗：このターン中、自分はリーダーを入れ替えることができない
        if (card.name === '龍憑の天舞') {
          gameState.turnRestrictions[pKey].noLeaderSwitch = true;
          log(`【${card.name}】 このターン中、${isUser ? 'あなた' : 'CPU'} はリーダーを入れ替えることができません。`, 'highlight');
        }

        runCardEffects('counter', pKey);

        const stackCards = getLeaderEffectiveCards(pKey);
        if (stackCards.length === 0) return;

        stackCards.forEach((leader, idx) => {
          if (!leader) return;
          const normName = normalizeCharDisplayName(leader.name);
          const variant = getEffectiveVariant(leader);
          const posLabel = idx === stackCards.length - 1 ? 'リーダー' : 'リーダー下敷き';

          if (normName === '今汐' && leader.level === 0 && variant === 'A' && card.color === '赤') {
            gameState[enemyKey].life = Math.max(0, gameState[enemyKey].life - 1);
            if (typeof ensureMatchHistory === 'function') {
              const h = ensureMatchHistory();
              if (isUser) h.playerTotalDmgDealt += 1; else h.cpuTotalDmgDealt += 1;
            }
            log(`【${posLabel}時・対抗:今汐 Lv.0(A)】 赤のカードで対抗したため (${isUser ? 'CPU' : 'あなた'}) に 1 ダメージ！`, 'damage');
          }

          if (normName === '散華' && leader.level === 0 && variant === 'A' && card.color === '青') {
            chargeTopDeckToConcerto(pKey);
            log(`【${posLabel}時・対抗:散華 Lv.0(A)】 青のカードで対抗したため、デッキの上から1枚を協奏エリアに置きました。`, 'highlight');
          }

          if (isRoverMale(normName) && leader.level === 0 && variant === 'A' && card.color === '緑') {
            const revealedCards = [];
            for (let i = 0; i < 2; i++) {
              const cTop = popFromDeck(pKey, null);
              if (cTop) revealedCards.push(cTop);
            }
            if (revealedCards.length > 0) {
              if (pKey === 'player') {
                pendingPostJudgeReveals.push(...revealedCards.map(rc => ({
                  playerKey: pKey,
                  card: rc,
                  label: `【${normName} Lv.0(A)】公開して手札に加えます`
                })));
              } else {
                gameState[pKey].hand.push(...revealedCards);
                updateZoneCountsUI();
              }
              log(`【${posLabel}時・対抗:${normName} Lv.0(A)】 緑のカードで対抗したため、デッキの上から${revealedCards.length}枚を公開し手札に加えました！`, 'highlight');
            }
          }
        });
      };

      resolveCounterEffect(turnPlayerKey);
      resolveCounterEffect(nonTurnPlayerKey);

      runCardEffects('speed', 'player');
      runCardEffects('speed', 'cpu');

      const continueAfterCounterAndPreJudge = () => {
        log("勝敗判定を行います。");
        let winner = null;

        if (forceDraw) {
          winner = 'draw';
          log("【判定】 引き分け効果により判定は引き分け。");
        } else if (pCard && !cCard) winner = 'player';
        else if (!pCard && cCard) winner = 'cpu';
        else if (!pCard && !cCard) winner = 'draw';
        else {
          log(`判定データ: あなた[${pCard.color}] (速:${pSpeed}) vs CPU[${cCard.color}] (速:${cSpeed})`);
          if (pCard.color === cCard.color) {
            if (pCard.color === '青') winner = 'draw';
            else if (pSpeed > cSpeed) winner = 'player';
            else if (cSpeed > pSpeed) winner = 'cpu';
            else winner = gameState.isPlayerTurn ? 'player' : 'cpu';
          } else if (
            (pCard.color === '赤' && cCard.color === '緑') ||
            (pCard.color === '緑' && cCard.color === '青') ||
            (pCard.color === '青' && cCard.color === '赤')
          ) winner = 'player';
          else winner = 'cpu';
        }

        let grantedPursuitCount = 0;
        let shouldOfferLeaderSwitchFor = null;

        const resolveJudgeEffect = (pKey) => {
          const card = gameState[pKey].actionCardPlayed;
          const enemyCard = gameState[pKey === 'player' ? 'cpu' : 'player'].actionCardPlayed;
          const isUser = pKey === 'player';
          const enemyKey = isUser ? 'cpu' : 'player';
          const isWinner = winner === pKey;
          const isLoser = (winner !== 'draw' && winner !== null && winner !== pKey);

          if (!card) return;

          if (isWinner) {
            runCardEffects('judge', pKey);
          }

          if (card.leaderSkillRequired && !isLeaderSkillActiveForCard(pKey, card)) {
            return;
          }

          // 判定：自分が勝利した場合の効果（アクションカード）
          if (isWinner) {
            if (card.name === 'スキャン') {
              drawCard(pKey);
              const oppHandNames = gameState[enemyKey].hand.map(hc => `${hc.name}[${hc.color}]`);
              log(`【スキャン】 ${isUser ? 'あなた' : 'CPU'} が1枚引き、相手の手札(${oppHandNames.length}枚)を確認: ${oppHandNames.length ? oppHandNames.join('、') : 'なし'}`, 'highlight');
              if (isUser) {
                pendingScanEnemyKey = enemyKey;
              }
            }

            if (card.name === '鉤縄') {
              drawCard(pKey);
              grantedPursuitCount = Math.max(grantedPursuitCount, 2);
              log(`【鉤縄】 1枚引き、「追撃：2」を獲得！`, 'highlight');
            }

            if (card.name === '寒風散らす光・重撃') {
              drawCard(pKey);
              log(`【寒風散らす光・重撃】 勝利したためカードを1枚引きました。`, 'highlight');
            }

            if (card.name === '遠く照らす神光') {
              const pObj = gameState[pKey];
              const foundIdx = pObj.deck.findIndex(dc => dc.name === '龍憑の天舞');
              if (foundIdx !== -1) {
                const [foundCard] = pObj.deck.splice(foundIdx, 1);
                pObj.hand.push(foundCard);
                log(`【遠く照らす神光】 デッキから『龍憑の天舞』1枚を手札に加え、デッキをシャッフルしました！`, 'highlight');
              } else {
                log(`【遠く照らす神光】 デッキに『龍憑の天舞』はありませんでしたが、デッキをシャッフルしました。`);
              }
              pObj.deck.sort(() => Math.random() - 0.5);
              updateZoneCountsUI();
            }

            if (card.name === '龍憑の天舞') {
              for (let d = 0; d < 3; d++) drawCard(pKey);
              grantedPursuitCount = Math.max(grantedPursuitCount, 8);
              log(`【龍憑の天舞】 カードを3枚引き、「追撃：8」を獲得！`, 'highlight');
            }

            if (card.name === '赤瞳凍土') {
              gameState.turnRestrictions[pKey].blockEnemyComboNextTurn = true;
              log(`【赤瞳凍土】 次のターン中、相手は連撃できません！`, 'highlight');
            }

            if (card.name === '冷徹な光・回避') {
              grantedPursuitCount = Math.max(grantedPursuitCount, 2);
              log(`【冷徹な光・回避】 「追撃：2」を獲得！`, 'highlight');
            }

            if (card.name === '凛然穿撃') {
              const activeL = getActiveLeader(pKey);
              if (activeL && normalizeCharDisplayName(activeL.name) === '散華') {
                const nextLv = activeL.level + 1;
                const upgIdx = gameState[pKey].charDeck.findIndex(c => normalizeCharDisplayName(c.name) === '散華' && c.level === nextLv);
                if (upgIdx !== -1) {
                  const [upg] = gameState[pKey].charDeck.splice(upgIdx, 1);
                  gameState[pKey].chars.leader.push(upg);
                  log(`【凛然穿撃】 リーダーが『散華』のため、${formatCharLabel(upg)} へレベルアップ！`, 'highlight');
                  applyOnEnterOrLevelUpLeaderEffect(pKey, upg, 'leader');
                }
              }
            }
          }

          // 連撃時のアクションエリア参照ダメージ（リーダー時発動）
          if (gameState.isComboStep) {
            if (card.name === '天幕を突き破る驚龍') {
              const areaCount = getActionAreaCardCount(pKey);
              if (isUser) pBonusDmg += areaCount; else cBonusDmg += areaCount;
              log(`【天幕を突き破る驚龍】 自分のアクションエリアのカード ${areaCount} 枚につきダメージ +${areaCount}！`, 'highlight');
            }
            if (card.name === '邪を潰す歳月の重さ') {
              const areaCount = getActionAreaCardCount(pKey);
              if (areaCount >= 3) {
                if (isUser) pBonusDmg += 3; else cBonusDmg += 3;
                log(`【邪を潰す歳月の重さ】 アクションエリアにカードが3枚以上あるためダメージ +3！`, 'highlight');
              }
            }
          }

          // リーダーカード固有効果（最表層＋下敷き）
          const stackCards = getLeaderEffectiveCards(pKey);
          if (stackCards.length === 0) return;

          stackCards.forEach((leader, idx) => {
            if (!leader) return;
            const normName = normalizeCharDisplayName(leader.name);
            const variant = getEffectiveVariant(leader);
            const posLabel = idx === stackCards.length - 1 ? 'リーダー' : 'リーダー下敷き';

            if (normName === '今汐' && leader.level === 1 && variant === 'A' && isWinner && card.color === '赤') {
              if (isUser) pBonusDmg += 2; else cBonusDmg += 2;
              log(`【${posLabel}時・判定:今汐 Lv.1(A)】 赤色のカードで勝利したため、ダメージ＋2！`, 'highlight');
            }

            if (normName === '今汐' && leader.level === 1 && variant === 'B' && isLoser && card.color === '赤' && enemyCard && enemyCard.color === '青') {
              if (drawCard(pKey)) {
                log(`【${posLabel}時・判定:今汐 Lv.1(B)】 赤カードで青カードに敗北したため、デッキの上から1枚を公開し手札に加えました。`, 'highlight');
              }
            }

            if (normName === '今汐' && leader.level >= 2 && variant === 'A' && gameState.isComboStep && card.color === '赤') {
              if (isUser) pBonusDmg += 1; else cBonusDmg += 1;
              log(`【${posLabel}時・連撃:今汐 Lv.2(A)】 赤色カードのためダメージ＋1！`, 'highlight');
            }

            if (normName === '今汐' && leader.level >= 2 && variant === 'B' && isWinner && gameState.isPlayerTurn === isUser) {
              const pObj = gameState[pKey];
              const revealed = [];
              for (let i = 0; i < 5; i++) {
                const drawnTop = popFromDeck(pKey, null);
                if (!drawnTop) break;
                revealed.push(drawnTop);
              }
              if (revealed.length > 0) {
                const jinhsiCards = revealed.filter(rc => (rc.name && rc.name.includes('今汐')) || cardMatchesQuotedName(rc, '『今汐』'));
                const others = revealed.filter(rc => !jinhsiCards.includes(rc));
                pObj.hand.push(...jinhsiCards);
                pObj.trash.push(...others);
                log(`【${posLabel}時・判定:今汐 Lv.2(B)】 ${revealed.length}枚公開し、『今汐』${jinhsiCards.length}枚を手札へ、残り${others.length}枚をトラッシュへ置きました！`, 'highlight');
                updateZoneCountsUI();
              }
            }

            if (normName === '散華' && leader.level === 1 && variant === 'B' && isLoser && card.color === '青' && enemyCard && enemyCard.color === '緑') {
              if (drawCard(pKey)) {
                log(`【${posLabel}時・判定:散華 Lv.1(B)】 青カードで緑カードに敗北したため、デッキの上から1枚を公開し手札に加えました。`, 'highlight');
              }
            }

            if (normName === '散華' && leader.level >= 2 && variant === 'A' && isWinner && card.color === '青') {
              grantedPursuitCount = Math.max(grantedPursuitCount, 3);
              shouldOfferLeaderSwitchFor = pKey;
              log(`【${posLabel}時・判定:散華 Lv.2(A)】 青色のカードで勝利！「追撃：3」＆リーダー切替可能！`, 'highlight');
            }

            if (isRoverMale(normName) && leader.level === 1 && variant === 'A' && isLoser && card.color === '緑' && enemyCard && enemyCard.color === '赤') {
              if (drawCard(pKey)) {
                log(`【${posLabel}時・判定:${normName} Lv.1(A)】 緑カードで赤カードに敗北したため、デッキの上から1枚を公開し手札に加えました。`, 'highlight');
              }
            }

            if (isRoverMale(normName) && leader.level >= 2 && variant === 'A' && isWinner && card.color === '緑') {
              grantedPursuitCount = Math.max(grantedPursuitCount, 3);
              log(`【${posLabel}時・判定:${normName} Lv.2(A)】 緑色のカードで勝利！「追撃：3」発動！`, 'highlight');
            }
          });
        };

        resolveJudgeEffect(turnPlayerKey);
        resolveJudgeEffect(nonTurnPlayerKey);

        const wasComboStepAtStart = gameState.isComboStep;
        const comboAttackerAtStart = gameState.comboAttacker;
        const comboCardPlayed = wasComboStepAtStart && comboAttackerAtStart
          ? gameState[comboAttackerAtStart].actionCardPlayed
          : null;
        const usedRedCardInCombo = Boolean(comboCardPlayed && comboCardPlayed.color === '赤');

        let extraSwitchBonusDmg = 0;

        const applyFinalBattleDamage = () => {
          if (winner === 'player') {
            let totalDmg = Math.max(0, (pCard ? pCard.damage : 0) + pBonusDmg + (comboAttackerAtStart === 'player' ? extraSwitchBonusDmg : 0) - cDmgReduce);
            gameState.cpu.life = Math.max(0, gameState.cpu.life - totalDmg);
            if (typeof ensureMatchHistory === 'function') {
              const h = ensureMatchHistory();
              h.playerTotalDmgDealt += totalDmg;
              recordMatchEvent({ text: `「${pCard ? pCard.name : '行動'}」でCPUに ${totalDmg} ダメージ（残HP:${gameState.cpu.life}）` });
            }
            log(`CPUに ${totalDmg} のダメージを与えました！`, 'damage');
          } else if (winner === 'cpu') {
            let totalDmg = Math.max(0, (cCard ? cCard.damage : 0) + cBonusDmg + (comboAttackerAtStart === 'cpu' ? extraSwitchBonusDmg : 0) - pDmgReduce);
            gameState.player.life = Math.max(0, gameState.player.life - totalDmg);
            if (typeof ensureMatchHistory === 'function') {
  const h = ensureMatchHistory();
  h.cpuTotalDmgDealt += totalDmg;
  if (typeof recordMatchEvent === 'function') {
    recordMatchEvent({ text: `CPU「${cCard ? cCard.name : '行動'}」から ${totalDmg} ダメージ被弾（残HP:${gameState.player.life}）` });
  }
}
            log(`プレイヤーは ${totalDmg} のダメージを受けました！`, 'damage');
          } else {
            log("対抗判定は引き分けとなりました。");
            if (typeof recordMatchEvent === 'function') {
              recordMatchEvent({ text: '対抗判定は引き分け' });
            }
          }
          updateZoneCountsUI();
          renderUI();
        };

        const flushArenaCardsToTrash = () => {
          let movedAny = false;
          const pCards = Array.isArray(gameState.comboArenaCards?.player) && gameState.comboArenaCards.player.length > 0
            ? gameState.comboArenaCards.player.splice(0)
            : (gameState.player.actionCardPlayed ? [gameState.player.actionCardPlayed] : []);
          const cCards = Array.isArray(gameState.comboArenaCards?.cpu) && gameState.comboArenaCards.cpu.length > 0
            ? gameState.comboArenaCards.cpu.splice(0)
            : (gameState.cpu.actionCardPlayed ? [gameState.cpu.actionCardPlayed] : []);

          pCards.forEach(cardToTrash => {
            if (typeof ZONE_COORDS !== 'undefined') {
              animateCardMove(cardToTrash, ZONE_COORDS.playerArena, ZONE_COORDS.playerTrash, { faceDown: false, arcHeight: 1.8, duration: 400 });
            }
            gameState.player.trash.push(cardToTrash);
            movedAny = true;
          });
          cCards.forEach(cardToTrash => {
            if (typeof ZONE_COORDS !== 'undefined') {
              animateCardMove(cardToTrash, ZONE_COORDS.cpuArena, ZONE_COORDS.cpuTrash, { faceDown: false, arcHeight: 1.8, duration: 400 });
            }
            gameState.cpu.trash.push(cardToTrash);
            movedAny = true;
          });

          gameState.player.actionCardPlayed = null;
          gameState.player.isFacedDown = false;
          gameState.cpu.actionCardPlayed = null;
          gameState.cpu.isFacedDown = false;

          if (movedAny) {
            updateZoneCountsUI();
          }
        };

        const finishPostResolution = () => {
          applyFinalBattleDamage();
          if (gameState.player.life <= 0 || gameState.cpu.life <= 0) {
            flushArenaCardsToTrash();
            const isPlayerWin = gameState.player.life > 0;
            setTimeout(() => {
              if (typeof openPostMatchReviewModal === 'function') {
                openPostMatchReviewModal(isPlayerWin);
              } else {
                alert(isPlayerWin ? "VICTORY! あなたの勝利です！" : "DEFEAT... 敗北しました。");
                location.reload();
              }
            }, 450);
            return;
          }

          if (wasComboStepAtStart && gameState.comboRemaining > 0) {
            if (!usedRedCardInCombo) {
              gameState.comboRemaining -= 1;
            } else {
              log(`【連撃続行】 赤色カード「${comboCardPlayed.name}」を使用したため、連撃回数を消費せず続行します！（残${gameState.comboRemaining}回）`, 'highlight');
            }
          } else if (!wasComboStepAtStart && winner !== 'draw' && grantedPursuitCount > 0) {
            if (gameState.turnRestrictions?.[winner]?.noCombo) {
              log(`【連撃不可】 ${winner === 'player' ? 'あなた' : 'CPU'} はこのターン連撃できないため「追撃：${grantedPursuitCount}」は発生しません。`);
            } else {
              gameState.isComboStep = true;
              gameState.comboAttacker = winner;
              gameState.comboRemaining = grantedPursuitCount;
            }
          } else {
            gameState.isComboStep = false;
            gameState.comboAttacker = null;
            gameState.comboRemaining = 0;
          }

          if (gameState.isComboStep && gameState.comboRemaining > 0) {
            const attackerName = gameState.comboAttacker === 'player' ? 'あなた' : 'CPU';
            const defenderName = gameState.comboAttacker === 'player' ? 'CPU' : 'あなた';
            log(`【追撃ステップ（残${gameState.comboRemaining}回）】 ${attackerName} の連撃が可能（スキップ可 / ${defenderName}はガード不能・アクションエリアのカードは連撃終了まで保持）`, 'highlight');

            setTimeout(() => {
              gameState.selectedActionCardIndex = null;
              gameState.phase = 'BATTLE_SET';
              if (gameState.comboAttacker === 'player') {
                gameState.isBusy = false;
                setMainActionLabel("連撃をスキップ");
                renderUI();
              } else {
                setMainActionLabel("CPU連撃中...");
                renderUI();
                setTimeout(() => {
                  gameState.isBusy = false;
                  executeBattleSequence();
                }, 1200);
              }
            }, 900);
          } else {
            gameState.isComboStep = false;
            gameState.comboAttacker = null;
            gameState.comboRemaining = 0;
            flushArenaCardsToTrash();
            setTimeout(() => {
              gameState.phase = 'END_PHASE';
              gameState.isBusy = false;
              setMainActionLabel("ターン終了");
              renderUI();
              if (!gameState.isPlayerTurn && gameState.player.life > 0 && gameState.cpu.life > 0) {
                log("CPUターンの処理が完了したため、自動でターン終了〜あなたのターンへ移行します。", 'highlight');
                setTimeout(() => {
                  if (gameState.phase === 'END_PHASE' && !gameState.isPlayerTurn && !gameState.isBusy) {
                    runEndPhaseAndAdvanceTurn();
                  }
                }, 600);
              }
            }, 800);
          }
        };

        const afterSwitchOrDirectFinish = () => {
          // 連撃中のリーダー切り替え系カード（轟音 / 蟠龍の輝き / 凛然浄化）
          if (wasComboStepAtStart && comboAttackerAtStart && comboCardPlayed) {
            if (comboCardPlayed.name === '轟音') {
              offerLeaderSwitchChoice(comboAttackerAtStart, (switchedTo) => {
                if (switchedTo && isRoverMale(normalizeCharDisplayName(switchedTo.name))) {
                  drawCard(comboAttackerAtStart);
                  log(`【轟音】 『漂泊者（男）』に切り替えされたため、カードを1枚引きました！`, 'highlight');
                }
                finishPostResolution();
              }, {
                title: '【轟音】連撃：自分のリーダーを切り替える',
                description: '交代するキャラを選択してください（『漂泊者（男）』に切り替えされた場合、カードを1枚引きます）。'
              });
              return;
            }

            if (comboCardPlayed.name === '蟠龍の輝き') {
              offerLeaderSwitchChoice(comboAttackerAtStart, (switchedTo) => {
                if (switchedTo && normalizeCharDisplayName(switchedTo.name) === '今汐') {
                  extraSwitchBonusDmg += 2;
                  log(`【蟠龍の輝き】 『今汐』に切り替えされたため、ダメージ＋2！`, 'highlight');
                }
                finishPostResolution();
              }, {
                title: '【蟠龍の輝き】連撃：自分のリーダーを切り替える',
                description: '交代するキャラを選択してください（『今汐』に切り替えされた場合、このカードのダメージ＋2）。'
              });
              return;
            }

            if (comboCardPlayed.name === '凛然浄化') {
              offerLeaderSwitchChoice(comboAttackerAtStart, (switchedTo) => {
                if (switchedTo && normalizeCharDisplayName(switchedTo.name) === '散華') {
                  chargeTopDeckToConcerto(comboAttackerAtStart);
                  log(`【凛然浄化】 『散華』に切り替えされたため、デッキの上から1枚を協奏エリアに置きました！`, 'highlight');
                }
                finishPostResolution();
              }, {
                title: '【凛然浄化】連撃：自分のリーダーを切り替える',
                description: '交代するキャラを選択してください（『散華』が切り替えされた場合、デッキの上から1枚を協奏エリアに置きます）。'
              });
              return;
            }
          }

          if (shouldOfferLeaderSwitchFor && (gameState.player.life > 0 && gameState.cpu.life > 0)) {
            offerLeaderSwitchChoice(shouldOfferLeaderSwitchFor, () => finishPostResolution());
          } else {
            finishPostResolution();
          }
        };

        const runPendingJudgePopups = (doneAfterPopups) => {
          const runReveals = (rIdx) => {
            if (rIdx >= pendingPostJudgeReveals.length) {
              if (pendingScanEnemyKey) {
                const scanTarget = pendingScanEnemyKey;
                pendingScanEnemyKey = null;
                try {
                  showScanOpponentHandModal(scanTarget, doneAfterPopups);
                } catch (err) {
                  console.error('showScanOpponentHandModal error:', err);
                  doneAfterPopups();
                }
              } else {
                doneAfterPopups();
              }
              return;
            }
            const item = pendingPostJudgeReveals[rIdx];
            try {
              showRevealedCardToHand(item.playerKey, item.card, 2000, () => runReveals(rIdx + 1), item.label);
            } catch (err) {
              console.error('showRevealedCardToHand error:', err);
              runReveals(rIdx + 1);
            }
          };
          runReveals(0);
        };

        runPendingJudgePopups(afterSwitchOrDirectFinish);
      };

      // 連撃中の手札コスト破棄（「音の形・重撃」）や対抗リーダー切替（「凛然穿撃」）を解決してから勝敗判定へ
      const stepAfterDiscard = () => {
        // 凛然穿撃：対抗：自分のリーダーを『散華』切り替えてもよい
        const checkPiercingSwitch = (idxOrder, doneFn) => {
          if (idxOrder >= 2) {
            doneFn();
            return;
          }
          const pKey = idxOrder === 0 ? turnPlayerKey : nonTurnPlayerKey;
          const card = gameState[pKey].actionCardPlayed;
          if (card && card.name === '凛然穿撃') {
            offerLeaderSwitchChoice(pKey, () => checkPiercingSwitch(idxOrder + 1, doneFn), {
              requiredCharName: '散華',
              title: '【凛然穿撃】対抗：自分のリーダーを『散華』に切り替えてもよい',
              description: '後衛の『散華』とリーダーを切り替えますか？'
            });
          } else {
            checkPiercingSwitch(idxOrder + 1, doneFn);
          }
        };

        checkPiercingSwitch(0, continueAfterCounterAndPreJudge);
      };

      // 音の形・重撃：連撃：自分の手札を1枚捨ててもよい。そうした場合、このカードのダメージ＋1。
      if (gameState.isComboStep && gameState.comboAttacker === 'player' && pCard && pCard.name === '音の形・重撃' && gameState.player.hand.length > 0) {
        const modal = document.getElementById('modal-overlay');
        const content = document.getElementById('modal-content');
        const cardsHTML = gameState.player.hand.map((hc, hIdx) => `
          <div class="card" data-color="${hc.color}" style="width:122px; height:148px;" onclick="discardHandForSonicStrike(${hIdx})">
            <div class="card-header"><span>[${hc.color}]</span><span>コス:${hc.cost}</span></div>
            <div class="card-title">${hc.name}</div>
            <div class="card-stats"><span>速:${hc.speed}</span><span>威:${hc.damage}</span></div>
            <div class="card-skill">${hc.skill}</div>
          </div>
        `).join('');

        window.__onSonicStrikeDone = (discarded) => {
          if (discarded) {
            pBonusDmg += 1;
            log(`【音の形・重撃】 手札「${discarded.name}」を捨て、ダメージ＋1！`, 'highlight');
          }
          stepAfterDiscard();
        };

        content.innerHTML = `
          <div class="modal-title">【音の形・重撃】連撃：手札を1枚捨ててもよい（ダメージ＋1）</div>
          <p style="font-size:0.82rem; color:var(--text-sub);">捨てる手札をクリックするか、捨てずに進みます。</p>
          <div class="modal-cards">${cardsHTML}</div>
          <button class="btn" onclick="skipSonicStrikeDiscard()">捨てずに進む</button>
        `;
        content.querySelectorAll('.card').forEach(attachSkillScrollGuard);
        modal.style.display = 'flex';
      } else if (gameState.isComboStep && gameState.comboAttacker === 'cpu' && cCard && cCard.name === '音の形・重撃' && gameState.cpu.hand.length > 0) {
        const discarded = gameState.cpu.hand.pop();
        if (discarded) {
          gameState.cpu.trash.push(discarded);
          cBonusDmg += 1;
          log(`【音の形・重撃】 CPUが手札を1枚捨て、ダメージ＋1！`, 'highlight');
          updateZoneCountsUI();
        }
        stepAfterDiscard();
      } else {
        stepAfterDiscard();
      }
      } catch (err) {
        console.error('Battle resolve error:', err);
        log(`判定処理中にエラーが発生したため、安全にフェイズを復帰しました: ${err?.message || err}`, 'damage');
        gameState.phase = 'END_PHASE';
        gameState.isBusy = false;
        setMainActionLabel('ターン終了');
        renderUI();
      }
    }, 650);
  };

  const runCardPlacementAndResolve = () => {
    if (gameState.isComboStep) {
      if (gameState.comboAttacker === 'player') {
        if (gameState.selectedActionCardIndex !== null) {
          const played = gameState.player.hand.splice(gameState.selectedActionCardIndex, 1)[0];
          commitPlayerPlayedCard(played, true);
          log(`【追撃】 あなたが追撃カード「${played.name}」を伏せて出しました。`);
        } else {
          commitPlayerPlayedCard(null, true);
          log("【追撃スキップ】 あなたは連撃をスキップしました。");
        }
        gameState.cpu.actionCardPlayed = null;
        gameState.cpu.isFacedDown = false;
        log("【連撃防御不能】 CPUは連撃を受けているためカードを出せません。");
        proceedAfterCardsSet();
      } else if (gameState.comboAttacker === 'cpu') {
        cpuSelectActionCard(true);
        if (gameState.cpu.actionCardPlayed) {
          gameState.comboArenaCards.cpu.push(gameState.cpu.actionCardPlayed);
          log("【追撃】 CPUが追撃カードを伏せて出しました。");
        } else {
          log("【追撃スキップ】 CPUは連撃をスキップしました。");
        }
        commitPlayerPlayedCard(null, true);
        log("【連撃防御不能】 あなたは連撃を受けているためカードを出せません。");
        proceedAfterCardsSet();
      }
    } else {
      const isUserTP = gameState.isPlayerTurn;
      if (isUserTP) {
        if (gameState.selectedActionCardIndex !== null) {
          const played = gameState.player.hand.splice(gameState.selectedActionCardIndex, 1)[0];
          commitPlayerPlayedCard(played, false);
          log("1. ターンプレイヤー (あなた) がカード1枚を伏せて出しました。");
        } else {
          commitPlayerPlayedCard(null, false);
          log("1. ターンプレイヤー (あなた) はカードを伏せませんでした。");
        }

        cpuSelectActionCard(false);
        if (gameState.cpu.actionCardPlayed) {
          gameState.comboArenaCards.cpu = [gameState.cpu.actionCardPlayed];
          log("2. 非ターンプレイヤー (CPU) もカード1枚を伏せて出しました。");
        } else {
          gameState.comboArenaCards.cpu = [];
          log("2. 非ターンプレイヤー (CPU) はカードを伏せませんでした。");
        }
        proceedAfterCardsSet();
      } else {
        cpuSelectActionCard(false);
        if (gameState.cpu.actionCardPlayed) {
          gameState.comboArenaCards.cpu = [gameState.cpu.actionCardPlayed];
          log("1. ターンプレイヤー (CPU) がカード1枚を伏せて出しました。");
        } else {
          gameState.comboArenaCards.cpu = [];
          log("1. ターンプレイヤー (CPU) はカードを伏せませんでした。");
        }

        if (gameState.selectedActionCardIndex !== null) {
          const played = gameState.player.hand.splice(gameState.selectedActionCardIndex, 1)[0];
          commitPlayerPlayedCard(played, false);
          log("2. 非ターンプレイヤー (あなた) もカード1枚を伏せて出しました。");
        } else {
          commitPlayerPlayedCard(null, false);
          log("2. 非ターンプレイヤー (あなた) はカードを伏せませんでした。");
        }
        proceedAfterCardsSet();
      }
    }
  };

  if (canPlayerPlaySelectedCard()) {
    const candidate = gameState.player.hand[gameState.selectedActionCardIndex];
    if (candidate.cost > 0) {
      chooseConcertoCardsForCost('player', candidate.cost, (spentCards) => {
        if (!spentCards) {
          gameState.isBusy = false;
          renderUI();
          return;
        }
        const spentNames = spentCards.map(sc => `「${sc.name}」`).join('、');
        log(`【協奏コスト支払い】 ${spentNames} をコストとしてトラッシュに送りました。`, 'highlight');
        runCardPlacementAndResolve();
      }, {
        cardName: candidate.name,
        description: `「${candidate.name}」のコスト(${candidate.cost})としてトラッシュに送る協奏エリアのカードを${candidate.cost}枚選んでください。`
      });
      return;
    }
  } else if (gameState.selectedActionCardIndex !== null && (!gameState.isComboStep || gameState.comboAttacker === 'player')) {
    const candidate = gameState.player.hand[gameState.selectedActionCardIndex];
    if (candidate && candidate.cost > gameState.player.concertoCards.length) {
      gameState.isBusy = false;
      renderUI();
      return;
    }
  }

  runCardPlacementAndResolve();
}

function discardHandForSonicStrike(handIdx) {
  const p = gameState.player;
  if (handIdx < 0 || handIdx >= p.hand.length) return;
  const [discarded] = p.hand.splice(handIdx, 1);
  if (discarded) {
    if (typeof ZONE_COORDS !== 'undefined') {
      animateCardMove(discarded, ZONE_COORDS.playerHand, ZONE_COORDS.playerTrash, { faceDown: false, arcHeight: 1.8, duration: 380 });
    }
    p.trash.push(discarded);
    updateZoneCountsUI();
  }
  document.getElementById('modal-overlay').style.display = 'none';
  const cb = window.__onSonicStrikeDone;
  window.__onSonicStrikeDone = null;
  if (typeof cb === 'function') cb(discarded || null);
}

function skipSonicStrikeDiscard() {
  document.getElementById('modal-overlay').style.display = 'none';
  const cb = window.__onSonicStrikeDone;
  window.__onSonicStrikeDone = null;
  if (typeof cb === 'function') cb(null);
}

window.onload = () => { initGame(); };