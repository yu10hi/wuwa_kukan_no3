// ==========================================
// MATCH ADVISOR, PROBABILITY & POST-MATCH REVIEW
// ==========================================

let advisorState = {
  targetCardName: '',        // 引きたいカード名（空文字なら全候補/選択式）
  targetColor: 'ALL',        // 'ALL' | '赤' | '緑' | '青'
  targetMinDamage: 'ALL',    // 'ALL' | '1' | '2' | '3' | '4'
  targetMinSpeed: 'ALL',     // 'ALL' | '0' .. '20'
  targetMaxCost: 'ALL',      // 'ALL' | '0' | '1' | '2'
  drawCount: 1,              // 想定ドロー枚数
  selectedSnapshotIdx: null  // 振り返りで表示中のスナップショットindex（nullなら最終状態）
};

function ensureMatchHistory() {
  if (!gameState.matchHistory) {
    gameState.matchHistory = {
      events: [],
      snapshots: [],
      playerTotalDmgDealt: 0,
      cpuTotalDmgDealt: 0,
      lastIsPlayerWin: null
    };
  }
  return gameState.matchHistory;
}

function recordMatchEvent(detail) {
  const h = ensureMatchHistory();
  h.events.push({
    turn: gameState.turn,
    phase: gameState.phase,
    isPlayerTurn: gameState.isPlayerTurn,
    ...detail
  });
}

function recordTurnSnapshot(label = '') {
  const h = ensureMatchHistory();
  const p = gameState.player;
  const c = gameState.cpu;
  const pLeader = p.chars.leader[p.chars.leader.length - 1];
  const cLeader = c.chars.leader[c.chars.leader.length - 1];

  h.snapshots.push({
    id: h.snapshots.length,
    turn: gameState.turn,
    phase: gameState.phase,
    label: label || `ターン ${gameState.turn}`,
    isPlayerTurn: gameState.isPlayerTurn,
    pLife: p.life,
    cLife: c.life,
    pHand: p.hand.map(card => ({ ...card })),
    cHandCount: c.hand.length,
    pConcertoCount: p.concertoCards.length,
    cConcertoCount: c.concertoCards.length,
    pDeck: p.deck.map(card => ({ ...card })),
    pDeckCount: p.deck.length,
    pTrashCount: p.trash.length,
    pLeaderName: pLeader ? pLeader.name : '-',
    pLeaderLv: pLeader ? pLeader.level : 0,
    cLeaderName: cLeader ? cLeader.name : '-',
    cLeaderLv: cLeader ? cLeader.level : 0
  });
}

// 超幾何分布: 残りN枚の中に当たりがK枚あるとき、n枚引いて1枚以上引く確率
function probAtLeastOne(totalDeck, targetCount, draws = 1) {
  if (totalDeck <= 0 || targetCount <= 0 || draws <= 0) return 0;
  if (targetCount >= totalDeck) return 1;
  if (draws >= totalDeck) return 1;

  let noHitProb = 1;
  for (let i = 0; i < draws; i++) {
    const num = (totalDeck - targetCount) - i;
    const den = totalDeck - i;
    if (num <= 0) return 1;
    noHitProb *= (num / den);
  }
  return Math.max(0, Math.min(1, 1 - noHitProb));
}

function formatPct(p) {
  return `${(p * 100).toFixed(1)}%`;
}

// 任意の山札配列（現在または過去スナップショット）から各種確率を計算
function calcDeckProbabilitiesFromArray(deckArray, draws = 1) {
  const deck = Array.isArray(deckArray) ? deckArray : [];
  const n = deck.length;
  const safeDraws = Math.max(1, parseInt(draws, 10) || 1);

  if (n === 0) {
    return {
      deckCount: 0,
      draws: safeDraws,
      redCount: 0,
      greenCount: 0,
      blueCount: 0,
      zeroCostCount: 0,
      redProb: 0,
      greenProb: 0,
      blueProb: 0,
      zeroCostProb: 0
    };
  }

  const redCount = deck.filter(c => c.color === '赤').length;
  const greenCount = deck.filter(c => c.color === '緑').length;
  const blueCount = deck.filter(c => c.color === '青').length;
  const zeroCostCount = deck.filter(c => c.cost === 0).length;

  return {
    deckCount: n,
    draws: safeDraws,
    redCount,
    greenCount,
    blueCount,
    zeroCostCount,
    redProb: probAtLeastOne(n, redCount, safeDraws),
    greenProb: probAtLeastOne(n, greenCount, safeDraws),
    blueProb: probAtLeastOne(n, blueCount, safeDraws),
    zeroCostProb: probAtLeastOne(n, zeroCostCount, safeDraws)
  };
}

