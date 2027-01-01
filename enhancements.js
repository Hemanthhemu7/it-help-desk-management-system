/* ==========================================================================
   IT Help Desk Management System v2.0 — Enterprise Enhancements Module
   Zero external dependencies. Layers cleanly on top of existing script.js.
   Features:
   1. ITIL SLA Engine (auto deadlines, breach detection, Dashboard KPIs)
   2. Drag-and-Drop Kanban Board (toggle Table ↔ Kanban on Tickets page)
   3. Self-Service Knowledge Base (with deflection counter & quick-ticket)
   4. Ctrl+K / ⌘+K Command Palette (navigate & live ticket search)
   5. Persistent Dark Mode toggle
   6. One-click Demo Role Auto-Fill on Login screen
   ========================================================================== */

(function () {
  'use strict';

  const SLA_HOURS = {
    Critical: 4,
    High: 8,
    Medium: 24,
    Low: 72,
  };

  const KB_ARTICLES = [
    {
      id: 'kb-wifi',
      category: 'Network',
      title: 'Fix Wi-Fi / VPN Connection Drops',
      steps: [
        'Toggle Wi-Fi off for 10 seconds and reconnect to the corporate SSID.',
        'Flush DNS cache: run ipconfig /flushdns in Command Prompt.',
        'Disconnect and reconnect your VPN client using MFA.',
        'If issue persists on multiple devices, report your location & MAC address.',
      ],
    },
    {
      id: 'kb-password',
      category: 'Account Access',
      title: 'Locked Account or Password Reset',
      steps: [
        'Wait 15 minutes if automatic lockout occurred after 5 failed attempts.',
        'Use the Self-Service Password Reset portal with your recovery email/SMS.',
        'Update saved credentials in Outlook, Teams, and Windows Credential Manager.',
        'Raise an Account Access ticket if MFA token is lost.',
      ],
    },
    {
      id: 'kb-outlook',
      category: 'Software',
      title: 'Outlook / Email Not Syncing',
      steps: [
        'Verify internet access by opening an external website.',
        'Check Outlook status bar (switch off Work Offline if enabled).',
        'Restart Outlook in Safe Mode: press Win+R → type outlook.exe /safe.',
        'Clear cached OST file only after IT confirms Exchange mailbox status.',
      ],
    },
    {
      id: 'kb-slowpc',
      category: 'Hardware',
      title: 'Laptop Running Slowly or Freezing',
      steps: [
        'Open Task Manager (Ctrl+Shift+Esc) and close idle high-CPU/RAM apps.',
        'Ensure at least 15% free disk space on the C: drive.',
        'Restart the computer (not Sleep/Shut down) to clear pending updates.',
        'Log a Hardware ticket if overheating or fan noise continues.',
      ],
    },
    {
      id: 'kb-printer',
      category: 'Hardware',
      title: 'Network Printer Stuck in Queue',
      steps: [
        'Cancel pending jobs under Settings → Bluetooth & devices → Printers.',
        'Restart Print Spooler service (services.msc → Print Spooler → Restart).',
        'Confirm the printer IP is reachable and paper/toner trays are closed.',
      ],
    },
    {
      id: 'kb-software',
      category: 'Software',
      title: 'Request New Software Installation',
      steps: [
        'Check if the tool is already listed in Company Portal / Software Center.',
        'Include business justification and manager approval in your ticket.',
        'Specify exact version needed (e.g., VS Code, Python 3.12, Power BI).',
      ],
    },
  ];

  const STORAGE_KEYS = {
    theme: 'hd_v2_theme',
    kbHelpful: 'hd_v2_kb_helpful',
  };

  function getTicketsRaw() {
    // Detect existing script.js ticket storage key dynamically
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || k.startsWith('hd_v2_')) continue;
      try {
        const val = JSON.parse(localStorage.getItem(k));
        if (Array.isArray(val) && val.some((x) => x && typeof x === 'object' && 'priority' in x && 'status' in x)) {
          return { key: k, tickets: val };
        }
      } catch {
        // Skip non-JSON values
      }
    }
    return { key: null, tickets: [] };
  }

  function computeSla(ticket) {
    const priority = ticket.priority || 'Medium';
    const limitHours = SLA_HOURS[priority] || 24;
    const createdMs = Date.parse(ticket.createdAt || ticket.date || '') || Date.now();
    const deadlineMs = createdMs + limitHours * 3600 * 1000;
    const nowMs = Date.now();
    const remainingMs = deadlineMs - nowMs;
    const done = ticket.status === 'Resolved' || ticket.status === 'Closed';

    if (done) {
      return { state: 'met', label: 'SLA Met', cls: 'sla-met', remainingHours: 0, limitHours };
    }
    if (remainingMs < 0) {
      const overH = Math.max(1, Math.round(Math.abs(remainingMs) / 3600000));
      return { state: 'breached', label: `Breached ${overH}h`, cls: 'sla-breached', remainingHours: -overH, limitHours };
    }
    const remH = Math.max(1, Math.ceil(remainingMs / 3600000));
    if (remainingMs <= limitHours * 3600 * 1000 * 0.25) {
      return { state: 'soon', label: `Due in ${remH}h`, cls: 'sla-soon', remainingHours: remH, limitHours };
    }
    return { state: 'ontrack', label: `${remH}h left`, cls: 'sla-ontrack', remainingHours: remH, limitHours };
  }

  function formatDuration(hours) {
    return `${hours}h SLA`;
  }

  function getHelpfulMap() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.kbHelpful) || '{}');
    } catch {
      return {};
    }
  }

  function incrementHelpful(id) {
    const map = getHelpfulMap();
    map[id] = (map[id] || 0) + 1;
    localStorage.setItem(STORAGE_KEYS.kbHelpful, JSON.stringify(map));
    return map[id];
  }

  // 1. Dark Mode
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('hd-dark', isDark);
    localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    const btn = document.getElementById('hdThemeToggle');
    if (btn) {
      btn.textContent = isDark ? '☀️ Light' : '🌙 Dark';
      btn.setAttribute('aria-pressed', String(isDark));
    }
  }

  // 2. Topbar Utility Buttons (Dark Mode + Ctrl+K)
  function injectTopbarControls() {
    const actions = document.querySelector('.topbar-actions');
    if (!actions || document.getElementById('hdThemeToggle')) return;

    const cmdBtn = document.createElement('button');
    cmdBtn.type = 'button';
    cmdBtn.id = 'hdCmdKBtn';
    cmdBtn.className = 'hd-util-btn';
    cmdBtn.innerHTML = '<span>Search</span><span class="hd-kbd">Ctrl+K</span>';
    cmdBtn.addEventListener('click', openCommandPalette);

    const themeBtn = document.createElement('button');
    themeBtn.type = 'button';
    themeBtn.id = 'hdThemeToggle';
    themeBtn.className = 'hd-util-btn';
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.classList.contains('hd-dark') ? 'light' : 'dark';
      applyTheme(next);
    });

    actions.insertBefore(themeBtn, actions.firstChild);
    actions.insertBefore(cmdBtn, actions.firstChild);

    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || 'light';
    applyTheme(savedTheme);
  }

  // 3. One-click demo role buttons on Login
  function injectDemoQuickButtons() {
    const demoBox = document.querySelector('.demo-accounts');
    if (!demoBox || demoBox.querySelector('.demo-quick-row')) return;

    const row = document.createElement('div');
    row.className = 'demo-quick-row';

    const roles = [
      { label: 'Use Admin', u: 'admin', p: 'admin123' },
      { label: 'Use Employee', u: 'employee', p: 'employee123' },
      { label: 'Use Tech', u: 'technician', p: 'tech123' },
    ];
    roles.forEach(({ label, u, p }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'demo-quick-btn';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        const userEl = document.getElementById('loginUsername');
        const passEl = document.getElementById('loginPassword');
        if (userEl && passEl) {
          userEl.value = u;
          passEl.value = p;
          userEl.dispatchEvent(new Event('input', { bubbles: true }));
          passEl.dispatchEvent(new Event('input', { bubbles: true }));
          passEl.focus();
        }
      });
      row.appendChild(btn);
    });
    demoBox.appendChild(row);
  }

  // 4. Dashboard SLA Banner
  function renderSlaBanner() {
    const dash = document.getElementById('dashboardPage');
    const statsGrid = dash ? dash.querySelector('.stats-grid') : null;
    if (!dash || !statsGrid) return;

    let banner = document.getElementById('hdSlaBanner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'hdSlaBanner';
      banner.className = 'sla-banner';
      statsGrid.insertAdjacentElement('afterend', banner);
    }

    const { tickets } = getTicketsRaw();
    let met = 0;
    let soon = 0;
    let breached = 0;
    let onTrack = 0;

    tickets.forEach((t) => {
      const s = computeSla(t);
      if (s.state === 'met') met += 1;
      else if (s.state === 'breached') breached += 1;
      else if (s.state === 'soon') soon += 1;
      else onTrack += 1;
    });

    const total = tickets.length || 1;
    const compliance = tickets.length ? Math.round(((tickets.length - breached) / total) * 100) : 100;

    banner.innerHTML = `
      <div class="sla-mini-card ok">
        <span>SLA Compliance Rate</span>
        <strong>${compliance}%</strong>
      </div>
      <div class="sla-mini-card">
        <span>On Track / SLA Met</span>
        <strong>${onTrack + met}</strong>
      </div>
      <div class="sla-mini-card warn">
        <span>Due Soon (≤25% time)</span>
        <strong>${soon}</strong>
      </div>
      <div class="sla-mini-card danger">
        <span>SLA Breached</span>
        <strong>${breached}</strong>
      </div>
    `;
  }

  // 5. Kanban Board Toggle on Tickets Page
  function injectKanbanBoard() {
    const ticketsPage = document.getElementById('ticketsPage');
    if (!ticketsPage || document.getElementById('hdViewSwitcher')) return;

    const toolbar = ticketsPage.querySelector('.toolbar');
    const tableContainer = ticketsPage.querySelector('.table-container');
    if (!toolbar || !tableContainer) return;

    const switcher = document.createElement('div');
    switcher.id = 'hdViewSwitcher';
    switcher.className = 'view-switcher';
    switcher.innerHTML = `
      <button type="button" class="view-switch-btn active" data-view="table">Table</button>
      <button type="button" class="view-switch-btn" data-view="kanban">Kanban</button>
    `;
    toolbar.insertBefore(switcher, toolbar.firstChild);

    const board = document.createElement('div');
    board.id = 'hdKanbanBoard';
    board.className = 'kanban-board hidden';
    tableContainer.insertAdjacentElement('afterend', board);

    switcher.querySelectorAll('.view-switch-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        switcher.querySelectorAll('.view-switch-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.getAttribute('data-view');
        if (mode === 'kanban') {
          tableContainer.classList.add('hidden');
          board.classList.remove('hidden');
          renderKanban();
        } else {
          board.classList.add('hidden');
          tableContainer.classList.remove('hidden');
        }
      });
    });
  }

  function renderKanban() {
    const board = document.getElementById('hdKanbanBoard');
    if (!board) return;

    const { key, tickets } = getTicketsRaw();
    const statuses = ['Open', 'In Progress', 'Resolved', 'Closed'];
    board.innerHTML = '';

    statuses.forEach((status) => {
      const colTickets = tickets.filter((t) => t.status === status);
      const col = document.createElement('div');
      col.className = 'kanban-col';
      col.setAttribute('data-status', status);
      col.innerHTML = `
        <div class="kanban-col-head">
          <span>${status}</span>
          <span class="kanban-col-count">${colTickets.length}</span>
        </div>
      `;

      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      });
      col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const ticketId = e.dataTransfer.getData('text/plain');
        if (!ticketId || !key) return;
        const fresh = getTicketsRaw();
        const target = fresh.tickets.find((t) => String(t.id) === String(ticketId));
        if (target && target.status !== status) {
          target.status = status;
          localStorage.setItem(fresh.key, JSON.stringify(fresh.tickets));
          renderKanban();
          renderSlaBanner();
          // Notify existing app cleanly via toast if present
          const toast = document.getElementById('toast');
          if (toast) {
            toast.textContent = `Ticket #${ticketId} moved to ${status}`;
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 2200);
          }
          // Refresh table view when user toggles back
          const searchEl = document.getElementById('ticketSearch');
          if (searchEl) searchEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });

      colTickets.forEach((ticket) => {
        const sla = computeSla(ticket);
        const card = document.createElement('article');
        card.className = 'kanban-card';
        card.setAttribute('draggable', 'true');
        card.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', String(ticket.id));
        });
        card.innerHTML = `
          <div class="kanban-card-top">
            <span>#${ticket.id}</span>
            <span>${ticket.priority || 'Medium'} · ${formatDuration(sla.limitHours)}</span>
          </div>
          <h4 class="kanban-card-title">${escapeHtml(ticket.title || 'Untitled Ticket')}</h4>
          <div class="kanban-card-foot">
            <span class="sla-badge ${sla.cls}">${sla.label}</span>
            <small>${escapeHtml(ticket.category || 'General')}</small>
          </div>
        `;
        col.appendChild(card);
      });

      board.appendChild(col);
    });
  }

  // 6. Self-Service Knowledge Base Page
  function injectKnowledgeBase() {
    const nav = document.querySelector('.sidebar nav');
    const main = document.querySelector('main.main-content');
    if (!nav || !main || document.getElementById('kbPage')) return;

    const kbBtn = document.createElement('button');
    kbBtn.type = 'button';
    kbBtn.className = 'nav-btn';
    kbBtn.setAttribute('data-page', 'kbPage');
    kbBtn.innerHTML = '<span class="nav-icon">📘</span>Knowledge Base';
    nav.appendChild(kbBtn);

    const section = document.createElement('section');
    section.id = 'kbPage';
    section.className = 'page-section hidden';
    section.innerHTML = `
      <div class="section-heading">
        <div>
          <span class="eyebrow">SELF-SERVICE PORTAL</span>
          <h2>IT Knowledge Base</h2>
          <p>Quick troubleshooting guides to resolve common IT issues before raising a ticket.</p>
        </div>
      </div>
      <article class="panel">
        <div class="filter-row">
          <input id="hdKbSearch" type="search" placeholder="Search guides (e.g., Wi-Fi, password, Outlook, printer)...">
        </div>
        <div id="hdKbGrid" class="kb-grid"></div>
      </article>
    `;
    main.appendChild(section);

    kbBtn.addEventListener('click', () => {
      document.querySelectorAll('.page-section').forEach((s) => s.classList.add('hidden'));
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
      section.classList.remove('hidden');
      kbBtn.classList.add('active');
      const heading = document.getElementById('pageHeading');
      if (heading) heading.textContent = 'Knowledge Base';
      renderKbGrid('');
    });

    // Ensure clicking any original nav button hides kbPage cleanly
    nav.querySelectorAll('.nav-btn:not([data-page="kbPage"])').forEach((btn) => {
      btn.addEventListener('click', () => section.classList.add('hidden'));
    });

    const searchInput = section.querySelector('#hdKbSearch');
    searchInput.addEventListener('input', () => renderKbGrid(searchInput.value));
    renderKbGrid('');
  }

  function renderKbGrid(query) {
    const grid = document.getElementById('hdKbGrid');
    if (!grid) return;
    const q = (query || '').trim().toLowerCase();
    const helpful = getHelpfulMap();

    const filtered = KB_ARTICLES.filter((a) => {
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.steps.join(' ').toLowerCase().includes(q)
      );
    });

    grid.innerHTML = '';
    filtered.forEach((art) => {
      const card = document.createElement('article');
      card.className = 'kb-card';
      const count = helpful[art.id] || 0;
      card.innerHTML = `
        <span class="kb-cat">${escapeHtml(art.category)}</span>
        <h3>${escapeHtml(art.title)}</h3>
        <ol class="kb-steps">${art.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
        <div class="kb-actions">
          <button type="button" class="secondary-btn hd-kb-help" data-id="${art.id}">
            👍 Solved (${count})
          </button>
          <button type="button" class="primary-btn hd-kb-ticket" data-cat="${escapeHtml(art.category)}" data-title="${escapeHtml(art.title)}">
            Create Ticket →
          </button>
        </div>
      `;
      card.querySelector('.hd-kb-help').addEventListener('click', () => {
        const next = incrementHelpful(art.id);
        card.querySelector('.hd-kb-help').textContent = `👍 Solved (${next})`;
      });
      card.querySelector('.hd-kb-ticket').addEventListener('click', () => {
        const ticketsNav = document.querySelector('.nav-btn[data-page="ticketsPage"]');
        if (ticketsNav) ticketsNav.click();
        const catEl = document.getElementById('ticketCategory');
        const titleEl = document.getElementById('ticketTitle');
        if (catEl) catEl.value = art.category;
        if (titleEl) {
          titleEl.value = `Help needed: ${art.title}`;
          titleEl.focus();
        }
      });
      grid.appendChild(card);
    });
  }

  // 7. Command Palette (Ctrl + K)
  let cmdkBackdrop = null;

  function ensureCommandPalette() {
    if (cmdkBackdrop) return cmdkBackdrop;
    cmdkBackdrop = document.createElement('div');
    cmdkBackdrop.className = 'cmdk-backdrop hidden';
    cmdkBackdrop.innerHTML = `
      <div class="cmdk-dialog" role="dialog" aria-modal="true" aria-label="Quick command palette">
        <input type="text" class="cmdk-input" id="hdCmdKInput" placeholder="Jump to page, toggle theme, or search tickets...">
        <div class="cmdk-list" id="hdCmdKList"></div>
      </div>
    `;
    document.body.appendChild(cmdkBackdrop);

    cmdkBackdrop.addEventListener('click', (e) => {
      if (e.target === cmdkBackdrop) closeCommandPalette();
    });

    const input = cmdkBackdrop.querySelector('#hdCmdKInput');
    input.addEventListener('input', () => renderCommandItems(input.value));
    return cmdkBackdrop;
  }

  function renderCommandItems(query) {
    const list = document.getElementById('hdCmdKList');
    if (!list) return;
    const q = (query || '').trim().toLowerCase();

    const commands = [
      { label: 'Go to Dashboard', meta: 'Navigation', run: () => clickNav('dashboardPage') },
      { label: 'Go to Tickets', meta: 'Navigation', run: () => clickNav('ticketsPage') },
      { label: 'Open Knowledge Base', meta: 'Self-Service', run: () => clickNav('kbPage') },
      { label: 'Go to Activity Log', meta: 'Navigation', run: () => clickNav('activityPage') },
      { label: 'Go to Reports & Analytics', meta: 'Navigation', run: () => clickNav('reportsPage') },
      {
        label: 'Toggle Dark / Light Mode',
        meta: 'Appearance',
        run: () => applyTheme(document.documentElement.classList.contains('hd-dark') ? 'light' : 'dark'),
      },
    ];

    const { tickets } = getTicketsRaw();
    tickets.slice(0, 8).forEach((t) => {
      commands.push({
        label: `#${t.id} — ${t.title || 'Untitled'}`,
        meta: `${t.status} · ${t.priority}`,
        run: () => {
          clickNav('ticketsPage');
          const searchEl = document.getElementById('ticketSearch');
          if (searchEl) {
            searchEl.value = String(t.title || t.id);
            searchEl.dispatchEvent(new Event('input', { bubbles: true }));
          }
        },
      });
    });

    const matches = commands.filter((c) => !q || c.label.toLowerCase().includes(q) || c.meta.toLowerCase().includes(q));
    list.innerHTML = '';
    matches.forEach((cmd) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cmdk-item';
      btn.innerHTML = `<span>${escapeHtml(cmd.label)}</span><small>${escapeHtml(cmd.meta)}</small>`;
      btn.addEventListener('click', () => {
        cmd.run();
        closeCommandPalette();
      });
      list.appendChild(btn);
    });
  }

  function clickNav(pageId) {
    const btn = document.querySelector(`.nav-btn[data-page="${pageId}"]`);
    if (btn) btn.click();
  }

  function openCommandPalette() {
    const el = ensureCommandPalette();
    el.classList.remove('hidden');
    const input = document.getElementById('hdCmdKInput');
    if (input) {
      input.value = '';
      renderCommandItems('');
      setTimeout(() => input.focus(), 20);
    }
  }

  function closeCommandPalette() {
    if (cmdkBackdrop) cmdkBackdrop.classList.add('hidden');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Boot cleanly on DOM ready
  function boot() {
    injectDemoQuickButtons();
    injectTopbarControls();
    injectKanbanBoard();
    injectKnowledgeBase();
    renderSlaBanner();

    // Keep SLA banner refreshed whenever ticket counts change
    const observer = new MutationObserver(() => {
      renderSlaBanner();
    });
    const totalEl = document.getElementById('totalCount');
    if (totalEl) observer.observe(totalEl, { childList: true, characterData: true, subtree: true });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (cmdkBackdrop && !cmdkBackdrop.classList.contains('hidden')) closeCommandPalette();
        else openCommandPalette();
      } else if (e.key === 'Escape' && cmdkBackdrop && !cmdkBackdrop.classList.contains('hidden')) {
        closeCommandPalette();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
