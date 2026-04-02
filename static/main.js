/**
 * Main controller — two-tab visualizer comparing BST vs B-Tree disk reads.
 * Fetches simulation steps from the Flask backend for both tree types.
 */

document.addEventListener('DOMContentLoaded', async () => {
  // ── Elements ─────────────────────────────────────────────
  const bstCanvas   = document.getElementById('bst-canvas');
  const btreeCanvas = document.getElementById('btree-canvas');
  const bstRenderer  = new BSTRenderer(bstCanvas);
  const btreeRenderer = new BTreeRenderer(btreeCanvas);

  const btnPrev  = document.getElementById('btn-prev');
  const btnNext  = document.getElementById('btn-next');
  const btnPlay  = document.getElementById('btn-play');
  const btnReset = document.getElementById('btn-reset');
  const descEl   = document.getElementById('step-description');
  const detailEl = document.getElementById('step-detail');
  const queueEl  = document.getElementById('insert-queue');
  const progEl   = document.getElementById('step-progress');
  const legends  = document.querySelectorAll('.legend-item');
  const btnAdd   = document.getElementById('btn-add-value');
  const tabBtns  = document.querySelectorAll('.tab-btn');
  const diskReadsBadge = document.getElementById('disk-reads-badge');
  const diskReadsCount = document.getElementById('disk-reads-count');
  const diskReadsLabel = document.getElementById('disk-reads-label');

  // ── State ────────────────────────────────────────────────
  let activeTab = 'bst';
  let VALUES = [1, 27, 6, 26, 28, 12, 11, 10.5];
  let editing = false;

  const tabState = {
    bst:   { groups: [], flatSteps: [], groupBounds: [], currentStep: 0, isPlaying: false, playTimer: null },
    btree: { groups: [], flatSteps: [], groupBounds: [], currentStep: 0, isPlaying: false, playTimer: null },
  };

  function getState() { return tabState[activeTab]; }

  // ── Data loading ─────────────────────────────────────────
  function processGroups(s, groups) {
    s.groups = groups;
    s.flatSteps = [];
    s.groupBounds = [];
    let idx = 0;
    for (const g of groups) {
      const start = idx;
      for (const step of g.steps) {
        s.flatSteps.push({ ...step, groupKey: g.key });
        idx++;
      }
      s.groupBounds.push({ start, end: idx - 1, key: g.key });
    }
    s.currentStep = 0;
  }

  async function loadSimulations(values) {
    stopPlay();
    try {
      const [bstResp, btreeResp] = await Promise.all([
        fetch('/api/bst-steps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ values }),
        }),
        fetch('/api/steps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ values }),
        }),
      ]);
      processGroups(tabState.bst, await bstResp.json());
      processGroups(tabState.btree, await btreeResp.json());
    } catch (e) {
      descEl.textContent = 'Error loading data — is the Flask server running?';
      return;
    }
    updateUI();
  }

  // Initial load
  await loadSimulations(VALUES);

  // ── Tab switching ────────────────────────────────────────
  function switchTab(tab) {
    if (tab === activeTab) return;
    stopPlay();
    activeTab = tab;
    tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    bstCanvas.classList.toggle('active', tab === 'bst');
    btreeCanvas.classList.toggle('active', tab === 'btree');
    updateUI();
  }

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ── Queue rendering ──────────────────────────────────────
  function renderQueue() {
    queueEl.innerHTML = '';
    const s = getState();
    VALUES.forEach((v, i) => {
      const item = document.createElement('span');
      item.className = 'queue-item editable';

      const gb = s.groupBounds[i + 1];
      if (gb && s.currentStep > gb.end) {
        item.classList.add('done');
      } else if (gb && s.currentStep >= gb.start && s.currentStep <= gb.end) {
        item.classList.add('active');
      }
      item.textContent = v;

      // Click to edit
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        if (editing) return;
        startEdit(item, i);
      });

      // Remove button
      const del = document.createElement('span');
      del.className = 'queue-delete';
      del.textContent = '\u00d7';
      del.title = 'Remove';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (editing) return;
        VALUES.splice(i, 1);
        loadSimulations(VALUES);
      });
      item.appendChild(del);
      queueEl.appendChild(item);
    });
  }

  function startEdit(item, index) {
    editing = true;
    const oldVal = VALUES[index];
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'queue-input';
    input.value = oldVal;
    input.style.width = Math.max(40, item.offsetWidth) + 'px';

    item.textContent = '';
    item.appendChild(input);
    input.focus();
    input.select();

    function commit() {
      editing = false;
      const num = parseFloat(input.value);
      if (!isNaN(num)) {
        VALUES[index] = num;
        loadSimulations(VALUES);
      } else {
        renderQueue();
      }
    }

    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
      if (e.key === 'Escape') { editing = false; renderQueue(); }
      e.stopPropagation();
    });
  }

  // ── Add value ────────────────────────────────────────────
  btnAdd.addEventListener('click', () => {
    if (editing) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'queue-input';
    input.placeholder = '#';
    input.style.width = '50px';

    const wrapper = document.createElement('span');
    wrapper.className = 'queue-item new-item';
    wrapper.appendChild(input);
    queueEl.appendChild(wrapper);
    input.focus();

    function commit() {
      editing = false;
      const num = parseFloat(input.value);
      if (!isNaN(num)) {
        VALUES.push(num);
        loadSimulations(VALUES);
      } else {
        wrapper.remove();
      }
    }

    editing = true;
    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
      if (e.key === 'Escape') { editing = false; wrapper.remove(); }
      e.stopPropagation();
    });
  });

  // ── Highlight detection ──────────────────────────────────
  function hasHighlightBTree(node, type) {
    if (!node) return false;
    if (node.highlight === type) return true;
    if (node.children) {
      for (const c of node.children) {
        if (hasHighlightBTree(c, type)) return true;
      }
    }
    return false;
  }

  function hasHighlightBST(node, type) {
    if (!node) return false;
    if (node.highlight === type) return true;
    if (hasHighlightBST(node.left, type)) return true;
    if (hasHighlightBST(node.right, type)) return true;
    return false;
  }

  // ── Disk reads display ───────────────────────────────────
  let flashTimeout = null;

  function updateDiskReads(step) {
    const dr = step.diskReads || 0;
    diskReadsCount.textContent = dr;
    diskReadsLabel.textContent = activeTab === 'bst' ? 'BST DISKREADS' : 'B-TREE DISKREADS';

    const isDone = step.description.includes('Done') && step.description.includes('DISKREADS');

    if (isDone) {
      diskReadsBadge.classList.add('flash');
      if (flashTimeout) clearTimeout(flashTimeout);
      flashTimeout = setTimeout(() => diskReadsBadge.classList.remove('flash'), 2500);
    } else {
      diskReadsBadge.classList.remove('flash');
    }

    diskReadsBadge.classList.toggle('visible', dr > 0 || isDone);
  }

  // ── UI update ────────────────────────────────────────────
  function updateUI() {
    const s = getState();
    if (!s.flatSteps.length) return;
    const step = s.flatSteps[s.currentStep];

    if (activeTab === 'bst') {
      bstRenderer.render(step.tree);
    } else {
      btreeRenderer.render(step.tree);
    }

    descEl.textContent  = step.description;
    detailEl.textContent = step.detail;
    progEl.textContent  = `Step ${s.currentStep + 1} / ${s.flatSteps.length}`;

    btnPrev.disabled = s.currentStep <= 0;
    btnNext.disabled = s.currentStep >= s.flatSteps.length - 1;

    renderQueue();
    updateDiskReads(step);

    const hasHL = activeTab === 'bst' ? hasHighlightBST : hasHighlightBTree;
    legends.forEach(item => {
      const type = item.dataset.type;
      item.classList.toggle('active', hasHL(step.tree, type));
    });
  }

  // ── Navigation ───────────────────────────────────────────
  function goNext() {
    const s = getState();
    if (s.currentStep < s.flatSteps.length - 1) { s.currentStep++; updateUI(); }
    else stopPlay();
  }

  function goPrev() {
    const s = getState();
    if (s.currentStep > 0) { s.currentStep--; updateUI(); }
  }

  function togglePlay() {
    const s = getState();
    if (s.isPlaying) { stopPlay(); return; }
    s.isPlaying = true;
    btnPlay.innerHTML = '<span class="icon">⏸</span> Pause';
    btnPlay.classList.add('playing');
    s.playTimer = setInterval(() => {
      if (s.currentStep >= s.flatSteps.length - 1) { stopPlay(); return; }
      goNext();
    }, 800);
  }

  function stopPlay() {
    for (const key of ['bst', 'btree']) {
      const s = tabState[key];
      if (s.isPlaying) {
        s.isPlaying = false;
        clearInterval(s.playTimer);
        s.playTimer = null;
      }
    }
    btnPlay.innerHTML = '<span class="icon">▶</span> Auto Play';
    btnPlay.classList.remove('playing');
  }

  function reset() {
    stopPlay();
    getState().currentStep = 0;
    updateUI();
  }

  btnNext.addEventListener('click', goNext);
  btnPrev.addEventListener('click', goPrev);
  btnPlay.addEventListener('click', togglePlay);
  btnReset.addEventListener('click', reset);

  document.addEventListener('keydown', e => {
    if (editing) return;
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); goNext(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); }
    if (e.key === 'p' || e.key === 'P') togglePlay();
    if (e.key === 'r' || e.key === 'R') reset();
    if (e.key === '1') switchTab('bst');
    if (e.key === '2') switchTab('btree');
  });

  // ── Boot ─────────────────────────────────────────────────
  updateUI();
});