function calcVisibleDeckProbabilities(playerKey = 'player', draws = 1) {
  const p = gameState[playerKey];
  return calcDeckProbabilitiesFromArray(p.deck, draws);
}

function parseOptionalInt(val) {
  if (val === undefined || val === null || val === 'ALL' || val === '') return null;
  const parsed = parseInt(val, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

// 引きたいカード条件（カード名・色・威力・速度・コスト）に一致する枚数と確率を計算
function calcDesiredCardProbability(deckArray, draws = 1) {
  const deck = Array.isArray(deckArray) ? deckArray : [];
  const n = deck.length;
  const safeDraws = Math.max(1, parseInt(draws, 10) || 1);

  const nameQuery = (advisorState.targetCardName || '').trim();
  const colorFilter = advisorState.targetColor || 'ALL';
  const minDmgNum = parseOptionalInt(advisorState.targetMinDamage);
  const minSpdNum = parseOptionalInt(advisorState.targetMinSpeed);
  const maxCostNum = parseOptionalInt(advisorState.targetMaxCost);

  const matches = deck.filter(card => {
    const matchName = !nameQuery || (card.name && card.name.includes(nameQuery));
    const matchColor = colorFilter === 'ALL' || card.color === colorFilter;
    const cardDmg = typeof card.damage === 'number' ? card.damage : 0;
    const cardSpd = typeof card.speed === 'number' ? card.speed : 0;
    const cardCost = typeof card.cost === 'number' ? card.cost : 0;

    const matchDamage = minDmgNum === null || cardDmg >= minDmgNum;
    const matchSpeed = minSpdNum === null || cardSpd >= minSpdNum;
    const matchCost = maxCostNum === null || cardCost <= maxCostNum;

    return matchName && matchColor && matchDamage && matchSpeed && matchCost;
  });

  const matchCount = matches.length;
  const prob = probAtLeastOne(n, matchCount, safeDraws);

  const labelParts = [];
  if (nameQuery) labelParts.push(`「${nameQuery}」`);
  if (colorFilter !== 'ALL') labelParts.push(`[${colorFilter}]`);
  if (minDmgNum !== null) labelParts.push(`威力${minDmgNum}以上`);
  if (minSpdNum !== null) labelParts.push(`速度${minSpdNum}以上`);
  if (maxCostNum !== null) labelParts.push(`コスト${maxCostNum}以下`);
  const conditionLabel = labelParts.length > 0 ? labelParts.join('・') : '全アクションカード';

  return {
    conditionLabel,
    matchCount,
    deckCount: n,
    draws: safeDraws,
    prob
  };
}

// アクションカードテンプレート一覧を取得（セレクトボックス用）
function getActionCardNameOptions() {
  if (typeof ACTION_CARD_TEMPLATES === 'undefined' || !Array.isArray(ACTION_CARD_TEMPLATES)) {
    return [];
  }
  const seen = new Set();
  const list = [];
  ACTION_CARD_TEMPLATES.forEach(tpl => {
    if (tpl && tpl.name && !seen.has(tpl.name)) {
      seen.add(tpl.name);
      list.push({
        name: tpl.name,
        color: tpl.color,
        cost: tpl.cost,
        speed: tpl.speed,
        damage: tpl.damage
      });
    }
  });
  return list;
}

// 現在の手札・協奏・キャラから出せる最大打点目安を計算
function estimateMaxBurstDamage(playerKey = 'player') {
  const p = gameState[playerKey];
  const leader = p.chars.leader[p.chars.leader.length - 1];
  const concertoCount = p.concertoCards.length;

  let bestSingle = 0;
  let bestCardName = 'なし';

  p.hand.forEach(card => {
    if (card.cost > concertoCount) return;
    let dmg = card.damage || 0;

    if (card.code === 'SD02-022' && concertoCount - card.cost >= 1) dmg += 1;
    if (card.code === 'BP01-073' && leader && leader.name === '今汐') dmg += 2;
    if (card.code === 'SD02-010' && leader && leader.name === '今汐') dmg += 4;
    if (card.code === 'SD02-011' && leader && leader.name === '漂泊者(男)') dmg += 3;

    if (leader) {
      if (card.color === '緑' && leader.name === '漂泊者(男)') {
        dmg += (leader.level === 2 ? 5 : leader.level === 1 ? 2 : 0);
      }
      if (card.color === '青' && leader.name === '散華' && leader.level >= 1) {
        dmg += (leader.level === 2 ? 3 : 2);
      }
      if (leader.name === '今汐' && leader.level === 2) {
        dmg += 3;
      }
    }

    if (dmg > bestSingle) {
      bestSingle = dmg;
      bestCardName = card.name;
    }
  });

  return { bestSingle, bestCardName };
}

// 試合中アドバイスの文面生成
function generateLiveAdvice() {
  const p = gameState.player;
  const c = gameState.cpu;
  const leader = p.chars.leader[p.chars.leader.length - 1];
  const probs = calcVisibleDeckProbabilities('player', advisorState.drawCount);
  const desired = calcDesiredCardProbability(p.deck, advisorState.drawCount);
  const burst = estimateMaxBurstDamage('player');

  const tips = [];

  if (gameState.phase === 'LEADER_SELECT') {
    tips.push('初期リーダーは序盤の対抗やターン終了時リソースに影響します。赤対抗なら今汐、青対抗なら散華、ドロー/協奏安定なら漂泊者(男)が扱いやすいです。');
  } else if (gameState.phase === 'MULLIGAN') {
    const highCost = p.hand.filter(card => card.cost >= 2);
    if (highCost.length > 0) {
      tips.push(`コスト2以上のカード（${highCost.map(x => x.name).join('、')}）は序盤に腐りやすいので、山札へ戻して低コストや対抗札を探すのがおすすめです。`);
    } else {
      tips.push('手札のコストバランスが良好です。対抗札や赤/緑/青の三すくみを意識してキープしましょう。');
    }
  } else if (gameState.phase === 'ACTION_PHASE') {
    if (!gameState.isPlayerTurn) {
      tips.push('相手のアクションフェイズ中です。次の対抗フェイズに向けて協奏コストと手札枚数を確認しておきましょう。');
    } else {
      if (!gameState.actionPhaseUsed.charge && p.concertoCards.length === 0 && p.hand.length >= 2) {
        const fodder = p.hand.find(card => card.cost >= 2) || p.hand[p.hand.length - 1];
        if (fodder) {
          tips.push(`協奏が0枚です。「${fodder.name}」などを協奏チャージして、コスト1以上のカードを動けるようにすると選択肢が広がります。`);
        }
      }
      if (!gameState.actionPhaseUsed.lvlup) {
        const canLvlUp = ['leader', 'back1', 'back2'].some(slot => {
          const cur = p.chars[slot][p.chars[slot].length - 1];
          return p.hand.length >= cur.level + 1 && p.charDeck.some(u => u.name === cur.name && u.level === cur.level + 1);
        });
        if (canLvlUp) {
          tips.push('レベルアップ可能なキャラがいます。手札消費とLS/スキルの強化量を見比べて、勝負をかけるタイミングで強化しましょう。');
        }
      }
      if (burst.bestSingle >= c.life && c.life > 0) {
        tips.push(`【リーサル圏内】現在の手札・協奏から「${burst.bestCardName}」などで最大${burst.bestSingle}点前後の打点が見込めます（相手残りHP:${c.life}）。`);
      }
      if (tips.length === 0) {
        tips.push(`現在の最大単発打点目安は ${burst.bestSingle} 点（相手HP:${c.life}）。無理にリソースを吐かず、相手の出方を見て対抗フェイズへ進みましょう。`);
      }
    }
  } else if (gameState.phase === 'BATTLE_SET') {
    if (gameState.isComboStep && gameState.comboAttacker === 'player') {
      tips.push('連撃ステップ中です！相手はガード不能なので、出せる追撃カードがあれば積極的に伏せてダメージを伸ばしましょう。');
    } else if (gameState.isComboStep && gameState.comboAttacker === 'cpu') {
      tips.push('相手の連撃ステップ中です。このステップではカードを出せないため、次のターンに備えましょう。');
    } else {
      const playable = p.hand.filter(card => card.cost <= p.concertoCards.length);
      if (playable.length === 0) {
        tips.push('現在出せるコストのカードがありません。パス（カードを出さずに確定）して協奏や手札を温存しましょう。');
      } else {
        tips.push(`赤＞緑＞青＞赤の三すくみを意識しましょう。同色対決になった場合は速度（速）が高い方が有利です（現在リーダー: ${leader ? leader.name : '-'}）。`);
      }
    }
  } else if (gameState.phase === 'END_PHASE') {
    tips.push('ターン終了処理に入ります。手札が8枚を超えている場合は超過分がトラッシュへ送られます。');
  } else {
    tips.push('盤面の状況を確認しながら次の行動を組み立てましょう。');
  }

  const probSummary = probs.deckCount > 0
    ? `残山札${probs.deckCount}枚（${probs.draws}枚引き時）：赤 ${formatPct(probs.redProb)} / 緑 ${formatPct(probs.greenProb)} / 青 ${formatPct(probs.blueProb)} / 0コス ${formatPct(probs.zeroCostProb)}`
    : '山札0枚（次のドロー時にトラッシュ再構築が発生します）';

  const desiredSummary = probs.deckCount > 0
    ? `${desired.conditionLabel} を引ける確率：<strong>${formatPct(desired.prob)}</strong>（残山札 ${desired.matchCount}/${desired.deckCount} 枚）`
    : `${desired.conditionLabel}：残山札0枚のため現在0.0%`;

  return {
    mainTip: tips[0],
    probSummary,
    desiredSummary
  };
}

function buildSpeedOptionsHTML() {
  const opts = [`<option value="ALL" ${advisorState.targetMinSpeed === 'ALL' ? 'selected' : ''}>全速度</option>`];
  for (let spd = 0; spd <= 20; spd++) {
    const strVal = String(spd);
    const selected = advisorState.targetMinSpeed === strVal ? 'selected' : '';
    opts.push(`<option value="${strVal}" ${selected}>${spd}以上</option>`);
  }
  return opts.join('');
}

function renderDesiredCardProbControls(prefix = 'live') {
  const options = getActionCardNameOptions();
  const optionTags = ['<option value="">（カード名を指定しない）</option>']
    .concat(options.map(o => {
      const selected = advisorState.targetCardName === o.name ? 'selected' : '';
      return `<option value="${o.name}" ${selected}>${o.name} [${o.color}/速${o.speed}/威${o.damage}/コス${o.cost}]</option>`;
    }))
    .join('');

  return `
    <div style="margin-top:6px; padding-top:6px; border-top:1px dashed rgba(148,163,184,0.35);">
      <div style="font-size:0.68rem; color:var(--accent-gold); font-weight:bold; margin-bottom:4px;">引きたいカードの絞り込み＆確率</div>
      <div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:4px;">
        <select id="${prefix}-target-card-select" onchange="onAdvisorConditionChange('${prefix}')" style="flex:1; min-width:130px; background:#0f172a; color:#f1f5f9; border:1px solid var(--border-color); border-radius:4px; font-size:0.68rem; padding:2px 4px;">
          ${optionTags}
        </select>
        <select id="${prefix}-target-color-select" onchange="onAdvisorConditionChange('${prefix}')" style="background:#0f172a; color:#f1f5f9; border:1px solid var(--border-color); border-radius:4px; font-size:0.68rem; padding:2px 4px;">
          <option value="ALL" ${advisorState.targetColor === 'ALL' ? 'selected' : ''}>全色</option>
          <option value="赤" ${advisorState.targetColor === '赤' ? 'selected' : ''}>赤</option>
          <option value="緑" ${advisorState.targetColor === '緑' ? 'selected' : ''}>緑</option>
          <option value="青" ${advisorState.targetColor === '青' ? 'selected' : ''}>青</option>
        </select>
        <select id="${prefix}-target-damage-select" onchange="onAdvisorConditionChange('${prefix}')" style="background:#0f172a; color:#f1f5f9; border:1px solid var(--border-color); border-radius:4px; font-size:0.68rem; padding:2px 4px;">
          <option value="ALL" ${advisorState.targetMinDamage === 'ALL' ? 'selected' : ''}>全威力</option>
          <option value="1" ${advisorState.targetMinDamage === '1' ? 'selected' : ''}>威1以上</option>
          <option value="2" ${advisorState.targetMinDamage === '2' ? 'selected' : ''}>威2以上</option>
          <option value="3" ${advisorState.targetMinDamage === '3' ? 'selected' : ''}>威3以上</option>
          <option value="4" ${advisorState.targetMinDamage === '4' ? 'selected' : ''}>威4以上</option>
        </select>
        <select id="${prefix}-target-speed-select" onchange="onAdvisorConditionChange('${prefix}')" style="background:#0f172a; color:#f1f5f9; border:1px solid var(--border-color); border-radius:4px; font-size:0.68rem; padding:2px 4px;">
          ${buildSpeedOptionsHTML()}
        </select>
        <select id="${prefix}-target-cost-select" onchange="onAdvisorConditionChange('${prefix}')" style="background:#0f172a; color:#f1f5f9; border:1px solid var(--border-color); border-radius:4px; font-size:0.68rem; padding:2px 4px;">
          <option value="ALL" ${advisorState.targetMaxCost === 'ALL' ? 'selected' : ''}>全コスト</option>
          <option value="0" ${advisorState.targetMaxCost === '0' ? 'selected' : ''}>0コス以下</option>
          <option value="1" ${advisorState.targetMaxCost === '1' ? 'selected' : ''}>1コス以下</option>
          <option value="2" ${advisorState.targetMaxCost === '2' ? 'selected' : ''}>2コス以下</option>
        </select>
        <select id="${prefix}-draw-count-select" onchange="onAdvisorConditionChange('${prefix}')" style="background:#0f172a; color:#f1f5f9; border:1px solid var(--border-color); border-radius:4px; font-size:0.68rem; padding:2px 4px;">
          <option value="1" ${advisorState.drawCount === 1 ? 'selected' : ''}>1枚引く</option>
          <option value="2" ${advisorState.drawCount === 2 ? 'selected' : ''}>2枚引く</option>
          <option value="3" ${advisorState.drawCount === 3 ? 'selected' : ''}>3枚引く</option>
        </select>
      </div>
      <div id="${prefix}-desired-prob-result" style="font-size:0.7rem; color:#e2e8f0;"></div>
    </div>
  `;
}

function onAdvisorConditionChange(prefix = 'live') {
  const cardSel = document.getElementById(`${prefix}-target-card-select`);
  const colorSel = document.getElementById(`${prefix}-target-color-select`);
  const dmgSel = document.getElementById(`${prefix}-target-damage-select`);
  const spdSel = document.getElementById(`${prefix}-target-speed-select`);
  const costSel = document.getElementById(`${prefix}-target-cost-select`);
  const drawSel = document.getElementById(`${prefix}-draw-count-select`);

  if (cardSel) advisorState.targetCardName = cardSel.value;
  if (colorSel) advisorState.targetColor = colorSel.value;
  if (dmgSel) advisorState.targetMinDamage = dmgSel.value;
  if (spdSel) advisorState.targetMinSpeed = spdSel.value;
  if (costSel) advisorState.targetMaxCost = costSel.value;
  if (drawSel) advisorState.drawCount = Math.max(1, parseInt(drawSel.value, 10) || 1);

  if (prefix === 'live') {
    updateLiveAdvisorUI();
  } else {
    refreshReviewModalContent();
  }
}

function updateLiveAdvisorUI() {
  const panel = document.getElementById('live-advisor-panel');
  const body = document.getElementById('live-advisor-body');
  const toggleBtn = document.getElementById('advice-toggle-btn');

  if (toggleBtn) {
    toggleBtn.textContent = gameState.adviceEnabled ? 'アドバイス: ON' : 'アドバイス: OFF';
    toggleBtn.classList.toggle('btn-gold', !!gameState.adviceEnabled);
  }

  if (!panel || !body) return;

  if (!gameState.adviceEnabled) {
    panel.style.display = 'none';
    return;
  }

  panel.style.display = 'block';
  const info = generateLiveAdvice();
  body.innerHTML = `
    <div style="color:#f8fafc; line-height:1.45; margin-bottom:6px;">${info.mainTip}</div>
    <div style="font-size:0.68rem; color:var(--accent-cyan); border-top:1px solid rgba(148,163,184,0.25); padding-top:5px; line-height:1.35;">
      ${info.probSummary}
    </div>
    ${renderDesiredCardProbControls('live')}
  `;

  const resEl = document.getElementById('live-desired-prob-result');
  if (resEl) {
    resEl.innerHTML = info.desiredSummary;
  }
}

// 振り返り用：特定の盤面スナップショットへジャンプして表示
function jumpToReviewSnapshot(snapIdx) {
  const h = ensureMatchHistory();
  if (snapIdx === null || snapIdx === undefined || snapIdx < 0 || snapIdx >= h.snapshots.length) {
    advisorState.selectedSnapshotIdx = null;
  } else {
    advisorState.selectedSnapshotIdx = snapIdx;
  }
  refreshReviewModalContent();
}

function renderSnapshotBoardViewer(snap) {
  const handChips = (snap.pHand && snap.pHand.length > 0)
    ? snap.pHand.map(card => `
        <span style="display:inline-block; padding:2px 6px; margin:2px; border-radius:4px; font-size:0.7rem; background:rgba(30,41,59,0.9); border:1px solid var(--border-color); color:#f8fafc;">
          [${card.color}] ${card.name} (速${card.speed}/威${card.damage}/コス${card.cost})
        </span>
      `).join('')
    : '<span style="font-size:0.74rem; color:var(--text-sub);">手札なし</span>';

  const snapProbs = calcDeckProbabilitiesFromArray(snap.pDeck, advisorState.drawCount);
  const snapDesired = calcDesiredCardProbability(snap.pDeck, advisorState.drawCount);

  return `
    <div class="stacked-card-info" style="border-color:var(--accent-cyan); background:rgba(14,116,144,0.14);">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
        <strong style="color:var(--accent-cyan);">■ 選択中の盤面：ターン ${snap.turn}（${snap.label}）</strong>
        <button class="btn btn-sm" onclick="jumpToReviewSnapshot(null)">最終結果へ戻る</button>
      </div>
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:8px; font-size:0.78rem; margin-bottom:8px;">
        <div>・あなたライフ：<strong>♥ ${snap.pLife}</strong>（協奏: ${snap.pConcertoCount} / 山札: ${snap.pDeckCount} / 墓地: ${snap.pTrashCount}）</div>
        <div>・CPUライフ：<strong>♥ ${snap.cLife}</strong>（協奏: ${snap.cConcertoCount} / 手札: ${snap.cHandCount}枚）</div>
        <div>・あなたリーダー：<strong>${snap.pLeaderName} Lv.${snap.pLeaderLv}</strong></div>
        <div>・CPUリーダー：<strong>${snap.cLeaderName} Lv.${snap.cLeaderLv}</strong></div>
      </div>
      <div style="font-size:0.74rem; color:#e2e8f0; margin-bottom:6px;">
        <strong>当時の手札（${snap.pHand ? snap.pHand.length : 0}枚）：</strong><br>
        ${handChips}
      </div>
      <div style="font-size:0.75rem; color:var(--accent-cyan); margin-bottom:4px;">
        当時の残山札${snapProbs.deckCount}枚（${snapProbs.draws}枚引き時）：赤 ${formatPct(snapProbs.redProb)} / 緑 ${formatPct(snapProbs.greenProb)} / 青 ${formatPct(snapProbs.blueProb)} / 0コス ${formatPct(snapProbs.zeroCostProb)}
      </div>
      <div style="font-size:0.75rem; color:#f8fafc;">
        当時の${snapDesired.conditionLabel}ドロー確率：<strong>${formatPct(snapDesired.prob)}</strong>（残 ${snapDesired.matchCount}/${snapDesired.deckCount} 枚）
      </div>
    </div>
  `;
}

// 試合終了後の振り返り＆「こうすれば倒し切れた」分析を生成
function buildPostMatchReview(isPlayerWin) {
  const h = ensureMatchHistory();
  const p = gameState.player;
  const c = gameState.cpu;

  const activeSnap = (advisorState.selectedSnapshotIdx !== null && h.snapshots[advisorState.selectedSnapshotIdx])
    ? h.snapshots[advisorState.selectedSnapshotIdx]
    : null;

  const targetDeck = activeSnap ? activeSnap.pDeck : p.deck;
  const probs = calcDeckProbabilitiesFromArray(targetDeck, advisorState.drawCount);
  const burst = estimateMaxBurstDamage('player');

  const suggestions = [];

  if (!isPlayerWin) {
    suggestions.push(
      `最終盤面の相手残りライフは <strong>${c.life}</strong> でした。最終手札・協奏から出せる最大単発目安は <strong>${burst.bestSingle}</strong> 点です。`
    );
    if (p.concertoCards.length === 0 && p.hand.length > 0) {
      suggestions.push(
        '協奏エリアが0枚の場面がありました。1ターン早めのアクションフェイズで手札1枚を協奏チャージしておくと、高コスト打点や「音の刃」の追加効果に繋げやすくなります。'
      );
    }
    const pLeader = p.chars.leader[p.chars.leader.length - 1];
    if (pLeader && pLeader.level < 2 && p.charDeck.some(u => u.name === pLeader.name)) {
      suggestions.push(
        `リーダー「${pLeader.name}」が Lv.${pLeader.level} のままでした。手札コストを払ってレベルアップできていれば、速度補正や判定勝利時の追撃（+2〜+5点）で押し切れた可能性があります。`
      );
    }
    const finalProbs = calcDeckProbabilitiesFromArray(p.deck, 1);
    if (finalProbs.deckCount > 0 && finalProbs.redProb >= 0.25) {
      suggestions.push(
        `最終残山札${finalProbs.deckCount}枚のうち赤カードを引ける確率は ${formatPct(finalProbs.redProb)} ありました。赤カードで判定勝利できれば「連撃（追撃）」が発生し、相手がガード不能の状態で追加ダメージを狙えました。`
      );
    }
    suggestions.push(
      '相手のカード色（赤＞緑＞青＞赤）と速度差を意識し、被弾を減らす「冷徹な光・回避」や「凛然浄化」を温存できると終盤の逆転率が上がります。'
    );
  } else {
    suggestions.push(
      `相手ライフを0にして勝利しました（総与ダメージ目安: <strong>${h.playerTotalDmgDealt}</strong> / 総被ダメージ目安: <strong>${h.cpuTotalDmgDealt}</strong>）。`
    );
    suggestions.push(
      '協奏リソースの確保と、赤判定勝利からの連撃やキャラLSの噛み合わせが効果的に機能していました。'
    );
  }

  const snapshotButtonsHTML = h.snapshots.length > 0
    ? h.snapshots.map((s, idx) => {
        const isCurrent = advisorState.selectedSnapshotIdx === idx;
        return `
          <button class="btn btn-sm ${isCurrent ? 'btn-gold' : ''}" onclick="jumpToReviewSnapshot(${idx})" style="margin:2px;">
            T${s.turn}: ${s.label}（自♥${s.pLife} / 敵♥${s.cLife}）
          </button>
        `;
      }).join('')
    : '<span style="font-size:0.74rem; color:var(--text-sub);">盤面スナップショットはありません。</span>';

  const recentEvents = h.events.slice(-8);
  const eventListHTML = recentEvents.length > 0
    ? recentEvents.map(ev => `<div style="font-size:0.74rem; color:#e2e8f0; margin-bottom:3px;">・[T${ev.turn}] ${ev.text}</div>`).join('')
    : '<div style="font-size:0.74rem; color:var(--text-sub);">記録されたイベントはありません。</div>';

  const suggestionListHTML = suggestions
    .map(s => `<div style="font-size:0.8rem; color:#f8fafc; line-height:1.5; margin-bottom:6px;">・${s}</div>`)
    .join('');

  const deckProbText = probs.deckCount > 0
    ? `対象残山札 ${probs.deckCount} 枚（${probs.draws}枚引き時）：赤 <strong>${formatPct(probs.redProb)}</strong>（残${probs.redCount}枚）/ 緑 <strong>${formatPct(probs.greenProb)}</strong>（残${probs.greenCount}枚）/ 青 <strong>${formatPct(probs.blueProb)}</strong>（残${probs.blueCount}枚）/ 0コス <strong>${formatPct(probs.zeroCostProb)}</strong>`
    : '対象残山札は0枚でした。';

  return `
    <div style="text-align:left; display:flex; flex-direction:column; gap:12px;">
      <div class="stacked-card-info" style="border-color:${isPlayerWin ? 'var(--accent-gold)' : 'var(--red-color)'};">
        <div style="font-weight:bold; color:${isPlayerWin ? 'var(--accent-gold)' : 'var(--red-color)'}; margin-bottom:4px;">
          ${isPlayerWin ? '★ 勝利の振り返りポイント' : '◆ 敗因分析＆こうすれば倒し切れたポイント'}
        </div>
        ${suggestionListHTML}
      </div>

      <div class="stacked-card-info">
        <div style="font-weight:bold; color:var(--accent-gold); margin-bottom:6px;">■ 見たい盤面を選んで振り返る</div>
        <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px;">
          ${snapshotButtonsHTML}
        </div>
        ${activeSnap ? renderSnapshotBoardViewer(activeSnap) : '<div style="font-size:0.74rem; color:var(--text-sub);">上のターンボタンを押すと、その時点の盤面・手札・確率に切り替えて振り返れます。</div>'}
      </div>

      <div class="stacked-card-info">
        <div style="font-weight:bold; color:var(--accent-cyan); margin-bottom:4px;">■ 引きたいカードの確率＆山札内訳</div>
        <div style="font-size:0.78rem; color:#e2e8f0; line-height:1.45;">${deckProbText}</div>
        ${renderDesiredCardProbControls('review')}
      </div>

      <div class="stacked-card-info">
        <div style="font-weight:bold; color:var(--accent-gold); margin-bottom:4px;">■ 試合の主な流れ</div>
        ${eventListHTML}
      </div>
    </div>
  `;
}

function refreshReviewModalContent() {
  const modal = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  if (!modal || !content || modal.style.display === 'none') return;

  const h = ensureMatchHistory();
  const isPlayerWin = h.lastIsPlayerWin !== null ? h.lastIsPlayerWin : (gameState.player.life > 0);
  const titleText = isPlayerWin
    ? 'VICTORY! 試合振り返り＆アドバイス'
    : 'DEFEAT... 試合振り返り＆倒し切りアドバイス';

  content.innerHTML = `
    <div class="modal-title" style="font-size:1.2rem;">${titleText}</div>
    <p style="font-size:0.82rem; color:var(--text-sub); margin-bottom:10px;">
      ターン ${gameState.turn} 終了時点の盤面・手札・残山札をもとに振り返りを表示しています。
    </p>
    ${buildPostMatchReview(isPlayerWin)}
    <div style="margin-top:16px; display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
      <button class="btn btn-gold" onclick="location.reload()">もう一度対戦する</button>
      <button class="btn" onclick="document.getElementById('modal-overlay').style.display='none'">盤面を確認する</button>
    </div>
  `;

  const desired = calcDesiredCardProbability(
    (advisorState.selectedSnapshotIdx !== null && h.snapshots[advisorState.selectedSnapshotIdx])
      ? h.snapshots[advisorState.selectedSnapshotIdx].pDeck
      : gameState.player.deck,
    advisorState.drawCount
  );
  const resEl = document.getElementById('review-desired-prob-result');
  if (resEl) {
    resEl.innerHTML = `${desired.conditionLabel} を引ける確率：<strong>${formatPct(desired.prob)}</strong>（対象残山札 ${desired.matchCount}/${desired.deckCount} 枚）`;
  }
}

function openPostMatchReviewModal(isPlayerWin) {
  const h = ensureMatchHistory();
  h.lastIsPlayerWin = !!isPlayerWin;
  advisorState.selectedSnapshotIdx = null;

  const modal = document.getElementById('modal-overlay');
  if (!modal) return;
  modal.style.display = 'flex';
  refreshReviewModalContent();
}