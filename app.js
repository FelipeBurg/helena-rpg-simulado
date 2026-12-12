/**
 * Helena vs. Claudião — Motor de Batalha RPG & Shell de Navegação SPA
 * Arquitetura em JavaScript puro (ES6+), sem dependências externas.
 */

(() => {
  'use strict';

  // ==================== CONSTANTES DE BALANCEAMENTO ====================
  const HELENA_MAX_HP = 120;
  const BASE_DAMAGE_SUBBOSS = 100;
  const BASE_DAMAGE_CLAUDIAO = 150;
  const ENEMY_COUNTER_DAMAGE = 26;
  const STAGE_CLEAR_HEAL = 15;
  const MAX_DRAGON_CHARGES = 2;

  // Fallback compacto caso o index.html seja aberto direto via file://
  const FALLBACK_RPG_DATA = {
    titulo_simulado: 'Crônicas da Lógica & Código (Modo Demonstração)',
    materia: 'Tecnologia, Algoritmos e Lógica',
    modulos: [
      {
        id: 'logica_booleana',
        nome: 'Lógica Proposicional & Booleana',
        chefe: {
          nome: 'Sentinela Booleano',
          titulo: 'Guardião das Portas Lógicas',
          tipo_visual: 'sentinel',
          chefe_final: false,
          falas: ['Verdadeiro ou Falso? Meu circuito não admite hesitação, Helena!']
        }
      },
      {
        id: 'redes_seguranca',
        nome: 'Arquitetura & Exame Final',
        chefe: {
          nome: 'Claudião, o Carrasco do Exame',
          titulo: 'Chefe Final da Banca Examinadora',
          tipo_visual: 'claudiao',
          chefe_final: true,
          falas: ['Muahaha! Você acha que está preparado para vencer meu exame?']
        }
      }
    ],
    questoes: [
      {
        id: 'fb_q1',
        modulo_id: 'logica_booleana',
        tipo: 'multipla_escolha',
        enunciado: 'Qual é a negação lógica de P → Q ("Se o servidor cai, então o alerta dispara")?',
        alternativas: [
          { letra: 'A', texto: '~P → ~Q' },
          { letra: 'B', texto: 'P ∧ ~Q' },
          { letra: 'C', texto: '~Q → ~P' },
          { letra: 'D', texto: '~P ∨ Q' }
        ],
        resposta_correta: 'B',
        dica_pergaminho: 'Uma promessa só quebra quando a condição inicial acontece e o resultado prometido falha.',
        explicacao_detalhada: {
          resumo_correta: '~(P → Q) equivale a P ∧ ~Q.',
          itens: {
            A: 'Incorreta. ~P → ~Q é a inversa, não a negação.',
            B: 'Correta! P verdadeiro e Q falso invalida a condicional.',
            C: 'Incorreta. ~Q → ~P é a contrapositiva equivalente.',
            D: 'Incorreta. ~P ∨ Q equivale à própria condicional.'
          }
        }
      },
      {
        id: 'fb_q2',
        modulo_id: 'redes_seguranca',
        tipo: 'vf_sequencia',
        enunciado: 'Julgue as sentenças finais de Claudião:',
        sentencas: [
          { id: 1, texto: 'O protocolo HTTPS usa TLS/SSL para criptografar dados em trânsito.', correta: true },
          { id: 2, texto: 'Inserir no início de uma lista encadeada com head leva O(n).', correta: false },
          { id: 3, texto: 'O DNS traduz nomes de domínio legíveis em endereços IP.', correta: true }
        ],
        dica_pergaminho: 'Na cabeça da lista encadeada basta atualizar dois ponteiros em tempo constante.',
        explicacao_detalhada: {
          resumo_correta: 'Sequência correta: V, F, V.',
          sentencas: {
            '1': 'Verdadeira. HTTPS encapsula HTTP sobre TLS.',
            '2': 'Falsa! Inserir no início com ponteiro head é O(1).',
            '3': 'Verdadeira. DNS resolve domínios para IPs.'
          }
        }
      }
    ]
  };

  // ==================== ESTADO GLOBAL DA APLICAÇÃO ====================
  const state = {
    examData: null,
    modulesMap: new Map(),
    sfxEnabled: true,
    audioCtx: null,

    isWeakPointsMode: false,
    helenaHp: HELENA_MAX_HP,
    score: 0,
    combo: 0,
    maxCombo: 0,
    dragonCharges: MAX_DRAGON_CHARGES,
    dragonUsedThisTurn: false,

    stages: [],
    currentStageIdx: 0,
    enemyHp: 0,
    enemyMaxHp: 0,
    turnNumber: 0,
    initialQuestionCount: 0,

    reviewPoolForClaudiao: [],
    weakQuestionIds: new Set(),
    masteredQuestionIds: new Set(),
    firstAttemptStats: new Map(),
    totalAttempts: 0,
    totalCorrectAttempts: 0,

    currentEntry: null,
    vfSelections: {},
    vfLockedIds: new Set(),
    eliminatedLetters: new Set(),
    turnResolved: false
  };

  const shellHooks = {
    returnToHubCallbacks: [],
    resetCallbacks: []
  };

  // ==================== REFERÊNCIAS DO DOM ====================
  const dom = {
    screens: {
      hub: document.getElementById('screen-hub'),
      start: document.getElementById('screen-start'),
      battle: document.getElementById('screen-battle'),
      report: document.getElementById('screen-report'),
      minigame: document.getElementById('screen-minigame'),
      mgSummary: document.getElementById('screen-mg-summary')
    },

    // Header Global e Hub
    btnGoHub: document.getElementById('btn-go-hub'),
    globalComboValue: document.getElementById('global-combo-value'),
    btnResetProgress: document.getElementById('btn-reset-progress'),
    hubRpgStatus: document.getElementById('hub-rpg-status'),
    btnOpenRpg: document.getElementById('btn-open-rpg'),
    btnBackFromRpgStart: document.getElementById('btn-back-from-rpg-start'),
    btnReportToHub: document.getElementById('btn-report-to-hub'),

    // Briefing RPG
    startSubtitle: document.getElementById('start-subtitle'),
    startModulesList: document.getElementById('start-modules-list'),
    jsonAlert: document.getElementById('json-load-alert'),
    jsonAlertText: document.getElementById('json-load-alert-text'),
    btnStartGame: document.getElementById('btn-start-game'),

    // HUD RPG
    hudModuleBadge: document.getElementById('hud-module-badge'),
    hudProgress: document.getElementById('hud-progress'),
    hudScoreValue: document.getElementById('hud-score-value'),
    btnBattleFullscreen: document.getElementById('btn-battle-fullscreen'),
    btnToggleSfx: document.getElementById('btn-toggle-sfx'),
    btnQuitBattle: document.getElementById('btn-quit-battle'),

    // Arena RPG
    dragonOverlay: document.getElementById('dragon-overlay'),
    damageLayer: document.getElementById('damage-layer'),
    bossTaunt: document.getElementById('boss-taunt'),
    bossTauntSpeaker: document.getElementById('boss-taunt-speaker'),
    bossTauntText: document.getElementById('boss-taunt-text'),

    svgHelena: document.getElementById('svg-helena'),
    helenaHpFill: document.getElementById('helena-hp-fill'),
    helenaHpText: document.getElementById('helena-hp-text'),
    comboBadge: document.getElementById('combo-badge'),
    comboCount: document.getElementById('combo-count'),

    enemyName: document.getElementById('enemy-name'),
    enemyTitle: document.getElementById('enemy-title'),
    enemyShieldBadge: document.getElementById('enemy-shield-badge'),
    enemyReviewCount: document.getElementById('enemy-review-count'),
    enemyHpFill: document.getElementById('enemy-hp-fill'),
    enemyHpText: document.getElementById('enemy-hp-text'),
    enemyAura: document.getElementById('enemy-aura'),
    enemySvgHost: document.getElementById('enemy-svg-host'),

    // Questão RPG
    questionPanel: document.getElementById('question-panel'),
    qTypeBadge: document.getElementById('q-type-badge'),
    qModuleBadge: document.getElementById('q-module-badge'),
    qReviewBadge: document.getElementById('q-review-badge'),
    btnDragonCall: document.getElementById('btn-dragon-call'),
    dragonChargesBadge: document.getElementById('dragon-charges-badge'),
    qEnunciado: document.getElementById('q-enunciado'),
    scrollHint: document.getElementById('scroll-hint'),
    scrollHintText: document.getElementById('scroll-hint-text'),
    afirmativasBox: document.getElementById('afirmativas-box'),
    answerArea: document.getElementById('answer-area'),
    vfSubmitBar: document.getElementById('vf-submit-bar'),
    btnSubmitVf: document.getElementById('btn-submit-vf'),

    // Card de Análise RPG
    analysisPanel: document.getElementById('analysis-panel'),
    analysisBadge: document.getElementById('analysis-badge'),
    analysisTitle: document.getElementById('analysis-title'),
    analysisCombatStats: document.getElementById('analysis-combat-stats'),
    analysisReviewNotice: document.getElementById('analysis-review-notice'),
    analysisCorrectSummary: document.getElementById('analysis-correct-summary'),
    analysisItemsList: document.getElementById('analysis-items-list'),
    btnNextTurn: document.getElementById('btn-next-turn'),

    // Relatório RPG
    reportOutcomeBadge: document.getElementById('report-outcome-badge'),
    reportTitle: document.getElementById('report-title'),
    reportSubtitle: document.getElementById('report-subtitle'),
    kpiScore: document.getElementById('kpi-score'),
    kpiCombo: document.getElementById('kpi-combo'),
    kpiAccuracy: document.getElementById('kpi-accuracy'),
    kpiMastered: document.getElementById('kpi-mastered'),
    topicDiagnosisList: document.getElementById('topic-diagnosis-list'),
    exportFeedback: document.getElementById('export-feedback'),
    btnReviewWeak: document.getElementById('btn-review-weak'),
    btnExportReport: document.getElementById('btn-export-report'),
    btnRestartFull: document.getElementById('btn-restart-full')
  };

  // ==================== SHELL COMPARTILHADO (HUB + MINI-GAMES) ====================
  function showScreen(screenKey) {
    const nextScreen = dom.screens[screenKey];
    if (document.fullscreenElement && document.fullscreenElement !== nextScreen) {
      document.exitFullscreen().catch((error) => console.error('Não foi possível sair da tela cheia.', error));
    }

    document.querySelectorAll('.screen--pseudo-fullscreen').forEach((screen) => {
      if (screen !== nextScreen) screen.classList.remove('screen--pseudo-fullscreen');
    });

    Object.values(dom.screens).forEach((el) => el && el.classList.remove('screen--active'));
    if (nextScreen) {
      nextScreen.classList.add('screen--active');
    }
    syncFullscreenButtons();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function syncFullscreenButtons() {
    const appShell = document.querySelector('.app-shell');
    appShell?.classList.toggle('app-shell--pseudo-fullscreen', Boolean(document.querySelector('.screen--pseudo-fullscreen')));

    document.querySelectorAll('[data-fullscreen-target]').forEach((button) => {
      const target = document.querySelector(button.dataset.fullscreenTarget);
      const isFullscreen =
        target &&
        (document.fullscreenElement === target || target.classList.contains('screen--pseudo-fullscreen'));
      const label = isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia';

      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(Boolean(isFullscreen)));
      button.title = label;
    });
  }

  async function toggleScreenFullscreen(screen) {
    if (document.fullscreenElement === screen) {
      await document.exitFullscreen();
      return;
    }

    if (screen.classList.contains('screen--pseudo-fullscreen')) {
      screen.classList.remove('screen--pseudo-fullscreen');
      syncFullscreenButtons();
      return;
    }

    if (screen.requestFullscreen) {
      try {
        await screen.requestFullscreen();
        return;
      } catch (_) {
        screen.classList.add('screen--pseudo-fullscreen');
        syncFullscreenButtons();
        return;
      }
    }

    screen.classList.add('screen--pseudo-fullscreen');
    syncFullscreenButtons();
  }

  document.addEventListener('fullscreenchange', syncFullscreenButtons);

  function setHeaderCombo(val) {
    if (dom.globalComboValue) {
      dom.globalComboValue.textContent = `${val}x`;
    }
  }

  function goToHub() {
    shellHooks.returnToHubCallbacks.forEach((fn) => fn());
    showScreen('hub');
  }

  // ==================== EFEITOS SONOROS SINTETIZADOS ====================
  function playSfx(type) {
    if (!state.sfxEnabled) return;
    try {
      const AudioContextRef = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextRef) return;
      if (!state.audioCtx) state.audioCtx = new AudioContextRef();
      const ctx = state.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'attack') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.14);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
      } else if (type === 'hit') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(170, now);
        osc.frequency.exponentialRampToValueAtTime(65, now + 0.22);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'dragon') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(110, now);
        osc.frequency.linearRampToValueAtTime(290, now + 0.25);
        osc.frequency.exponentialRampToValueAtTime(85, now + 0.65);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
        osc.start(now);
        osc.stop(now + 0.7);
      } else if (type === 'victory') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(freq, now + idx * 0.09);
          g.gain.setValueAtTime(0.12, now + idx * 0.09);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.3);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + idx * 0.09);
          o.stop(now + idx * 0.09 + 0.3);
        });
      }
    } catch (_) {
      // Silencioso caso áudio automático esteja bloqueado
    }
  }

  window.ArenaShell = {
    showScreen,
    setHeaderCombo,
    playSfx,
    toggleScreenFullscreen,
    onReturnToHub: (fn) => shellHooks.returnToHubCallbacks.push(fn),
    onResetProgress: (fn) => shellHooks.resetCallbacks.push(fn)
  };

  // ==================== AVATARES SVG DOS CHEFES ====================
  function getBossSvgMarkup(visualType) {
    if (visualType === 'sentinel') {
      return `
        <svg class="character-svg" viewBox="0 0 160 160" role="img" aria-label="Sentinela Booleano">
          <ellipse cx="80" cy="145" rx="42" ry="8" fill="rgba(244,63,94,0.22)" />
          <polygon points="80,18 128,46 120,114 80,136 40,114 32,46" fill="#1e293b" stroke="#fb7185" stroke-width="2.5" />
          <polygon points="80,32 110,50 105,104 80,120 55,104 50,50" fill="#0f172a" stroke="#f43f5e" stroke-width="1.5" />
          <rect x="52" y="56" width="56" height="18" rx="6" fill="#4c0519" stroke="#fb7185" stroke-width="1.5" />
          <circle cx="67" cy="65" r="4.5" fill="#fb7185" />
          <circle cx="93" cy="65" r="4.5" fill="#fb7185" />
          <text x="80" y="99" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="14" font-weight="700">1 ⊕ 0</text>
        </svg>`;
    }

    if (visualType === 'architect') {
      return `
        <svg class="character-svg" viewBox="0 0 160 160" role="img" aria-label="Arquiteto Recursivo">
          <ellipse cx="80" cy="145" rx="42" ry="8" fill="rgba(168,85,247,0.25)" />
          <circle cx="80" cy="76" r="50" fill="none" stroke="#c084fc" stroke-width="2" stroke-dasharray="10 6" />
          <circle cx="80" cy="76" r="36" fill="#1e1b4b" stroke="#a855f7" stroke-width="2.5" />
          <polygon points="80,44 106,88 54,88" fill="#312e81" stroke="#e9d5ff" stroke-width="2" />
          <circle cx="80" cy="72" r="9" fill="#f43f5e" />
          <circle cx="80" cy="72" r="3.5" fill="#fef08a" />
          <text x="80" y="132" text-anchor="middle" fill="#d8b4fe" font-family="monospace" font-size="12" font-weight="700">O(log n)</text>
        </svg>`;
    }

    return `
      <svg class="character-svg character-svg--claudiao" viewBox="0 0 180 180" role="img" aria-label="Claudião, o Chefe Final do Exame">
        <defs>
          <linearGradient id="claudiaoArmor" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#991b1b" />
            <stop offset="100%" stop-color="#1e1b4b" />
          </linearGradient>
        </defs>
        <ellipse cx="90" cy="162" rx="54" ry="10" fill="rgba(225,29,72,0.34)" />
        <path d="M40 58 L16 148 L164 148 L140 58 Z" fill="#4c0519" stroke="#f43f5e" stroke-width="2" />
        <polygon points="32,68 58,48 66,82 34,86" fill="#7f1d1d" stroke="#fb7185" stroke-width="2" />
        <polygon points="148,68 122,48 114,82 146,86" fill="#7f1d1d" stroke="#fb7185" stroke-width="2" />
        <rect x="56" y="64" width="68" height="72" rx="12" fill="url(#claudiaoArmor)" stroke="#fda4af" stroke-width="2" />
        <polygon points="56,42 42,14 70,34" fill="#fbbf24" />
        <polygon points="124,42 138,14 110,34" fill="#fbbf24" />
        <circle cx="90" cy="46" r="24" fill="#27272a" stroke="#f43f5e" stroke-width="2.5" />
        <polygon points="72,42 84,46 74,50" fill="#fb7185" />
        <polygon points="108,42 96,46 106,50" fill="#fb7185" />
        <path d="M76 58 Q90 65 104 58" fill="none" stroke="#fda4af" stroke-width="2.2" stroke-linecap="round" />
        <g transform="translate(128, 92) rotate(12)">
          <rect x="0" y="0" width="24" height="16" rx="3" fill="#fbbf24" stroke="#78350f" stroke-width="1.5" />
          <rect x="8" y="-14" width="8" height="16" rx="2" fill="#dc2626" />
          <text x="12" y="11" text-anchor="middle" fill="#450a0a" font-family="monospace" font-size="7" font-weight="700">ZERO</text>
        </g>
      </svg>`;
  }

  // ==================== UTILITÁRIOS ====================
  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function triggerAnimation(element, className, durationMs = 650) {
    if (!element) return;
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
    setTimeout(() => element.classList.remove(className), durationMs);
  }

  function spawnFloatingText(text, variantClass) {
    const el = document.createElement('div');
    el.className = `damage-float ${variantClass}`;
    el.textContent = text;
    dom.damageLayer.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }

  function getQuestionTypeLabel(tipo) {
    const labels = {
      multipla_escolha: 'Tipo 1 • Múltipla Escolha',
      afirmativas: 'Tipo 2 • Análise de Afirmativas',
      vf_sequencia: 'Tipo 3 • V ou F em Sequência'
    };
    return labels[tipo] || tipo;
  }

  // ==================== CARREGAMENTO DE questoes.json ====================
  function validateExamData(data) {
    if (!data || !Array.isArray(data.modulos) || !Array.isArray(data.questoes) || data.questoes.length === 0) {
      throw new Error('Estrutura inválida: o JSON deve conter "modulos" e "questoes" não vazios.');
    }
    return data;
  }

  function applyExamData(data, isFallback = false) {
    validateExamData(data);
    state.examData = data;
    state.modulesMap = new Map(data.modulos.map((m) => [m.id, m]));

    dom.startSubtitle.textContent = `${data.titulo_simulado} — ${data.materia} (${data.questoes.length} questões)`;
    if (dom.hubRpgStatus) {
      dom.hubRpgStatus.textContent = `${data.titulo_simulado} (${data.questoes.length} questões em ${data.modulos.length} módulos) — Combos, Chamado do Dragão e Revisão Inteligente.`;
    }
    dom.startModulesList.innerHTML = '';

    data.modulos.forEach((mod, index) => {
      const qCount = data.questoes.filter((q) => q.modulo_id === mod.id).length;
      const isFinal = Boolean(mod.chefe?.chefe_final);
      const chip = document.createElement('div');
      chip.className = `module-chip ${isFinal ? 'module-chip--final' : ''}`;
      chip.innerHTML = `
        <span class="module-chip__stage">${isFinal ? '💀 ESTÁGIO FINAL' : `⚔️ MÓDULO ${index + 1}`} • ${qCount} questões</span>
        <span class="module-chip__name">${mod.nome}</span>
        <span class="module-chip__boss">Chefe: ${mod.chefe?.nome || 'Guardião'}</span>
      `;
      dom.startModulesList.appendChild(chip);
    });

    dom.btnStartGame.disabled = false;
    if (isFallback) {
      dom.jsonAlertText.textContent =
        'Modo Demonstração ativo. Abra o jogo por um servidor local para carregar automaticamente o arquivo questoes.json completo.';
      dom.jsonAlert.classList.remove('hidden');
    } else {
      dom.jsonAlert.classList.add('hidden');
    }
  }

  async function loadDefaultJson() {
    try {
      const response = await fetch('./questoes.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      applyExamData(data);
    } catch (_) {
      applyExamData(FALLBACK_RPG_DATA, true);
    }
  }

  // ==================== INICIALIZAÇÃO DE PARTIDA RPG ====================
  function startNewBattle({ weakOnly = false } = {}) {
    if (!state.examData) return;

    state.isWeakPointsMode = weakOnly;
    state.helenaHp = HELENA_MAX_HP;
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.dragonCharges = MAX_DRAGON_CHARGES;
    state.dragonUsedThisTurn = false;
    state.turnNumber = 0;
    state.reviewPoolForClaudiao = [];
    state.totalAttempts = 0;
    state.totalCorrectAttempts = 0;
    setHeaderCombo(0);

    const allQuestions = state.examData.questoes;
    const finalModule =
      state.examData.modulos.find((m) => m.chefe?.chefe_final) ||
      state.examData.modulos[state.examData.modulos.length - 1];

    if (weakOnly && state.weakQuestionIds.size > 0) {
      const weakQs = allQuestions.filter((q) => state.weakQuestionIds.has(q.id));
      state.stages = [
        {
          module: finalModule,
          queue: weakQs.map((q) => ({ question: q, isReview: true }))
        }
      ];
      state.initialQuestionCount = weakQs.length;
    } else {
      state.stages = state.examData.modulos
        .map((mod) => {
          const qs = allQuestions.filter((q) => q.modulo_id === mod.id);
          return {
            module: mod,
            queue: qs.map((q) => ({ question: q, isReview: false }))
          };
        })
        .filter((stage) => stage.queue.length > 0);
      state.initialQuestionCount = allQuestions.length;
    }

    state.weakQuestionIds = new Set();
    state.masteredQuestionIds = new Set();
    state.firstAttemptStats = new Map();

    state.currentStageIdx = 0;
    setupStageEnemy(state.stages[0]);
    showScreen('battle');
    renderNextTurn();
  }

  function setupStageEnemy(stage) {
    const isFinal = Boolean(stage.module.chefe?.chefe_final);
    const baseDmg = isFinal ? BASE_DAMAGE_CLAUDIAO : BASE_DAMAGE_SUBBOSS;

    if (isFinal && state.reviewPoolForClaudiao.length > 0) {
      const merged = [...stage.queue, ...state.reviewPoolForClaudiao];
      stage.queue = shuffleArray(merged);
      state.reviewPoolForClaudiao = [];
    }

    state.enemyMaxHp = stage.queue.length * baseDmg;
    state.enemyHp = state.enemyMaxHp;

    const boss = stage.module.chefe || { nome: 'Guardião', titulo: stage.module.nome, tipo_visual: 'sentinel' };
    dom.enemyName.textContent = boss.nome;
    dom.enemyTitle.textContent = boss.titulo;
    dom.enemySvgHost.innerHTML = getBossSvgMarkup(boss.tipo_visual);
    dom.enemyAura.className = `avatar-aura ${boss.chefe_final ? 'avatar-aura--claudiao' : 'avatar-aura--enemy'}`;

    dom.hudModuleBadge.textContent = boss.chefe_final ? '💀 EXAME FINAL' : stage.module.nome;
    dom.hudModuleBadge.className = `hud-pill ${boss.chefe_final ? 'hud-pill--final' : 'hud-pill--module'}`;
  }

  function updateHudAndBars() {
    const helenaPct = Math.max(0, Math.round((state.helenaHp / HELENA_MAX_HP) * 100));
    dom.helenaHpFill.style.width = `${helenaPct}%`;
    dom.helenaHpFill.className = `hp-bar-fill ${helenaPct <= 35 ? 'hp-bar-fill--hero-low' : 'hp-bar-fill--hero'}`;
    dom.helenaHpText.textContent = `${state.helenaHp} / ${HELENA_MAX_HP}`;

    dom.comboCount.textContent = `x${state.combo}`;
    dom.comboBadge.className = `combo-badge ${state.combo >= 2 ? 'combo-badge--hot' : 'combo-badge--idle'}`;
    setHeaderCombo(state.combo);

    const enemyPct = state.enemyMaxHp > 0 ? Math.max(0, Math.round((state.enemyHp / state.enemyMaxHp) * 100)) : 0;
    dom.enemyHpFill.style.width = `${enemyPct}%`;
    dom.enemyHpText.textContent = `${state.enemyHp} / ${state.enemyMaxHp}`;

    const stage = state.stages[state.currentStageIdx];
    const pendingReviewsInStage = stage ? stage.queue.filter((e) => e.isReview).length : 0;
    const totalReviewsPending = pendingReviewsInStage + state.reviewPoolForClaudiao.length;
    if (totalReviewsPending > 0) {
      dom.enemyReviewCount.textContent = String(totalReviewsPending);
      dom.enemyShieldBadge.classList.remove('hidden');
    } else {
      dom.enemyShieldBadge.classList.add('hidden');
    }

    dom.hudScoreValue.textContent = String(state.score);
    dom.dragonChargesBadge.textContent = `${state.dragonCharges}/${MAX_DRAGON_CHARGES}`;
    dom.btnDragonCall.disabled = state.dragonCharges <= 0 || state.dragonUsedThisTurn || state.turnResolved;
  }

  function renderBossTaunt(stage, entry) {
    const boss = stage.module.chefe;
    const falas = boss?.falas || [];
    if (falas.length === 0 && !entry.isReview) {
      dom.bossTaunt.classList.add('hidden');
      return;
    }

    let text = '';
    if (entry.isReview && boss?.chefe_final) {
      text = 'Achou que tinha escapado dessa questão? A banca examinadora trouxe ela de volta com juros!';
    } else if (falas.length > 0) {
      text = falas[Math.floor(Math.random() * falas.length)];
    }

    if (text) {
      dom.bossTauntSpeaker.textContent = `${boss.nome}:`;
      dom.bossTauntText.textContent = `"${text}"`;
      dom.bossTaunt.classList.remove('hidden');
    } else {
      dom.bossTaunt.classList.add('hidden');
    }
  }

  function renderNextTurn() {
    const stage = state.stages[state.currentStageIdx];
    if (!stage || stage.queue.length === 0) {
      advanceStageOrFinish();
      return;
    }

    state.turnNumber += 1;
    state.turnResolved = false;
    state.dragonUsedThisTurn = false;
    state.vfSelections = {};
    state.vfLockedIds = new Set();
    state.eliminatedLetters = new Set();

    const entry = stage.queue.shift();
    state.currentEntry = entry;
    const q = entry.question;
    const mod = state.modulesMap.get(q.modulo_id);

    dom.analysisPanel.classList.add('hidden');
    dom.questionPanel.classList.remove('hidden');
    dom.scrollHint.classList.add('hidden');
    dom.scrollHintText.textContent = '';

    dom.hudProgress.textContent = `Turno ${state.turnNumber} • Fila do Chefe: ${stage.queue.length + 1}`;
    dom.qTypeBadge.textContent = getQuestionTypeLabel(q.tipo);
    dom.qModuleBadge.textContent = mod ? mod.nome : q.modulo_id;
    dom.qReviewBadge.classList.toggle('hidden', !entry.isReview);
    dom.qEnunciado.textContent = q.enunciado;

    renderBossTaunt(stage, entry);
    renderQuestionBody(q);
    updateHudAndBars();
  }

  function renderQuestionBody(q) {
    dom.afirmativasBox.innerHTML = '';
    dom.afirmativasBox.classList.add('hidden');
    dom.answerArea.innerHTML = '';
    dom.vfSubmitBar.classList.add('hidden');

    if (q.tipo === 'afirmativas' && Array.isArray(q.afirmativas)) {
      dom.afirmativasBox.classList.remove('hidden');
      q.afirmativas.forEach((af) => {
        const row = document.createElement('div');
        row.className = 'afirmativa-item';
        row.innerHTML = `
          <span class="afirmativa-romano">${af.romano}.</span>
          <span>${af.texto}</span>
        `;
        dom.afirmativasBox.appendChild(row);
      });
    }

    if (q.tipo === 'multipla_escolha' || q.tipo === 'afirmativas') {
      q.alternativas.forEach((alt) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'alt-btn';
        btn.dataset.letter = alt.letra;
        btn.innerHTML = `
          <span class="alt-btn__letter">${alt.letra}</span>
          <span>${alt.texto}</span>
        `;
        btn.addEventListener('click', () => handleSingleChoiceAnswer(alt.letra));
        dom.answerArea.appendChild(btn);
      });
    } else if (q.tipo === 'vf_sequencia') {
      dom.vfSubmitBar.classList.remove('hidden');
      dom.btnSubmitVf.disabled = true;

      q.sentencas.forEach((sent, idx) => {
        const row = document.createElement('div');
        row.className = 'vf-row';
        row.dataset.sentenceId = String(sent.id);
        row.innerHTML = `
          <div class="vf-row__text">
            <span class="vf-row__index">${idx + 1}.</span>
            <span>${sent.texto}</span>
          </div>
          <div class="vf-toggles">
            <button type="button" class="vf-toggle" data-val="true" aria-label="Marcar sentença ${idx + 1} como Verdadeira">V</button>
            <button type="button" class="vf-toggle" data-val="false" aria-label="Marcar sentença ${idx + 1} como Falsa">F</button>
          </div>
        `;

        const [btnV, btnF] = row.querySelectorAll('.vf-toggle');
        btnV.addEventListener('click', () => selectVfValue(sent.id, true, row));
        btnF.addEventListener('click', () => selectVfValue(sent.id, false, row));
        dom.answerArea.appendChild(row);
      });
    }
  }

  function selectVfValue(sentenceId, boolVal, rowEl) {
    if (state.turnResolved || state.vfLockedIds.has(sentenceId)) return;
    state.vfSelections[sentenceId] = boolVal;

    const [btnV, btnF] = rowEl.querySelectorAll('.vf-toggle');
    btnV.className = `vf-toggle ${boolVal === true ? 'vf-toggle--selected-v' : ''}`;
    btnF.className = `vf-toggle ${boolVal === false ? 'vf-toggle--selected-f' : ''}`;

    const total = state.currentEntry.question.sentencas.length;
    const filled = Object.keys(state.vfSelections).length;
    dom.btnSubmitVf.disabled = filled < total;
  }

  // ==================== CHAMADO DO DRAGÃO ====================
  function activateDragonCall() {
    if (state.dragonCharges <= 0 || state.dragonUsedThisTurn || state.turnResolved) return;
    const q = state.currentEntry.question;

    state.dragonCharges -= 1;
    state.dragonUsedThisTurn = true;
    playSfx('dragon');

    dom.dragonOverlay.classList.remove('hidden');
    setTimeout(() => dom.dragonOverlay.classList.add('hidden'), 1650);

    if (q.dica_pergaminho) {
      dom.scrollHintText.textContent = q.dica_pergaminho;
      dom.scrollHint.classList.remove('hidden');
    }

    if (q.tipo === 'multipla_escolha' || q.tipo === 'afirmativas') {
      const wrongAlts = q.alternativas.filter((a) => a.letra !== q.resposta_correta);
      const toEliminate = shuffleArray(wrongAlts).slice(0, Math.min(2, wrongAlts.length - 1 || 1));
      toEliminate.forEach((alt) => {
        state.eliminatedLetters.add(alt.letra);
        const btn = dom.answerArea.querySelector(`.alt-btn[data-letter="${alt.letra}"]`);
        if (btn) {
          btn.disabled = true;
          btn.classList.add('alt-btn--eliminated');
        }
      });
      spawnFloatingText('🔥 2 erradas incineradas!', 'damage-float--dragon');
    } else if (q.tipo === 'vf_sequencia') {
      const candidates = q.sentencas.filter((s) => !state.vfLockedIds.has(s.id));
      if (candidates.length > 0) {
        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
        const rowEl = dom.answerArea.querySelector(`.vf-row[data-sentence-id="${chosen.id}"]`);
        if (rowEl) {
          selectVfValue(chosen.id, chosen.correta, rowEl);
          state.vfLockedIds.add(chosen.id);
          rowEl.classList.add('vf-row--locked');
          rowEl.querySelectorAll('.vf-toggle').forEach((b) => {
            b.disabled = true;
          });
          dom.btnSubmitVf.disabled = Object.keys(state.vfSelections).length < q.sentencas.length;
        }
      }
      spawnFloatingText('🔥 Pergaminho & Sentença Revelada!', 'damage-float--dragon');
    }

    updateHudAndBars();
  }

  // ==================== RESOLUÇÃO DE COMBATE ====================
  function recordAttemptMetrics(question, isFullyCorrect) {
    state.totalAttempts += 1;
    if (isFullyCorrect) state.totalCorrectAttempts += 1;

    if (!state.firstAttemptStats.has(question.id)) {
      state.firstAttemptStats.set(question.id, {
        moduleId: question.modulo_id,
        firstCorrect: isFullyCorrect
      });
    }

    if (isFullyCorrect) {
      state.masteredQuestionIds.add(question.id);
    } else {
      state.weakQuestionIds.add(question.id);
    }
  }

  function scheduleSmartReview(entry) {
    const stage = state.stages[state.currentStageIdx];
    const isFinalStage = Boolean(stage.module.chefe?.chefe_final);
    const reviewItem = { question: entry.question, isReview: true };

    if (!isFinalStage) {
      state.reviewPoolForClaudiao.push(reviewItem);
    } else {
      const insertAt = Math.min(2, stage.queue.length);
      stage.queue.splice(insertAt, 0, reviewItem);
      state.enemyHp = stage.queue.length * BASE_DAMAGE_CLAUDIAO;
      state.enemyMaxHp = Math.max(state.enemyMaxHp, state.enemyHp);
    }
  }

  function handleSingleChoiceAnswer(chosenLetter) {
    if (state.turnResolved || state.eliminatedLetters.has(chosenLetter)) return;
    const entry = state.currentEntry;
    const q = entry.question;
    const isCorrect = chosenLetter === q.resposta_correta;

    resolveTurn({
      outcomeType: isCorrect ? 'win' : 'loss',
      correctRatio: isCorrect ? 1 : 0,
      userAnswer: chosenLetter
    });
  }

  function handleVfSubmit() {
    if (state.turnResolved) return;
    const q = state.currentEntry.question;
    const total = q.sentencas.length;
    let correctCount = 0;

    q.sentencas.forEach((s) => {
      if (state.vfSelections[s.id] === s.correta) correctCount += 1;
    });

    const ratio = correctCount / total;
    const outcomeType = correctCount === total ? 'win' : correctCount > 0 ? 'partial' : 'loss';

    resolveTurn({
      outcomeType,
      correctRatio: ratio,
      userAnswer: { ...state.vfSelections },
      vfCounts: { correctCount, total }
    });
  }

  function resolveTurn({ outcomeType, correctRatio, userAnswer, vfCounts }) {
    state.turnResolved = true;
    const entry = state.currentEntry;
    const q = entry.question;
    const stage = state.stages[state.currentStageIdx];
    const isFinal = Boolean(stage.module.chefe?.chefe_final);
    const baseDmg = isFinal ? BASE_DAMAGE_CLAUDIAO : BASE_DAMAGE_SUBBOSS;
    const isPerfect = outcomeType === 'win';

    recordAttemptMetrics(q, isPerfect);

    let damageToEnemy = 0;
    let damageToHelena = 0;
    let pointsEarned = 0;

    if (isPerfect) {
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      const comboMult = 1 + (state.combo - 1) * 0.25;
      damageToEnemy = baseDmg;
      pointsEarned = Math.round(100 * comboMult);
      state.score += pointsEarned;
      state.enemyHp = Math.max(0, state.enemyHp - damageToEnemy);

      playSfx('attack');
      triggerAnimation(dom.svgHelena, 'anim-hero-attack');
      triggerAnimation(dom.enemySvgHost.firstElementChild, 'anim-hit');
      spawnFloatingText(`-${damageToEnemy} HP${state.combo >= 2 ? ` (x${state.combo}!)` : ''}`, 'damage-float--enemy-hit');
    } else if (outcomeType === 'partial') {
      state.combo = 0;
      damageToEnemy = Math.round(baseDmg * correctRatio);
      damageToHelena = Math.max(8, Math.round(ENEMY_COUNTER_DAMAGE * (1 - correctRatio)));
      pointsEarned = Math.round(60 * correctRatio);
      state.score += pointsEarned;

      state.enemyHp = Math.max(isFinal ? 1 : 0, state.enemyHp - damageToEnemy);
      state.helenaHp = Math.max(0, state.helenaHp - damageToHelena);
      scheduleSmartReview(entry);

      playSfx('hit');
      triggerAnimation(dom.svgHelena, 'anim-hit');
      triggerAnimation(dom.enemySvgHost.firstElementChild, 'anim-enemy-attack');
      spawnFloatingText(`-${damageToEnemy} HP`, 'damage-float--enemy-hit');
      spawnFloatingText(`-${damageToHelena} HP`, 'damage-float--hero-hit');
    } else {
      state.combo = 0;
      damageToHelena = ENEMY_COUNTER_DAMAGE;
      state.helenaHp = Math.max(0, state.helenaHp - damageToHelena);
      scheduleSmartReview(entry);

      playSfx('hit');
      triggerAnimation(dom.enemySvgHost.firstElementChild, 'anim-enemy-attack');
      triggerAnimation(dom.svgHelena, 'anim-hit');
      spawnFloatingText(`-${damageToHelena} HP`, 'damage-float--hero-hit');
    }

    updateHudAndBars();
    renderCombatAnalysisCard({
      question: q,
      outcomeType,
      damageToEnemy,
      damageToHelena,
      pointsEarned,
      userAnswer,
      vfCounts,
      queuedForReview: !isPerfect
    });
  }

  function renderCombatAnalysisCard({
    question,
    outcomeType,
    damageToEnemy,
    damageToHelena,
    pointsEarned,
    userAnswer,
    vfCounts,
    queuedForReview
  }) {
    dom.questionPanel.classList.add('hidden');
    dom.analysisPanel.classList.remove('hidden', 'analysis-panel--win', 'analysis-panel--partial', 'analysis-panel--loss');
    dom.analysisPanel.classList.add(`analysis-panel--${outcomeType}`);

    const partialCountText = vfCounts ? `${vfCounts.correctCount}/${vfCounts.total}` : 'Parcial';
    const badgeMap = {
      win: { cls: 'analysis-badge--win', label: '⚔️ ACERTO CRÍTICO', title: 'Ataque Perfeito de Helena!' },
      partial: {
        cls: 'analysis-badge--partial',
        label: `⚡ ACERTO PARCIAL (${partialCountText})`,
        title: 'Ataque Parcial com Contra-Ataque!'
      },
      loss: { cls: 'analysis-badge--loss', label: '💥 CONTRA-ATAQUE INIMIGO', title: 'Helena sofreu impacto!' }
    };
    const meta = badgeMap[outcomeType];
    dom.analysisBadge.className = `analysis-badge ${meta.cls}`;
    dom.analysisBadge.textContent = meta.label;
    dom.analysisTitle.textContent = meta.title;

    const pills = [];
    if (damageToEnemy > 0) pills.push(`<span class="combat-stat-pill">⚔️ Dano causado: -${damageToEnemy} HP</span>`);
    if (damageToHelena > 0) pills.push(`<span class="combat-stat-pill">💔 Dano sofrido: -${damageToHelena} HP</span>`);
    pills.push(`<span class="combat-stat-pill">✨ +${pointsEarned} pts</span>`);
    dom.analysisCombatStats.innerHTML = pills.join('');

    dom.analysisReviewNotice.classList.toggle('hidden', !queuedForReview);

    const exp = question.explicacao_detalhada || {};
    dom.analysisCorrectSummary.textContent = exp.resumo_correta || 'Confira o detalhamento de cada item abaixo.';
    dom.analysisItemsList.innerHTML = '';

    if (question.tipo === 'multipla_escolha') {
      question.alternativas.forEach((alt) => {
        const isRight = alt.letra === question.resposta_correta;
        const isUserPick = alt.letra === userAnswer;
        const detail = exp.itens?.[alt.letra] || '';

        const li = document.createElement('li');
        li.className = `analysis-item ${isRight ? 'analysis-item--correct' : 'analysis-item--wrong'}`;
        li.innerHTML = `
          <div class="analysis-item__head">
            <span>Alternativa ${alt.letra}: ${alt.texto}</span>
            <span class="item-status-tag ${isRight ? 'item-status-tag--ok' : 'item-status-tag--err'}">
              ${isRight ? 'CORRETA' : 'ERRADA'}
            </span>
            ${isUserPick ? '<span class="item-status-tag item-status-tag--user">SUA ESCOLHA</span>' : ''}
          </div>
          <p class="analysis-item__body">${detail}</p>
        `;
        dom.analysisItemsList.appendChild(li);
      });
    } else if (question.tipo === 'afirmativas') {
      question.afirmativas.forEach((af) => {
        const detail = exp.afirmativas?.[af.romano] || '';
        const looksRight = detail.toLowerCase().startsWith('correta');
        const li = document.createElement('li');
        li.className = `analysis-item ${looksRight ? 'analysis-item--correct' : 'analysis-item--wrong'}`;
        li.innerHTML = `
          <div class="analysis-item__head">
            <span>Afirmativa ${af.romano}: ${af.texto}</span>
            <span class="item-status-tag ${looksRight ? 'item-status-tag--ok' : 'item-status-tag--err'}">
              ${looksRight ? 'VERDADEIRA' : 'FALSA'}
            </span>
          </div>
          <p class="analysis-item__body">${detail}</p>
        `;
        dom.analysisItemsList.appendChild(li);
      });

      question.alternativas.forEach((alt) => {
        const isRight = alt.letra === question.resposta_correta;
        const isUserPick = alt.letra === userAnswer;
        const detail = exp.alternativas?.[alt.letra] || '';
        const li = document.createElement('li');
        li.className = `analysis-item ${isRight ? 'analysis-item--correct' : 'analysis-item--wrong'}`;
        li.innerHTML = `
          <div class="analysis-item__head">
            <span>Opção ${alt.letra}: ${alt.texto}</span>
            <span class="item-status-tag ${isRight ? 'item-status-tag--ok' : 'item-status-tag--err'}">
              ${isRight ? 'CORRETA' : 'ERRADA'}
            </span>
            ${isUserPick ? '<span class="item-status-tag item-status-tag--user">SUA ESCOLHA</span>' : ''}
          </div>
          <p class="analysis-item__body">${detail}</p>
        `;
        dom.analysisItemsList.appendChild(li);
      });
    } else if (question.tipo === 'vf_sequencia') {
      question.sentencas.forEach((s, idx) => {
        const userVal = userAnswer[s.id];
        const isUserRight = userVal === s.correta;
        const detail = exp.sentencas?.[String(s.id)] || '';
        const li = document.createElement('li');
        li.className = `analysis-item ${isUserRight ? 'analysis-item--correct' : 'analysis-item--wrong'}`;
        li.innerHTML = `
          <div class="analysis-item__head">
            <span>Sentença ${idx + 1}: ${s.texto}</span>
            <span class="item-status-tag ${s.correta ? 'item-status-tag--ok' : 'item-status-tag--err'}">
              GABARITO: ${s.correta ? 'V' : 'F'}
            </span>
            <span class="item-status-tag item-status-tag--user">
              VOCÊ MARCOU: ${userVal ? 'V' : 'F'}
            </span>
          </div>
          <p class="analysis-item__body">${detail}</p>
        `;
        dom.analysisItemsList.appendChild(li);
      });
    }

    const willEndBattle =
      state.helenaHp <= 0 ||
      (state.currentStageIdx === state.stages.length - 1 &&
        state.stages[state.currentStageIdx].queue.length === 0 &&
        state.reviewPoolForClaudiao.length === 0);

    dom.btnNextTurn.textContent = willEndBattle ? 'Ver Relatório Final →' : 'Próximo Turno →';
  }

  function advanceStageOrFinish() {
    if (state.helenaHp <= 0) {
      finishBattle(false);
      return;
    }

    const currentStage = state.stages[state.currentStageIdx];
    if (currentStage && currentStage.queue.length > 0) {
      renderNextTurn();
      return;
    }

    if (state.currentStageIdx + 1 < state.stages.length) {
      state.currentStageIdx += 1;
      if (state.helenaHp < HELENA_MAX_HP) {
        state.helenaHp = Math.min(HELENA_MAX_HP, state.helenaHp + STAGE_CLEAR_HEAL);
      }
      setupStageEnemy(state.stages[state.currentStageIdx]);
      renderNextTurn();
      return;
    }

    finishBattle(true);
  }

  function buildTopicDiagnosis() {
    const modStats = new Map();
    state.examData.modulos.forEach((m) => {
      modStats.set(m.id, { module: m, total: 0, firstCorrect: 0, mastered: 0 });
    });

    state.firstAttemptStats.forEach((stat, qId) => {
      const bucket = modStats.get(stat.moduleId);
      if (!bucket) return;
      bucket.total += 1;
      if (stat.firstCorrect) bucket.firstCorrect += 1;
      if (state.masteredQuestionIds.has(qId)) bucket.mastered += 1;
    });

    return Array.from(modStats.values()).filter((b) => b.total > 0);
  }

  function finishBattle(victory) {
    if (victory) playSfx('victory');

    dom.reportOutcomeBadge.textContent = victory ? '🏆 VITÓRIA ÉPICA' : '🛡️ REAGRUPAMENTO TÁTICO';
    dom.reportOutcomeBadge.className = `report-badge ${victory ? 'report-badge--victory' : 'report-badge--defeat'}`;

    dom.reportTitle.textContent = victory
      ? 'Claudião foi derrotado! Exame conquistado!'
      : 'Helena caiu em combate — hora de reagrupar!';

    dom.reportSubtitle.textContent = victory
      ? 'Você superou os guardiões e dominou até as questões que retornaram na Revisão Inteligente.'
      : 'O ataque da banca foi intenso, mas suas falhas foram mapeadas abaixo para uma revanche certeira.';

    const accuracy =
      state.totalAttempts > 0 ? Math.round((state.totalCorrectAttempts / state.totalAttempts) * 100) : 0;

    dom.kpiScore.textContent = String(state.score);
    dom.kpiCombo.textContent = `${state.maxCombo}x`;
    dom.kpiAccuracy.textContent = `${accuracy}%`;
    dom.kpiMastered.textContent = `${state.masteredQuestionIds.size}/${state.initialQuestionCount}`;

    const diagnosis = buildTopicDiagnosis();
    dom.topicDiagnosisList.innerHTML = '';

    diagnosis.forEach((item) => {
      const pct = Math.round((item.firstCorrect / item.total) * 100);
      const barColor =
        pct >= 80
          ? 'linear-gradient(90deg, #10b981, #34d399)'
          : pct >= 50
            ? 'linear-gradient(90deg, #f59e0b, #fbbf24)'
            : 'linear-gradient(90deg, #e11d48, #fb7185)';
      const statusLabel = pct >= 80 ? 'Dominado' : pct >= 50 ? 'Em Evolução' : 'Ponto Fraco';

      const row = document.createElement('div');
      row.className = 'topic-row';
      row.innerHTML = `
        <div class="topic-row__top">
          <span class="topic-row__name">${item.module.nome}</span>
          <span class="topic-row__stats">
            <span>${item.firstCorrect}/${item.total} de primeira (${pct}%)</span>
            <span class="tag tag--module">${statusLabel}</span>
          </span>
        </div>
        <div class="topic-bar-track">
          <div class="topic-bar-fill" style="width: ${pct}%; background: ${barColor}"></div>
        </div>
      `;
      dom.topicDiagnosisList.appendChild(row);
    });

    dom.exportFeedback.classList.add('hidden');
    dom.btnReviewWeak.disabled = state.weakQuestionIds.size === 0;
    dom.btnReviewWeak.textContent =
      state.weakQuestionIds.size > 0
        ? `🎯 Revisar Pontos Fracos (${state.weakQuestionIds.size})`
        : '✨ Sem Pontos Fracos!';

    showScreen('report');
  }

  function exportReportJson() {
    const diagnosis = buildTopicDiagnosis().map((d) => ({
      modulo_id: d.module.id,
      modulo_nome: d.module.nome,
      acertos_primeira_tentativa: d.firstCorrect,
      total_questoes: d.total,
      aproveitamento_percentual: Math.round((d.firstCorrect / d.total) * 100),
      questoes_dominadas_apos_revisao: d.mastered
    }));

    const payload = {
      simulado: state.examData?.titulo_simulado,
      materia: state.examData?.materia,
      data_exportacao: new Date().toISOString(),
      resultado: state.helenaHp > 0 ? 'Vitoria' : 'Derrota',
      pontuacao_total: state.score,
      maior_combo: state.maxCombo,
      diagnostico_por_topico: diagnosis,
      ids_pontos_fracos: Array.from(state.weakQuestionIds)
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'relatorio-helena-simulado.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    dom.exportFeedback.textContent = 'Relatório exportado como "relatorio-helena-simulado.json".';
    dom.exportFeedback.classList.remove('hidden');
  }

  // ==================== EVENT LISTENERS ====================
  dom.btnGoHub?.addEventListener('click', goToHub);
  dom.btnOpenRpg?.addEventListener('click', () => showScreen('start'));
  dom.btnBackFromRpgStart?.addEventListener('click', goToHub);
  dom.btnReportToHub?.addEventListener('click', goToHub);

  dom.btnResetProgress?.addEventListener('click', () => {
    setHeaderCombo(0);
    shellHooks.resetCallbacks.forEach((fn) => fn());
  });

  dom.btnStartGame.addEventListener('click', () => startNewBattle({ weakOnly: false }));
  dom.btnSubmitVf.addEventListener('click', handleVfSubmit);
  dom.btnDragonCall.addEventListener('click', activateDragonCall);
  dom.btnNextTurn.addEventListener('click', advanceStageOrFinish);

  dom.btnToggleSfx.addEventListener('click', () => {
    state.sfxEnabled = !state.sfxEnabled;
    dom.btnToggleSfx.textContent = state.sfxEnabled ? '🔊' : '🔇';
    dom.btnToggleSfx.title = state.sfxEnabled ? 'Som ligado' : 'Som desligado';
  });

  dom.btnBattleFullscreen?.addEventListener('click', () => toggleScreenFullscreen(dom.screens.battle));
  dom.btnQuitBattle.addEventListener('click', () => showScreen('start'));

  dom.btnReviewWeak.addEventListener('click', () => {
    if (state.weakQuestionIds.size > 0) startNewBattle({ weakOnly: true });
  });

  dom.btnExportReport.addEventListener('click', exportReportJson);
  dom.btnRestartFull.addEventListener('click', () => startNewBattle({ weakOnly: false }));

  loadDefaultJson();
})();
