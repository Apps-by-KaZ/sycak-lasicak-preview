// Boutique Thank-You Screen (end of campaign L50) + Authentic Feedback Modal
// Exportuje window.SYCAK_OVERLAYS.
(function (global) {
  'use strict';

  const FEEDBACK_LOG_KEY = 'sycak_feedback_log';
  const PROMPTED_WORLDS_KEY = 'sycak_feedback_prompted_worlds';

  let styleInjected = false;
  function ensureStyles() {
    if (styleInjected) return;
    styleInjected = true;
    const st = document.createElement('style');
    st.id = 'sycak-overlays-style';
    st.textContent = `
      .sycak-ov-backdrop {
        position: fixed; inset: 0; z-index: 40;
        background: radial-gradient(circle at 50% 25%, rgba(56, 18, 52, 0.92), rgba(10, 5, 14, 0.96));
        display: flex; align-items: center; justify-content: center;
        padding: 16px; box-sizing: border-box;
        font-family: Nunito, Arial, sans-serif;
        color: #1c120d;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
      }
      .sycak-ov-card {
        width: 100%; max-width: 390px;
        background: linear-gradient(180deg, #efe1bd 0%, #d8c393 100%);
        border: 4px solid #120b08;
        border-radius: 22px;
        box-shadow: 0 14px 40px rgba(0, 0, 0, 0.72), 0 0 0 3px #ffe600 inset;
        padding: 18px 18px 16px;
        box-sizing: border-box;
        text-align: center;
        position: relative;
        animation: sycakPopIn 0.24s cubic-bezier(.22, 1.28, .36, 1);
      }
      @keyframes sycakPopIn {
        from { opacity: 0; transform: scale(0.88) translateY(18px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
      .sycak-ov-badge {
        display: inline-block;
        background: #ff2bd6; color: #fff;
        font-family: Bangers, Impact, sans-serif;
        letter-spacing: 1.2px; font-size: 16px;
        padding: 4px 14px; border-radius: 999px;
        border: 2.5px solid #120b08;
        box-shadow: 2px 3px 0 #120b08;
        margin-bottom: 8px;
      }
      .sycak-ov-title {
        font-family: Bangers, Impact, sans-serif;
        font-size: 32px; line-height: 1.05; letter-spacing: 0.8px;
        color: #ffe600;
        text-shadow: -2px -2px 0 #120b08, 2px -2px 0 #120b08, -2px 2px 0 #120b08, 2px 2px 0 #120b08, 0 4px 0 #a0187f;
        margin: 4px 0 10px;
      }
      .sycak-ov-hero {
        width: 148px; height: 148px; object-fit: contain;
        margin: 0 auto 8px; display: block;
        filter: drop-shadow(0 8px 10px rgba(0,0,0,0.45));
      }
      .sycak-ov-text {
        font-size: 14.5px; line-height: 1.45; font-weight: 700;
        color: #26170e; margin: 0 0 10px; text-align: left;
        background: rgba(255, 250, 236, 0.65);
        border: 2px solid rgba(18, 11, 8, 0.25);
        border-radius: 14px; padding: 11px 12px;
      }
      .sycak-ov-text p { margin: 0 0 8px; }
      .sycak-ov-text p:last-child { margin-bottom: 0; }
      .sycak-ov-btn {
        display: block; width: 100%; box-sizing: border-box;
        font-family: Bangers, Impact, sans-serif;
        font-size: 22px; letter-spacing: 1px;
        padding: 12px 14px; margin-top: 9px;
        border-radius: 14px; border: 3px solid #120b08;
        box-shadow: 0 4px 0 #120b08;
        cursor: pointer; touch-action: manipulation;
      }
      .sycak-ov-btn:active { transform: translateY(2px); box-shadow: 0 2px 0 #120b08; }
      .sycak-ov-btn-primary { background: linear-gradient(180deg, #fff15c, #f0b400); color: #120b08; }
      .sycak-ov-btn-secondary { background: linear-gradient(180deg, #3c2233, #20101b); color: #ffe600; }
      .sycak-ov-btn-subtle {
        background: transparent; border: none; box-shadow: none;
        font-family: Nunito, Arial, sans-serif; font-weight: 800; font-size: 13.5px;
        color: #6b1a3b; text-decoration: underline; margin-top: 10px; padding: 6px;
        cursor: pointer;
      }
      .sycak-ov-paws {
        display: flex; justify-content: center; gap: 8px; margin: 10px 0 10px;
      }
      .sycak-ov-paw {
        width: 48px; height: 48px; border-radius: 13px;
        border: 3px solid #120b08; background: #fff7e0;
        font-size: 24px; line-height: 1; cursor: pointer;
        box-shadow: 0 3px 0 #120b08;
        transition: transform 0.12s, background 0.12s;
      }
      .sycak-ov-paw.active {
        background: #ffe600; transform: scale(1.08);
      }
      .sycak-ov-textarea {
        width: 100%; min-height: 96px; box-sizing: border-box;
        border: 3px solid #120b08; border-radius: 14px;
        background: #fffdf5; color: #1c120d;
        font-family: Nunito, Arial, sans-serif; font-size: 14.5px; font-weight: 700;
        padding: 10px 12px; resize: vertical; outline: none;
        user-select: text; -webkit-user-select: text;
      }
      .sycak-ov-textarea:focus { box-shadow: 0 0 0 3px #ff2bd6; }
      .sycak-ov-status {
        margin-top: 8px; font-size: 13.5px; font-weight: 800; color: #1a5c2a;
        min-height: 18px;
      }
      .sycak-ov-row { display: flex; gap: 8px; margin-top: 9px; }
      .sycak-ov-row .sycak-ov-btn { margin-top: 0; flex: 1; font-size: 18px; padding: 10px 8px; }
    `;
    document.head.appendChild(st);
  }

  let activeBackdrop = null;
  function closeActive() {
    if (activeBackdrop && activeBackdrop.parentNode) {
      activeBackdrop.parentNode.removeChild(activeBackdrop);
    }
    activeBackdrop = null;
  }

  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (_) { return fallback; }
  }
  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function openBoutiqueThanks(opts) {
    ensureStyles();
    closeActive();
    const o = opts || {};
    const bd = document.createElement('div');
    bd.className = 'sycak-ov-backdrop';
    bd.id = 'sycak-boutique-thanks';

    bd.innerHTML = `
      <div class="sycak-ov-card" role="dialog" aria-label="Poděkování od Syčáka">
        <div class="sycak-ov-badge">RUČNĚ PIPLANÁ BUTIKOVKA · 50/50</div>
        <div class="sycak-ov-title">FAKT JSI TO DOHRÁL(A) AŽ SEM?!</div>
        <img class="sycak-ov-hero" src="assets/img/hero_cackle.png" alt="Syčák lasičák se škodolibě směje">
        <div class="sycak-ov-text">
          <p><strong>Klobouk dolů, šéfe!</strong> Tohle fakt není žádná automaticky plivaná tuctovka. Každej level, pastičku i škodolibou hlášku pro tebe ručně pipláme jako malou autorskou butikovku.</p>
          <p>Pan domácí teď dole v obýváku mrzne v palčácích a my už pro tebe pečeme další světy a šílený rychlovky. <strong>Nový levely přijdou fakt brzo, v řádu hodin až dní!</strong></p>
        </div>
        <button type="button" class="sycak-ov-btn sycak-ov-btn-primary" id="sycak-bt-feedback">NAPSAT NÁM FEEDBACK</button>
        <button type="button" class="sycak-ov-btn sycak-ov-btn-secondary" id="sycak-bt-map">ZPĚT NA MAPU</button>
        <button type="button" class="sycak-ov-btn-subtle" id="sycak-bt-support">♥ Podpořit další levely</button>
      </div>
    `;

    document.body.appendChild(bd);
    activeBackdrop = bd;

    bd.querySelector('#sycak-bt-feedback').addEventListener('click', function () {
      if (o.onClick) o.onClick();
      openFeedbackModal({
        context: 'boutique-thanks-l50',
        onClick: o.onClick,
        onClose: function () { if (o.onMap) o.onMap(); }
      });
    });
    bd.querySelector('#sycak-bt-map').addEventListener('click', function () {
      if (o.onClick) o.onClick();
      closeActive();
      if (o.onMap) o.onMap();
    });
    bd.querySelector('#sycak-bt-support').addEventListener('click', function () {
      if (o.onClick) o.onClick();
      closeActive();
      if (o.onSupport) o.onSupport();
    });
    return { close: closeActive };
  }

  function openFeedbackModal(opts) {
    ensureStyles();
    closeActive();
    const o = opts || {};
    let stars = 5;
    let lastSavedText = '';

    const bd = document.createElement('div');
    bd.className = 'sycak-ov-backdrop';
    bd.id = 'sycak-feedback-modal';

    const subtitle = o.worldTitle
      ? 'Právě máš hotovej svět: ' + o.worldTitle + '! Jak se ti to hrálo?'
      : 'Jak ti sedí náš zlotřilej lasičák?';

    bd.innerHTML = `
      <div class="sycak-ov-card" role="dialog" aria-label="Zpětná vazba pro autory">
        <div class="sycak-ov-badge">AUTORSKEJ POČIN · TVŮJ NÁZOR</div>
        <div class="sycak-ov-title">ŘEKNI NÁM, JAKÝ TO JE!</div>
        <div class="sycak-ov-text">
          <p><strong>${subtitle}</strong></p>
          <p>Syčák je náš autorskej kreativní počin, ne korporátní továrna. Fakt nás upřímně zajímá, co tě baví, co tě štve, jak ti sedí humor a kam bychom měli posunout příběh dál.</p>
        </div>
        <div class="sycak-ov-paws" id="sycak-fb-paws">
          <button type="button" class="sycak-ov-paw active" data-v="1" aria-label="1 tlapka">🐾</button>
          <button type="button" class="sycak-ov-paw active" data-v="2" aria-label="2 tlapky">🐾</button>
          <button type="button" class="sycak-ov-paw active" data-v="3" aria-label="3 tlapky">🐾</button>
          <button type="button" class="sycak-ov-paw active" data-v="4" aria-label="4 tlapky">🐾</button>
          <button type="button" class="sycak-ov-paw active" data-v="5" aria-label="5 tlapek">🐾</button>
        </div>
        <textarea class="sycak-ov-textarea" id="sycak-fb-text" maxlength="1000" placeholder="Co tě rozesmálo, co bylo moc těžký nebo lehký, a co by měl Pepa zničit příště?"></textarea>
        <div class="sycak-ov-status" id="sycak-fb-status"></div>
        <button type="button" class="sycak-ov-btn sycak-ov-btn-primary" id="sycak-fb-save">ULOŽIT FEEDBACK</button>
        <div class="sycak-ov-row">
          <button type="button" class="sycak-ov-btn sycak-ov-btn-secondary" id="sycak-fb-copy">ZKOPÍROVAT TEXT</button>
          <button type="button" class="sycak-ov-btn sycak-ov-btn-secondary" id="sycak-fb-close">TEĎ NE</button>
        </div>
      </div>
    `;

    document.body.appendChild(bd);
    activeBackdrop = bd;

    const pawBtns = Array.from(bd.querySelectorAll('.sycak-ov-paw'));
    const txtEl = bd.querySelector('#sycak-fb-text');
    const statusEl = bd.querySelector('#sycak-fb-status');

    function renderPaws() {
      pawBtns.forEach(function (b) {
        const v = Number(b.getAttribute('data-v'));
        b.classList.toggle('active', v <= stars);
      });
    }
    pawBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        if (o.onClick) o.onClick();
        stars = Number(b.getAttribute('data-v')) || 5;
        renderPaws();
      });
    });

    function buildShareText() {
      const note = (txtEl.value || '').trim();
      return 'Syčák lasičák feedback (' + stars + '/5 tlapek' + (o.context ? ', ' + o.context : '') + '): ' + (note || '(bez komentáře)');
    }

    bd.querySelector('#sycak-fb-save').addEventListener('click', function () {
      if (o.onClick) o.onClick();
      const note = (txtEl.value || '').trim();
      const log = readJson(FEEDBACK_LOG_KEY, []);
      const entry = {
        at: new Date().toISOString(),
        stars: stars,
        text: note,
        context: o.context || 'menu'
      };
      log.push(entry);
      writeJson(FEEDBACK_LOG_KEY, log);
      lastSavedText = buildShareText();
      statusEl.textContent = 'Uloženo! Díky moc, vážíme si toho. Můžeš text i zkopírovat a poslat nám ho.';
      if (o.onSaved) o.onSaved(entry);
    });

    bd.querySelector('#sycak-fb-copy').addEventListener('click', function () {
      if (o.onClick) o.onClick();
      const payload = lastSavedText || buildShareText();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(payload).then(function () {
          statusEl.textContent = 'Zkopírováno do schránky! Klidně nám to rovnou pošli.';
        }).catch(function () {
          statusEl.textContent = 'Text připraven k ručnímu zkopírování z pole výše.';
        });
      } else {
        statusEl.textContent = 'Text připraven k ručnímu zkopírování z pole výše.';
      }
    });

    bd.querySelector('#sycak-fb-close').addEventListener('click', function () {
      if (o.onClick) o.onClick();
      closeActive();
      if (o.onClose) o.onClose();
    });

    return { close: closeActive };
  }

  function maybePromptWorldFeedback(worldId, worldTitle, opts) {
    if (!worldId) return false;
    const prompted = readJson(PROMPTED_WORLDS_KEY, {});
    if (prompted[worldId]) return false;
    prompted[worldId] = new Date().toISOString();
    writeJson(PROMPTED_WORLDS_KEY, prompted);
    openFeedbackModal(Object.assign({}, opts || {}, {
      context: 'world-complete-' + worldId,
      worldTitle: worldTitle || worldId
    }));
    return true;
  }

  global.SYCAK_OVERLAYS = {
    openBoutiqueThanks: openBoutiqueThanks,
    openFeedbackModal: openFeedbackModal,
    maybePromptWorldFeedback: maybePromptWorldFeedback,
    close: closeActive,
    getFeedbackLog: function () { return readJson(FEEDBACK_LOG_KEY, []); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
