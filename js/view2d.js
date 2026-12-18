// ==========================================
// 2D BOARD RENDERER
// ==========================================
function sync2DScene() {
  if (gameState.viewMode !== '2d') return;

  document.getElementById('player-name-label-2d').textContent = `あなた (男漂預組) ${gameState.isPlayerTurn ? '★TP' : ''}`;
  document.getElementById('cpu-name-label-2d').textContent = `CPU (ライバル) ${!gameState.isPlayerTurn ? '★TP' : ''}`;

  document.getElementById('player-section-2d').classList.toggle('active', gameState.isPlayerTurn);
  document.getElementById('cpu-section-2d').classList.toggle('active', !gameState.isPlayerTurn);

  document.getElementById('player-life-2d').textContent = `♥ ${gameState.player.life}`;
  document.getElementById('player-concerto-2d').textContent = gameState.player.concertoCards.length;
  document.getElementById('player-concerto-zone-2d').textContent = gameState.player.concertoCards.length;
  document.getElementById('player-hand-count-2d').textContent = gameState.player.hand.length;
  document.getElementById('player-deck-count-2d').textContent = gameState.player.deck.length;
  document.getElementById('player-trash-count-2d').textContent = gameState.player.trash.length;
  document.getElementById('player-chardeck-count-2d').textContent = gameState.player.charDeck.length;

  document.getElementById('cpu-life-2d').textContent = `♥ ${gameState.cpu.life}`;
  document.getElementById('cpu-concerto-2d').textContent = gameState.cpu.concertoCards.length;
  document.getElementById('cpu-concerto-zone-2d').textContent = gameState.cpu.concertoCards.length;
  document.getElementById('cpu-hand-count-2d').textContent = gameState.cpu.hand.length;
  document.getElementById('cpu-deck-count-2d').textContent = gameState.cpu.deck.length;
  document.getElementById('cpu-trash-count-2d').textContent = gameState.cpu.trash.length;
  document.getElementById('cpu-chardeck-count-2d').textContent = gameState.cpu.charDeck.length;

  render2DCharZone('player-char-zone-2d', gameState.player.chars, true);
  render2DCharZone('cpu-char-zone-2d', gameState.cpu.chars, false);
  render2DArena();
}

function render2DCharZone(elementId, chars, isPlayer) {
  const container = document.getElementById(elementId);
  if (!container) return;
  container.innerHTML = '';

  const slots = [
    { key: 'back1', label: 'back' },
    { key: 'leader', label: 'leader' },
    { key: 'back2', label: 'back' }
  ];

  slots.forEach(s => {
    const slotDiv = document.createElement('div');
    slotDiv.className = `char-slot-2d ${s.label}`;
    if (isPlayer && gameState.switchMode && gameState.selectedCharSlot === s.key) {
      slotDiv.style.borderColor = 'var(--accent-gold)';
    }

    const charStack = chars[s.key];
    const topChar = charStack[charStack.length - 1];

    if (topChar) {
      const cardDiv = document.createElement('div');
      cardDiv.className = 'card char-card';
      cardDiv.innerHTML = `
        <div class="card-header">
          <span>Lv.${topChar.level}</span>
          <span>${topChar.name}</span>
        </div>
        <div style="font-size:0.55rem; color:var(--accent-gold);">${topChar.code}</div>
        <div class="card-skill">${s.key === 'leader' ? topChar.leaderSkill : topChar.skill}</div>
      `;

      cardDiv.onclick = () => {
        if (isPlayer && gameState.switchMode && !gameState.isBusy) {
          handleCharClickForSwitch(s.key);
        } else {
          openStackedCharModal(charStack, s.key === 'leader');
        }
      };

      slotDiv.appendChild(cardDiv);
    }
    container.appendChild(slotDiv);
  });
}

function render2DArena() {
  const pSlot = document.getElementById('player-action-slot-2d');
  const cSlot = document.getElementById('cpu-action-slot-2d');
  if (!pSlot || !cSlot) return;

  if (gameState.player.actionCardPlayed) {
    pSlot.innerHTML = '';
    if (gameState.player.isFacedDown) {
      pSlot.innerHTML = `<div class="card face-down"></div>`;
    } else {
      const card = gameState.player.actionCardPlayed;
      const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join('') : '';
      const cardDiv = document.createElement('div');
      cardDiv.className = 'card';
      cardDiv.setAttribute('data-color', card.color);
      cardDiv.innerHTML = `
        <div class="card-header"><span>[${card.color}]</span><span>コスト:${card.cost}</span></div>
        <div class="card-title">${card.name}</div>
        <div class="card-tags">${tagStr}</div>
        <div class="card-stats"><span>速:${card.speed}</span><span>威:${card.damage}</span></div>
      `;
      pSlot.appendChild(cardDiv);
    }
  } else {
    pSlot.innerHTML = `<span style="font-size: 0.75rem; color: var(--text-sub);">自分アクション</span>`;
  }

  if (gameState.cpu.actionCardPlayed) {
    cSlot.innerHTML = '';
    if (gameState.cpu.isFacedDown) {
      cSlot.innerHTML = `<div class="card face-down"></div>`;
    } else {
      const card = gameState.cpu.actionCardPlayed;
      const tagStr = card.tags ? card.tags.map(t => `【${t}】`).join('') : '';
      const cardDiv = document.createElement('div');
      cardDiv.className = 'card';
      cardDiv.setAttribute('data-color', card.color);
      cardDiv.innerHTML = `
        <div class="card-header"><span>[${card.color}]</span><span>コスト:${card.cost}</span></div>
        <div class="card-title">${card.name}</div>
        <div class="card-tags">${tagStr}</div>
        <div class="card-stats"><span>速:${card.speed}</span><span>威:${card.damage}</span></div>
      `;
      cSlot.appendChild(cardDiv);
    }
  } else {
    cSlot.innerHTML = `<span style="font-size: 0.75rem; color: var(--text-sub);">相手アクション</span>`;
  }
}