/**
 * Arena de Memorização — Gestão de Processos e Indicadores
 * 4 Mini-Games (Completa a Frase, Caça-Pegadinhas, Liga-Pares, Classificador Relâmpago)
 * + Modo Maratona + Baralho de Erros persistido em localStorage.
 */

(() => {
  'use strict';

  const STORAGE_KEY = 'arena_memorizacao_progress_v1';
  const VF_TIMER_SECONDS = 15;

  // Fallback automático caso ./mini-games.json não possa ser lido via file://
  const FALLBACK_MG_DATA = {
    titulo: 'Arena de Memorização — Gestão de Processos e Indicadores (Demo)',
    areas: [
      { id: 'area_1', nome: 'Área 1 — Paradigmas e Processos' },
      { id: 'area_2', nome: 'Área 2 — Indicadores e Avaliação' }
    ],
    itens: [
      {
        id: 'fb_mg1',
        area: 'area_1',
        tipo: 'lacuna',
        enunciado: 'Para Hammer e Champy, um processo cria uma ______ de valor para o cliente.',
        alternativas: ['saída', 'hierarquia', 'burocracia', 'planilha'],
        correta: 'saída',
        explicacao: 'Processos existem para entregar uma saída de valor percebida pelo cliente.'
      },
      {
        id: 'fb_mg2',
        area: 'area_1',
        tipo: 'verdadeiro_falso',
        rotulo_categoria: 'Paradigmas',
        enunciado: 'Na gestão moderna por processos, o organograma vertical supera a entrega horizontal de valor.',
        correta: false,
        explicacao: 'Falso / Antigo Paradigma! A visão atual foca no fluxo horizontal ponta a ponta.'
      },
      {
        id: 'fb_mg3',
        area: 'area_2',
        tipo: 'match',
        enunciado: 'Conecte os indicadores às suas definições:',
        pares: [
          { esquerda: 'Eficácia', direita: 'Atingir os objetivos esperados pelo cliente' },
          { esquerda: 'Eficiência', direita: 'Usar recursos da melhor forma possível' },
          { esquerda: 'Lead Time', direita: 'Tempo total do pedido até a entrega' }
        ],
        explicacao: 'Eficácia = resultado; Eficiência = uso de recursos; Lead Time = tempo total.'
      },
      {
        id: 'fb_mg4',
        area: 'area_2',
        tipo: 'classificacao',
        enunciado: 'Classifique: "Retrabalho por digitação duplicada de pedidos em dois sistemas".',
        opcoes: ['VRA - Manter', 'VEA - Otimizar', 'SVA - Minimizar/Eliminar'],
        correta: 'SVA - Minimizar/Eliminar',
        explicacao: 'SVA (Sem Valor Agregado): é desperdício e deve ser eliminado.'
      }
    ]
  };

  const mgState = {
    data: null,
    selectedArea: 'all', // 'all' | 'area_1' | 'area_2' | 'mixed'
    combo: 0,
    maxRoundCombo: 0,

    // Persistência localStorage
    masteredIds: new Set(),
    errorDeckIds: new Set(),

    // Estado da rodada atual
    currentMode: 'lacuna',
    queue: [],
    currentIndex: 0,
    roundCorrect: 0,
    roundErrorsAdded: 0,
    itemResolved: false,

    // Estado específico do Liga-Pares (match)
    selectedLeftIdx: null,
    matchedCount: 0,
    matchMistakes: 0,
    currentMatchPairs: [],

    // Estado específico do Timer (verdadeiro_falso)
    timerEnabled: true,
    timerPaused: false,
    timerRemainingMs: VF_TIMER_SECONDS * 1000,
    timerIntervalId: null,
    timerLastTick: 0
  };

  const dom = {
    // Header global
    masteryText: document.getElementById('global-mastery-text'),
    masteryFill: document.getElementById('global-mastery-fill'),

    // Hub
    mgJsonStatus: document.getElementById('mg-json-status'),
    filterPills: document.querySelectorAll('.filter-pill'),
    errorDeckCountPill: document.getElementById('error-deck-count-pill'),
    errorDeckDesc: document.getElementById('error-deck-desc'),
    btnReviewErrorsDeck: document.getElementById('btn-review-errors-deck'),
    mgCards: document.querySelectorAll('.mg-card'),

    // Tela Mini-Game
    screenMinigame: document.getElementById('screen-minigame'),
    mgModeBadge: document.getElementById('mg-mode-badge'),
    mgAreaBadge: document.getElementById('mg-area-badge'),
    mgProgress: document.getElementById('mg-progress'),
    btnMgFullscreen: document.getElementById('btn-mg-fullscreen'),
    btnMgExit: document.getElementById('btn-mg-exit'),

    mgTimerBox: document.getElementById('mg-timer-bar-box'),
    mgTimerLabel: document.getElementById('mg-timer-label'),
    mgTimerFill: document.getElementById('mg-timer-fill'),
    btnMgTimerToggle: document.getElementById('btn-mg-timer-toggle'),

    mgPromptArea: document.getElementById('mg-prompt-area'),
    mgInteractiveArea: document.getElementById('mg-interactive-area'),
    mgShortcutHint: document.getElementById('mg-shortcut-hint'),

    mgFeedbackCard: document.getElementById('mg-feedback-card'),
    mgFeedbackBadge: document.getElementById('mg-feedback-badge'),
    mgFeedbackDeckNote: document.getElementById('mg-feedback-deck-note'),
    mgFeedbackText: document.getElementById('mg-feedback-text'),
    btnMgNext: document.getElementById('btn-mg-next'),

    // Resumo
    mgSummaryBadge: document.getElementById('mg-summary-badge'),
    mgSummaryTitle: document.getElementById('mg-summary-title'),
    mgSummarySubtitle: document.getElementById('mg-summary-subtitle'),
    mgCompletionReward: document.getElementById('mg-completion-reward'),
    mgSumCorrect: document.getElementById('mg-sum-correct'),
    mgSumCombo: document.getElementById('mg-sum-combo'),
    mgSumMastery: document.getElementById('mg-sum-mastery'),
    mgSumErrors: document.getElementById('mg-sum-errors'),
    btnMgPlayAgain: document.getElementById('btn-mg-play-again'),
    btnMgBackHub: document.getElementById('btn-mg-back-hub')
  };

  // ==================== UTILITÁRIOS ====================
  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function getModeLabel(mode) {
    const labels = {
      lacuna: '✍️ Completa a Frase',
      verdadeiro_falso: '⚡ Caça-Pegadinhas',
      match: '🔗 Liga-Pares',
      classificacao: '🏷️ Classificador Relâmpago',
      maratona: '🏆 Modo Maratona',
      error_deck: '🎯 Revisão de Erros'
    };
    return labels[mode] || mode;
  }

  function getAreaLabel(areaId) {
    if (!mgState.data?.areas) return areaId;
    const found = mgState.data.areas.find((a) => a.id === areaId);
    return found ? found.nome.split('—')[0].trim() : areaId;
  }

  // ==================== PERSISTÊNCIA (localStorage) ====================
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      mgState.masteredIds = new Set(Array.isArray(parsed.masteredIds) ? parsed.masteredIds : []);
      mgState.errorDeckIds = new Set(Array.isArray(parsed.errorDeckIds) ? parsed.errorDeckIds : []);
    } catch (_) {
      mgState.masteredIds = new Set();
      mgState.errorDeckIds = new Set();
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          masteredIds: Array.from(mgState.masteredIds),
          errorDeckIds: Array.from(mgState.errorDeckIds)
        })
      );
    } catch (_) {
      // Ignora se localStorage estiver bloqueado
    }
  }

  function resetAllProgress() {
    const ok =
      typeof window.confirm === 'function'
        ? window.confirm('Deseja resetar toda a Maestria Global e o Baralho de Erros salvos?')
        : true;
    if (!ok) return;

    mgState.masteredIds = new Set();
    mgState.errorDeckIds = new Set();
    mgState.combo = 0;
    saveProgress();
    window.ArenaShell?.setHeaderCombo(0);
    refreshHubUI();
  }

  // ==================== CARREGAMENTO DE mini-games.json ====================
  function applyMiniGamesData(data, isFallback = false) {
    if (!data || !Array.isArray(data.itens) || data.itens.length === 0) {
      throw new Error('O JSON de mini-games precisa conter o array "itens" não vazio.');
    }
    mgState.data = data;

    if (dom.mgJsonStatus) {
      dom.mgJsonStatus.textContent = isFallback
        ? `Modo demonstração ativo (${data.itens.length} itens). Abra o jogo por um servidor local para carregar mini-games.json automaticamente.`
        : `${data.titulo || 'Arena de Memorização'} — ${data.itens.length} conceitos carregados (mini-games.json).`;
    }

    refreshHubUI();
  }

  async function loadDefaultMiniGamesJson() {
    try {
      const resp = await fetch('./mini-games.json', { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      applyMiniGamesData(data);
    } catch (_) {
      applyMiniGamesData(FALLBACK_MG_DATA, true);
    }
  }

  // ==================== ATUALIZAÇÃO DO HUB & MAESTRIA GLOBAL ====================
  function getFilteredItems(mode) {
    if (!mgState.data) return [];
    let items = mgState.data.itens;

    if (mgState.selectedArea === 'area_1' || mgState.selectedArea === 'area_2') {
      items = items.filter((it) => it.area === mgState.selectedArea);
    }

    if (mode === 'error_deck') {
      return shuffleArray(mgState.data.itens.filter((it) => mgState.errorDeckIds.has(it.id)));
    }

    if (mode !== 'maratona') {
      items = items.filter((it) => it.tipo === mode);
    }

    return shuffleArray(items);
  }

  function refreshHubUI() {
    if (!mgState.data) return;

    const totalItems = mgState.data.itens.length;
    const validIds = new Set(mgState.data.itens.map((i) => i.id));
    const masteredValidCount = Array.from(mgState.masteredIds).filter((id) => validIds.has(id)).length;
    const errorValidCount = Array.from(mgState.errorDeckIds).filter((id) => validIds.has(id)).length;

    // Atualiza barra de Maestria Global no Header
    const pct = totalItems > 0 ? Math.round((masteredValidCount / totalItems) * 100) : 0;
    if (dom.masteryText) dom.masteryText.textContent = `${masteredValidCount} / ${totalItems}`;
    if (dom.masteryFill) dom.masteryFill.style.width = `${pct}%`;

    // Atualiza Baralho de Erros
    if (dom.errorDeckCountPill) {
      dom.errorDeckCountPill.textContent = `${errorValidCount} pendente${errorValidCount === 1 ? '' : 's'}`;
    }
    if (dom.btnReviewErrorsDeck) {
      dom.btnReviewErrorsDeck.disabled = errorValidCount === 0;
    }
    if (dom.errorDeckDesc) {
      dom.errorDeckDesc.textContent =
        errorValidCount > 0
          ? `Você tem ${errorValidCount} conceito(s) no Baralho de Erros aguardando revisão ativa.`
          : 'Nenhum erro pendente no Baralho de Erros. Continue treinando!';
    }

    // Atualiza contadores dos 5 cards
    ['lacuna', 'verdadeiro_falso', 'match', 'classificacao', 'maratona'].forEach((mode) => {
      const count = getFilteredItems(mode).length;
      const badge = document.getElementById(`count-${mode}`);
      const card = document.querySelector(`.mg-card[data-mode="${mode}"]`);
      if (badge) badge.textContent = `${count} ite${count === 1 ? 'm' : 'ns'}`;
      if (card) card.disabled = count === 0;
    });
  }

  // ==================== TIMER DO CAÇA-PEGADINHAS (15s) ====================
  function stopTimer() {
    if (mgState.timerIntervalId) {
      clearInterval(mgState.timerIntervalId);
      mgState.timerIntervalId = null;
    }
  }

  function updateTimerDisplay() {
    if (!mgState.timerEnabled) {
      dom.mgTimerLabel.textContent = '⏱️ Timer desligado';
      dom.mgTimerFill.style.width = '100%';
      dom.btnMgTimerToggle.textContent = '▶️ Ligar Timer (15s)';
      return;
    }

    const secs = Math.max(0, Math.ceil(mgState.timerRemainingMs / 1000));
    const pct = Math.max(0, Math.min(100, (mgState.timerRemainingMs / (VF_TIMER_SECONDS * 1000)) * 100));
    dom.mgTimerLabel.textContent = mgState.timerPaused ? `⏸️ Pausado (${secs}s)` : `⏱️ ${secs}s restantes`;
    dom.mgTimerFill.style.width = `${pct}%`;
    dom.btnMgTimerToggle.textContent = mgState.timerPaused ? '🔌 Desligar Timer' : '⏸️ Pausar Timer';
  }

  function startVfTimer() {
    stopTimer();
    mgState.timerRemainingMs = VF_TIMER_SECONDS * 1000;
    mgState.timerPaused = false;
    mgState.timerLastTick = Date.now();
    updateTimerDisplay();

    if (!mgState.timerEnabled) return;

    mgState.timerIntervalId = setInterval(() => {
      if (!mgState.timerEnabled || mgState.timerPaused || mgState.itemResolved) return;
      const now = Date.now();
      const delta = now - mgState.timerLastTick;
      mgState.timerLastTick = now;
      mgState.timerRemainingMs = Math.max(0, mgState.timerRemainingMs - delta);
      updateTimerDisplay();

      if (mgState.timerRemainingMs <= 0) {
        stopTimer();
        const item = mgState.queue[mgState.currentIndex];
        if (item && !mgState.itemResolved) {
          resolveItem(item, false, 'Tempo esgotado! ');
        }
      }
    }, 200);
  }

  function toggleTimerState() {
    if (!mgState.timerEnabled) {
      mgState.timerEnabled = true;
      startVfTimer();
    } else if (!mgState.timerPaused) {
      mgState.timerPaused = true;
      updateTimerDisplay();
    } else {
      mgState.timerEnabled = false;
      stopTimer();
      updateTimerDisplay();
    }
  }

  // ==================== EXECUÇÃO DOS 4 MINI-GAMES ====================
  function startMiniGame(mode) {
    const queue = getFilteredItems(mode);
    if (queue.length === 0) return;

    mgState.currentMode = mode;
    mgState.queue = queue;
    mgState.currentIndex = 0;
    mgState.roundCorrect = 0;
    mgState.roundErrorsAdded = 0;
    mgState.maxRoundCombo = mgState.combo;

    window.ArenaShell?.showScreen('minigame');
    renderCurrentMiniGameItem();
  }

  function renderCurrentMiniGameItem() {
    stopTimer();
    const item = mgState.queue[mgState.currentIndex];
    if (!item) {
      finishMiniGameRound();
      return;
    }

    mgState.itemResolved = false;
    dom.mgFeedbackCard.classList.add('hidden');
    dom.mgModeBadge.textContent =
      mgState.currentMode === 'maratona' || mgState.currentMode === 'error_deck'
        ? `${getModeLabel(mgState.currentMode)} • ${getModeLabel(item.tipo)}`
        : getModeLabel(item.tipo);
    dom.mgAreaBadge.textContent = getAreaLabel(item.area);
    dom.mgProgress.textContent = `${mgState.currentIndex + 1} / ${mgState.queue.length}`;

    dom.mgPromptArea.innerHTML = '';
    dom.mgInteractiveArea.innerHTML = '';
    dom.mgTimerBox.classList.add('hidden');

    if (item.tipo === 'lacuna') {
      renderLacuna(item);
    } else if (item.tipo === 'verdadeiro_falso') {
      renderVerdadeiroFalso(item);
    } else if (item.tipo === 'match') {
      renderMatch(item);
    } else if (item.tipo === 'classificacao') {
      renderClassificacao(item);
    }
  }

  // 1. Completa a Frase (tipo: "lacuna")
  function renderLacuna(item) {
    const highlighted = escapeHtml(item.enunciado).replace(
      /_{3,}/g,
      '<span class="mg-blank-slot blank-slot">______</span>'
    );
    dom.mgPromptArea.innerHTML = `<p class="mg-prompt-text">${highlighted}</p>`;

    const grid = document.createElement('div');
    grid.className = 'mg-options-grid';

    const shuffled = shuffleArray(item.alternativas);
    shuffled.forEach((altText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mg-opt-btn';
      btn.dataset.choice = altText;
      btn.dataset.shortcut = String(idx + 1);
      btn.innerHTML = `<span class="kbd-cap">${idx + 1}</span><span>${escapeHtml(altText)}</span>`;
      btn.addEventListener('click', () => handleLacunaChoice(item, altText, btn, grid));
      grid.appendChild(btn);
    });

    dom.mgInteractiveArea.appendChild(grid);
    dom.mgShortcutHint.textContent = 'Atalhos de teclado: teclas 1, 2, 3 ou 4 para responder.';
  }

  function handleLacunaChoice(item, chosenText, clickedBtn, gridEl) {
    if (mgState.itemResolved) return;
    const isCorrect = chosenText === item.correta;
    const blankEls = dom.mgPromptArea.querySelectorAll('.mg-blank-slot');
    const correctParts = blankEls.length > 1
      ? item.correta.split(/\s*\/\s*/)
      : [item.correta];

    blankEls.forEach((blankEl, index) => {
      blankEl.textContent = correctParts[index] || item.correta;
      blankEl.classList.add(isCorrect ? 'blank-slot--filled-ok' : 'blank-slot--filled-err');
    });

    gridEl.querySelectorAll('.mg-opt-btn').forEach((b) => {
      b.disabled = true;
      if (b.dataset.choice === item.correta) b.classList.add('mg-opt-btn--correct');
      else if (b === clickedBtn && !isCorrect) b.classList.add('mg-opt-btn--wrong');
    });

    resolveItem(item, isCorrect);
  }

  // 2. Caça-Pegadinhas (tipo: "verdadeiro_falso")
  function renderVerdadeiroFalso(item) {
    dom.mgTimerBox.classList.remove('hidden');
    dom.mgPromptArea.innerHTML = `
      <div class="vf-fast-card">
        ${item.rotulo_categoria ? `<span class="vf-fast-cat">${escapeHtml(item.rotulo_categoria)}</span>` : ''}
        <p class="mg-prompt-text">${escapeHtml(item.enunciado)}</p>
      </div>
    `;

    const actions = document.createElement('div');
    actions.className = 'vf-fast-actions';

    const btnTrue = document.createElement('button');
    btnTrue.type = 'button';
    btnTrue.className = 'vf-big-btn vf-big-btn--true';
    btnTrue.dataset.vf = 'true';
    btnTrue.innerHTML = `
      <span>✅ Verdadeiro / Visão Atual</span>
      <span class="kbd-cap">V ou ←</span>
    `;

    const btnFalse = document.createElement('button');
    btnFalse.type = 'button';
    btnFalse.className = 'vf-big-btn vf-big-btn--false';
    btnFalse.dataset.vf = 'false';
    btnFalse.innerHTML = `
      <span>🚨 Falso / Antigo Paradigma (Pegadinha)</span>
      <span class="kbd-cap">F ou →</span>
    `;

    btnTrue.addEventListener('click', () => handleVfFastChoice(item, true, actions));
    btnFalse.addEventListener('click', () => handleVfFastChoice(item, false, actions));

    actions.appendChild(btnTrue);
    actions.appendChild(btnFalse);
    dom.mgInteractiveArea.appendChild(actions);
    dom.mgShortcutHint.textContent = 'Atalhos: V / ← (Verdadeiro) ou F / → (Falso).';

    startVfTimer();
  }

  function handleVfFastChoice(item, chosenBool, actionsEl) {
    if (mgState.itemResolved) return;
    stopTimer();
    const isCorrect = chosenBool === item.correta;

    actionsEl.querySelectorAll('button').forEach((btn) => {
      btn.disabled = true;
      const val = btn.dataset.vf === 'true';
      if (val === item.correta) btn.classList.add('mg-opt-btn--correct');
      else if (val === chosenBool && !isCorrect) btn.classList.add('mg-opt-btn--wrong');
    });

    resolveItem(item, isCorrect);
  }

  // 3. Liga-Pares (tipo: "match")
  function renderMatch(item) {
    dom.mgPromptArea.innerHTML = `<p class="mg-prompt-text">${escapeHtml(item.enunciado)}</p>`;

    mgState.selectedLeftIdx = null;
    mgState.matchedCount = 0;
    mgState.matchMistakes = 0;
    mgState.currentMatchPairs = item.pares;

    const board = document.createElement('div');
    board.className = 'match-board';

    const colLeft = document.createElement('div');
    colLeft.className = 'match-col';
    colLeft.innerHTML = '<div class="match-col__title">Conceito / Modelo</div>';

    const colRight = document.createElement('div');
    colRight.className = 'match-col';
    colRight.innerHTML = '<div class="match-col__title">Definição / Fórmula</div>';

    // Esquerda fixa
    item.pares.forEach((par, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'match-item match-item--left';
      btn.dataset.pairIdx = String(idx);
      btn.textContent = par.esquerda;
      btn.addEventListener('click', () => handleMatchLeftClick(idx, btn, board));
      colLeft.appendChild(btn);
    });

    // Direita embaralhada
    const rightEntries = shuffleArray(item.pares.map((par, idx) => ({ text: par.direita, pairIdx: idx })));
    rightEntries.forEach((entry) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'match-item match-item--right';
      btn.dataset.pairIdx = String(entry.pairIdx);
      btn.textContent = entry.text;
      btn.addEventListener('click', () => handleMatchRightClick(item, entry.pairIdx, btn, board));
      colRight.appendChild(btn);
    });

    board.appendChild(colLeft);
    board.appendChild(colRight);
    dom.mgInteractiveArea.appendChild(board);
    dom.mgShortcutHint.textContent =
      'Clique em um item da esquerda e depois no par correspondente da direita. (>1 erro envia ao Baralho de Erros).';
  }

  function handleMatchLeftClick(pairIdx, btnEl, boardEl) {
    if (mgState.itemResolved || btnEl.disabled) return;
    boardEl.querySelectorAll('.match-item--left').forEach((b) => b.classList.remove('match-item--selected'));
    btnEl.classList.add('match-item--selected');
    mgState.selectedLeftIdx = pairIdx;
  }

  function handleMatchRightClick(item, rightPairIdx, rightBtn, boardEl) {
    if (mgState.itemResolved || rightBtn.disabled || mgState.selectedLeftIdx === null) return;

    const leftIdx = mgState.selectedLeftIdx;
    const leftBtn = boardEl.querySelector(`.match-item--left[data-pair-idx="${leftIdx}"]`);

    if (leftIdx === rightPairIdx) {
      // Acerto: trava os dois em verde
      if (leftBtn) {
        leftBtn.disabled = true;
        leftBtn.classList.remove('match-item--selected');
        leftBtn.classList.add('match-item--locked');
      }
      rightBtn.disabled = true;
      rightBtn.classList.add('match-item--locked');
      mgState.selectedLeftIdx = null;
      mgState.matchedCount += 1;
      window.ArenaShell?.playSfx('attack');

      if (mgState.matchedCount === mgState.currentMatchPairs.length) {
        const passedCleanly = mgState.matchMistakes <= 1;
        const prefix =
          mgState.matchMistakes > 1
            ? `Pares concluídos com ${mgState.matchMistakes} erros (enviado ao Baralho de Erros). `
            : '';
        resolveItem(item, passedCleanly, prefix);
      }
    } else {
      // Erro: pisca em vermelho e permite tentar novamente
      mgState.matchMistakes += 1;
      mgState.selectedLeftIdx = null;
      window.ArenaShell?.playSfx('hit');

      if (leftBtn) {
        leftBtn.classList.remove('match-item--selected');
        leftBtn.classList.add('match-item--flash-err');
      }
      rightBtn.classList.add('match-item--flash-err');

      setTimeout(() => {
        if (leftBtn) leftBtn.classList.remove('match-item--flash-err');
        rightBtn.classList.remove('match-item--flash-err');
      }, 450);
    }
  }

  // 4. Classificador Relâmpago (tipo: "classificacao")
  function renderClassificacao(item) {
    dom.mgPromptArea.innerHTML = `<p class="mg-prompt-text">${escapeHtml(item.enunciado)}</p>`;

    const grid = document.createElement('div');
    grid.className = 'mg-options-grid';

    item.opcoes.forEach((optText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mg-opt-btn';
      btn.dataset.choice = optText;
      btn.dataset.shortcut = String(idx + 1);
      btn.innerHTML = `<span class="kbd-cap">${idx + 1}</span><span>${escapeHtml(optText)}</span>`;
      btn.addEventListener('click', () => handleClassificacaoChoice(item, optText, btn, grid));
      grid.appendChild(btn);
    });

    dom.mgInteractiveArea.appendChild(grid);
    dom.mgShortcutHint.textContent = `Atalhos de teclado: teclas 1 a ${item.opcoes.length} para classificar.`;
  }

  function handleClassificacaoChoice(item, chosenOpt, clickedBtn, gridEl) {
    if (mgState.itemResolved) return;
    const isCorrect = chosenOpt === item.correta;

    gridEl.querySelectorAll('.mg-opt-btn').forEach((b) => {
      b.disabled = true;
      if (b.dataset.choice === item.correta) b.classList.add('mg-opt-btn--correct');
      else if (b === clickedBtn && !isCorrect) b.classList.add('mg-opt-btn--wrong');
    });

    resolveItem(item, isCorrect);
  }

  // ==================== RESOLUÇÃO, COMBO E FEEDBACK ====================
  function resolveItem(item, isSuccess, prefixMessage = '') {
    mgState.itemResolved = true;
    stopTimer();

    if (isSuccess) {
      mgState.combo += 1;
      mgState.maxRoundCombo = Math.max(mgState.maxRoundCombo, mgState.combo);
      mgState.roundCorrect += 1;
      mgState.masteredIds.add(item.id);
      mgState.errorDeckIds.delete(item.id);
      window.ArenaShell?.playSfx('attack');
    } else {
      mgState.combo = 0;
      mgState.roundErrorsAdded += 1;
      mgState.errorDeckIds.add(item.id);
      window.ArenaShell?.playSfx('hit');
    }

    window.ArenaShell?.setHeaderCombo(mgState.combo);
    saveProgress();
    refreshHubUI();

    dom.mgFeedbackCard.classList.remove('hidden', 'mg-feedback--win', 'mg-feedback--loss');
    dom.mgFeedbackCard.classList.add(isSuccess ? 'mg-feedback--win' : 'mg-feedback--loss');

    dom.mgFeedbackBadge.className = `analysis-badge ${isSuccess ? 'analysis-badge--win' : 'analysis-badge--loss'}`;
    dom.mgFeedbackBadge.textContent = isSuccess ? '✅ CONCEITO DOMINADO!' : '⚠️ REFORÇO NECESSÁRIO';

    dom.mgFeedbackDeckNote.classList.toggle('hidden', isSuccess);
    const explanation = `${prefixMessage}${item.explicacao || ''}`;
    dom.mgFeedbackText.textContent = item.fonte
      ? `${explanation}${explanation ? '\n\n' : ''}Fonte: ${item.fonte}`
      : explanation;

    const isLast = mgState.currentIndex >= mgState.queue.length - 1;
    dom.btnMgNext.textContent = isLast ? 'Concluir Rodada →' : 'Próxima →';
  }

  function advanceMiniGame() {
    mgState.currentIndex += 1;
    if (mgState.currentIndex < mgState.queue.length) {
      renderCurrentMiniGameItem();
    } else {
      finishMiniGameRound();
    }
  }

  function finishMiniGameRound() {
    stopTimer();
    window.ArenaShell?.playSfx('victory');

    const total = mgState.queue.length;
    const totalGlobal = mgState.data?.itens.length || 0;
    const masteredCount = mgState.data.itens.filter((item) => mgState.masteredIds.has(item.id)).length;
    const hasMasteredAll = totalGlobal > 0 && masteredCount === totalGlobal;

    dom.mgSummaryBadge.textContent = hasMasteredAll ? 'RECOMPENSA DESBLOQUEADA' : 'TREINO CONCLUÍDO';
    dom.mgSummaryTitle.textContent = hasMasteredAll ? '🏅 Gatinha Esperta!' : 'Rodada Finalizada!';
    dom.mgCompletionReward.classList.toggle('hidden', !hasMasteredAll);
    dom.mgSummarySubtitle.textContent = `Modo: ${getModeLabel(mgState.currentMode)}`;
    dom.mgSumCorrect.textContent = `${mgState.roundCorrect}/${total}`;
    dom.mgSumCombo.textContent = `${mgState.maxRoundCombo}x`;
    dom.mgSumMastery.textContent = `${masteredCount}/${totalGlobal}`;
    dom.mgSumErrors.textContent = String(mgState.errorDeckIds.size);

    window.ArenaShell?.showScreen('mgSummary');
  }

  // ==================== ATALHOS DE TECLADO ====================
  function handleGlobalKeydown(ev) {
    if (!dom.screenMinigame || !dom.screenMinigame.classList.contains('screen--active')) return;
    if (ev.target && ['INPUT', 'TEXTAREA'].includes(ev.target.tagName)) return;

    const item = mgState.queue[mgState.currentIndex];
    if (!item) return;

    if (mgState.itemResolved) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        advanceMiniGame();
      }
      return;
    }

    if ((item.tipo === 'lacuna' || item.tipo === 'classificacao') && ['1', '2', '3', '4'].includes(ev.key)) {
      const btn = dom.mgInteractiveArea.querySelector(`.mg-opt-btn[data-shortcut="${ev.key}"]`);
      if (btn && !btn.disabled) {
        ev.preventDefault();
        btn.click();
      }
    } else if (item.tipo === 'verdadeiro_falso') {
      const k = ev.key.toLowerCase();
      if (k === 'v' || ev.key === 'ArrowLeft') {
        const btnT = dom.mgInteractiveArea.querySelector('button[data-vf="true"]');
        if (btnT && !btnT.disabled) {
          ev.preventDefault();
          btnT.click();
        }
      } else if (k === 'f' || ev.key === 'ArrowRight') {
        const btnF = dom.mgInteractiveArea.querySelector('button[data-vf="false"]');
        if (btnF && !btnF.disabled) {
          ev.preventDefault();
          btnF.click();
        }
      }
    }
  }

  // ==================== EVENT LISTENERS ====================
  dom.filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      dom.filterPills.forEach((p) => p.classList.remove('filter-pill--active'));
      pill.classList.add('filter-pill--active');
      mgState.selectedArea = pill.dataset.area || 'all';
      refreshHubUI();
    });
  });

  dom.mgCards.forEach((card) => {
    card.addEventListener('click', () => {
      const mode = card.dataset.mode;
      if (mode) startMiniGame(mode);
    });
  });

  dom.btnReviewErrorsDeck?.addEventListener('click', () => startMiniGame('error_deck'));
  dom.btnMgNext?.addEventListener('click', advanceMiniGame);
  dom.btnMgTimerToggle?.addEventListener('click', toggleTimerState);

  dom.btnMgExit?.addEventListener('click', () => {
    stopTimer();
    window.ArenaShell?.showScreen('hub');
  });

  dom.btnMgFullscreen?.addEventListener('click', () => {
    window.ArenaShell?.toggleScreenFullscreen(dom.screenMinigame);
  });

  dom.btnMgPlayAgain?.addEventListener('click', () => startMiniGame(mgState.currentMode));
  dom.btnMgBackHub?.addEventListener('click', () => window.ArenaShell?.showScreen('hub'));

  document.addEventListener('keydown', handleGlobalKeydown);

  window.ArenaShell?.onReturnToHub(stopTimer);
  window.ArenaShell?.onResetProgress(resetAllProgress);

  loadProgress();
  loadDefaultMiniGamesJson();
})();
