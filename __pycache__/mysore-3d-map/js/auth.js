/**
 * PathaMitra Role-Based Authentication & Account Database
 * - Front-page gate: opens Login / Create Account first, then redirects to 3D Mysuru Map
 * - Persists Citizen accounts (fixed password), Registered Companies (Paid vs Not Paid),
 *   Per-Person Co-Worker credentials (unique ID, username, password + revoke/fire control),
 *   Hospital + Ambulance Number registry, and Signed-In Audit Database in localStorage.
 */
window.PathaMitraAuth = (() => {
  const DB_KEY = 'pathamitra_db_v1';
  const SESSION_KEY = 'pathamitra_auth_v1';

  const SEED_DB = {
    citizens: [
      {
        id: 'cit-demo-1',
        name: 'Shreya S',
        username: 'shreya@pathamitra.in',
        mobile: '9845012345',
        password: '1234',
        createdAt: '2026-12-01T09:00:00Z',
        lastLoginAt: null,
        loginCount: 0
      }
    ],
    companies: [
      {
        id: 'comp-infosys',
        name: 'Infosys Mysuru Campus Fleet',
        zone: 'Hebbal Industrial Hub',
        paid: true,
        status: 'Paid & Active'
      },
      {
        id: 'comp-ksrtc-ev',
        name: 'Mysuru Urban KSRTC EV Fleet',
        zone: 'City & Suburban Depot',
        paid: true,
        status: 'Paid & Active'
      },
      {
        id: 'comp-wipro',
        name: 'Wipro Mysuru Mobility',
        zone: 'Ring Rd Metagalli',
        paid: true,
        status: 'Paid & Active'
      },
      {
        id: 'comp-beml',
        name: 'BEML Logistics & Heavy Fleet',
        zone: 'Belavadi Industrial Area',
        paid: true,
        status: 'Paid & Active'
      },
      {
        id: 'comp-deccan-unpaid',
        name: 'Deccan Apex Logistics Pvt Ltd',
        zone: 'Nanjangud Hwy',
        paid: false,
        status: 'Not Paid'
      },
      {
        id: 'comp-surya-unpaid',
        name: 'Surya City Shuttle Co.',
        zone: 'Bannimantap North',
        paid: false,
        status: 'Not Paid'
      }
    ],
    workers: [
      {
        id: 'wrk-101',
        companyId: 'comp-infosys',
        workerId: 'INF-101',
        username: 'rahul.k',
        password: 'Rahul@101',
        status: 'active',
        createdAt: '2026-12-01T09:00:00Z'
      },
      {
        id: 'wrk-102',
        companyId: 'comp-infosys',
        workerId: 'INF-102',
        username: 'meera.s',
        password: 'Meera@102',
        status: 'active',
        createdAt: '2026-12-01T09:05:00Z'
      },
      {
        id: 'wrk-099',
        companyId: 'comp-infosys',
        workerId: 'INF-099',
        username: 'fired.staff',
        password: 'Old@099',
        status: 'fired',
        createdAt: '2026-11-10T09:00:00Z'
      },
      {
        id: 'wrk-201',
        companyId: 'comp-ksrtc-ev',
        workerId: 'KSRTC-201',
        username: 'kiran.ev',
        password: 'Kiran@201',
        status: 'active',
        createdAt: '2026-12-01T09:10:00Z'
      },
      {
        id: 'wrk-301',
        companyId: 'comp-deccan-unpaid',
        workerId: 'DEC-301',
        username: 'arjun.d',
        password: 'Arjun@301',
        status: 'active',
        createdAt: '2026-12-01T09:15:00Z'
      }
    ],
    hospitals: [
      {
        id: 'hosp-kr',
        hospitalName: 'K.R. Hospital',
        ambulanceNumber: 'KA-09-G-108',
        createdAt: '2026-12-01T09:00:00Z'
      },
      {
        id: 'hosp-apollo',
        hospitalName: 'Apollo BGS Hospital',
        ambulanceNumber: 'KA-09-M-911',
        createdAt: '2026-12-01T09:00:00Z'
      },
      {
        id: 'hosp-jayadeva',
        hospitalName: 'Jayadeva Institute of Cardiology',
        ambulanceNumber: 'KA-09-J-102',
        createdAt: '2026-12-01T09:00:00Z'
      }
    ],
    loginHistory: []
  };

  function cloneSeed() {
    return JSON.parse(JSON.stringify(SEED_DB));
  }

  function loadDb() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(DB_KEY);
      if (!raw) {
        const fresh = cloneSeed();
        saveDb(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      const companies = (Array.isArray(parsed.companies) ? parsed.companies : cloneSeed().companies).map((c) => {
        const isPaid = c.paid !== false && !/not paid|unpaid/i.test(c.status || '');
        return {
          ...c,
          paid: isPaid,
          status: isPaid ? 'Paid & Active' : 'Not Paid'
        };
      });
      return {
        citizens: Array.isArray(parsed.citizens) ? parsed.citizens : cloneSeed().citizens,
        companies,
        workers: Array.isArray(parsed.workers) ? parsed.workers : cloneSeed().workers,
        hospitals: Array.isArray(parsed.hospitals) ? parsed.hospitals : cloneSeed().hospitals,
        loginHistory: Array.isArray(parsed.loginHistory) ? parsed.loginHistory : []
      };
    } catch (_) {
      return cloneSeed();
    }
  }

  function saveDb(db) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DB_KEY, JSON.stringify(db));
      }
    } catch (_) {}
  }

  function loadSession() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(sess) {
    try {
      if (typeof localStorage !== 'undefined') {
        if (sess) localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
        else localStorage.removeItem(SESSION_KEY);
      }
    } catch (_) {}
  }

  function normStr(v) {
    return (v || '').trim().toLowerCase();
  }

  function createAuthController(onSessionChange) {
    const db = loadDb();
    // Always open the Login / Create Account page FIRST on every fresh website load!
    // Persistent accounts, companies (Paid/Unpaid), workers, hospitals & login history stay saved in db.
    let session = null;
    saveSession(null);
    let activeRole = 'citizen'; // 'citizen' | 'company' | 'hospital'
    let activeAuthMode = 'login'; // 'login' | 'create'
    let selectedCompanyId = db.companies[0] ? db.companies[0].id : null;

    const modalEl = document.getElementById('pm-login-modal');
    const closeBtn = document.getElementById('pm-login-close');
    const statusBox = document.getElementById('pm-auth-feedback');
    const activeBanner = document.getElementById('pm-signed-in-banner');
    const activeSummary = document.getElementById('pm-signed-in-summary');
    const signOutBtn = document.getElementById('pm-btn-signout');

    const compSearchInput = document.getElementById('pm-company-search');
    const compDropdown = document.getElementById('pm-company-dropdown');
    const compSelectedBadge = document.getElementById('pm-company-selected-badge');

    const dbDrawerBtn = document.getElementById('pm-btn-toggle-db');
    const dbDrawer = document.getElementById('pm-db-drawer');

    function getSelectedCompany() {
      return db.companies.find((c) => c.id === selectedCompanyId) || db.companies[0] || null;
    }

    function recordAuditLogin(role, detail) {
      db.loginHistory.unshift({
        id: `log-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        role,
        detail,
        at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      if (db.loginHistory.length > 30) db.loginHistory.length = 30;
      saveDb(db);
    }

    function showFeedback(msg, isError = false) {
      if (!statusBox) return;
      statusBox.textContent = msg;
      statusBox.className = `pm-auth-feedback ${isError ? 'error' : 'success'}`;
      statusBox.classList.remove('hidden');
    }

    function clearFeedback() {
      if (statusBox) {
        statusBox.classList.add('hidden');
        statusBox.textContent = '';
      }
    }

    function syncPaneVisibility() {
      document.querySelectorAll('.pm-role-tab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.role === activeRole);
      });
      document.querySelectorAll('.pm-mode-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.authMode === activeAuthMode);
      });
      document.querySelectorAll('.pm-role-pane').forEach((pane) => {
        const match = pane.id === `pm-pane-${activeRole}-${activeAuthMode}`;
        pane.classList.toggle('hidden', !match);
      });
      clearFeedback();
    }

    function setRole(role) {
      activeRole = role || 'citizen';
      syncPaneVisibility();
    }

    function setAuthMode(mode) {
      activeAuthMode = mode === 'create' ? 'create' : 'login';
      syncPaneVisibility();
    }

    function updateCompanyBadgeDisplay(explicitCompany) {
      const c = explicitCompany !== undefined ? explicitCompany : getSelectedCompany();
      if (!compSelectedBadge) return;
      if (!c) {
        compSelectedBadge.textContent = 'Not Registered';
        compSelectedBadge.className = 'pm-paid-pill unpaid';
        compSelectedBadge.classList.remove('hidden');
        return;
      }
      if (compSearchInput && explicitCompany === undefined && !compSearchInput.value) {
        compSearchInput.value = c.name;
      }
      compSelectedBadge.textContent = c.paid ? 'Paid & Active' : 'Not Paid';
      compSelectedBadge.className = `pm-paid-pill ${c.paid ? 'paid' : 'unpaid'}`;
      compSelectedBadge.classList.remove('hidden');
    }

    function syncSelectedCompanyFromInput() {
      if (!compSearchInput) return getSelectedCompany();
      const raw = normStr(compSearchInput.value);
      if (!raw) return null;
      const exact = db.companies.find((c) => normStr(c.name) === raw);
      if (exact) {
        selectedCompanyId = exact.id;
        updateCompanyBadgeDisplay(exact);
        return exact;
      }
      const partial = db.companies.find((c) => normStr(c.name).includes(raw));
      if (partial) {
        selectedCompanyId = partial.id;
        updateCompanyBadgeDisplay(partial);
        return partial;
      }
      selectedCompanyId = null;
      updateCompanyBadgeDisplay(null);
      return null;
    }

    function renderCompanyDropdown(filterText = '') {
      if (!compDropdown) return;
      const q = normStr(filterText);
      const list = db.companies.filter(
        (c) => !q || c.name.toLowerCase().includes(q) || c.zone.toLowerCase().includes(q)
      );

      if (!list.length) {
        compDropdown.innerHTML = '<div class="pm-comp-empty">No matching registered company in database. Switch to Create Account to register one.</div>';
      } else {
        compDropdown.innerHTML = list.map((c) => `
          <button type="button" class="pm-comp-option ${selectedCompanyId === c.id ? 'selected' : ''}" data-comp-id="${c.id}">
            <div class="pm-comp-info">
              <div class="pm-comp-name">${c.name}</div>
              <div class="pm-comp-zone">${c.zone}</div>
            </div>
            <span class="pm-paid-pill ${c.paid ? 'paid' : 'unpaid'}">${c.paid ? 'Paid & Active' : 'Not Paid'}</span>
          </button>
        `).join('');

        compDropdown.querySelectorAll('.pm-comp-option').forEach((opt) => {
          opt.addEventListener('click', () => {
            const found = db.companies.find((x) => x.id === opt.dataset.compId);
            if (found) {
              selectedCompanyId = found.id;
              if (compSearchInput) compSearchInput.value = found.name;
              updateCompanyBadgeDisplay();
              compDropdown.classList.add('hidden');
            }
          });
        });
      }
      compDropdown.classList.remove('hidden');
    }

    function renderDatabaseInspector() {
      if (!dbDrawer || dbDrawer.classList.contains('hidden')) return;
      const compMap = new Map(db.companies.map((c) => [c.id, c]));

      const citizensHtml = db.citizens.map((u) => (
        `<div class="pm-db-row"><span>👤 <strong>${u.name}</strong> (@${u.username})</span><span>${u.loginCount || 0} logins</span></div>`
      )).join('');

      const companiesHtml = db.companies.map((c) => (
        `<div class="pm-db-row">
          <span>🏢 <strong>${c.name}</strong></span>
          <span class="pm-db-actions">
            <span class="pm-paid-pill ${c.paid ? 'paid' : 'unpaid'}">${c.paid ? 'Paid & Active' : 'Not Paid'}</span>
            <button type="button" class="pm-db-mini-btn pm-toggle-paid-btn" data-cid="${c.id}">${c.paid ? 'Mark Unpaid' : 'Mark Paid'}</button>
          </span>
        </div>`
      )).join('');

      const workersHtml = db.workers.map((w) => {
        const comp = compMap.get(w.companyId);
        const isFired = w.status === 'fired';
        return `
          <div class="pm-db-row ${isFired ? 'revoked' : ''}">
            <span>🪪 <strong>${w.workerId}</strong> · @${w.username} (${comp ? comp.name.split(' ')[0] : ''})</span>
            <span class="pm-db-actions">
              <span class="pm-worker-stat ${isFired ? 'fired' : 'active'}">${isFired ? 'Fired / Revoked' : 'Active'}</span>
              <button type="button" class="pm-db-mini-btn pm-toggle-worker-btn" data-wid="${w.id}">${isFired ? 'Rehire' : 'Fire'}</button>
            </span>
          </div>
        `;
      }).join('');

      const hospHtml = db.hospitals.map((h) => (
        `<div class="pm-db-row"><span>🚑 <strong>${h.hospitalName}</strong></span><span>${h.ambulanceNumber}</span></div>`
      )).join('');

      const logsHtml = db.loginHistory.slice(0, 6).map((l) => (
        `<div class="pm-db-row"><span>${l.detail}</span><span>${l.at}</span></div>`
      )).join('') || '<div class="pm-db-empty">No sign-in events recorded yet.</div>';

      dbDrawer.innerHTML = `
        <div class="pm-db-sec-title">Registered Companies (${db.companies.length})</div>
        ${companiesHtml}
        <div class="pm-db-sec-title">Per-Person Co-Worker Accounts (${db.workers.length})</div>
        ${workersHtml}
        <div class="pm-db-sec-title">Registered Citizens (${db.citizens.length})</div>
        ${citizensHtml}
        <div class="pm-db-sec-title">Hospitals &amp; Ambulances (${db.hospitals.length})</div>
        ${hospHtml}
        <div class="pm-db-sec-title">Recent Signed-In Audit Log</div>
        ${logsHtml}
      `;

      dbDrawer.querySelectorAll('.pm-toggle-paid-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const comp = db.companies.find((c) => c.id === btn.dataset.cid);
          if (comp) {
            comp.paid = !comp.paid;
            comp.status = comp.paid ? 'Paid & Active' : 'Not Paid';
            saveDb(db);
            if (!comp.paid && session && session.role === 'company' && session.companyId === comp.id) {
              session = null;
              saveSession(null);
            }
            updateCompanyBadgeDisplay();
            updateSessionUI();
          }
        });
      });

      dbDrawer.querySelectorAll('.pm-toggle-worker-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const w = db.workers.find((x) => x.id === btn.dataset.wid);
          if (w) {
            w.status = w.status === 'fired' ? 'active' : 'fired';
            saveDb(db);
            if (w.status === 'fired' && session && session.role === 'company' && normStr(session.workerId) === normStr(w.workerId)) {
              session = null;
              saveSession(null);
            }
            updateSessionUI();
          }
        });
      });
    }

    function updateSessionUI() {
      if (typeof document !== 'undefined' && document.body && document.body.classList) {
        document.body.classList.toggle('pm-auth-locked', !session);
      }
      const navAuthBadge = document.getElementById('pm-auth-badge');
      const navSignOutBtn = document.getElementById('pm-nav-signout');
      if (session) {
        if (navAuthBadge) {
          navAuthBadge.textContent = session.badgeLabel;
          navAuthBadge.classList.remove('hidden');
        }
        if (navSignOutBtn) navSignOutBtn.classList.remove('hidden');
        if (activeBanner && activeSummary) {
          activeBanner.classList.remove('hidden');
          activeSummary.textContent = `Signed in: ${session.displayLabel}`;
        }
        if (closeBtn) closeBtn.classList.remove('hidden');
      } else {
        if (navAuthBadge) navAuthBadge.classList.add('hidden');
        if (navSignOutBtn) navSignOutBtn.classList.add('hidden');
        if (activeBanner) activeBanner.classList.add('hidden');
        if (closeBtn) closeBtn.classList.add('hidden');
      }
      renderDatabaseInspector();
      if (typeof onSessionChange === 'function') {
        onSessionChange(session);
      }
    }

    function openModal(initialRole) {
      if (initialRole) setRole(initialRole);
      if (modalEl) modalEl.classList.remove('hidden');
      renderDatabaseInspector();
    }

    function closeModal() {
      if (!session) return; // Require sign-in to redirect to the 3D Mysuru Map
      if (modalEl) modalEl.classList.add('hidden');
    }

    function redirectToMap() {
      if (!session) return;
      if (typeof document !== 'undefined' && document.body && document.body.classList) {
        document.body.classList.remove('pm-auth-locked');
      }
      if (modalEl) modalEl.classList.add('hidden');
      document.querySelectorAll('.pm-nav-pill[data-view]').forEach((b) => {
        b.classList.toggle('active', b.dataset.view === 'map');
      });
    }

    // === 1. CITIZEN DOMAIN (Mobile or Email + Fixed Password) ===
    function createCitizenAccount(customData) {
      const name = (customData ? customData.name : (document.getElementById('pm-cit-create-name')?.value || '')).trim();
      const contact = (customData ? (customData.username || customData.contact || '') : (document.getElementById('pm-cit-create-user')?.value || '')).trim();
      const password = customData ? customData.password : (document.getElementById('pm-cit-create-pass')?.value || '');
      const confirmPass = customData ? (customData.confirmPassword ?? customData.password) : (document.getElementById('pm-cit-create-confirm')?.value || '');

      if (!name || !contact) {
        showFeedback('Enter your Full Name and Mobile or Email to create a Citizen account.', true);
        return { ok: false, error: 'Missing name or mobile/email' };
      }
      if (!password || password.length < 4) {
        showFeedback('Set a fixed password (at least 4 characters). You will reuse this same password to sign in.', true);
        return { ok: false, error: 'Password too short' };
      }
      if (password !== confirmPass) {
        showFeedback('Passwords do not match. Please enter the same password.', true);
        return { ok: false, error: 'Password mismatch' };
      }
      if (db.citizens.some((c) => normStr(c.username) === normStr(contact) || (c.mobile && normStr(c.mobile) === normStr(contact)))) {
        showFeedback(`Citizen "${contact}" already exists in database. Sign in with your fixed password.`, true);
        return { ok: false, error: 'Account exists' };
      }

      const entry = {
        id: `cit-${Date.now()}`,
        name,
        username: contact,
        mobile: contact,
        password,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        loginCount: 1
      };
      db.citizens.push(entry);
      saveDb(db);

      session = {
        role: 'citizen',
        userId: entry.username,
        name: entry.name,
        badgeLabel: `Citizen · ${entry.name}`,
        displayLabel: `${entry.name} (${entry.username}) · Citizen`
      };
      saveSession(session);
      recordAuditLogin('citizen', `Citizen created & signed in: ${entry.name} (${entry.username})`);
      updateSessionUI();
      showFeedback(`Citizen account saved! Fixed password set for ${entry.username}. Redirecting to 3D Mysuru Map...`);
      setTimeout(redirectToMap, 350);
      return { ok: true, entry };
    }

    function signInCitizen(customCreds) {
      const contact = (customCreds ? (customCreds.username || customCreds.contact || '') : (document.getElementById('pm-cit-login-user')?.value || '')).trim();
      const password = customCreds ? customCreds.password : (document.getElementById('pm-cit-login-pass')?.value || '');
      if (!contact || !password) {
        showFeedback('Enter your Mobile or Email and your fixed password.', true);
        return { ok: false, error: 'Missing credentials' };
      }

      const found = db.citizens.find((c) =>
        normStr(c.username) === normStr(contact)
        || (c.mobile && normStr(c.mobile) === normStr(contact))
        || normStr(c.name) === normStr(contact)
      );
      if (!found) {
        showFeedback(`No Citizen account found for "${contact}". Switch to Create Account to register first.`, true);
        return { ok: false, error: 'Account not found' };
      }
      if (found.password !== password) {
        showFeedback('Incorrect password! You must enter the exact same fixed password from account creation.', true);
        return { ok: false, error: 'Wrong password' };
      }

      found.lastLoginAt = new Date().toISOString();
      found.loginCount = (found.loginCount || 0) + 1;
      saveDb(db);

      session = {
        role: 'citizen',
        userId: found.username,
        name: found.name,
        badgeLabel: `Citizen · ${found.name}`,
        displayLabel: `${found.name} (${found.username}) · Citizen`
      };
      saveSession(session);
      recordAuditLogin('citizen', `Citizen signed in: ${found.name} (${found.username})`);
      updateSessionUI();
      showFeedback(`Welcome back, ${found.name}! Redirecting to 3D Mysuru Map...`);
      setTimeout(redirectToMap, 350);
      return { ok: true, session };
    }

    // === 2. COMPANY / FLEET DOMAIN (Paid vs Unpaid DB + Unique Per-Person Worker Credentials) ===
    function createCompanyAndWorkerAccount(customData) {
      const companyName = (customData ? customData.companyName : (document.getElementById('pm-comp-create-name')?.value || '')).trim();
      const isPaid = customData ? !!customData.paid : (document.getElementById('pm-comp-create-paid')?.value !== 'unpaid');
      const workerId = (customData ? customData.workerId : (document.getElementById('pm-comp-create-wid')?.value || '')).trim();
      const username = (customData ? customData.username : (document.getElementById('pm-comp-create-user')?.value || '')).trim();
      const password = customData ? customData.password : (document.getElementById('pm-comp-create-pass')?.value || '');

      if (!companyName || !workerId || !username || !password) {
        showFeedback('Enter Company Name, Worker ID, individual Username, and unique Password.', true);
        return { ok: false, error: 'Missing fields' };
      }
      if (password.length < 4) {
        showFeedback('Worker password must be at least 4 characters and unique per co-worker.', true);
        return { ok: false, error: 'Weak password' };
      }

      let comp = db.companies.find((c) => normStr(c.name) === normStr(companyName));
      if (!comp) {
        comp = {
          id: `comp-${Date.now()}`,
          name: companyName,
          zone: 'Mysuru Registered Partner',
          paid: isPaid,
          status: isPaid ? 'Paid & Active' : 'Not Paid'
        };
        db.companies.push(comp);
      }
      selectedCompanyId = comp.id;
      if (compSearchInput) compSearchInput.value = comp.name;
      updateCompanyBadgeDisplay();

      // Enforce per-person uniqueness across co-workers (ID, username, and password cannot be shared!)
      const dupIdOrUser = db.workers.some((w) => normStr(w.workerId) === normStr(workerId) || normStr(w.username) === normStr(username));
      if (dupIdOrUser) {
        showFeedback(`Worker ID "${workerId}" or Username "@${username}" already exists! Each co-worker must have their own unique ID and username.`, true);
        return { ok: false, error: 'Duplicate worker ID or username' };
      }
      const dupPass = db.workers.some((w) => w.companyId === comp.id && w.password === password);
      if (dupPass) {
        showFeedback('Password already used by another co-worker in this company! Each co-worker must have a distinct password so fired accounts cannot share credentials.', true);
        return { ok: false, error: 'Shared password not allowed' };
      }

      const worker = {
        id: `wrk-${Date.now()}`,
        companyId: comp.id,
        workerId,
        username,
        password,
        status: 'active',
        createdAt: new Date().toISOString()
      };
      db.workers.push(worker);
      saveDb(db);

      if (!comp.paid) {
        renderDatabaseInspector();
        showFeedback(`Saved to registry, but NOT PAID BY THE COMPANY: "${comp.name}" must complete company payment before worker @${worker.username} can access the map.`, true);
        return { ok: false, error: 'Not paid by the company' };
      }

      session = {
        role: 'company',
        companyId: comp.id,
        companyName: comp.name,
        companyStatus: 'Paid & Active',
        workerId: worker.workerId,
        username: worker.username,
        badgeLabel: `Fleet · ${worker.workerId} (Paid & Active)`,
        displayLabel: `${worker.workerId} (@${worker.username}) · ${comp.name}`
      };
      saveSession(session);
      recordAuditLogin('company', `Created & signed in: ${worker.workerId} (@${worker.username}) @ ${comp.name}`);
      updateSessionUI();
      showFeedback(`Company & unique Worker account verified (${comp.name} · Paid & Active)! Redirecting to 3D Mysuru Map...`);
      setTimeout(redirectToMap, 450);
      return { ok: true, comp, worker };
    }

    function signInCompanyWorker(customCreds) {
      let comp = null;
      if (customCreds && customCreds.companyId) {
        comp = db.companies.find((c) => c.id === customCreds.companyId);
      } else if (customCreds && customCreds.companyName) {
        comp = db.companies.find((c) => normStr(c.name) === normStr(customCreds.companyName));
      } else {
        comp = syncSelectedCompanyFromInput();
      }

      const workerId = (customCreds ? customCreds.workerId : (document.getElementById('pm-worker-id')?.value || '')).trim();
      const username = (customCreds ? customCreds.username : (document.getElementById('pm-worker-username')?.value || '')).trim();
      const password = customCreds ? customCreds.password : (document.getElementById('pm-worker-pass')?.value || '');

      if (!comp) {
        session = null;
        saveSession(null);
        updateSessionUI();
        showFeedback('Company is not registered in the database. Select a Paid & Active partner company or register via Create Account.', true);
        return { ok: false, error: 'Company not registered' };
      }
      if (!comp.paid) {
        session = null;
        saveSession(null);
        updateSessionUI();
        showFeedback(`Not paid by the company! "${comp.name}" has an Unpaid subscription and CANNOT enter the 3D Map.`, true);
        return { ok: false, error: 'Not paid by the company' };
      }
      if (!workerId || !username || !password) {
        showFeedback('Enter your individual Worker ID, Username, and personal Password.', true);
        return { ok: false, error: 'Missing worker credentials' };
      }

      const worker = db.workers.find(
        (w) => w.companyId === comp.id
          && normStr(w.workerId) === normStr(workerId)
          && normStr(w.username) === normStr(username)
      );
      if (!worker) {
        showFeedback(`Worker ID "${workerId}" / Username "@${username}" is not registered under ${comp.name}.`, true);
        return { ok: false, error: 'Worker not found' };
      }
      if (worker.status === 'fired') {
        showFeedback(`Access Revoked! Account ${worker.workerId} (@${worker.username}) was fired/deactivated by ${comp.name} and can no longer use this paid company account.`, true);
        return { ok: false, error: 'Worker fired / revoked' };
      }
      if (worker.password !== password) {
        showFeedback(`Incorrect password for ${worker.workerId} (@${worker.username}). Each co-worker has their own unique password.`, true);
        return { ok: false, error: 'Wrong worker password' };
      }

      session = {
        role: 'company',
        companyId: comp.id,
        companyName: comp.name,
        companyStatus: comp.status,
        workerId: worker.workerId,
        username: worker.username,
        badgeLabel: `Fleet · ${worker.workerId} (${comp.status})`,
        displayLabel: `${worker.workerId} (@${worker.username}) · ${comp.name}`
      };
      saveSession(session);
      recordAuditLogin('company', `Worker signed in: ${worker.workerId} (@${worker.username}) @ ${comp.name}`);
      updateSessionUI();
      showFeedback(`Verified! ${worker.workerId} (@${worker.username}) · ${comp.name} [${comp.status}]. Redirecting to 3D Mysuru Map...`);
      setTimeout(redirectToMap, 450);
      return { ok: true, session };
    }

    function fireWorker(workerIdOrUsername) {
      const w = db.workers.find((x) => normStr(x.workerId) === normStr(workerIdOrUsername) || normStr(x.username) === normStr(workerIdOrUsername));
      if (!w) return false;
      w.status = 'fired';
      saveDb(db);
      renderDatabaseInspector();
      return true;
    }

    // === 3. HOSPITAL / AMBULANCE DOMAIN (Hospital Name, Ambulance Number & Mobile/Email) ===
    function createHospitalAccount(customData) {
      const hospitalName = (customData ? customData.hospitalName : (document.getElementById('pm-hosp-create-name')?.value || '')).trim();
      const ambulanceNumber = (customData ? customData.ambulanceNumber : (document.getElementById('pm-hosp-create-amb')?.value || '')).trim().toUpperCase();
      const contact = (customData ? (customData.contact || customData.mobileOrEmail || '') : (document.getElementById('pm-hosp-create-contact')?.value || '')).trim();

      if (!hospitalName || !ambulanceNumber) {
        showFeedback('Please enter Hospital Name, Ambulance Number, and Mobile or Email.', true);
        return { ok: false, error: 'Missing hospital details' };
      }
      if (db.hospitals.some((h) => normStr(h.ambulanceNumber) === normStr(ambulanceNumber))) {
        showFeedback(`Ambulance ${ambulanceNumber} is already registered. Switch to Sign In.`, true);
        return { ok: false, error: 'Ambulance already registered' };
      }

      const entry = {
        id: `hosp-${Date.now()}`,
        hospitalName,
        ambulanceNumber,
        contact,
        createdAt: new Date().toISOString()
      };
      db.hospitals.push(entry);
      saveDb(db);

      session = {
        role: 'hospital',
        hospitalName: entry.hospitalName,
        ambulanceNumber: entry.ambulanceNumber,
        contact: entry.contact,
        badgeLabel: `🚑 ${entry.ambulanceNumber} · ${entry.hospitalName}`,
        displayLabel: `${entry.hospitalName} · Ambulance ${entry.ambulanceNumber}`
      };
      saveSession(session);
      recordAuditLogin('hospital', `Hospital registered & signed in: ${entry.hospitalName} (${entry.ambulanceNumber})`);
      updateSessionUI();
      showFeedback(`Hospital registered (${entry.hospitalName} · ${entry.ambulanceNumber})! Redirecting to 3D Mysuru Map...`);
      setTimeout(redirectToMap, 350);
      return { ok: true, entry };
    }

    function signInHospital(customCreds) {
      const hospitalName = (customCreds ? customCreds.hospitalName : (document.getElementById('pm-hosp-login-name')?.value || '')).trim();
      const ambulanceNumber = (customCreds ? customCreds.ambulanceNumber : (document.getElementById('pm-hosp-login-amb')?.value || '')).trim().toUpperCase();
      const contact = (customCreds ? (customCreds.contact || customCreds.mobileOrEmail || '') : (document.getElementById('pm-hosp-login-contact')?.value || '')).trim();

      if (!hospitalName || !ambulanceNumber) {
        showFeedback('Please enter Hospital Name and Ambulance Number.', true);
        return { ok: false, error: 'Missing hospital fields' };
      }

      const found = db.hospitals.find(
        (h) => normStr(h.hospitalName) === normStr(hospitalName)
          && normStr(h.ambulanceNumber) === normStr(ambulanceNumber)
      );
      if (!found) {
        showFeedback(`"${hospitalName}" with Ambulance "${ambulanceNumber}" is not in the Hospital database yet. Use Create Account to register it.`, true);
        return { ok: false, error: 'Hospital/Ambulance not registered' };
      }

      if (contact && !found.contact) {
        found.contact = contact;
        saveDb(db);
      }

      session = {
        role: 'hospital',
        hospitalName: found.hospitalName,
        ambulanceNumber: found.ambulanceNumber,
        contact: contact || found.contact || '',
        badgeLabel: `🚑 ${found.ambulanceNumber} · ${found.hospitalName}`,
        displayLabel: `${found.hospitalName} · Ambulance ${found.ambulanceNumber}`
      };
      saveSession(session);
      recordAuditLogin('hospital', `Hospital signed in: ${found.hospitalName} (${found.ambulanceNumber})`);
      updateSessionUI();
      showFeedback(`Emergency Corridor ready for ${found.hospitalName} (${found.ambulanceNumber})! Redirecting to 3D Mysuru Map...`);
      setTimeout(redirectToMap, 350);
      return { ok: true, session };
    }

    function signOut() {
      session = null;
      saveSession(null);
      updateSessionUI();
      openModal();
      showFeedback('Signed out. Sign in or create an account to open the 3D Mysuru Map.');
    }

    function bindEvents() {
      document.querySelectorAll('.pm-role-tab').forEach((btn) => {
        btn.addEventListener('click', () => setRole(btn.dataset.role));
      });
      document.querySelectorAll('.pm-mode-btn').forEach((btn) => {
        btn.addEventListener('click', () => setAuthMode(btn.dataset.authMode));
      });

      if (closeBtn) closeBtn.addEventListener('click', closeModal);

      if (compSearchInput) {
        updateCompanyBadgeDisplay();
        compSearchInput.addEventListener('focus', () => renderCompanyDropdown(''));
        compSearchInput.addEventListener('input', () => {
          syncSelectedCompanyFromInput();
          renderCompanyDropdown(compSearchInput.value);
        });
      }
      if (typeof document !== 'undefined') {
        document.addEventListener('click', (e) => {
          const wrap = document.getElementById('pm-company-picker');
          if (wrap && compDropdown && !wrap.contains(e.target)) {
            compDropdown.classList.add('hidden');
          }
        });
      }

      if (dbDrawerBtn && dbDrawer) {
        dbDrawerBtn.addEventListener('click', () => {
          const hidden = dbDrawer.classList.toggle('hidden');
          dbDrawerBtn.textContent = hidden ? '🗄️ View / Manage Account Database' : '🗄️ Hide Account Database';
          if (!hidden) renderDatabaseInspector();
        });
      }

      const wireForm = (id, fn) => {
        const f = document.getElementById(id);
        if (f) f.addEventListener('submit', (e) => { e.preventDefault(); fn(); });
      };
      wireForm('pm-pane-citizen-login', () => signInCitizen());
      wireForm('pm-pane-citizen-create', () => createCitizenAccount());
      wireForm('pm-pane-company-login', () => signInCompanyWorker());
      wireForm('pm-pane-company-create', () => createCompanyAndWorkerAccount());
      wireForm('pm-pane-hospital-login', () => signInHospital());
      wireForm('pm-pane-hospital-create', () => createHospitalAccount());

      if (signOutBtn) signOutBtn.addEventListener('click', signOut);
      const navSignOutBtn = document.getElementById('pm-nav-signout');
      if (navSignOutBtn) navSignOutBtn.addEventListener('click', signOut);
    }

    bindEvents();
    syncPaneVisibility();
    updateSessionUI();

    // Standalone Login Page always shows first on page load until user signs in
    if (modalEl) modalEl.classList.remove('hidden');

    return {
      openModal,
      closeModal,
      setRole,
      setAuthMode,
      createCitizenAccount,
      signInCitizen,
      createCompanyAndWorkerAccount,
      signInCompanyWorker,
      fireWorker,
      createHospitalAccount,
      signInHospital,
      signOut,
      getSession: () => session,
      getDatabase: () => db,
      getSelectedCompany,
      renderCompanyDropdown
    };
  }

  return {
    createAuthController,
    SEED_DB
  };
})();
