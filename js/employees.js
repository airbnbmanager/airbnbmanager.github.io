
function isEmpCleanerPieceRate(e) {
  if (!e) return false;
  // DB employee_type hi truth hai, naam/role se guess nahi.
  return e.employee_type === 'per_flat';
}
window.isEmpCleanerPieceRate = isEmpCleanerPieceRate;


function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
window.escapeHtml = escapeHtml;

function isEmployeeActive(e) {
  if (!e) return false;
  const st = String(e.status || '').trim().toLowerCase();
  if (st === 'inactive' || st === 'disabled' || st === 'fired' || st === 'terminated' || e.is_active === false) return false;
  return st === 'active' || e.is_active === true;
}

// ============ STORAGE USAGE CHECK ============
async function checkStorageUsage() {
  try {
    const { data, error } = await sb.storage.from('id-proofs').list('', { limit: 1000 });
    if (error) return { used: 0, total: 1073741824, error: error.message };
    const countFiles = (data || []).length;
    return { files: countFiles, total: 1073741824, label: '1 GB (Free Plan)' };
  } catch(e) {
    return { files: 0, total: 1073741824, label: '1 GB', error: e.message };
  }
}

/**
 * Employees Module
 * Employees, Tasks, Attendance, Salary, Advance
 * THE UNIQUE HAVEN HOMES PRIVATE LIMITED
 */

// ============ EMPLOYEE SUB-NAVIGATION ============
// Replaced by unified top Hub sticky subnav
function renderEmployeeSubNav(activeTab = 'employees') {
  return '';
}
window.renderEmployeeSubNav = renderEmployeeSubNav;

function getEmpRoleBadge(role) {
  const r = String(role || 'Other').trim();
  const lower = r.toLowerCase();
  let bg = '#FBF6EC', color = '#4A1228', border = '#E7D3A8';
  if (lower.includes('manager')) { bg = '#4A1228'; color = '#E3B45A'; border = '#4A1228'; }
  else if (lower.includes('maid') || lower.includes('clean') || lower.includes('housekeep')) { bg = '#F7F3EE'; color = '#6B5B4F'; border = '#E2D8CC'; }
  return `<span style="display:inline-flex;align-items:center;padding:3px 10px;border-radius:20px;font-size:11.5px;font-weight:700;background:${bg};color:${color};border:1px solid ${border};">${r}</span>`;
}
window.getEmpRoleBadge = getEmpRoleBadge;

// ============ EMPLOYEES DIRECTORY ============
window._empFilterStatus = window._empFilterStatus || 'Active';
window._empRoleFilter = window._empRoleFilter || 'All';
window._empSearchQuery = window._empSearchQuery || '';
window._empViewMode = window._empViewMode || (window.innerWidth < 768 ? 'cards' : 'table');

// Auto-seed newly requested staff members when an authenticated Owner/Admin opens CRM
window.ensureSeededEmployees = async function(existingEmps = null) {
  if (!window.sb || !window.SESSION || !['owner', 'admin', 'moderator', 'developer'].includes(window.SESSION.role)) return existingEmps;
  if (localStorage.getItem('tuhh_seeded_arun_9839638509') === '1') return existingEmps;
  try {
    let list = Array.isArray(existingEmps) ? existingEmps : null;
    if (!list) {
      const { data, error } = await sb.from('employees').select('emp_id, name, phone');
      if (error || !Array.isArray(data)) return existingEmps;
      list = data;
    }
    const alreadyExists = list.some(e =>
      String(e.phone || '').replace(/\D/g, '').endsWith('9839638509') ||
      String(e.name || '').trim().toLowerCase() === 'arun singh'
    );
    if (!alreadyExists) {
      const arunRow = {
        emp_id: 'E1797000098396',
        name: 'Arun Singh',
        phone: '9839638509',
        role: 'Caretaker',
        property_role: 'Caretaker',
        monthly_salary: 13000,
        shift: 'day',
        in_whatsapp_template: true,
        whatsapp_display_role: 'Caretaker',
        joining_date: '2026-12-10',
        assigned_rooms: null,
        status: 'Active',
        is_active: true,
        notes: 'Caretaker · Joining: 10 Dec 2026 · Salary: ₹13,000'
      };
      const { data: inserted, error: insErr } = await sb.from('employees').upsert(arunRow, { onConflict: 'emp_id' }).select();
      if (!insErr) {
        localStorage.setItem('tuhh_seeded_arun_9839638509', '1');
        if (Array.isArray(existingEmps)) existingEmps.push((inserted && inserted[0]) || arunRow);
        if (window.fsn) fsn.success('Staff Synced', 'Caretaker Arun Singh (9839638509, ₹13,000) added to Employees!');
      }
    } else {
      localStorage.setItem('tuhh_seeded_arun_9839638509', '1');
    }
  } catch (e) {}
  return existingEmps;
};

async function renderManageEmployees() {
  renderShell(`<div class="loading">Loading staff directory...</div>`, 'employees');

  try {
    const [{ data: emps, error: empErr }, { data: rooms }] = await Promise.all([
      sb.from("employees").select("*").order("name"),
      sb.from("rooms").select("room_id, nickname, unit_no").order("room_id")
    ]);

    if (empErr) {
      renderShell(`<div class="card"><div class="error">Failed to load employees: ${empErr.message}</div></div>`, 'employees');
      return;
    }

    await window.ensureSeededEmployees(emps);

    // Async storage check without blocking UI
    let storageInfo = { files: 0, label: '1 GB' };
    checkStorageUsage().then(s => { storageInfo = s; }).catch(() => {});

  window._allEmployees = emps || [];
  window._allRooms = rooms || [];
  // Auto-sync Sole Manager Praveen Singh to all registered rooms
  const praveenEmp = (emps || []).find(e => (e.name || '').toLowerCase().includes('praveen'));
  if (praveenEmp && rooms && rooms.length > 0) {
    const allRoomIds = rooms.map(r => r.room_id).join(',');
    const curAssigned = (praveenEmp.assigned_rooms || '').split(',').map(s => s.trim()).filter(Boolean);
    if (curAssigned.length < rooms.length) {
      praveenEmp.assigned_rooms = allRoomIds;
      (async () => {
        try {
          if (window.sb) {
            await sb.from('employees').update({ assigned_rooms: allRoomIds }).eq('emp_id', praveenEmp.emp_id);
          }
        } catch(e) {}
      })();
    }
  }

  const roomMap = {};
  (rooms || []).forEach(r => {
    roomMap[r.room_id] = propLabel(r);
  });
  window._empRoomMap = roomMap;

  const isO = ['owner','admin','moderator','developer'].includes(SESSION.role);
  const statusFilter = window._empFilterStatus;
  const roleFilter = window._empRoleFilter;
  const searchQuery = (window._empSearchQuery || '').toLowerCase().trim();
  const viewMode = window._empViewMode;

  // Counts
  const totalCount = (emps || []).length;
  const activeCount = (emps || []).filter(isEmployeeActive).length;
  const inactiveCount = totalCount - activeCount;
  const caretakersCount = (emps || []).filter(e => isEmployeeActive(e) && /caretaker/i.test(e.role || '')).length;
  const cleanersCount = (emps || []).filter(e => isEmployeeActive(e) && /(clean|housekeep)/i.test(e.role || '')).length;
  const maidsCount = (emps || []).filter(e => isEmployeeActive(e) && /maid/i.test(e.role || '')).length;
  const managersCount = (emps || []).filter(e => isEmployeeActive(e) && /manager/i.test(e.role || '')).length;

  // Filtered employees
  const filteredEmps = (emps || []).filter(e => {
    const isActive = isEmployeeActive(e);
    if (statusFilter === 'Active' && !isActive) return false;
    if (statusFilter === 'Inactive' && isActive) return false;

    if (roleFilter !== 'All') {
      const r = (e.role || '').toLowerCase();
      if (roleFilter === 'Caretaker' && !r.includes('caretaker')) return false;
      if (roleFilter === 'Cleaning Staff' && !r.includes('clean') && !r.includes('housekeep')) return false;
      if (roleFilter === 'Maid' && !r.includes('maid')) return false;
      if (roleFilter === 'Manager' && !r.includes('manager')) return false;
    }

    if (searchQuery) {
      const name = (e.name || '').toLowerCase();
      const phone = (e.phone || '').toLowerCase();
      const role = (e.role || '').toLowerCase();
      const assigned = (e.assigned_rooms || '').toLowerCase();
      if (!name.includes(searchQuery) && !phone.includes(searchQuery) && !role.includes(searchQuery) && !assigned.includes(searchQuery)) {
        return false;
      }
    }
    return true;
  });

  renderShell(`
    ${renderEmployeeSubNav('employees')}

    <!-- KPI Ribbon -->
    <div class="emp-kpi-grid">
      <div class="card emp-kpi-card" onclick="window._empFilterStatus='All';window._empRoleFilter='All';renderManageEmployees()" style="cursor:pointer;border-top:3px solid #E3B45A;transition:all 0.15s;${statusFilter==='All'&&roleFilter==='All'?'box-shadow:0 0 0 2px #E3B45A;':''}">
        <div class="emp-kpi-label">Total Staff</div>
        <div class="emp-kpi-val">${totalCount}</div>
        <div class="emp-kpi-sub">All registered</div>
      </div>

      <div class="card emp-kpi-card" onclick="window._empFilterStatus='Active';window._empRoleFilter='All';renderManageEmployees()" style="cursor:pointer;border-top:3px solid #4A1228;transition:all 0.15s;${statusFilter==='Active'&&roleFilter==='All'?'box-shadow:0 0 0 2px #4A1228;':''}">
        <div class="emp-kpi-label">Active</div>
        <div class="emp-kpi-val">${activeCount}</div>
        <div class="emp-kpi-sub">On-duty / live</div>
      </div>

      <div class="card emp-kpi-card" onclick="window._empFilterStatus='Active';window._empRoleFilter='Caretaker';renderManageEmployees()" style="cursor:pointer;border-top:3px solid #E3B45A;transition:all 0.15s;${roleFilter==='Caretaker'?'box-shadow:0 0 0 2px #E3B45A;':''}">
        <div class="emp-kpi-label">Caretakers</div>
        <div class="emp-kpi-val">${caretakersCount}</div>
        <div class="emp-kpi-sub">On-ground care</div>
      </div>

      <div class="card emp-kpi-card" onclick="window._empFilterStatus='Active';window._empRoleFilter='Cleaning Staff';renderManageEmployees()" style="cursor:pointer;border-top:3px solid #E3B45A;transition:all 0.15s;${roleFilter==='Cleaning Staff'?'box-shadow:0 0 0 2px #E3B45A;':''}">
        <div class="emp-kpi-label">Cleaners</div>
        <div class="emp-kpi-val">${cleanersCount}</div>
        <div class="emp-kpi-sub">Housekeeping</div>
      </div>

      <div class="card emp-kpi-card" onclick="window._empFilterStatus='Active';window._empRoleFilter='Maid';renderManageEmployees()" style="cursor:pointer;border-top:3px solid #E3B45A;transition:all 0.15s;${roleFilter==='Maid'?'box-shadow:0 0 0 2px #E3B45A;':''}">
        <div class="emp-kpi-label">Maids</div>
        <div class="emp-kpi-val">${maidsCount}</div>
        <div class="emp-kpi-sub">Daily turnover</div>
      </div>

      <div class="card emp-kpi-card" onclick="window._empFilterStatus='Inactive';window._empRoleFilter='All';renderManageEmployees()" style="cursor:pointer;border-top:3px solid #C9BBA8;transition:all 0.15s;${statusFilter==='Inactive'?'box-shadow:0 0 0 2px #C9BBA8;':''}">
        <div class="emp-kpi-label">Inactive</div>
        <div class="emp-kpi-val" style="color:#8A7B6B;">${inactiveCount}</div>
        <div class="emp-kpi-sub">Deactivated</div>
      </div>
    </div>

    <!-- Main Header Card & Controls -->
    <div class="card" style="margin-bottom:14px;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <div style="display:flex;align-items:center;gap:10px;">
            <h1 style="margin:0;font-size:20px;font-weight:800;color:#4A1228;">Team &amp; Staff Directory</h1>
            <span style="font-size:12px;padding:3px 10px;border-radius:20px;background:#FBF6EC;color:#8A6D2F;border:1px solid #E7D3A8;font-weight:700;">
              ${filteredEmps.length} visible
            </span>
          </div>
          <div class="sub" style="margin-top:4px;">
            Operations Management: <strong>Mr. Firoz Khan &amp; Mr. Shahanshah Khan</strong> &bull; On-ground operational staff: Caretakers, Cleaning Staff & Maids
          </div>
          ${SESSION.role === 'developer' ? `<div style="font-size:11px;color:var(--muted);margin-top:2px;">ID Proof Storage: ${(storageInfo?.files || 0)} files &bull; Limit: ${storageInfo?.label || '1 GB'}</div>` : ''}
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <!-- View Switcher -->
          <div style="display:inline-flex;background:var(--card-sub-bg,#F1F5F9);padding:3px;border-radius:10px;border:1px solid var(--border,#E2E8F0);">
            <button class="btn-sm" onclick="window._empViewMode='cards';renderManageEmployees()" style="border:none;border-radius:7px;padding:5px 10px;font-size:12px;${viewMode==='cards'?'background:#4A1228;color:#E3B45A;font-weight:700;':'background:transparent;color:var(--text);'}">
              Cards
            </button>
            <button class="btn-sm" onclick="window._empViewMode='table';renderManageEmployees()" style="border:none;border-radius:7px;padding:5px 10px;font-size:12px;${viewMode==='table'?'background:#4A1228;color:#E3B45A;font-weight:700;':'background:transparent;color:var(--text);'}">
              Table
            </button>
          </div>

          ${isO ? `<button onclick="renderAddEmp()" style="background:#4A1228;color:#fff;font-weight:700;padding:8px 16px;border:none;border-radius:10px;cursor:pointer;">Add Employee</button>` : ''}
        </div>
      </div>

      <!-- Search & Filters -->
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;align-items:center;">
        <!-- Live Search -->
        <div style="flex:1;min-width:240px;position:relative;">
          <input
            type="text"
            id="empSearchInput"
            placeholder="Search staff by name, phone, role, property..."
            value="${escapeHtml(window._empSearchQuery || '')}"
            oninput="window._empSearchQuery=this.value;window.debounceFilterEmployees && window.debounceFilterEmployees()"
            style="width:100%;padding:9px 12px 9px 34px;border-radius:10px;font-size:13px;"
          />
          <span style="position:absolute;left:10px;top:50%;transform:translateY(-50%);opacity:0.5;">🔍</span>
          ${window._empSearchQuery ? `
            <button onclick="window._empSearchQuery='';renderManageEmployees()" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--muted);font-size:14px;cursor:pointer;">✕</button>
          ` : ''}
        </div>

        <!-- Status Filter Chips -->
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="${statusFilter === 'Active' ? '' : 'secondary'} btn-sm" onclick="window._empFilterStatus='Active';renderManageEmployees()" style="${statusFilter === 'Active' ? 'background:#4A1228;color:#fff;font-weight:700;border:none;' : ''}">Active (${activeCount})</button>
          <button class="${statusFilter === 'Inactive' ? '' : 'secondary'} btn-sm" onclick="window._empFilterStatus='Inactive';renderManageEmployees()" style="${statusFilter === 'Inactive' ? 'background:#6B5B4F;color:#fff;font-weight:700;border:none;' : ''}">Inactive (${inactiveCount})</button>
          <button class="${statusFilter === 'All' ? '' : 'secondary'} btn-sm" onclick="window._empFilterStatus='All';renderManageEmployees()" style="${statusFilter === 'All' ? 'background:#4A1228;color:#E3B45A;font-weight:700;border:none;' : ''}">All (${totalCount})</button>
        </div>

        <!-- Role Filter Dropdown -->
        <div style="display:flex;align-items:center;gap:6px;">
          <span style="font-size:11.5px;font-weight:600;color:var(--muted);">Role:</span>
          <select onchange="window._empRoleFilter=this.value;renderManageEmployees()" style="padding:7px 10px;border-radius:10px;font-size:12.5px;font-weight:600;">
            <option value="All" ${roleFilter==='All'?'selected':''}>All Roles</option>
            <option value="Caretaker" ${roleFilter==='Caretaker'?'selected':''}>Caretaker</option>
            <option value="Cleaning Staff" ${roleFilter==='Cleaning Staff'?'selected':''}>Cleaning Staff</option>
            <option value="Maid" ${roleFilter==='Maid'?'selected':''}>Maid</option>
            <option value="Manager" ${roleFilter==='Manager'?'selected':''}>Manager</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Staff Listing: Cards or Table -->
    ${filteredEmps.length === 0 ? `
      <div class="card" style="text-align:center;padding:48px 16px;">
        
        <h3 style="margin:0 0 6px 0;">No employees found</h3>
        <p class="sub" style="margin:0;">No staff members match the selected search or filter criteria.</p>
        <button class="secondary btn-sm" onclick="window._empSearchQuery='';window._empFilterStatus='All';window._empRoleFilter='All';renderManageEmployees()" style="margin-top:14px;">
          Reset Filters
        </button>
      </div>
    ` : (viewMode === 'cards' ? renderEmployeeCardsView(filteredEmps, isO, roomMap) : renderEmployeeTableView(filteredEmps, isO, roomMap))}
  `, 'employees');
  } catch (err) {
    console.error('Error rendering employees directory:', err);
    renderShell(`
      <div class="card" style="padding:24px;text-align:center;">
        
        <h3 style="margin:0 0 8px 0;color:#4A1228;">Failed to display staff directory</h3>
        <p style="color:#64748B;font-size:13px;margin:0 0 16px 0;">${err.message || 'An unexpected error occurred while loading employees.'}</p>
        <button onclick="renderManageEmployees()" class="btn-sm" style="background:#4A1228;color:#fff;border:none;">Retry Loading</button>
      </div>
    `, 'employees');
  }
}

// 📱 Responsive Cards View (Mobile & Grid friendly)
function renderEmployeeCardsView(emps, isO, roomMap) {
  return `
    <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(290px, 1fr));gap:14px;">
      ${emps.map(e => {
        const isActive = isEmployeeActive(e);
        const assignedArr = (e.assigned_rooms || '').split(',').map(s => s.trim()).filter(Boolean);
        const totalPropsCount = Object.keys(roomMap).length || (window._allRooms || []).length || 18;
        const isAllAssigned = assignedArr.length >= (totalPropsCount - 1) || (e.role && e.role.toLowerCase().includes('manager')) || (e.name && e.name.toLowerCase().includes('praveen'));
        const cleanPhone = (e.phone || '').replace(/\D/g, '');
        const whatsappPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
        const initial = (e.name || 'S').trim().charAt(0).toUpperCase();

        return `
          <div class="card emp-card" style="padding:16px;border-top:3px solid ${isActive ? '#E3B45A' : '#C9BBA8'};">
            <!-- Top Content Area -->
            <div>
              <!-- Top Header: Avatar + Name + Badges + Salary -->
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:12px;">
                <div style="display:flex;align-items:center;gap:10px;">
                  <div style="width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg, #4A1228 0%, #6E1F3D 100%);color:#E3B45A;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;flex-shrink:0;">
                    ${initial}
                  </div>
                  <div>
                    <h3 style="margin:0;font-size:15px;font-weight:800;color:var(--text);line-height:1.2;">
                      ${escapeHtml(e.name)}
                    </h3>
                    <div style="display:flex;align-items:center;gap:5px;margin-top:4px;flex-wrap:wrap;">
                      ${getEmpRoleBadge(e.role)}
                      ${(e.shift === 'night')
                        ? `<span class="badge" style="background:#FBF6EC;color:#4A1228;border:1px solid #E7D3A8;font-size:10px;padding:2px 7px;">Night</span>`
                        : ((e.shift === 'full')
                          ? `<span class="badge" style="background:#FBF6EC;color:#4A1228;border:1px solid #E7D3A8;font-size:10px;padding:2px 7px;">24x7</span>`
                          : `<span class="badge" style="background:#FBF6EC;color:#4A1228;border:1px solid #E7D3A8;font-size:10px;padding:2px 7px;">Day</span>`)}
                      <span class="badge ${isActive ? 'green' : 'red'}" style="font-size:10px;padding:2px 7px;">
                        ${isActive ? 'Active' : (e.status || 'Disabled')}
                      </span>
                    </div>
                  </div>
                </div>

                <!-- Salary Tag -->
                <div style="text-align:right;flex-shrink:0;">
                  ${isEmpCleanerPieceRate(e) ? `
                    <div style="font-size:14px;font-weight:800;color:#4A1228;">
                      ₹${Number(localStorage.getItem('tuhh_cleaner_rate_' + e.emp_id)) || e.per_flat_rate || 133} / flat
                    </div>
                    <div style="font-size:10px;color:#8A6D2F;font-weight:700;">Piece Rate</div>
                  ` : `
                    <div style="font-size:15px;font-weight:800;color:#4A1228;">
                      ₹${(e.monthly_salary || 0).toLocaleString('en-IN')}
                    </div>
                    <div style="font-size:10px;color:var(--muted);font-weight:600;">per month · Fixed</div>
                  `}
                </div>
              </div>

              <!-- Quick Communication Bar -->
              <div style="display:flex;gap:8px;margin-bottom:12px;">
                ${cleanPhone ? `
                  <a href="tel:${escapeHtml(e.phone)}" class="btn-sm" style="flex:1;text-align:center;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--card-sub-bg,#F1F5F9);color:var(--text);border:1px solid var(--border,#CBD5E1);border-radius:8px;padding:6px 10px;font-size:12px;font-weight:600;">
                    Call
                  </a>
                  <a href="https://wa.me/${whatsappPhone}?text=${encodeURIComponent(`Hello ${e.name}, from The Unique Haven Homes:`)}" target="_blank" class="btn-sm" style="flex:1;text-align:center;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;background:#4A1228;color:#E3B45A;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:700;">
                    WhatsApp
                  </a>
                ` : `
                  <div style="font-size:11.5px;color:var(--muted);padding:6px 0;">No phone number registered</div>
                `}
              </div>

              <!-- Assigned Properties -->
              <div style="background:var(--card-sub-bg,#F8FAFC);padding:10px;border-radius:8px;border:1px solid var(--border,#E2E8F0);margin-bottom:10px;">
                <div style="font-size:11px;font-weight:700;color:var(--muted);margin-bottom:6px;text-transform:uppercase;letter-spacing:0.5px;">
                  Assigned Properties (${assignedArr.length})
                </div>
                <div>
                  ${assignedArr.length === 0 ? `
                    <div style="font-size:12px;color:var(--muted);font-style:italic;">No properties assigned</div>
                  ` : (isAllAssigned ? `
                    <span style="display:inline-block;padding:3px 8px;border-radius:6px;font-size:11.5px;background:#FBF6EC;color:#4A1228;font-weight:700;border:1px solid #E7D3A8;">
                      ✓ All Properties Assigned (${totalPropsCount} Units)
                    </span>
                  ` : `
                    <div style="display:flex;flex-wrap:wrap;gap:4px;">
                      ${assignedArr.map(roomId => `
                        <span style="font-size:11px;padding:2px 7px;border-radius:6px;background:var(--card-bg,#fff);border:1px solid var(--border,#CBD5E1);color:var(--text);font-weight:600;">
                          ${escapeHtml(roomMap[roomId] || roomId)}
                        </span>
                      `).join('')}
                    </div>
                  `)}
                </div>
              </div>

              <!-- Details Row -->
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:11.5px;color:var(--muted);margin-bottom:12px;">
                <div>
                  <span style="font-weight:600;">Joined:</span> ${e.joining_date ? new Date(e.joining_date).toLocaleDateString('en-IN', {day:'numeric',month:'short',year:'numeric'}) : 'Not set'}
                </div>
                <div>
                  <span style="font-weight:600;">ID Proof:</span>
                  ${e.id_proof_type ? `<span style="font-weight:700;color:var(--text);">${e.id_proof_type}</span>` : 'None'}
                </div>
                ${e.emergency_contact ? `
                  <div style="grid-column:1/-1;">
                    <span style="font-weight:600;">Emergency:</span> ${escapeHtml(e.emergency_contact)}
                  </div>
                ` : ''}
              </div>

              <!-- ID Photos Preview -->
              ${(e.id_proof_photo_front || e.id_proof_photo_back) ? `
                <div style="display:flex;gap:6px;margin-bottom:12px;align-items:center;">
                  <span style="font-size:11px;font-weight:600;color:var(--muted);">ID Photos:</span>
                  ${e.id_proof_photo_front ? `<button class="btn-sm outline" onclick="dlIdPhoto('${e.id_proof_photo_front}')" style="font-size:11px;padding:3px 8px;">Front</button>` : ''}
                  ${e.id_proof_photo_back ? `<button class="btn-sm outline" onclick="dlIdPhoto('${e.id_proof_photo_back}')" style="font-size:11px;padding:3px 8px;">Back</button>` : ''}
                </div>
              ` : ''}
            </div>

            <!-- Card Actions Footer -->
            ${isO ? `
              <div class="emp-card-actions">
                <button class="btn-sm secondary" onclick="editEmp('${e.emp_id}')" style="flex:1;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:5px;">
                  Edit
                </button>
                <button class="btn-sm ${isActive ? 'danger' : 'green-btn'}" onclick="toggleEmpStatus('${e.emp_id}', '${escapeHtml(e.name)}', ${isActive})" style="flex:1;font-weight:700;display:inline-flex;align-items:center;justify-content:center;gap:5px;">
                  ${isActive ? 'Deactivate' : 'Activate'}
                </button>
                ${window.canDelete && window.canDelete() ? `
                  <button class="btn-sm danger" onclick="delEmp('${e.emp_id}','${escapeHtml(e.name)}')" title="Permanently Delete" style="padding:6px 10px;">
                    Delete
                  </button>
                ` : ''}
              </div>
            ` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// 📋 Detailed Table View (Desktop friendly)
function renderEmployeeTableView(emps, isO, roomMap) {
  return `
    <div class="card emp-roster-card" style="padding:0;overflow:hidden;">
      <div class="table-wrap" style="margin:0;">
        <table>
          <thead>
            <tr>
              <th>Staff Member</th>
              <th>Role</th>
              <th>Contact</th>
              <th>Assigned Properties</th>
              <th>Salary</th>
              <th>ID Proof</th>
              <th>Status</th>
              ${isO ? '<th style="text-align:right;">Actions</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${emps.map(e => {
              const isActive = isEmployeeActive(e);
              const assignedArr = (e.assigned_rooms || '').split(',').map(s => s.trim()).filter(Boolean);
              const totalPropsCount = Object.keys(roomMap).length || (window._allRooms || []).length || 18;
              const isAllAssigned = assignedArr.length >= (totalPropsCount - 1) || (e.role && e.role.toLowerCase().includes('manager')) || (e.name && e.name.toLowerCase().includes('praveen'));
              const cleanPhone = (e.phone || '').replace(/\D/g, '');
              const whatsappPhone = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
              const initial = (e.name || 'S').trim().charAt(0).toUpperCase();

              return `
                <tr>
                  <td>
                    <div style="display:flex;align-items:center;gap:10px;">
                      <div style="width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg, #4A1228 0%, #6E1F3D 100%);color:#E3B45A;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0;">
                        ${initial}
                      </div>
                      <div>
                        <strong>${escapeHtml(e.name)}</strong>
                        ${e.joining_date ? `<div style="font-size:10.5px;color:var(--muted);">Since ${e.joining_date}</div>` : ''}
                      </div>
                    </div>
                  </td>
                  <td>${getEmpRoleBadge(e.role)}</td>
                  <td>
                    ${cleanPhone ? `
                      <div style="display:flex;align-items:center;gap:6px;">
                        <span>${escapeHtml(e.phone)}</span>
                        <a href="https://wa.me/${whatsappPhone}?text=${encodeURIComponent(`Hello ${e.name}, from The Unique Haven Homes:`)}" target="_blank" style="text-decoration:none;font-size:11px;font-weight:700;color:#4A1228;" title="Chat on WhatsApp">WA</a>
                        <a href="tel:${escapeHtml(e.phone)}" style="text-decoration:none;font-size:11px;font-weight:700;color:#4A1228;" title="Call">Call</a>
                      </div>
                    ` : '<span style="color:var(--muted);">-</span>'}
                  </td>
                  <td style="max-width:200px;">
                    ${assignedArr.length === 0 ? '<span style="color:var(--muted);font-size:11px;">None</span>' : (
                      isAllAssigned ? `<span style="font-size:11px;font-weight:700;color:#4A1228;">All ${totalPropsCount} Properties</span>` : `
                        <div style="font-size:11.5px;line-height:1.4;white-space:normal;">
                          ${assignedArr.map(id => escapeHtml(roomMap[id] || id)).join(', ')}
                        </div>
                      `
                    )}
                  </td>
                  <td style="font-weight:700;">
                    ${isEmpCleanerPieceRate(e) ? `
                      <div style="color:#4A1228;font-weight:800;">₹${Number(localStorage.getItem('tuhh_cleaner_rate_' + e.emp_id)) || e.per_flat_rate || 133} / flat</div>
                      <div style="font-size:10.5px;color:#8A6D2F;font-weight:600;">Piece Rate (100 flats = ₹13,300)</div>
                    ` : `
                      <div style="color:#4A1228;">₹${(e.monthly_salary || 0).toLocaleString('en-IN')}</div>
                      <div style="font-size:10px;color:var(--muted);font-weight:500;">Fixed Monthly</div>
                    `}
                  </td>
                  <td>
                    ${(e.id_proof_photo_front || e.id_proof_photo_back) ? `
                      <div style="display:flex;gap:4px;">
                        ${e.id_proof_photo_front ? `<button class="btn-sm outline" onclick="dlIdPhoto('${e.id_proof_photo_front}')" title="Front Photo">Front</button>` : ''}
                        ${e.id_proof_photo_back ? `<button class="btn-sm outline" onclick="dlIdPhoto('${e.id_proof_photo_back}')" title="Back Photo">Back</button>` : ''}
                      </div>
                    ` : `<span style="font-size:11px;color:var(--muted);">${e.id_proof_type || '-'}</span>`}
                  </td>
                  <td>
                    <span class="badge ${isActive ? 'green' : 'red'}">
                      ${isActive ? 'Active' : (e.status || 'Disabled')}
                    </span>
                  </td>
                  ${isO ? `
                    <td class="table-actions" style="text-align:right;">
                      <button class="btn-sm" onclick="editEmp('${e.emp_id}')" title="Edit Staff Member">Edit</button>
                      <button class="btn-sm ${isActive ? 'danger' : 'green-btn'}" onclick="toggleEmpStatus('${e.emp_id}', '${escapeHtml(e.name)}', ${isActive})" title="${isActive ? 'Deactivate' : 'Activate'}">
                        ${isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      ${window.canDelete && window.canDelete() ? `
                        <button class="btn-sm danger" onclick="delEmp('${e.emp_id}','${escapeHtml(e.name)}')" title="Permanently Delete">Delete</button>
                      ` : ''}
                    </td>
                  ` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// Live Search Debounce
let _empSearchTimeout = null;
window.debounceFilterEmployees = function() {
  clearTimeout(_empSearchTimeout);
  _empSearchTimeout = setTimeout(() => {
    renderManageEmployees();
  }, 250);
};

window.toggleEmpStatus = async function(empId, name, currentlyActive) {
  const newStatus = currentlyActive ? 'Inactive' : 'Active';
  const actionText = currentlyActive ? 'DEACTIVATE' : 'ACTIVATE';

  if (!confirm(`Are you sure you want to ${actionText} employee "${name}"?\n\n${currentlyActive ? '• Will NOT show in Advance, Salary, Attendance, or active property forms.\n• Past history and records will remain safely preserved.' : '• Will be active and visible again in all operational forms.'}`)) {
    return;
  }

  const updatePayload = {
    status: newStatus,
    is_active: !currentlyActive
  };
  if (currentlyActive) {
    updatePayload.in_whatsapp_template = false;
  }

  const { error } = await sb.from('employees').update(updatePayload).eq('emp_id', empId);

  if (error) {
    if (window.fsn) fsn.error('Error', error.message);
    else alert('Error: ' + error.message);
    return;
  }

  if (window.fsn) fsn.success('Success', `✅ ${name} marked as ${newStatus}`);
  renderManageEmployees();
};

function employeeRoleOptions(selected = '') {
  const roles = [
    'Caretaker',
    'Cleaning Staff',
    'Maid',
    'Manager',
    'Cook',
    'Maintenance',
    'Driver',
    'Other'
  ];
  const list = roles.includes(selected) || !selected ? roles : [selected, ...roles];
  return list.map(r => `<option value="${r}" ${r === selected ? 'selected' : ''}>${r}</option>`).join('');
}

function employeePropertyRoleOptions(selected = 'Caretaker') {
  const roles = ['Caretaker', 'Cleaning Staff', 'Maid', 'Manager'];
  const list = roles.includes(selected) || !selected ? roles : [selected, ...roles];
  return list.map(r => `<option value="${r}" ${r === selected ? 'selected' : ''}>${r}</option>`).join('');
}

// Interactive Property Multi-Picker Helpers
window.toggleAllEmpRooms = function(mode) {
  const cbs = document.querySelectorAll('.prop-chip-checkbox');
  cbs.forEach(cb => {
    if (mode === 'all') cb.checked = true;
    else if (mode === 'none') cb.checked = false;
    else if (mode === 'gomti') cb.checked = cb.value.startsWith('GOM') || cb.value.startsWith('LUL');
    else if (mode === 'villas') cb.checked = cb.value.startsWith('VIL');

    const pill = document.getElementById('prop_pill_' + cb.value);
    if (pill) {
      if (cb.checked) {
        pill.style.background = 'var(--primary, #4F46E5)';
        pill.style.color = '#fff';
        pill.style.borderColor = 'var(--primary, #4F46E5)';
      } else {
        pill.style.background = 'var(--card-bg, #fff)';
        pill.style.color = 'var(--text, #1E293B)';
        pill.style.borderColor = 'var(--border, #CBD5E1)';
      }
    }
  });
  updateEmpRoomsCount();
};

window.toggleEmpRoomPill = function(roomId) {
  const cb = document.getElementById('prop_cb_' + roomId);
  if (!cb) return;
  cb.checked = !cb.checked;
  const pill = document.getElementById('prop_pill_' + roomId);
  if (pill) {
    if (cb.checked) {
      pill.style.background = 'var(--primary, #4F46E5)';
      pill.style.color = '#fff';
      pill.style.borderColor = 'var(--primary, #4F46E5)';
    } else {
      pill.style.background = 'var(--card-bg, #fff)';
      pill.style.color = 'var(--text, #1E293B)';
      pill.style.borderColor = 'var(--border, #CBD5E1)';
    }
  }
  updateEmpRoomsCount();
};

window.updateEmpRoomsCount = function() {
  const cnt = document.querySelectorAll('.prop-chip-checkbox:checked').length;
  const el = document.getElementById('empRoomsCountText');
  if (el) el.textContent = `${cnt} property(s) selected`;
};

function getSelectedRoomsFromUI() {
  const cbs = document.querySelectorAll('.prop-chip-checkbox:checked');
  if (cbs.length > 0) {
    return Array.from(cbs).map(c => c.value).join(',');
  }
  const sel = document.getElementById('eRooms');
  if (sel && sel.selectedOptions) {
    return Array.from(sel.selectedOptions).map(o => o.value).join(',');
  }
  return '';
}

// ============ ROBUST EMPLOYEE ID PROOF UPLOAD & PREVIEW ============
window._empIdFrontBlob = null;
window._empIdBackBlob = null;

async function smartCompressEmpImage(file) {
  let quality = 0.8;
  let maxDim = 1200;
  const sizeMB = file.size / 1024 / 1024;
  if (sizeMB > 5) { quality = 0.6; maxDim = 1000; }
  if (sizeMB > 10) { quality = 0.5; maxDim = 800; }

  try {
    return await compressImage(file, maxDim, quality);
  } catch (e) {
    console.warn('Compression fallback to original:', e);
    return file;
  }
}

async function robustUploadEmpId(path, fileOrBlob, maxRetries = 3) {
  const compressed = await smartCompressEmpImage(fileOrBlob);
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const { error } = await sb.storage.from('id-proofs').upload(path, compressed, {
        contentType: 'image/jpeg',
        upsert: true,
        cacheControl: '3600'
      });
      if (!error) return { success: true, path };
      lastError = error;
      if (attempt < maxRetries) await new Promise(r => setTimeout(r, attempt * 800));
    } catch (e) {
      lastError = e;
      if (attempt < maxRetries) await new Promise(r => setTimeout(r, attempt * 800));
    }
  }
  return { success: false, error: lastError?.message || 'Upload failed after 3 attempts' };
}

window.handleEmpIdFileSelect = function(input, side) {
  const file = input?.files?.[0];
  if (!file) return;

  const sideLabel = side === 'front' ? 'Front Side' : 'Back Side';

  // Use global crop modal if available (from bookings.js)
  if (typeof openCropModal === 'function') {
    openCropModal(file, (croppedFile) => {
      if (side === 'front') window._empIdFrontBlob = croppedFile;
      else window._empIdBackBlob = croppedFile;
      renderEmpIdPreview(croppedFile, side);
    });
  } else {
    if (side === 'front') window._empIdFrontBlob = file;
    else window._empIdBackBlob = file;
    renderEmpIdPreview(file, side);
  }
};

window.clearEmpIdFile = function(side) {
  if (side === 'front') {
    window._empIdFrontBlob = null;
    const cam = document.getElementById('eIdFrontCam');
    const gal = document.getElementById('eIdFrontGal');
    if (cam) cam.value = '';
    if (gal) gal.value = '';
  } else {
    window._empIdBackBlob = null;
    const cam = document.getElementById('eIdBackCam');
    const gal = document.getElementById('eIdBackGal');
    if (cam) cam.value = '';
    if (gal) gal.value = '';
  }
  const preview = document.getElementById(`eIdPreview_${side}`);
  if (preview) preview.innerHTML = '';
};

window.renderEmpIdPreview = function(file, side) {
  const preview = document.getElementById(`eIdPreview_${side}`);
  if (!preview || !file) return;

  const url = URL.createObjectURL(file);
  const sizeMB = (file.size / 1024 / 1024).toFixed(2);
  const label = side === 'front' ? 'Front' : 'Back';

  preview.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;padding:8px 12px;background:#F0FDF4;border:1.5px solid #10B981;border-radius:10px;margin-top:8px;">
      <img src="${url}" style="width:60px;height:45px;object-fit:cover;border-radius:6px;border:1px solid #A7F3D0;cursor:pointer;" onclick="window.open('${url}','_blank')" title="Click to view full image" />
      <div style="flex:1;">
        <div style="font-size:12px;font-weight:700;color:#047857;">✅ ${label} Ready</div>
        <div style="font-size:10.5px;color:#64748B;">${sizeMB} MB &bull; Auto-optimized for upload</div>
      </div>
      <button type="button" class="btn-sm danger" onclick="clearEmpIdFile('${side}')" style="padding:4px 8px;font-size:11px;min-height:26px;" title="Remove photo">✕</button>
    </div>
  `;
};

async function renderAddEmp() {
  window._empIdFrontBlob = null;
  window._empIdBackBlob = null;

  const { data: rooms } = await sb.from('rooms').select('room_id, nickname, unit_no').order('room_id');

  renderShell(`
    <div class="card" style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <h1 style="margin:0;font-size:20px;font-weight:800;">➕ Add New Staff Member</h1>
        <button class="secondary btn-sm" onclick="renderManageEmployees()">← Back to Staff</button>
      </div>
    </div>

    <!-- Manager Specification Note -->
    <div class="card" style="background:#FFFBEB;border:1px solid #FDE68A;margin-bottom:14px;padding:12px 16px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="font-size:20px;">ℹ️</span>
        <div style="font-size:12.5px;color:#3A071E;line-height:1.4;">
          <strong>Manager Note:</strong> Operations are overseen by <strong>Mr. Firoz Khan &amp; Mr. Shahanshah Khan</strong>. On-ground staff roles should be assigned as <strong>Caretaker</strong>, <strong>Cleaning Staff</strong>, or <strong>Maid</strong>.
        </div>
      </div>
    </div>

    <div class="card">
      <div class="form-grid">
        <div class="form-group"><label>Full Name *</label><input id="eName" placeholder="e.g. Ramesh Kumar" /></div>
        <div class="form-group"><label>Phone Number</label><input id="ePhone" type="tel" placeholder="e.g. 9876543210" /></div>
      </div>

      <div class="form-grid">
        <div class="form-group">
          <label>Primary Role</label>
          <select id="eRole">${employeeRoleOptions('Caretaker')}</select>
        </div>
        <div class="form-group">
          <label>On-Site Property Role</label>
          <select id="ePropertyRole">${employeePropertyRoleOptions('Caretaker')}</select>
        </div>
      </div>

      <div class="form-grid" style="grid-column:1/-1;">
        <div class="form-group">
          <label style="font-weight:700;color:var(--text);">Employee Salary System / Model *</label>
          <select id="eSalaryType" onchange="window.toggleEmpSalaryTypeInputs()" style="padding:10px;font-weight:700;border:1.5px solid var(--border);">
            <option value="fixed" selected>💼 Type 1: Fixed Monthly Salary (e.g. Arman, Shuaib, Aniket)</option>
            <option value="per_flat">🧹 Type 2: Per-Flat Cleaning Staff (e.g. Kanchan, Maids — ₹133/flat)</option>
          </select>
        </div>
      </div>

      <div class="form-grid">
        <div class="form-group" id="groupFixedSalary">
          <label>Monthly Salary ₹ *</label>
          <input id="eSal" type="number" placeholder="e.g. 10000" />
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">Fixed full month salary. Absents deducted proportionately.</div>
        </div>
        <div class="form-group" id="groupPerFlatRate" style="display:none;background:#EEF2FF;padding:10px;border-radius:8px;border:1px solid #C7D2FE;">
          <label style="color:#3730A3;font-weight:700;">Rate per Flat Cleaned ₹ *</label>
          <input id="ePerFlatRate" type="number" value="133" placeholder="133" style="font-weight:800;font-size:15px;" />
          <div style="font-size:11.5px;color:#4338CA;margin-top:3px;font-weight:600;">
            💡 Standard: ₹133/flat (e.g. 100 flats cleaned = ₹13,300/month). Linked from Housekeeping.
          </div>
        </div>
        <div class="form-group">
          <label>Operational Shift (Duty Hours)</label>
          <select id="eShift">
            <option value="day" selected>☀️ Day Shift (9:00 AM – 9:00 PM)</option>
            <option value="night">🌙 Night Shift (9:00 PM – 9:00 AM)</option>
            <option value="full">🔄 24x7 / Full Day Duty (Sole Caretaker)</option>
          </select>
        </div>
      </div>

      <div class="form-group" style="margin-bottom:12px;">
        <label>Auto-pick for Guest WhatsApp Check-in Pass?</label>
        <select id="eInWhatsApp">
          <option value="true" selected>✅ Yes — Auto-pick as On-Duty Caretaker for assigned properties</option>
          <option value="false">❌ No (Internal / Maintenance only)</option>
        </select>
      </div>

      <!-- Touch-friendly Assigned Properties Picker -->
      <div class="form-group" style="background:var(--card-sub-bg,#F8FAFC);padding:14px;border-radius:10px;border:1px solid var(--border,#CBD5E1);">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div>
            <label style="margin:0;font-weight:700;">Assigned Properties</label>
            <div id="empRoomsCountText" style="font-size:11.5px;color:var(--muted);margin-top:2px;">0 property(s) selected</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn-sm secondary" onclick="toggleAllEmpRooms('all')" style="font-size:11px;padding:4px 8px;">✅ Select All</button>
            <button type="button" class="btn-sm secondary" onclick="toggleAllEmpRooms('gomti')" style="font-size:11px;padding:4px 8px;">🏢 Gomti Units</button>
            <button type="button" class="btn-sm secondary" onclick="toggleAllEmpRooms('villas')" style="font-size:11px;padding:4px 8px;">🏡 Villas</button>
            <button type="button" class="btn-sm secondary" onclick="toggleAllEmpRooms('none')" style="font-size:11px;padding:4px 8px;">❌ Clear</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(180px, 1fr));gap:8px;">
          ${(rooms || []).map(r => `
            <div
              id="prop_pill_${r.room_id}"
              onclick="toggleEmpRoomPill('${r.room_id}')"
              style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:var(--card-bg,#fff);border:1px solid var(--border,#CBD5E1);border-radius:8px;cursor:pointer;user-select:none;transition:all 0.15s;"
            >
              <input type="checkbox" id="prop_cb_${r.room_id}" class="prop-chip-checkbox" value="${r.room_id}" style="pointer-events:none;margin:0;" />
              <span style="font-size:12px;font-weight:600;line-height:1.2;">${escapeHtml(propLabel(r))}</span>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="form-grid">
        <div class="form-group"><label>Joining Date</label><input id="eJoin" type="date" value="${new Date().toISOString().slice(0,10)}" /></div>
        <div class="form-group">
          <label>ID Document Type</label>
          <select id="eIdType">
            <option value="Aadhar">Aadhar Card</option>
            <option value="PAN">PAN Card</option>
            <option value="DL">Driving License</option>
            <option value="Passport">Passport</option>
          </select>
        </div>
      </div>

      <div class="form-grid">
        <div class="form-group"><label>ID Number</label><input id="eIdNo" placeholder="Document ID / Aadhar number" /></div>
        <div class="form-group"><label>Residential Address</label><input id="eAddr" placeholder="Permanent / local address" /></div>
      </div>

      <div class="form-group">
        <label>Emergency Contact & Relation</label>
        <input id="eEmergency" placeholder="e.g. Brother: 9876543210" />
      </div>

      <!-- High Reliability Camera / Gallery ID Proof Section -->
      <div style="background:var(--card-sub-bg,#F8FAFC);padding:14px;border-radius:10px;border:1px solid var(--border,#CBD5E1);margin-bottom:14px;">
        <div style="font-weight:700;font-size:13px;margin-bottom:4px;color:var(--text);">
          📄 ID Proof Photos (Aadhar / PAN / Driving License)
        </div>
        <div style="font-size:11.5px;color:var(--muted);margin-bottom:12px;">
          Upload clear front and back photos. Use 📷 Camera to snap or 🖼️ Gallery to choose from files.
        </div>

        <div class="form-grid">
          <!-- Front Photo -->
          <div class="form-group" style="background:#fff;padding:12px;border-radius:8px;border:1px solid var(--border,#E2E8F0);">
            <label style="font-weight:700;display:block;margin-bottom:8px;">📄 Front Side Photo</label>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn-sm outline" onclick="document.getElementById('eIdFrontCam').click()" style="flex:1;padding:8px;font-size:12px;font-weight:700;">
                📷 Camera
              </button>
              <button type="button" class="btn-sm outline" onclick="document.getElementById('eIdFrontGal').click()" style="flex:1;padding:8px;font-size:12px;font-weight:700;">
                🖼️ Gallery
              </button>
            </div>
            <input type="file" id="eIdFrontCam" accept="image/*" capture="environment" style="display:none;" onchange="handleEmpIdFileSelect(this, 'front')" />
            <input type="file" id="eIdFrontGal" accept="image/*" style="display:none;" onchange="handleEmpIdFileSelect(this, 'front')" />
            <div id="eIdPreview_front"></div>
          </div>

          <!-- Back Photo -->
          <div class="form-group" style="background:#fff;padding:12px;border-radius:8px;border:1px solid var(--border,#E2E8F0);">
            <label style="font-weight:700;display:block;margin-bottom:8px;">📄 Back Side Photo</label>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn-sm outline" onclick="document.getElementById('eIdBackCam').click()" style="flex:1;padding:8px;font-size:12px;font-weight:700;">
                📷 Camera
              </button>
              <button type="button" class="btn-sm outline" onclick="document.getElementById('eIdBackGal').click()" style="flex:1;padding:8px;font-size:12px;font-weight:700;">
                🖼️ Gallery
              </button>
            </div>
            <input type="file" id="eIdBackCam" accept="image/*" capture="environment" style="display:none;" onchange="handleEmpIdFileSelect(this, 'back')" />
            <input type="file" id="eIdBackGal" accept="image/*" style="display:none;" onchange="handleEmpIdFileSelect(this, 'back')" />
            <div id="eIdPreview_back"></div>
          </div>
        </div>
      </div>

      <label style="display:flex;align-items:center;gap:8px;margin:12px 0;font-weight:600;cursor:pointer;">
        <input type="checkbox" id="eActive" checked style="width:18px;height:18px;" /> Active & on-duty
      </label>

      <div class="form-group">
        <label>Internal Notes</label>
        <textarea id="eNotes" placeholder="Additional background, uniforms, keys issued, bank details..."></textarea>
      </div>

      <div id="empUploadProgress"></div>

      <button id="saveEmpBtn" onclick="saveEmp()" style="width:100%;padding:12px;font-size:15px;font-weight:700;border-radius:10px;background:var(--primary,#4F46E5);color:#fff;">
        💾 Save Staff Member
      </button>
      <div id="empErr" style="margin-top:10px;"></div>
    </div>
  `, 'employees');
}

async function saveEmp() {
  const _btn = document.getElementById('saveEmpBtn') || document.querySelector('button[onclick="saveEmp()"]');
  const progEl = document.getElementById('empUploadProgress');
  const errEl = document.getElementById('empErr');
  if (errEl) errEl.innerHTML = '';

  const name = document.getElementById('eName')?.value?.trim();
  if (!name) {
    if (errEl) errEl.innerHTML = '<div class="error">Name is required</div>';
    return;
  }

  if (_btn) { _btn.disabled = true; _btn.textContent = '⏳ Saving staff member...'; }

  const selectedRooms = getSelectedRoomsFromUI();
  let frontPath = null, backPath = null;
  const empId = 'E' + Date.now();

  // Upload Front Photo
  if (window._empIdFrontBlob) {
    if (_btn) _btn.textContent = '⏳ Uploading ID Front photo...';
    if (progEl) progEl.innerHTML = '<div style="padding:8px 12px;background:#FFFBEB;border-radius:8px;color:#3A071E;font-size:12px;font-weight:600;margin-bottom:10px;">📤 Uploading Front ID Photo...</div>';

    const path = `employees/${empId}_front_${Date.now()}.jpg`;
    const res = await robustUploadEmpId(path, window._empIdFrontBlob);
    if (res.success) {
      frontPath = path;
    } else {
      if (errEl) errEl.innerHTML = `<div class="error">❌ Front ID photo upload failed: ${res.error}. Please retry.</div>`;
      if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save Staff Member'; }
      if (progEl) progEl.innerHTML = '';
      return;
    }
  }

  // Upload Back Photo
  if (window._empIdBackBlob) {
    if (_btn) _btn.textContent = '⏳ Uploading ID Back photo...';
    if (progEl) progEl.innerHTML = '<div style="padding:8px 12px;background:#FFFBEB;border-radius:8px;color:#3A071E;font-size:12px;font-weight:600;margin-bottom:10px;">📤 Uploading Back ID Photo...</div>';

    const path = `employees/${empId}_back_${Date.now()}.jpg`;
    const res = await robustUploadEmpId(path, window._empIdBackBlob);
    if (res.success) {
      backPath = path;
    } else {
      if (errEl) errEl.innerHTML = `<div class="error">❌ Back ID photo upload failed: ${res.error}. Please retry.</div>`;
      if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save Staff Member'; }
      if (progEl) progEl.innerHTML = '';
      return;
    }
  }

  if (_btn) _btn.textContent = '⏳ Saving record...';
  const isActive = document.getElementById('eActive')?.checked !== false;

  const { error } = await sb.from('employees').insert({
    emp_id: empId,
    name,
    phone: document.getElementById('ePhone')?.value?.trim() || null,
    role: document.getElementById('eRole')?.value || null,
    property_role: document.getElementById('ePropertyRole')?.value || 'Staff',
    monthly_salary: parseFloat(document.getElementById('eSal')?.value) || 0,
    shift: document.getElementById('eShift')?.value || 'day',
    in_whatsapp_template: document.getElementById('eInWhatsApp')?.value === 'true',
    whatsapp_display_role: 'Caretaker',
    joining_date: document.getElementById('eJoin')?.value || null,
    assigned_rooms: selectedRooms || null,
    id_proof_type: document.getElementById('eIdType')?.value || null,
    id_proof_no: document.getElementById('eIdNo')?.value?.trim() || null,
    address: document.getElementById('eAddr')?.value?.trim() || null,
    emergency_contact: document.getElementById('eEmergency')?.value?.trim() || null,
    id_proof_photo_front: frontPath,
    id_proof_photo_back: backPath,
    status: isActive ? 'Active' : 'Inactive',
    is_active: isActive,
    notes: document.getElementById('eNotes')?.value?.trim() || null,
  });

  // Save salary model
  const newSalType = document.getElementById('eSalaryType')?.value || 'fixed';
  const newRate = parseFloat(document.getElementById('ePerFlatRate')?.value) || 133;
  if (newSalType === 'per_flat') {
    localStorage.setItem('tuhh_emp_type_' + empId, 'per_flat');
    localStorage.setItem('tuhh_cleaner_rate_' + empId, String(newRate));
  } else {
    localStorage.setItem('tuhh_emp_type_' + empId, 'monthly');
    localStorage.removeItem('tuhh_cleaner_rate_' + empId);
  }

  if (error) {
    if (errEl) errEl.innerHTML = `<div class="error">${error.message}</div>`;
    if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save Staff Member'; }
    if (progEl) progEl.innerHTML = '';
    return;
  }

  // 🔄 Auto-propagate Caretaker assignment to rooms table (Zero Manual Entry)
  const primaryRole = document.getElementById('eRole')?.value || '';
  const propRole = document.getElementById('ePropertyRole')?.value || 'Staff';
  const inWa = document.getElementById('eInWhatsApp')?.value === 'true';
  const empPhone = document.getElementById('ePhone')?.value?.trim() || null;
  const isCaretaker = primaryRole === 'Caretaker' || propRole === 'Caretaker' || inWa;
  if (isCaretaker && Array.isArray(selectedRooms) && selectedRooms.length > 0) {
    try {
      for (const roomId of selectedRooms) {
        await sb.from('rooms').update({
          caretaker_emp_id: empId,
          caretaker_name: name,
          caretaker_phone: empPhone
        }).eq('room_id', roomId);
      }
      console.log(`✅ Auto-synced caretaker ${name} to rooms:`, selectedRooms);
    } catch (roomSyncErr) {
      console.warn('Auto room caretaker sync warning:', roomSyncErr);
    }
  }

  window._empIdFrontBlob = null;
  window._empIdBackBlob = null;

  if (window.fsn) fsn.success('Added', `Staff member ${name} added & assigned to properties successfully`);
  renderManageEmployees();
}

async function editEmp(id) {
  window._empIdFrontBlob = null;
  window._empIdBackBlob = null;

  const [{ data: e }, { data: rooms }] = await Promise.all([
    sb.from('employees').select('*').eq('emp_id', id).single(),
    sb.from('rooms').select('room_id, nickname, unit_no').order('room_id')
  ]);

  if (!e) return;
  const assignedArr = (e.assigned_rooms || '').split(',').map(s => s.trim()).filter(Boolean);

  // Fetch signed URLs for current photos to display thumbnails
  let currentFrontUrl = null, currentBackUrl = null;
  if (e.id_proof_photo_front) {
    try {
      const { data } = await sb.storage.from('id-proofs').createSignedUrl(e.id_proof_photo_front, 600);
      if (data?.signedUrl) currentFrontUrl = data.signedUrl;
    } catch(err) {}
  }
  if (e.id_proof_photo_back) {
    try {
      const { data } = await sb.storage.from('id-proofs').createSignedUrl(e.id_proof_photo_back, 600);
      if (data?.signedUrl) currentBackUrl = data.signedUrl;
    } catch(err) {}
  }

  renderShell(`
    <div class="card" style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <h1 style="margin:0;font-size:20px;font-weight:800;">✏️ Edit Staff Member: ${escapeHtml(e.name)}</h1>
        <button class="secondary btn-sm" onclick="renderManageEmployees()">← Back to Staff</button>
      </div>
    </div>

    <!-- Manager Note -->
    <div class="card" style="background:#FFFBEB;border:1px solid #FDE68A;margin-bottom:14px;padding:12px 16px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="font-size:20px;">ℹ️</span>
        <div style="font-size:12.5px;color:#3A071E;line-height:1.4;">
          <strong>Manager Note:</strong> Operations are overseen by <strong>Mr. Firoz Khan &amp; Mr. Shahanshah Khan</strong>. On-ground staff roles should be assigned as <strong>Caretaker</strong>, <strong>Cleaning Staff</strong>, or <strong>Maid</strong>.
        </div>
      </div>
    </div>

    <div class="card">
      <div class="form-grid">
        <div class="form-group"><label>Full Name *</label><input id="eName" value="${escapeHtml(e.name)}" /></div>
        <div class="form-group"><label>Phone Number</label><input id="ePhone" value="${escapeHtml(e.phone || '')}" /></div>
      </div>

      <div class="form-grid">
        <div class="form-group">
          <label>Primary Role</label>
          <select id="eRole">${employeeRoleOptions(e.role || '')}</select>
        </div>
        <div class="form-group">
          <label>On-Site Property Role</label>
          <select id="ePropertyRole">${employeePropertyRoleOptions(e.property_role || 'Caretaker')}</select>
        </div>
      </div>

      ${(() => {
        const isCleaner = isEmpCleanerPieceRate(e);
        const cleanerRate = Number(localStorage.getItem('tuhh_cleaner_rate_' + e.emp_id)) || e.per_flat_rate || 133;
        return `
        <div class="form-grid" style="grid-column:1/-1;">
          <div class="form-group">
            <label style="font-weight:700;color:var(--text);">Employee Salary System / Model *</label>
            <select id="eSalaryType" onchange="window.toggleEmpSalaryTypeInputs()" style="padding:10px;font-weight:700;border:1.5px solid var(--border);">
              <option value="fixed" ${!isCleaner ? 'selected' : ''}>💼 Type 1: Fixed Monthly Salary (e.g. Arman, Shuaib, Aniket)</option>
              <option value="per_flat" ${isCleaner ? 'selected' : ''}>🧹 Type 2: Per-Flat Cleaning Staff (e.g. Kanchan, Maids — ₹133/flat)</option>
            </select>
          </div>
        </div>

        <div class="form-grid">
          <div class="form-group" id="groupFixedSalary" style="display:${isCleaner ? 'none' : 'block'};">
            <label>Monthly Salary ₹ *</label>
            <input id="eSal" type="number" value="${e.monthly_salary || 0}" />
            <div style="font-size:11px;color:var(--muted);margin-top:2px;">Fixed full month salary. Absents deducted proportionately.</div>
          </div>
          <div class="form-group" id="groupPerFlatRate" style="display:${isCleaner ? 'block' : 'none'};background:#EEF2FF;padding:10px;border-radius:8px;border:1px solid #C7D2FE;">
            <label style="color:#3730A3;font-weight:700;">Rate per Flat Cleaned ₹ *</label>
            <input id="ePerFlatRate" type="number" value="${cleanerRate}" style="font-weight:800;font-size:15px;" />
            <div style="font-size:11.5px;color:#4338CA;margin-top:3px;font-weight:600;">
              💡 Standard: ₹133/flat (e.g. 100 flats cleaned = ₹13,300/month). Linked from Housekeeping.
            </div>
          </div>
        `;
      })()}
        <div class="form-group">
          <label>Operational Shift (Duty Hours)</label>
          <select id="eShift">
            <option value="day" ${e.shift === 'day' ? 'selected' : ''}>☀️ Day Shift (9:00 AM – 9:00 PM)</option>
            <option value="night" ${e.shift === 'night' ? 'selected' : ''}>🌙 Night Shift (9:00 PM – 9:00 AM)</option>
            <option value="full" ${e.shift === 'full' ? 'selected' : ''}>🔄 24x7 / Full Day Duty (Sole Caretaker)</option>
          </select>
        </div>
      </div>

      <div class="form-group" style="margin-bottom:12px;">
        <label>Auto-pick for Guest WhatsApp Check-in Pass?</label>
        <select id="eInWhatsApp">
          <option value="true" ${e.in_whatsapp_template !== false ? 'selected' : ''}>✅ Yes — Auto-pick as On-Duty Caretaker for assigned properties</option>
          <option value="false" ${e.in_whatsapp_template === false ? 'selected' : ''}>❌ No (Internal / Maintenance only)</option>
        </select>
      </div>

      <!-- Touch-friendly Assigned Properties Picker -->
      <div class="form-group" style="background:var(--card-sub-bg,#F8FAFC);padding:14px;border-radius:10px;border:1px solid var(--border,#CBD5E1);">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div>
            <label style="margin:0;font-weight:700;">Assigned Properties</label>
            <div id="empRoomsCountText" style="font-size:11.5px;color:var(--muted);margin-top:2px;">
              ${assignedArr.length} property(s) selected
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn-sm secondary" onclick="toggleAllEmpRooms('all')" style="font-size:11px;padding:4px 8px;">✅ Select All</button>
            <button type="button" class="btn-sm secondary" onclick="toggleAllEmpRooms('gomti')" style="font-size:11px;padding:4px 8px;">🏢 Gomti Units</button>
            <button type="button" class="btn-sm secondary" onclick="toggleAllEmpRooms('villas')" style="font-size:11px;padding:4px 8px;">🏡 Villas</button>
            <button type="button" class="btn-sm secondary" onclick="toggleAllEmpRooms('none')" style="font-size:11px;padding:4px 8px;">❌ Clear</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(180px, 1fr));gap:8px;">
          ${(rooms || []).map(r => {
            const isAssigned = assignedArr.includes(r.room_id);
            return `
              <div
                id="prop_pill_${r.room_id}"
                onclick="toggleEmpRoomPill('${r.room_id}')"
                style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:${isAssigned ? 'var(--primary,#4F46E5)' : 'var(--card-bg,#fff)'};color:${isAssigned ? '#fff' : 'var(--text,#1E293B)'};border:1px solid ${isAssigned ? 'var(--primary,#4F46E5)' : 'var(--border,#CBD5E1)'};border-radius:8px;cursor:pointer;user-select:none;transition:all 0.15s;"
              >
                <input type="checkbox" id="prop_cb_${r.room_id}" class="prop-chip-checkbox" value="${r.room_id}" ${isAssigned ? 'checked' : ''} style="pointer-events:none;margin:0;" />
                <span style="font-size:12px;font-weight:600;line-height:1.2;">${escapeHtml(propLabel(r))}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="form-grid">
        <div class="form-group"><label>Joining Date</label><input id="eJoin" type="date" value="${e.joining_date || ''}" /></div>
        <div class="form-group">
          <label>ID Document Type</label>
          <select id="eIdType">
            <option value="Aadhar" ${e.id_proof_type === 'Aadhar' ? 'selected' : ''}>Aadhar Card</option>
            <option value="PAN" ${e.id_proof_type === 'PAN' ? 'selected' : ''}>PAN Card</option>
            <option value="DL" ${e.id_proof_type === 'DL' ? 'selected' : ''}>Driving License</option>
            <option value="Passport" ${e.id_proof_type === 'Passport' ? 'selected' : ''}>Passport</option>
          </select>
        </div>
      </div>

      <div class="form-grid">
        <div class="form-group"><label>ID Number</label><input id="eIdNo" value="${escapeHtml(e.id_proof_no || '')}" /></div>
        <div class="form-group"><label>Residential Address</label><input id="eAddr" value="${escapeHtml(e.address || '')}" /></div>
      </div>

      <div class="form-group">
        <label>Emergency Contact</label>
        <input id="eEmergency" value="${escapeHtml(e.emergency_contact || '')}" />
      </div>

      <div class="form-group">
        <label>Status</label>
        <select id="eStatus">
          <option value="Active" ${e.status === 'Active' ? 'selected' : ''}>🟢 Active (On-duty)</option>
          <option value="Inactive" ${e.status === 'Inactive' ? 'selected' : ''}>🔴 Inactive (Disabled / Off)</option>
          <option value="Fired" ${e.status === 'Fired' ? 'selected' : ''}>⛔ Fired / Terminated</option>
        </select>
      </div>

      <!-- High Reliability Camera / Gallery ID Proof Section (Edit Mode) -->
      <div style="background:var(--card-sub-bg,#F8FAFC);padding:14px;border-radius:10px;border:1px solid var(--border,#CBD5E1);margin-bottom:14px;">
        <div style="font-weight:700;font-size:13px;margin-bottom:4px;color:var(--text);">
          📄 ID Proof Photos (Aadhar / PAN / Driving License)
        </div>
        <div style="font-size:11.5px;color:var(--muted);margin-bottom:12px;">
          View existing photos or snap new ones with Camera / Gallery to replace.
        </div>

        <div class="form-grid">
          <!-- Front Photo -->
          <div class="form-group" style="background:#fff;padding:12px;border-radius:8px;border:1px solid var(--border,#E2E8F0);">
            <label style="font-weight:700;display:block;margin-bottom:8px;">📄 Front Side Photo</label>

            ${currentFrontUrl ? `
              <div style="display:flex;align-items:center;gap:10px;padding:8px;background:#F1F5F9;border-radius:8px;margin-bottom:8px;">
                <img src="${currentFrontUrl}" style="width:55px;height:40px;object-fit:cover;border-radius:6px;border:1px solid #CBD5E1;cursor:pointer;" onclick="window.open('${currentFrontUrl}','_blank')" title="Click to view full image" />
                <div style="flex:1;">
                  <div style="font-size:11px;font-weight:700;color:#1E293B;">Current Front Photo</div>
                  <a href="${currentFrontUrl}" target="_blank" style="font-size:10.5px;color:var(--primary);text-decoration:none;font-weight:600;">🔍 View Full Size</a>
                </div>
              </div>
            ` : '<div class="sub" style="margin-bottom:8px;">No front photo uploaded</div>'}

            <div style="font-size:11px;color:var(--muted);margin-bottom:6px;font-weight:600;">Replace with:</div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn-sm outline" onclick="document.getElementById('eIdFrontCam').click()" style="flex:1;padding:8px;font-size:12px;font-weight:700;">
                📷 Camera
              </button>
              <button type="button" class="btn-sm outline" onclick="document.getElementById('eIdFrontGal').click()" style="flex:1;padding:8px;font-size:12px;font-weight:700;">
                🖼️ Gallery
              </button>
            </div>
            <input type="file" id="eIdFrontCam" accept="image/*" capture="environment" style="display:none;" onchange="handleEmpIdFileSelect(this, 'front')" />
            <input type="file" id="eIdFrontGal" accept="image/*" style="display:none;" onchange="handleEmpIdFileSelect(this, 'front')" />
            <div id="eIdPreview_front"></div>
          </div>

          <!-- Back Photo -->
          <div class="form-group" style="background:#fff;padding:12px;border-radius:8px;border:1px solid var(--border,#E2E8F0);">
            <label style="font-weight:700;display:block;margin-bottom:8px;">📄 Back Side Photo</label>

            ${currentBackUrl ? `
              <div style="display:flex;align-items:center;gap:10px;padding:8px;background:#F1F5F9;border-radius:8px;margin-bottom:8px;">
                <img src="${currentBackUrl}" style="width:55px;height:40px;object-fit:cover;border-radius:6px;border:1px solid #CBD5E1;cursor:pointer;" onclick="window.open('${currentBackUrl}','_blank')" title="Click to view full image" />
                <div style="flex:1;">
                  <div style="font-size:11px;font-weight:700;color:#1E293B;">Current Back Photo</div>
                  <a href="${currentBackUrl}" target="_blank" style="font-size:10.5px;color:var(--primary);text-decoration:none;font-weight:600;">🔍 View Full Size</a>
                </div>
              </div>
            ` : '<div class="sub" style="margin-bottom:8px;">No back photo uploaded</div>'}

            <div style="font-size:11px;color:var(--muted);margin-bottom:6px;font-weight:600;">Replace with:</div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn-sm outline" onclick="document.getElementById('eIdBackCam').click()" style="flex:1;padding:8px;font-size:12px;font-weight:700;">
                📷 Camera
              </button>
              <button type="button" class="btn-sm outline" onclick="document.getElementById('eIdBackGal').click()" style="flex:1;padding:8px;font-size:12px;font-weight:700;">
                🖼️ Gallery
              </button>
            </div>
            <input type="file" id="eIdBackCam" accept="image/*" capture="environment" style="display:none;" onchange="handleEmpIdFileSelect(this, 'back')" />
            <input type="file" id="eIdBackGal" accept="image/*" style="display:none;" onchange="handleEmpIdFileSelect(this, 'back')" />
            <div id="eIdPreview_back"></div>
          </div>
        </div>
      </div>

      <div class="form-group">
        <label>Internal Notes</label>
        <textarea id="eNotes">${escapeHtml(e.notes || '')}</textarea>
      </div>

      <div id="empUploadProgress"></div>

      <button id="updEmpBtn" onclick="updEmp('${id}')" style="width:100%;padding:12px;font-size:15px;font-weight:700;border-radius:10px;background:var(--primary,#4F46E5);color:#fff;">
        💾 Save & Update Staff Member
      </button>
      <div id="empErr" style="margin-top:10px;"></div>
    </div>
  `, 'employees');
}

async function updEmp(id) {
  const _btn = document.getElementById('updEmpBtn') || document.querySelector('button[onclick^="updEmp"]');
  const progEl = document.getElementById('empUploadProgress');
  const errEl = document.getElementById('empErr');
  if (errEl) errEl.innerHTML = '';

  const name = document.getElementById('eName')?.value?.trim();
  if (!name) {
    if (errEl) errEl.innerHTML = '<div class="error">Name is required</div>';
    return;
  }

  if (_btn) { _btn.disabled = true; _btn.textContent = '⏳ Updating staff member...'; }

  const selectedRooms = getSelectedRoomsFromUI();
  const statusVal = document.getElementById('eStatus')?.value || 'Active';
  const isActive = statusVal === 'Active';

  const obj = {
    name,
    phone: document.getElementById('ePhone')?.value?.trim() || null,
    role: document.getElementById('eRole')?.value || null,
    property_role: document.getElementById('ePropertyRole')?.value || 'Staff',
    monthly_salary: parseFloat(document.getElementById('eSal')?.value) || 0,
    shift: document.getElementById('eShift')?.value || 'day',
    in_whatsapp_template: document.getElementById('eInWhatsApp')?.value === 'true',
    whatsapp_display_role: 'Caretaker',
    joining_date: document.getElementById('eJoin')?.value || null,
    assigned_rooms: selectedRooms || null,
    id_proof_type: document.getElementById('eIdType')?.value || null,
    id_proof_no: document.getElementById('eIdNo')?.value?.trim() || null,
    address: document.getElementById('eAddr')?.value?.trim() || null,
    emergency_contact: document.getElementById('eEmergency')?.value?.trim() || null,
    status: statusVal,
    is_active: isActive,
    notes: document.getElementById('eNotes')?.value?.trim() || null,
  };
  if (!isActive) {
    obj.in_whatsapp_template = false;
  }

  // Upload New Front Photo if selected
  if (window._empIdFrontBlob) {
    if (_btn) _btn.textContent = '⏳ Uploading ID Front photo...';
    if (progEl) progEl.innerHTML = '<div style="padding:8px 12px;background:#FFFBEB;border-radius:8px;color:#3A071E;font-size:12px;font-weight:600;margin-bottom:10px;">📤 Uploading New Front ID Photo...</div>';

    const path = `employees/${id}_front_${Date.now()}.jpg`;
    const res = await robustUploadEmpId(path, window._empIdFrontBlob);
    if (res.success) {
      obj.id_proof_photo_front = path;
    } else {
      if (errEl) errEl.innerHTML = `<div class="error">❌ Front ID photo upload failed: ${res.error}. Please retry.</div>`;
      if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save & Update Staff Member'; }
      if (progEl) progEl.innerHTML = '';
      return;
    }
  }

  // Upload New Back Photo if selected
  if (window._empIdBackBlob) {
    if (_btn) _btn.textContent = '⏳ Uploading ID Back photo...';
    if (progEl) progEl.innerHTML = '<div style="padding:8px 12px;background:#FFFBEB;border-radius:8px;color:#3A071E;font-size:12px;font-weight:600;margin-bottom:10px;">📤 Uploading New Back ID Photo...</div>';

    const path = `employees/${id}_back_${Date.now()}.jpg`;
    const res = await robustUploadEmpId(path, window._empIdBackBlob);
    if (res.success) {
      obj.id_proof_photo_back = path;
    } else {
      if (errEl) errEl.innerHTML = `<div class="error">❌ Back ID photo upload failed: ${res.error}. Please retry.</div>`;
      if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save & Update Staff Member'; }
      if (progEl) progEl.innerHTML = '';
      return;
    }
  }

  if (_btn) _btn.textContent = '⏳ Saving updates...';
  // Save salary model
  const editSalType = document.getElementById('eSalaryType')?.value || 'fixed';
  const editRate = parseFloat(document.getElementById('ePerFlatRate')?.value) || 133;
  if (editSalType === 'per_flat') {
    localStorage.setItem('tuhh_emp_type_' + id, 'per_flat');
    localStorage.setItem('tuhh_cleaner_rate_' + id, String(editRate));
    obj.employee_type = 'per_flat';
    obj.per_flat_rate = editRate;
    obj.monthly_salary = editRate * 100;
  } else {
    localStorage.setItem('tuhh_emp_type_' + id, 'monthly');
    localStorage.removeItem('tuhh_cleaner_rate_' + id);
    obj.employee_type = 'Monthly';
    obj.per_flat_rate = 0;
  }

  const { error } = await sb.from('employees').update(obj).eq('emp_id', id);

  if (error) {
    if (errEl) errEl.innerHTML = `<div class="error">${error.message}</div>`;
    if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save & Update Staff Member'; }
    if (progEl) progEl.innerHTML = '';
    return;
  }

  // 🔄 Auto-propagate Caretaker assignment to rooms table (Zero Manual Entry)
  const isCaretaker = obj.role === 'Caretaker' || obj.property_role === 'Caretaker' || obj.in_whatsapp_template;
  if (isCaretaker && Array.isArray(selectedRooms) && selectedRooms.length > 0) {
    try {
      for (const roomId of selectedRooms) {
        await sb.from('rooms').update({
          caretaker_emp_id: id,
          caretaker_name: name,
          caretaker_phone: obj.phone || null
        }).eq('room_id', roomId);
      }
      console.log(`✅ Auto-synced caretaker ${name} (${obj.phone}) to rooms:`, selectedRooms);
    } catch (roomSyncErr) {
      console.warn('Auto room caretaker sync warning:', roomSyncErr);
    }
  }

  window._empIdFrontBlob = null;
  window._empIdBackBlob = null;

  if (window.fsn) fsn.success('Updated', `Staff member ${name} updated & assigned to properties successfully`);
  renderManageEmployees();
}

async function delEmp(id, name) {
  if (!confirm(`Permanently delete "${name}" and all historical records?`)) return;
  await sb.from('employee_tasks').delete().eq('emp_id', id);
  await sb.from('attendance_log').delete().eq('emp_id', id);
  await sb.from('salary_tracker').delete().eq('emp_id', id);
  await sb.from('advance_tracker').delete().eq('emp_id', id);
  await sb.from('profiles').delete().eq('emp_id', id);
  await sb.from('employees').delete().eq('emp_id', id);
  renderManageEmployees();
}

// ============ TASKS ============
// ═══════════════════════════════════════════════════════════
// 🧰 STAFF TASKS — Modernized with KPIs, 1-Click Actions & WhatsApp
// ═══════════════════════════════════════════════════════════

async function renderEmployeeTasks(viewMode) {
  viewMode = viewMode || 'list';
  window._taskViewMode = viewMode;
  renderShell('<div class="loading">Loading staff tasks...</div>', 'tasks');

  try {
    const [{ data: tasks, error: tasksErr }, { data: emps, error: empsErr }, { data: rooms, error: roomsErr }] = await Promise.all([
      sb.from('employee_tasks').select('*').order('assigned_date', { ascending: false }),
      sb.from('employees').select('emp_id, name, phone, status, is_active, role'),
      sb.from('rooms').select('room_id, nickname, unit_no, property_name')
    ]);

    if (tasksErr) {
      console.error('Error fetching employee_tasks:', tasksErr);
    }

    const allTasks = (tasks || []).filter(t => !(String(t.notes||'').startsWith('[OWNER_PRIVATE]') && String(t.created_by||'') !== String(window.SESSION?.userId||''))); // 🔒 owner private task sirf creator ko
    const activeStaffEmps = (emps || []).filter(isEmployeeActive);
    const empMap = {};
    const empPhoneMap = {};
    (emps || []).forEach(e => {
      empMap[e.emp_id] = e.name;
      empPhoneMap[e.emp_id] = e.phone;
    });

    const roomMap = {};
    (rooms || []).forEach(r => {
      roomMap[r.room_id] = r.nickname || r.unit_no || r.property_name || r.room_id;
    });

    // Store globally for quick access
    window._allStaffTasks = allTasks;
    window._staffEmps = emps || [];
    window._staffRooms = rooms || [];

    const isO = ['owner','admin','moderator','developer'].includes(SESSION.role);
    const todayStr = new Date().toISOString().slice(0, 10);
    const currentMonth = todayStr.slice(0, 7);
    const selectedMonth = window._taskMonth || currentMonth;
    const statusFilter = window._taskStatusFilter || 'ALL';
    const staffFilter = window._taskStaffFilter || 'ALL';
    // Use explicit task property filter only, avoid silent global prop lock from hiding tasks
    const propFilter = (window._taskPropFilter && window._taskPropFilter !== 'ALL') ? window._taskPropFilter : 'ALL';

    // Month options
    const allMonths = [...new Set(allTasks.map(t => (t.assigned_date||'').slice(0,7)).filter(Boolean))].sort().reverse();
    if (!allMonths.includes(currentMonth)) allMonths.unshift(currentMonth);

    // Date Range vs Month Mode
    const dateMode = window._taskDateMode || 'month';
    const dateFrom = window._taskDateFrom || '';
    const dateTo = window._taskDateTo || '';

    let periodTasks = [];
    let periodLabel = '';

    if (dateMode === 'range' && (dateFrom || dateTo)) {
      periodTasks = allTasks.filter(t => {
        const d = (t.assigned_date || '').slice(0, 10);
        if (!d) return false;
        if (dateFrom && d < dateFrom) return false;
        if (dateTo && d > dateTo) return false;
        return true;
      });
      if (dateFrom && dateTo) {
        periodLabel = `${dateFrom} to ${dateTo}`;
      } else if (dateFrom) {
        periodLabel = `From ${dateFrom}`;
      } else {
        periodLabel = `Up to ${dateTo}`;
      }
    } else {
      periodTasks = allTasks.filter(t => (t.assigned_date||'').startsWith(selectedMonth));
      periodLabel = selectedMonth;
    }

    // KPIs for the selected period / date range
    const totalPeriod = periodTasks.length;
    const pendingCount = periodTasks.filter(t => t.status === 'Pending').length;
    const inProgCount = periodTasks.filter(t => t.status === 'In Progress').length;
    const doneCount = periodTasks.filter(t => t.status === 'Completed').length;
    const urgentCount = periodTasks.filter(t => t.priority === 'Urgent' && t.status !== 'Completed').length;
    const todayCount = periodTasks.filter(t => t.assigned_date === todayStr).length;

    // Apply sub-filters
    let displayTasks = periodTasks;
    if (statusFilter === 'Pending') displayTasks = displayTasks.filter(t => t.status === 'Pending');
    else if (statusFilter === 'In Progress') displayTasks = displayTasks.filter(t => t.status === 'In Progress');
    else if (statusFilter === 'Completed') displayTasks = displayTasks.filter(t => t.status === 'Completed');
    else if (statusFilter === 'Urgent') displayTasks = displayTasks.filter(t => t.priority === 'Urgent');
    else if (statusFilter === 'Today') displayTasks = displayTasks.filter(t => t.assigned_date === todayStr);

    if (staffFilter !== 'ALL') displayTasks = displayTasks.filter(t => t.emp_id === staffFilter);
    if (propFilter !== 'ALL') displayTasks = displayTasks.filter(t => t.room_id === propFilter);

    // Auto-heal: If sub-filters yield 0 tasks while period has tasks, reset sub-filters to ALL
    if (displayTasks.length === 0 && periodTasks.length > 0 && (statusFilter !== 'ALL' || staffFilter !== 'ALL' || propFilter !== 'ALL')) {
      window._taskStatusFilter = 'ALL';
      window._taskStaffFilter = 'ALL';
      window._taskPropFilter = 'ALL';
      displayTasks = periodTasks;
    }

    const selectedStaffName = (staffFilter !== 'ALL' ? (empMap[staffFilter] || staffFilter) : '');
    const selectedStaffDoneCount = displayTasks.filter(t => t.status === 'Completed').length;
    const selectedStaffPending = displayTasks.filter(t => t.status === 'Pending').length;

    // Groupings for By-Employee view
    const isByEmp = viewMode === 'byEmployee';
    const empGroups = {};
    displayTasks.forEach(t => {
      const eName = empMap[t.emp_id] || t.emp_id;
      if (!empGroups[eName]) empGroups[eName] = { tasks: [], props: {} };
      empGroups[eName].tasks.push(t);
      const prop = roomMap[t.room_id] || 'General/All';
      empGroups[eName].props[prop] = (empGroups[eName].props[prop] || 0) + 1;
    });

    // Table view for Desktop
    let tableHTML = `
      <thead>
        <tr>
          <th>Employee</th>
          <th>Property</th>
          <th>Task & Type</th>
          <th>Priority</th>
          <th>Date</th>
          <th>Status</th>
          <th>Quick Action</th>
          ${isO ? '<th>Manage</th>' : ''}
        </tr>
      </thead>
      <tbody>
    `;

    if (displayTasks.length) {
      displayTasks.forEach(t => {
        const priC = t.priority === 'Urgent' ? 'red' : t.priority === 'High' ? 'yellow' : 'blue';
        const isDone = t.status === 'Completed';
        const isInProg = t.status === 'In Progress';
        const isPastPending = !isDone && t.assigned_date && t.assigned_date < todayStr;
        const isToday = t.assigned_date === todayStr;

        let quickBtn = '';
        if (!isDone) {
          if (!isInProg) {
            quickBtn = `
              <button class="btn-sm" style="background:#3A071E;color:#fff;padding:4px 8px;font-size:11px;font-weight:700;" onclick="quickUpdateTaskStatus(${t.id}, 'In Progress')">
                🔄 Start
              </button>
              <button class="btn-sm" style="background:#059669;color:#fff;padding:4px 8px;font-size:11px;font-weight:700;margin-left:4px;" onclick="quickUpdateTaskStatus(${t.id}, 'Completed')">
                ✅ Done
              </button>
            `;
          } else {
            quickBtn = `
              <button class="btn-sm" style="background:#059669;color:#fff;padding:4px 10px;font-size:11px;font-weight:700;" onclick="quickUpdateTaskStatus(${t.id}, 'Completed')">
                ✅ Mark Done
              </button>
            `;
          }
        } else {
          quickBtn = `
            <button class="btn-sm outline" style="padding:3px 8px;font-size:10.5px;color:var(--muted);" onclick="quickUpdateTaskStatus(${t.id}, 'Pending')" title="Reopen task">
              ↩️ Reopen
            </button>
          `;
        }

        tableHTML += `
          <tr data-task-id="${t.id}" id="task-${t.id}">
            <td>
              <strong>👤 ${empMap[t.emp_id] || t.emp_id}</strong>
            </td>
            <td>
              <span style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">${roomMap[t.room_id] || 'General'}</span>
            </td>
            <td>
              <div style="font-weight:600;color:var(--dark);font-size:13px;">${t.task_description || '-'}</div>
              <span class="badge blue" style="font-size:10px;margin-top:3px;">${t.task_type || 'Task'}</span>
            </td>
            <td><span class="badge ${priC}">${t.priority || 'Normal'}</span></td>
            <td>
              <span style="font-size:12.5px;">${t.assigned_date || '-'}</span>
              ${isToday ? '<br><span class="badge yellow" style="font-size:9.5px;padding:1px 4px;">Today</span>' : ''}
              ${isPastPending ? '<br><span class="badge red" style="font-size:9.5px;padding:1px 4px;">Overdue</span>' : ''}
            </td>
            <td>
              <span class="badge ${isDone ? 'green' : isInProg ? 'yellow' : 'red'}">${t.status || 'Pending'}</span>
            </td>
            <td style="white-space:nowrap;">${quickBtn}</td>
            ${isO ? `
              <td class="table-actions" style="white-space:nowrap;">
                <button class="btn-sm" style="background:#25D366;color:#fff;padding:4px 8px;font-size:11px;" onclick="shareTaskWhatsApp(${t.id})" title="Send to WhatsApp">📲</button>
                <button class="btn-sm" style="padding:4px 8px;font-size:11px;" onclick="editTask(${t.id})" title="Edit Task">✏️</button>
                ${window.canDelete && window.canDelete() ? `<button class="btn-sm danger" style="padding:4px 8px;font-size:11px;" onclick="delTask(${t.id})" title="Delete Task">🗑️</button>` : ''}
              </td>
            ` : ''}
          </tr>
        `;
      });
    } else {
      tableHTML += '<tr><td colspan="8" class="sub" style="text-align:center;padding:24px;">No tasks found matching current filters</td></tr>';
    }
    tableHTML += '</tbody>';

    // Responsive Mobile Cards View
    let cardsHTML = '<div class="tasks-mobile-container" style="display:none;flex-direction:column;gap:10px;">';
    if (displayTasks.length) {
      displayTasks.forEach(t => {
        const priC = t.priority === 'Urgent' ? 'red' : t.priority === 'High' ? 'yellow' : 'blue';
        const isDone = t.status === 'Completed';
        const isInProg = t.status === 'In Progress';
        const isPastPending = !isDone && t.assigned_date && t.assigned_date < todayStr;
        const isToday = t.assigned_date === todayStr;

        cardsHTML += `
          <div class="card" style="padding:12px;border-radius:12px;border-left:4px solid ${isDone ? '#10B981' : isInProg ? '#F59E0B' : t.priority === 'Urgent' ? '#DC2626' : 'var(--primary)'};margin-bottom:0;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
              <div>
                <div style="font-size:14px;font-weight:700;color:var(--dark);">👤 ${empMap[t.emp_id] || t.emp_id}</div>
                <div style="font-size:12px;color:var(--muted);margin-top:1px;">🏨 ${roomMap[t.room_id] || 'General'}</div>
              </div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
                <span class="badge ${priC}" style="font-size:10px;">${t.priority || 'Normal'}</span>
                <span class="badge ${isDone ? 'green' : isInProg ? 'yellow' : 'red'}" style="font-size:10px;">${t.status || 'Pending'}</span>
              </div>
            </div>

            <div style="font-size:13px;font-weight:600;color:var(--dark);margin:8px 0;line-height:1.4;">
              ${t.task_description || '-'}
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;padding-top:6px;border-top:1px solid var(--border);font-size:12px;">
              <div>
                <span class="badge blue" style="font-size:10px;">${t.task_type || 'Task'}</span>
                <span style="color:var(--muted);margin-left:4px;">🗓️ ${t.assigned_date || '-'}</span>
                ${isToday ? '<span class="badge yellow" style="font-size:9px;padding:1px 4px;margin-left:3px;">Today</span>' : ''}
                ${isPastPending ? '<span class="badge red" style="font-size:9px;padding:1px 4px;margin-left:3px;">Overdue</span>' : ''}
              </div>
              <div style="display:flex;gap:5px;align-items:center;">
                ${!isDone ? `
                  <button class="btn-sm" style="background:#059669;color:#fff;padding:5px 9px;font-size:11px;font-weight:700;" onclick="quickUpdateTaskStatus(${t.id}, 'Completed')">
                    ✅ Done
                  </button>
                ` : `
                  <button class="btn-sm outline" style="padding:4px 8px;font-size:10.5px;" onclick="quickUpdateTaskStatus(${t.id}, 'Pending')">
                    ↩️ Reopen
                  </button>
                `}
                <button class="btn-sm" style="background:#25D366;color:#fff;padding:5px 9px;font-size:11px;" onclick="shareTaskWhatsApp(${t.id})" title="Share WhatsApp">
                  📲
                </button>
                ${isO ? `
                  <button class="btn-sm secondary" style="padding:5px 8px;font-size:11px;" onclick="editTask(${t.id})">
                    ✏️
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        `;
      });
    } else {
      cardsHTML += '<div class="sub" style="text-align:center;padding:24px;">No tasks found matching current filters</div>';
    }
    cardsHTML += '</div>';

    // By Employee view
    let byEmpHTML = `
      <thead>
        <tr>
          <th>Employee / Property</th>
          <th>Total Assigned</th>
          <th>Completed Flats ✅</th>
          <th>Pending ⏳</th>
          <th>In Progress 🔄</th>
          <th style="text-align:right;">Report 📲</th>
        </tr>
      </thead>
      <tbody>
    `;
    Object.entries(empGroups).forEach(([eName, d]) => {
      const done = d.tasks.filter(t => t.status==='Completed').length;
      const pend = d.tasks.filter(t => t.status==='Pending').length;
      const prog = d.tasks.filter(t => t.status==='In Progress').length;
      byEmpHTML += `
        <tr style="background:var(--card-bg);border-top:2px solid var(--border)">
          <td>
            <div style="display:flex;align-items:center;justify-content:space-between;padding-right:12px;">
              <strong>👤 ${eName}</strong>
              <span style="font-size:12px;color:#047857;font-weight:800;background:#ECFDF5;padding:2px 8px;border-radius:6px;border:1px solid #A7F3D0;">
                ${done} Flats Done
              </span>
            </div>
          </td>
          <td><span class="badge blue">${d.tasks.length}</span></td>
          <td><span class="badge green" style="font-weight:800;padding:3px 9px;">${done}</span></td>
          <td><span class="badge ${pend>0?'red':'green'}">${pend}</span></td>
          <td><span class="badge ${prog>0?'yellow':'green'}">${prog}</span></td>
          <td style="text-align:right;">
            <button class="btn-sm" style="background:#25D366;color:#fff;padding:4px 9px;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:4px;"
              onclick="window.shareStaffCleaningSummaryWhatsAppByName('${eName.replace(/'/g, "\\'")}', '${periodLabel.replace(/'/g, "\\'")}')" title="Send WhatsApp Cleaning Report">
              <span>📲</span> WhatsApp
            </button>
          </td>
        </tr>
      `;
      Object.entries(d.props).forEach(([prop, cnt]) => {
        byEmpHTML += `
          <tr style="background:var(--bg)">
            <td style="padding-left:24px;color:var(--muted);font-size:13px">↳ ${prop}</td>
            <td><span class="badge blue">${cnt}</span></td>
            <td style="color:#059669;font-weight:600;font-size:12.5px;">${cnt} completed</td>
            <td>-</td><td>-</td><td>-</td>
          </tr>
        `;
      });
    });
    if (!Object.keys(empGroups).length) byEmpHTML += `<tr><td colspan="6" class="sub" style="text-align:center;padding:24px;">No tasks found for ${periodLabel}</td></tr>`;
    byEmpHTML += '</tbody>';

    // By Date View
    let byDateHTML = '';
    if (viewMode === 'byDate') {
      const [yr, mo] = selectedMonth.split('-').map(Number);
      const daysInMonth = new Date(yr, mo, 0).getDate();
      const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

      const tasksByDate = {};
      displayTasks.forEach(t => {
        const d = (t.assigned_date || '').slice(0, 10);
        if (!d) return;
        if (!tasksByDate[d]) tasksByDate[d] = [];
        tasksByDate[d].push(t);
      });

      const rows = [];
      // Combine sorted dates from actual tasks to guarantee no date gets missed
      const activeDates = Object.keys(tasksByDate).sort().reverse();
      activeDates.forEach(dateStr => {
        const dTasks = tasksByDate[dateStr] || [];
        const count = dTasks.length;
        if (count === 0) return;
        const dObj = new Date(dateStr);
        const dayName = isNaN(dObj.getDay()) ? '' : dayNames[dObj.getDay()];

        let expandHTML = '';
        dTasks.forEach(t => {
          const eName = empMap[t.emp_id] || t.emp_id;
          const prop = roomMap[t.room_id] || 'General';
          const stC = t.status==='Completed'?'green':t.status==='In Progress'?'yellow':'red';
          expandHTML += `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px dashed var(--border);font-size:12.5px;">
              <div>
                <strong>👤 ${eName}</strong> &bull; 🏨 ${prop} &bull; <span class="badge blue" style="font-size:9.5px;">${t.task_type||'Task'}</span>
                <div style="color:var(--dark);margin-top:2px;">${t.task_description || '-'}</div>
              </div>
              <div style="display:flex;gap:4px;align-items:center;">
                <span class="badge ${stC}">${t.status||'Pending'}</span>
                ${t.status !== 'Completed' ? `
                  <button class="btn-sm" style="background:#059669;color:#fff;padding:3px 7px;font-size:10px;" onclick="quickUpdateTaskStatus(${t.id}, 'Completed')">✅</button>
                ` : ''}
                <button class="btn-sm" style="background:#25D366;color:#fff;padding:3px 7px;font-size:10px;" onclick="shareTaskWhatsApp(${t.id})">📲</button>
              </div>
            </div>
          `;
        });

        const isToday = dateStr === todayStr;
        rows.push(`
          <div style="border-bottom:1px solid var(--border);padding:10px;${isToday ? 'background:rgba(254,243,199,0.3);' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;" onclick="toggleTaskDate('${dateStr}')">
              <div>
                <span id="arrow-${dateStr}" style="display:inline-block;width:18px;">▼</span>
                <strong>📅 ${dateStr} (${dayName})</strong>
                ${isToday ? '<span class="badge yellow" style="margin-left:6px;font-size:9.5px;">Today</span>' : ''}
              </div>
              <span class="badge ${count>0?'green':'secondary'}">${count} task${count>1?'s':''}</span>
            </div>
            <div id="date-${dateStr}" style="display:block;margin-top:8px;padding-top:6px;border-top:1px dashed var(--border);">
              ${expandHTML}
            </div>
          </div>
        `);
      });

      const activeFilterDesc = statusFilter !== 'ALL' ? `Status: ${statusFilter}` : (staffFilter !== 'ALL' ? `Staff: ${empMap[staffFilter]||staffFilter}` : (propFilter !== 'ALL' ? `Property: ${roomMap[propFilter]||propFilter}` : 'Filter'));
      byDateHTML = rows.join('') || (totalMonth > 0 ? `
        <div style="padding:28px 20px;text-align:center;background:#F8FAFC;border:1.5px dashed #CBD5E1;border-radius:12px;">
          <div style="font-weight:700;font-size:14.5px;color:#0F172A;">⚠️ Selected filter (${activeFilterDesc}) me koi task nahi mila</div>
          <div style="font-size:12.5px;color:#64748B;margin:5px 0 14px;">Total <strong>${totalMonth} tasks</strong> is month (${selectedMonth}) me moujood hain.</div>
          <button type="button" class="btn-sm" style="background:#3A071E;color:#fff;font-weight:700;padding:7px 16px;border-radius:8px;cursor:pointer;" onclick="window.clearTaskFilters('${viewMode}')">
            🔄 Reset Filter & Show All (${totalMonth}) Tasks
          </button>
        </div>
      ` : '<div class="sub" style="padding:20px;text-align:center;">No tasks for this month</div>');
    }

    // Render Shell
    renderShell(`
      <style>
        .task-kpi-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(95px, 1fr));
          gap: 6px;
          margin-bottom: 12px;
        }
        .task-kpi-card {
          background: #fff;
          border-radius: 10px;
          padding: 8px 6px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.06);
          border: 1px solid var(--border);
          cursor: pointer;
          transition: transform 0.1s, box-shadow 0.1s;
          text-align: center;
        }
        .task-kpi-card:hover {
          transform: translateY(-1px);
          box-shadow: 0 3px 8px rgba(0,0,0,0.1);
        }
        .task-kpi-num {
          font-size: clamp(16px, 3.6vw, 20px);
          font-weight: 800;
          line-height: 1.1;
        }
        .task-kpi-label {
          font-size: 10px;
          font-weight: 700;
          color: var(--muted);
          text-transform: uppercase;
          margin-top: 2px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        @media (max-width: 640px) {
          .task-kpi-grid {
            grid-template-columns: repeat(3, 1fr) !important;
            gap: 5px;
          }
          .task-filter-row {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 6px !important;
            width: 100% !important;
            margin-top: 6px !important;
            margin-left: 0 !important;
          }
        }
        @media (max-width: 768px) {
          .tasks-desktop-table { display: none !important; }
          .tasks-mobile-container { display: flex !important; }
        }
      </style>

      <!-- HEADER & ACTIONS -->
      <div class="card" style="padding:14px;border-radius:14px;margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <h1 style="margin:0;font-size:22px;font-weight:800;color:var(--dark);">🧰 Staff Tasks</h1>
            <div class="sub" style="margin-top:2px;">Manage daily assignments, housekeeping, & team duties &bull; <strong>${periodLabel}</strong></div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            ${isO ? '<button class="btn-sm" style="background:#059669;color:#fff;" onclick="renderAddTask()">➕ Add Task</button>' : ''}
            <button class="btn-sm outline" onclick="renderEmployeeTasks()" title="Refresh">🔄 Refresh</button>
          </div>
        </div>

        <!-- KPI METRIC CARDS -->
        <div class="task-kpi-grid" style="margin-top:14px;">
          <div class="task-kpi-card" style="border-left:4px solid var(--primary);${statusFilter==='ALL'?'background:#FFFBEB;box-shadow:0 0 0 2px var(--primary);':''}" onclick="window.clearTaskFilters('${viewMode}')" title="Click to show all tasks">
            <div class="task-kpi-num" style="color:var(--primary);">${totalPeriod}</div>
            <div class="task-kpi-label">${dateMode==='range' ? '📋 Total Range' : '📋 Total Month'}</div>
          </div>
          <div class="task-kpi-card" style="border-left:4px solid #DC2626;${statusFilter==='Pending'?'background:#FEF2F2;box-shadow:0 0 0 2px #DC2626;':''}" onclick="window._taskStatusFilter='Pending';renderEmployeeTasks('${viewMode}');">
            <div class="task-kpi-num" style="color:#DC2626;">${pendingCount}</div>
            <div class="task-kpi-label">⏳ Pending</div>
          </div>
          <div class="task-kpi-card" style="border-left:4px solid #F59E0B;${statusFilter==='In Progress'?'background:#FFFBEB;box-shadow:0 0 0 2px #F59E0B;':''}" onclick="window._taskStatusFilter='In Progress';renderEmployeeTasks('${viewMode}');">
            <div class="task-kpi-num" style="color:#F59E0B;">${inProgCount}</div>
            <div class="task-kpi-label">🔄 In Progress</div>
          </div>
          <div class="task-kpi-card" style="border-left:4px solid #10B981;${statusFilter==='Completed'?'background:#F0FDF4;box-shadow:0 0 0 2px #10B981;':''}" onclick="window._taskStatusFilter='Completed';renderEmployeeTasks('${viewMode}');">
            <div class="task-kpi-num" style="color:#10B981;">${doneCount}</div>
            <div class="task-kpi-label">✅ Completed</div>
          </div>
          <div class="task-kpi-card" style="border-left:4px solid #991B1B;${statusFilter==='Urgent'?'background:#FEF2F2;box-shadow:0 0 0 2px #991B1B;':''}" onclick="window._taskStatusFilter='Urgent';renderEmployeeTasks('${viewMode}');">
            <div class="task-kpi-num" style="color:#991B1B;">${urgentCount}</div>
            <div class="task-kpi-label">🚨 Urgent</div>
          </div>
          <div class="task-kpi-card" style="border-left:4px solid #B5892D;${statusFilter==='Today'?'background:#FFFBEB;box-shadow:0 0 0 2px #B5892D;':''}" onclick="window._taskStatusFilter='Today';renderEmployeeTasks('${viewMode}');">
            <div class="task-kpi-num" style="color:#B5892D;">${todayCount}</div>
            <div class="task-kpi-label">📅 Today</div>
          </div>
        </div>

        <!-- HIGHLIGHTED STAFF CLEANING / RANGE SUMMARY -->
        ${(staffFilter !== 'ALL' || dateMode === 'range') ? `
          <div style="background:linear-gradient(135deg, #F0FDF4 0%, #ECFDF5 100%);border:1.5px solid #A7F3D0;border-left:6px solid #10B981;padding:12px 16px;border-radius:12px;margin-top:12px;margin-bottom:6px;box-shadow:0 2px 8px rgba(16,185,129,0.08);">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <div>
                <div style="font-size:15px;font-weight:800;color:#065F46;display:flex;align-items:center;gap:8px;">
                  <span>🧹</span>
                  <span>${staffFilter !== 'ALL' ? `${selectedStaffName} — Cleaning & Task Report` : 'Date Range Staff Task Summary'}</span>
                  <span style="background:#10B981;color:#fff;font-size:12px;padding:2px 8px;border-radius:12px;font-weight:800;">
                    ${doneCount} Flats Completed ✅
                  </span>
                </div>
                <div style="font-size:12.5px;color:#047857;margin-top:4px;font-weight:600;">
                  🗓️ Range: <strong style="color:#065F46;">${periodLabel}</strong>
                  ${staffFilter !== 'ALL' ? ` &bull; 👤 Staff: <strong>${selectedStaffName}</strong>` : ''}
                  &bull; Total Tasks: <strong>${displayTasks.length}</strong>
                  &bull; Pending: <strong style="color:${pendingCount > 0 ? '#DC2626' : '#047857'};">${pendingCount}</strong>
                </div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                ${staffFilter !== 'ALL' ? `
                  <button type="button" class="btn-sm" onclick="window.shareStaffCleaningSummaryWhatsApp('${staffFilter}', '${selectedStaffName.replace(/'/g, "\\'")}', '${periodLabel.replace(/'/g, "\\'")}')"
                    style="background:#25D366;color:#fff;font-weight:700;border:none;padding:6px 12px;border-radius:8px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;box-shadow:0 1px 3px rgba(37,211,102,0.3);">
                    <span>📲</span> WhatsApp Report
                  </button>
                ` : ''}
                <button type="button" class="btn-sm outline" onclick="window.clearTaskFilters('${viewMode}')" style="font-size:11.5px;padding:6px 10px;">
                  🔄 Reset Filter
                </button>
              </div>
            </div>
          </div>
        ` : ''}

        <!-- FILTER & VIEW CONTROLS -->
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;padding-top:10px;border-top:1px solid var(--border);">
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <button class="${viewMode==='list'?'':'secondary'} btn-sm" onclick="renderEmployeeTasks('list')">📋 List</button>
            <button class="${viewMode==='byEmployee'?'':'secondary'} btn-sm" onclick="renderEmployeeTasks('byEmployee')">👤 By Employee</button>
            <button class="${viewMode==='byDate'?'':'secondary'} btn-sm" onclick="renderEmployeeTasks('byDate')">📅 By Date</button>
          </div>

          <div class="task-filter-row" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-left:auto;">
            <!-- Status Dropdown Filter -->
            <select onchange="window._taskStatusFilter=this.value;renderEmployeeTasks('${viewMode}')" style="padding:5px 9px;border-radius:8px;border:1px solid var(--border);font-size:12px;font-weight:600;">
              <option value="ALL" ${statusFilter==='ALL'?'selected':''}>All Statuses</option>
              <option value="Pending" ${statusFilter==='Pending'?'selected':''}>⏳ Pending</option>
              <option value="In Progress" ${statusFilter==='In Progress'?'selected':''}>🔄 In Progress</option>
              <option value="Completed" ${statusFilter==='Completed'?'selected':''}>✅ Completed</option>
              <option value="Urgent" ${statusFilter==='Urgent'?'selected':''}>🚨 Urgent</option>
              <option value="Today" ${statusFilter==='Today'?'selected':''}>📅 Today</option>
            </select>

            <!-- Staff Dropdown Filter -->
            <select onchange="window._taskStaffFilter=this.value;renderEmployeeTasks('${viewMode}')" style="padding:5px 9px;border-radius:8px;border:1px solid var(--border);font-size:12px;font-weight:600;">
              <option value="ALL" ${staffFilter==='ALL'?'selected':''}>All Staff (${activeStaffEmps.length})</option>
              ${activeStaffEmps.map(e => `<option value="${e.emp_id}" ${staffFilter===e.emp_id?'selected':''}>${escapeHtml(e.name)}</option>`).join('')}
            </select>

            <!-- Property Filter -->
            <select onchange="window._taskPropFilter=this.value;renderEmployeeTasks('${viewMode}')" style="padding:5px 9px;border-radius:8px;border:1px solid var(--border);font-size:12px;font-weight:600;">
              <option value="ALL" ${propFilter==='ALL'?'selected':''}>All Properties</option>
              ${(rooms||[]).map(r => `<option value="${r.room_id}" ${propFilter===r.room_id?'selected':''}>${r.nickname||r.unit_no}</option>`).join('')}
            </select>

            <!-- Mode Switcher: Month vs Custom Range -->
            <div style="display:inline-flex;align-items:center;gap:2px;background:#F1F5F9;border:1px solid var(--border);border-radius:8px;padding:2px 3px;">
              <button type="button" class="btn-sm" onclick="window.setTaskDateMode('month', '${viewMode}')"
                style="min-height:26px;padding:2px 8px;font-size:11px;font-weight:700;border-radius:6px;${dateMode==='month'?'background:#3A071E;color:#fff;border:none;box-shadow:0 1px 3px rgba(0,0,0,0.1);':'background:transparent;color:#64748B;border:none;'}">
                📅 Month
              </button>
              <button type="button" class="btn-sm" onclick="window.setTaskDateMode('range', '${viewMode}')"
                style="min-height:26px;padding:2px 8px;font-size:11px;font-weight:700;border-radius:6px;${dateMode==='range'?'background:#3A071E;color:#fff;border:none;box-shadow:0 1px 3px rgba(0,0,0,0.1);':'background:transparent;color:#64748B;border:none;'}">
                📆 Range
              </button>
            </div>

            ${dateMode === 'month' ? `
              <!-- Month Dropdown -->
              <select onchange="window.setTaskMonth(this.value, '${viewMode}')" style="padding:5px 9px;border-radius:8px;border:1px solid var(--border);font-size:12px;font-weight:700;background:#fff;">
                ${allMonths.map(m => `<option value="${m}" ${m===selectedMonth?'selected':''}>${m}</option>`).join('')}
              </select>
            ` : `
              <!-- Quick Range Preset Dropdown -->
              <select onchange="window.setTaskDatePreset(this.value, '${viewMode}')" style="padding:5px 8px;border-radius:8px;border:1.5px solid #3A071E;font-size:11.5px;font-weight:700;background:#FFFBEB;color:#5E1438;">
                <option value="custom" ${window._taskPreset==='custom'?'selected':''}>📆 Custom Range</option>
                <option value="oct22" ${window._taskPreset==='oct22'?'selected':''}>⭐ 22 Oct ➔ Today</option>
                <option value="last30" ${window._taskPreset==='last30'?'selected':''}>⏳ Last 30 Days</option>
                <option value="thisMonth" ${window._taskPreset==='thisMonth'?'selected':''}>🗓️ This Month</option>
                <option value="lastMonth" ${window._taskPreset==='lastMonth'?'selected':''}>🗓️ Last Month</option>
              </select>

              <!-- From / To Date Pickers -->
              <div style="display:inline-flex;align-items:center;gap:3px;background:#fff;border:1.5px solid var(--border);border-radius:8px;padding:2px 6px;">
                <span style="font-size:11px;font-weight:700;color:var(--muted);">From:</span>
                <input type="date" id="taskRangeFrom" value="${dateFrom || '2026-10-22'}" onchange="window.setTaskDateRange(this.value, document.getElementById('taskRangeTo').value, '${viewMode}')"
                  style="border:none;outline:none;font-size:12px;font-weight:700;color:#0F172A;padding:0;background:transparent;" />
                <span style="font-size:11px;font-weight:700;color:var(--muted);margin-left:3px;">To:</span>
                <input type="date" id="taskRangeTo" value="${dateTo || todayStr}" onchange="window.setTaskDateRange(document.getElementById('taskRangeFrom').value, this.value, '${viewMode}')"
                  style="border:none;outline:none;font-size:12px;font-weight:700;color:#0F172A;padding:0;background:transparent;" />
              </div>
            `}
          </div>
        </div>
      </div>

      <!-- MAIN CONTENT VIEW -->
      <div class="card" style="padding:12px;border-radius:14px;">
        ${viewMode === 'byDate'
          ? byDateHTML
          : viewMode === 'byEmployee'
            ? `<div class="table-wrap"><table>${byEmpHTML}</table></div>`
            : `
              <div class="table-wrap tasks-desktop-table">
                <table>${tableHTML}</table>
              </div>
              ${cardsHTML}
            `
        }
      </div>
    `, 'tasks');
  } catch (err) {
    console.error('Error rendering staff tasks:', err);
    renderShell(`
      <div class="card" style="padding:32px;text-align:center;">
        <div style="font-size:36px;margin-bottom:12px;">⚠️</div>
        <h3 style="margin:0 0 8px 0;color:var(--dark);">Unable to load staff tasks</h3>
        <p style="color:var(--muted);font-size:13px;max-width:480px;margin:0 auto 16px auto;">${(err && err.message) || 'An unexpected error occurred while loading tasks.'}</p>
        <button class="btn-sm" style="background:var(--primary);color:#fff;" onclick="renderEmployeeTasks()">🔄 Retry</button>
      </div>
    `, 'tasks');
  }
}
window.renderEmployeeTasks = renderEmployeeTasks;

window.clearTaskFilters = function(keepViewMode) {
  window._taskStatusFilter = 'ALL';
  window._taskStaffFilter = 'ALL';
  window._taskPropFilter = 'ALL';
  window._taskDateMode = 'month';
  window._taskDateFrom = '';
  window._taskDateTo = '';
  window._taskPreset = 'thisMonth';
  const targetMode = keepViewMode || window._taskViewMode || 'list';
  if (typeof renderEmployeeTasks === 'function') {
    renderEmployeeTasks(targetMode);
  }
};

window.setTaskDateMode = function(mode, viewMode) {
  window._taskDateMode = mode;
  if (mode === 'range') {
    if (!window._taskDateFrom) {
      const now = new Date();
      window._taskDateFrom = `${now.getFullYear()}-10-22`;
      window._taskDateTo = now.toISOString().slice(0, 10);
      window._taskPreset = 'oct22';
    }
  }
  renderEmployeeTasks(viewMode || window._taskViewMode || 'list');
};

window.setTaskMonth = function(m, viewMode) {
  window._taskDateMode = 'month';
  window._taskMonth = m;
  renderEmployeeTasks(viewMode || window._taskViewMode || 'list');
};

window.setTaskDateRange = function(from, to, viewMode) {
  window._taskDateMode = 'range';
  window._taskDateFrom = from;
  window._taskDateTo = to;
  window._taskPreset = 'custom';
  renderEmployeeTasks(viewMode || window._taskViewMode || 'list');
};

window.setTaskDatePreset = function(preset, viewMode) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  window._taskPreset = preset;

  if (preset === 'oct22') {
    window._taskDateMode = 'range';
    window._taskDateFrom = `${now.getFullYear()}-10-22`;
    window._taskDateTo = today;
  } else if (preset === 'last30') {
    window._taskDateMode = 'range';
    const d30 = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);
    window._taskDateFrom = d30;
    window._taskDateTo = today;
  } else if (preset === 'thisMonth') {
    window._taskDateMode = 'month';
    window._taskMonth = today.slice(0, 7);
  } else if (preset === 'lastMonth') {
    window._taskDateMode = 'month';
    const lastM = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 7);
    window._taskMonth = lastM;
  } else if (preset === 'custom') {
    window._taskDateMode = 'range';
  }
  renderEmployeeTasks(viewMode || window._taskViewMode || 'list');
};

window.shareStaffCleaningSummaryWhatsApp = function(empId, empName, periodLabel) {
  const tasks = window._allStaffTasks || [];
  const rooms = window._staffRooms || [];
  const roomMap = {};
  rooms.forEach(r => { roomMap[r.room_id] = r.nickname || r.unit_no || r.property_name || r.room_id; });

  let filtered = tasks.filter(t => t.emp_id === empId);
  if (window._taskDateMode === 'range' && (window._taskDateFrom || window._taskDateTo)) {
    filtered = filtered.filter(t => {
      const d = (t.assigned_date || '').slice(0, 10);
      if (!d) return false;
      if (window._taskDateFrom && d < window._taskDateFrom) return false;
      if (window._taskDateTo && d > window._taskDateTo) return false;
      return true;
    });
  } else {
    const selectedM = window._taskMonth || new Date().toISOString().slice(0, 7);
    filtered = filtered.filter(t => (t.assigned_date || '').startsWith(selectedM));
  }

  const completed = filtered.filter(t => t.status === 'Completed');
  const propCounts = {};
  completed.forEach(t => {
    const p = roomMap[t.room_id] || 'General Flat';
    propCounts[p] = (propCounts[p] || 0) + 1;
  });

  let msg = `*THE UNIQUE HAVEN HOMES*\n` +
            `🧹 *STAFF CLEANING & TASK REPORT*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `👤 *Employee:* ${empName}\n` +
            `🗓️ *Period:* ${periodLabel}\n` +
            `✅ *Total Flats Completed:* ${completed.length} flats\n` +
            `⏳ *Pending Tasks:* ${filtered.filter(t => t.status === 'Pending').length}\n` +
            `🔄 *In Progress:* ${filtered.filter(t => t.status === 'In Progress').length}\n` +
            `📋 *Total Tasks in Scope:* ${filtered.length}\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `*Flats Cleaned Breakdown:*\n`;

  const entries = Object.entries(propCounts);
  if (entries.length) {
    entries.forEach(([prop, cnt]) => {
      msg += `• ${prop}: *${cnt} flats cleaned*\n`;
    });
  } else {
    msg += `• No completed flats in this date range.\n`;
  }
  msg += `━━━━━━━━━━━━━━━━━━━━\n` +
         `Generated from TUHH CRM on ${new Date().toLocaleDateString('en-IN')}`;

  const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
};

window.shareStaffCleaningSummaryWhatsAppByName = function(empName, periodLabel) {
  const emps = window._staffEmps || [];
  const emp = emps.find(e => (e.name || '').trim().toLowerCase() === (empName || '').trim().toLowerCase());
  window.shareStaffCleaningSummaryWhatsApp(emp ? emp.emp_id : empName, empName, periodLabel);
};

// ═══════════════════════════════════════════════════════════
// ⚡ QUICK TASK ACTIONS (1-CLICK STATUS UPDATE & WHATSAPP)
// ═══════════════════════════════════════════════════════════

window.quickUpdateTaskStatus = async function(id, newStatus) {
  try {
    const { error } = await sb.from('employee_tasks').update({
      status: newStatus
    }).eq('id', id);

    if (error) {
      alert('Error updating task: ' + error.message);
      return;
    }

    // Refresh UI
    if (typeof renderEmployeeTasks === 'function') {
      renderEmployeeTasks();
    }
  } catch(e) {
    console.error('Task update error:', e);
  }
};

window.shareTaskWhatsApp = function(taskId) {
  const tasks = window._allStaffTasks || [];
  const t = tasks.find(x => x.id === taskId);
  if (!t) { alert('Task not found'); return; }
  if (String(t.notes||'').startsWith('[OWNER_PRIVATE]')) { alert('🔒 Private task share nahi hoga'); return; }

  const emps = window._staffEmps || [];
  const rooms = window._staffRooms || [];
  const emp = emps.find(e => e.emp_id === t.emp_id) || {};
  const room = rooms.find(r => r.room_id === t.room_id) || {};

  const empName = emp.name || t.emp_id;
  const propName = room.nickname || room.unit_no || room.property_name || 'General/All Properties';
  const cleanPhone = (emp.phone || '').replace(/[^0-9]/g, '');

  const msg =
`🔔 *Task Assigned — The Unique Haven Homes*
━━━━━━━━━━━━━━━━━━
👤 *Staff Member:* ${empName}
🏨 *Property:* ${propName}
📌 *Task Type:* ${t.task_type || 'General'}
🚨 *Priority:* ${t.priority || 'Normal'}
📅 *Date:* ${t.assigned_date || new Date().toISOString().slice(0,10)}
⚡ *Status:* ${t.status || 'Pending'}

📝 *Task Details:*
${t.task_description || '-'}

Kripya task complete karke CRM me update karein ya reply karein.
━━━━━━━━━━━━━━━━━━`;

  if (cleanPhone && cleanPhone.length >= 10) {
    const fullPhone = cleanPhone.startsWith('91') && cleanPhone.length === 12 ? cleanPhone : '91' + cleanPhone.slice(-10);
    window.open(`https://api.whatsapp.com/send?phone=${fullPhone}&text=${encodeURIComponent(msg)}`, '_blank');
  } else {
    // If no phone stored, open generic WhatsApp share
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  }
};

window.toggleTaskDate = function(dateKey) {
  const el = document.getElementById('date-' + dateKey);
  const arrow = document.getElementById('arrow-' + dateKey);
  if (el) {
    const hidden = el.style.display === 'none';
    el.style.display = hidden ? 'block' : 'none';
    if (arrow) arrow.textContent = hidden ? '▼' : '▶';
  }
};

async function renderAddTask() {
  const [{ data: emps }, { data: rooms }] = await Promise.all([
    sb.from('employees').select('emp_id,name').eq('status', 'Active').order('name'),
    sb.from('rooms').select('room_id,nickname').order('room_id')
  ]);

  renderShell(`
    <div class="card"><h1>➕ Add Task</h1><button class="secondary btn-sm" onclick="renderEmployeeTasks()">← Back</button></div>
    <div class="card">
      <div class="form-grid">
        <div class="form-group"><label>Employee *</label>
          <select id="tEmp"><option value="">Select</option>
            ${(emps || []).map(e => `<option value="${e.emp_id}">${e.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Property</label>
          <select id="tRoom"><option value="">General</option>
            ${(rooms || []).map(r => `<option value="${r.room_id}">${propLabel(r)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Task Type</label>
          <select id="tType">
            <option value="Cleaning">Cleaning</option>
            <option value="Dusting">Dusting</option>
            <option value="Laundry">Laundry</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Guest Check-in">Guest Check-in</option>
            <option value="Guest Check-out">Guest Check-out</option>
            <option value="Inventory">Inventory</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div class="form-group"><label>Priority</label>
          <select id="tPriority">
            <option value="Normal">Normal</option>
            <option value="High">High</option>
            <option value="Urgent">Urgent</option>
          </select>
        </div>
      </div>
      <div class="form-group"><label>Task Description *</label><textarea id="tDesc" placeholder="Details..."></textarea></div>
      <div class="form-grid">
        <div class="form-group"><label>Date</label><input id="tDate" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
        <div class="form-group"><label>Status</label>
          <select id="tSt"><option>Pending</option><option>In Progress</option><option>Completed</option></select>
        </div>
      </div>
      <label style="display:flex;gap:8px;align-items:center;margin:10px 0;font-weight:700;"><input type="checkbox" id="tPrivate" ${['owner','admin','developer'].includes(SESSION.role) ? 'checked' : ''} /> 🔒 Private — sirf mujhe dikhe, staff ko notification/list me nahi (share karna ho to uncheck karo)</label>
      <button onclick="saveTask()" style="width:100%;">💾 Save Task</button>
      <div id="tErr"></div>
    </div>
  `, 'tasks');
}

async function saveTask() {
  const _btn = document.querySelector('button[onclick="saveTask()"]');
  if (_btn) { if (_btn.disabled) return; _btn.disabled = true; _btn.textContent = '⏳ Saving...'; }
  const eid = document.getElementById('tEmp').value;
  const desc = document.getElementById('tDesc').value.trim();
  if (!eid || !desc) { document.getElementById('tErr').innerHTML = '<div class="error">Employee & task required</div>'; return; }
  const taskRoom = document.getElementById('tRoom').value || null;
  const taskType = document.getElementById('tType').value;
  const isPrivateTask = !!document.getElementById('tPrivate')?.checked;
  await sb.from('employee_tasks').insert({
    notes: isPrivateTask ? '[OWNER_PRIVATE]' : null,
    created_by: window.SESSION?.userId || null,
    emp_id: eid,
    room_id: taskRoom,
    task_type: taskType,
    task_description: desc,
    assigned_date: document.getElementById('tDate').value || null,
    status: document.getElementById('tSt').value,
    priority: document.getElementById('tPriority')?.value || 'Normal',
  });
  if (!isPrivateTask) try { // 🔒 private task ka notification kabhi nahi
    window.notifications?.sendEventPush?.({
      title: `🧰 New Task Assigned${taskRoom ? ': ' + taskRoom : ''}`,
      body: `${taskType ? taskType + ' • ' : ''}${desc}`,
      category: 'task',
      roomId: taskRoom,
      targetEmpIds: [eid],
      page: 'tasks',
      entityType: 'task',
      tag: `task-${eid}-${Date.now()}`
    });
  } catch (e) {}
  renderEmployeeTasks();
}

async function editTask(id) {
  window.editTask = editTask;
  const { data: t } = await sb.from('employee_tasks').select('*, employees(name)').eq('id', id).single();
  if (!t) return;
  const { data: rooms } = await sb.from('rooms').select('room_id,nickname').order('room_id');

  renderShell(`
    <div class="card"><h1>✏️ Edit Task</h1><button class="secondary btn-sm" onclick="renderEmployeeTasks()">← Back</button></div>
    <div class="card">
      <div class="sub">${t.employees?.name || t.emp_id}</div>
      <div class="form-group"><label>Property</label>
        <select id="tRoom">
          <option value="">General</option>
          ${(rooms || []).map(r => `<option value="${r.room_id}" ${r.room_id === t.room_id ? 'selected' : ''}>${propLabel(r)}</option>`).join('')}
        </select>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Type</label>
          <select id="tType">
            ${['Cleaning','Dusting','Laundry','Maintenance','Guest Check-in','Guest Check-out','Inventory','Other']
              .map(tp => `<option ${tp === t.task_type ? 'selected' : ''}>${tp}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Priority</label>
          <select id="tPriority">
            ${['Normal','High','Urgent'].map(p => `<option ${p === (t.priority || 'Normal') ? 'selected' : ''}>${p}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group"><label>Task</label><textarea id="tDesc">${t.task_description || ''}</textarea></div>
      <div class="form-grid">
        <div class="form-group"><label>Date</label><input id="tDate" type="date" value="${t.assigned_date || ''}" /></div>
        <div class="form-group"><label>Status</label>
          <select id="tSt">
            <option ${t.status === 'Pending' ? 'selected' : ''}>Pending</option>
            <option ${t.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
            <option ${t.status === 'Completed' ? 'selected' : ''}>Completed</option>
          </select>
        </div>
      </div>
      <button onclick="updTask(${id})" style="width:100%;">💾 Update</button>
    </div>
  `, 'tasks');
}

async function updTask(id) {
  await sb.from('employee_tasks').update({
    room_id: document.getElementById('tRoom').value || null,
    task_type: document.getElementById('tType').value,
    task_description: document.getElementById('tDesc').value.trim(),
    assigned_date: document.getElementById('tDate').value || null,
    status: document.getElementById('tSt').value,
    priority: document.getElementById('tPriority')?.value || 'Normal',
  }).eq('id', id);
  renderEmployeeTasks();
}

async function delTask(id) {
  if (confirm('Delete task?')) {
    await sb.from('employee_tasks').delete().eq('id', id);
    renderEmployeeTasks();
  }
}

// ============ ATTENDANCE ============
async function renderAttendance(selectedDate) {
  const _renderAttendanceTabs = (active) => `
    <div class="card" style="padding:8px;margin-bottom:12px;">
      <div style="display:flex;gap:8px;">
        <button onclick="renderAttendance()" class="${active==='mark'?'':'secondary'}" style="flex:1;">📋 Mark Today</button>
        <button onclick="renderAttendanceSummary()" class="${active==='report'?'':'secondary'}" style="flex:1;">📊 Reports</button>
      </div>
    </div>`;
  window._attTabsHtml = _renderAttendanceTabs('mark');

  renderShell(`${window._attTabsHtml || ""}
    <div class="loading">Loading...</div>`, 'attendance');
  const today = new Date().toISOString().slice(0, 10);
  const attDate = selectedDate || today;

  const [{ data: emps }, { data: att }] = await Promise.all([
    sb.from('employees').select('emp_id,name,role').eq('status', 'Active').order('name'),
    sb.from('attendance_log').select('*').eq('att_date', attDate)
  ]);
  const am = {};
  (att || []).forEach(a => { am[a.emp_id] = a.status; });
  const isO = ['owner','admin','moderator','developer'].includes(SESSION.role);

  const dateLabel = new Date(attDate).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
  const isToday = attDate === today;

  renderShell(`${window._attTabsHtml || ""}
    <div class="card">
      <h1>📋 Attendance</h1>
      <div class="sub">${dateLabel} ${isToday ? '(Today)' : '(Back-dated)'}</div>

      <div class="form-grid" style="margin-top:12px;">
        <div class="form-group">
          <label>Select Date (Back-dated allowed)</label>
          <input type="date" id="attDatePicker" value="${attDate}" max="${today}"
            onchange="renderAttendance(this.value)" />
        </div>
        <div class="form-group" style="justify-content:flex-end;">
          ${!isToday ? `<button class="btn-sm" onclick="renderAttendance('${today}')">📅 Back to Today</button>` : ''}
        </div>
      </div>

      <div class="sub">${(emps || []).length} active employees</div>
    </div>

    <div class="card" style="padding:14px;border-radius:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div style="flex:1;min-width:220px;">
          <div style="font-weight:800;font-size:14px;color:#0F172A;">📍 Meri Check-In Location</div>
          <div style="font-size:12px;color:#64748B;line-height:1.5;">Attendance ke saath apni location share karo — Admin/Owner ko map par dikhegi. App band hone par background tracking nahi hoti.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-sm" onclick="if(window.shareMyCurrentLocation) shareMyCurrentLocation({silent:false, label:'Attendance Check-In'}).then(r=>{if(r && window.showToast) showToast('📍 Check-in location Admin ko bhej di','success');});" style="background:#4A1228;color:#fff;border:none;border-radius:9px;padding:9px 14px;font-weight:800;cursor:pointer;">📍 Allow Location</button>
          ${(window.canViewTeamLocations && window.canViewTeamLocations()) ? `<button class="btn-sm" onclick="if(window.openLiveLocationsMapModal) openLiveLocationsMapModal();" style="background:#FFFBEB;color:#4A1228;border:1px solid #FDE68A;border-radius:9px;padding:9px 14px;font-weight:800;cursor:pointer;">🗺️ Team Location Dekho</button>` : ''}
        </div>
      </div>
    </div>

    <div class="card" style="padding:14px;border-radius:12px;">
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${(emps || []).map(e => {
          const st = am[e.emp_id] || 'Not Marked';
          const isPresent = st === 'Present';
          const isAbsent = st === 'Absent';
          const isHalf = st === 'Half Day';
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 12px;border:1px solid #E2E8F0;border-radius:10px;background:#fff;transition:all 0.15s;">
              <div style="flex:1;min-width:130px;">
                <div style="font-weight:800;font-size:14px;color:#0F172A;">${escapeHtml(e.name)}</div>
                <div style="font-size:11.5px;color:#64748B;display:flex;align-items:center;gap:6px;margin-top:2px;">
                  <span>${escapeHtml(e.role || 'Staff')}</span>
                  <span class="badge ${isPresent ? 'green' : isAbsent ? 'red' : isHalf ? 'yellow' : 'yellow'}" style="font-size:10px;padding:1px 6px;">
                    ${st}
                  </span>
                </div>
              </div>
              ${isO ? `
                <div style="display:flex;gap:4px;align-items:center;">
                  <button class="btn-sm" onclick="markAtt('${e.emp_id}','Present','${attDate}')" style="padding:6px 12px;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;border:1.5px solid ${isPresent ? '#10B981' : '#CBD5E1'};background:${isPresent ? '#10B981' : '#F8FAFC'};color:${isPresent ? '#fff' : '#065F46'};box-shadow:${isPresent ? '0 2px 6px rgba(16,185,129,0.3)' : 'none'};">
                    ✅ P
                  </button>
                  <button class="btn-sm" onclick="markAtt('${e.emp_id}','Absent','${attDate}')" style="padding:6px 12px;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;border:1.5px solid ${isAbsent ? '#DC2626' : '#CBD5E1'};background:${isAbsent ? '#DC2626' : '#F8FAFC'};color:${isAbsent ? '#fff' : '#991B1B'};box-shadow:${isAbsent ? '0 2px 6px rgba(220,38,38,0.3)' : 'none'};">
                    ❌ A
                  </button>
                  <button class="btn-sm" onclick="markAtt('${e.emp_id}','Half Day','${attDate}')" style="padding:6px 12px;border-radius:6px;font-weight:700;font-size:12px;cursor:pointer;border:1.5px solid ${isHalf ? '#D97706' : '#CBD5E1'};background:${isHalf ? '#D97706' : '#F8FAFC'};color:${isHalf ? '#fff' : '#92400E'};box-shadow:${isHalf ? '0 2px 6px rgba(217,119,6,0.3)' : 'none'};">
                    ½
                  </button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `, 'attendance');
}

async function markAtt(eid, st, dateStr) {
  const attDate = dateStr || new Date().toISOString().slice(0, 10);
  const { data: ex } = await sb.from('attendance_log').select('id').eq('emp_id', eid).eq('att_date', attDate).single();
  if (ex) await sb.from('attendance_log').update({ status: st }).eq('id', ex.id);
  else await sb.from('attendance_log').insert({ emp_id: eid, att_date: attDate, status: st });
  try {
    window.notifications?.sendEventPush?.({
      title: `🪪 Staff Attendance: ${st}`,
      body: `${eid} marked ${st} (${attDate})`,
      category: 'hr',
      targetEmpIds: [eid],
      page: 'employees',
      entityType: 'hr',
      tag: `att-${eid}-${attDate}-${st}`
    });
  } catch (e) {}
  renderAttendance(attDate);
}

// ============ ATTENDANCE SUMMARY ============
async function renderAttendanceSummary() {
  const _renderTabsRep = () => `
    <div class="card" style="padding:8px;margin-bottom:12px;">
      <div style="display:flex;gap:8px;">
        <button onclick="renderAttendance()" class="secondary" style="flex:1;">📋 Mark Today</button>
        <button style="flex:1;">📊 Reports</button>
      </div>
    </div>`;
  window._attTabsHtmlRep = _renderTabsRep();

  renderShell(`${window._attTabsHtmlRep || ""}
    <div class="loading">Loading...</div>`, 'att-summary');
  const cm = new Date().toISOString().slice(0, 7);
  const daysInMonth = new Date(parseInt(cm.split('-')[0]), parseInt(cm.split('-')[1]), 0).getDate();

  const [{ data: emps }, { data: logs }] = await Promise.all([
    sb.from('employees').select('emp_id,name,role,monthly_salary').eq('status', 'Active').order('name'),
    sb.from('attendance_log').select('emp_id,status,att_date').gte('att_date', `${cm}-01`).lte('att_date', `${cm}-31`)
  ]);

  const sum = (emps || []).map(e => {
    const el = (logs || []).filter(l => l.emp_id === e.emp_id);
    const pr = el.filter(l => l.status === 'Present').length;
    const ab = el.filter(l => l.status === 'Absent').length;
    const hd = el.filter(l => l.status === 'Half Day').length;
    const totalMarked = pr + ab + hd;
    const effectiveDays = pr + (hd * 0.5);
    const pct = totalMarked > 0 ? ((effectiveDays / totalMarked) * 100).toFixed(1) : '0.0';
    const perDay = e.monthly_salary > 0 ? Math.round(e.monthly_salary / 30) : 0; // divisor 30, pay report jaisa hi
    const earnedSalary = Math.round(effectiveDays * perDay);
    const deduction = (e.monthly_salary || 0) - earnedSalary;
    return { ...e, pr, ab, hd, totalMarked, effectiveDays, pct, perDay, earnedSalary, deduction };
  });

  renderShell(`${window._attTabsHtmlRep || ""}
    <div class="card">
      <h1>📊 Attendance Report — ${cm}</h1>
      <div class="sub">Days in month: ${daysInMonth}</div>
      <button class="secondary btn-sm" onclick="renderAttendance()">📋 Mark Today</button>
    </div>
    <div class="card"><div class="table-wrap"><table>
      <thead><tr>
        <th>Employee</th><th>Role</th><th>Present</th><th>Half</th><th>Absent</th>
        <th>Effective</th><th>%</th><th>Per Day ₹</th><th>Earned ₹</th><th>Deduction ₹</th>
      </tr></thead>
      <tbody>${sum.map(s => `<tr>
        <td><strong>${s.name}</strong></td>
        <td style="font-size:11px;">${s.role || '-'}</td>
        <td><span class="badge green">${s.pr}</span></td>
        <td><span class="badge yellow">${s.hd}</span></td>
        <td><span class="badge ${s.ab > 0 ? 'red' : 'green'}">${s.ab}</span></td>
        <td><strong>${s.effectiveDays}</strong></td>
        <td><strong class="${parseFloat(s.pct) < 75 ? 'metric-value warn' : ''}">${s.pct}%</strong></td>
        <td style="color:var(--red);">₹${s.perDay.toLocaleString('en-IN')}</td>
        <td style="color:var(--green);">₹${s.earnedSalary.toLocaleString('en-IN')}</td>
        <td style="color:${s.deduction > 0 ? 'var(--red)' : 'var(--green)'};">₹${s.deduction.toLocaleString('en-IN')}</td>
      </tr>`).join('')}</tbody>
    </table></div></div>
  `, 'att-summary');
}

// ============ SALARY TRACKER ============
async function renderSalaryTracker() {
  renderShell(`<div class="loading">Loading...</div>`, 'salary');
  const [{ data: sals }, { data: advs }, { data: genExps }] = await Promise.all([
    sb.from('salary_tracker').select('*, employees(name)').order('month', { ascending: false }),
    sb.from('advance_tracker').select('emp_id, advance_amount, repaid_amount'),
    sb.from('daily_expenses').select('emp_id, amount')
  ]);
  const isO = ['owner','admin','moderator','developer'].includes(SESSION.role);

  const advMap = {};
  (advs || []).forEach(a => {
    advMap[a.emp_id] = (advMap[a.emp_id] || 0) + ((a.advance_amount || 0) - (a.repaid_amount || 0));
  });

  const genMap = {};
  (genExps || []).forEach(e => {
    genMap[e.emp_id] = (genMap[e.emp_id] || 0) + (e.amount || 0);
  });

  renderShell(`
    <div class="card">
      <h1>💰 Payroll</h1>
      <div class="sub">${(sals || []).length} records</div>
      ${isO ? `<button onclick="renderAddSal()">➕ Add Record</button>` : ''}
    </div>
    <div class="card"><div class="table-wrap"><table>
      <thead><tr>
        <th>Employee</th><th>Month</th><th>Due ₹</th><th>Paid ₹</th><th>Balance ₹</th>
        <th>Advance ₹</th><th>Staff Exp ₹</th>
        ${isO ? '<th>Actions</th>' : ''}
      </tr></thead>
      <tbody>${(sals || []).map(s => {
        const bal = (s.salary_due || 0) - (s.salary_paid || 0);
        return `<tr>
          <td><strong style="color:var(--primary);cursor:pointer;text-decoration:underline;" onclick="showEmpDetailModal('${s.emp_id}')">${s.employees?.name || s.emp_id}</strong></td>
          <td>${s.month || '-'}</td>
          <td style="color:var(--red);">₹${(s.salary_due || 0).toLocaleString('en-IN')}</td>
          <td style="color:var(--green);">₹${(s.salary_paid || 0).toLocaleString('en-IN')}</td>
          <td style="color:${bal > 0 ? 'var(--red)' : 'var(--green)'};">₹${bal.toLocaleString('en-IN')}</td>
          <td style="color:var(--red);">₹${(advMap[s.emp_id] || 0).toLocaleString('en-IN')}</td>
          <td style="color:var(--blue);">₹${(genMap[s.emp_id] || 0).toLocaleString('en-IN')}</td>
          ${isO ? `<td class="table-actions">
            <button class="btn-sm" onclick="editSal(${s.id})">✏️</button>
            ${window.canDelete && window.canDelete() ? `<button class="btn-sm danger" onclick="delSal(${s.id})">🗑️</button>` : ''}
          </td>` : ''}
        </tr>`;
      }).join('')}</tbody>
    </table></div></div>
  `, 'salary');
}

async function renderAddSal() {
  const { data: emps } = await sb.from('employees').select('emp_id,name,monthly_salary').eq('status', 'Active').order('name');
  window._salCache = emps || [];

  renderShell(`
    <div class="card"><h1>➕ Salary Record</h1><button class="secondary btn-sm" onclick="renderSalaryTracker()">← Back</button></div>
    <div class="card">
      <div class="form-group"><label>Employee *</label>
        <select id="sEmp" onchange="onSalEmpChg()"><option value="">Select</option>
          ${(emps || []).map(e => `<option value="${e.emp_id}">${e.name}</option>`).join('')}
        </select>
      </div>
      <div id="sInfo" class="sub"></div>
      <div class="form-grid">
        <div class="form-group"><label>Month</label><input id="sMo" type="month" value="${new Date().toISOString().slice(0, 7)}" /></div>
        <div class="form-group"><label>Due ₹</label><input id="sDue" type="number" /></div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Paid ₹</label><input id="sPaid" type="number" /></div>
        <div class="form-group"><label>Date</label><input id="sDate" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
      </div>
      <div class="form-group"><label>Payment Mode</label>
        <select id="sMode">
          <option value="">--</option>
          <option>Cash</option><option>UPI</option><option>Bank</option>
        </select>
      </div>
      <button onclick="saveSal()" style="width:100%;">💾 Save</button>
      <div id="salErr"></div>
    </div>
  `, 'salary');
}

function onSalEmpChg() {
  const e = (window._salCache || []).find(x => x.emp_id === document.getElementById('sEmp').value);
  if (e) {
    document.getElementById('sInfo').innerHTML = `💡 Monthly Salary: ₹${(e.monthly_salary || 0).toLocaleString('en-IN')}`;
    document.getElementById('sDue').value = e.monthly_salary || 0;
  }
}

async function saveSal() {
  const _btn = document.querySelector('button[onclick="saveSal()"]');
  if (_btn) { if (_btn.disabled) return; _btn.disabled = true; _btn.textContent = '⏳ Saving...'; }
  const eid = document.getElementById('sEmp').value;
  const mo = document.getElementById('sMo').value;
  if (!eid || !mo) { document.getElementById('salErr').innerHTML = '<div class="error">Employee & month required</div>'; return; }
  await sb.from('salary_tracker').insert({
    emp_id: eid,
    month: mo,
    salary_due: parseFloat(document.getElementById('sDue').value) || 0,
    salary_paid: parseFloat(document.getElementById('sPaid').value) || 0,
    payment_date: document.getElementById('sDate').value || null,
    payment_mode: document.getElementById('sMode').value || null,
  });
  renderSalaryTracker();
}

async function editSal(id) {
  const { data: s } = await sb.from('salary_tracker').select('*, employees(name)').eq('id', id).single();
  if (!s) return;

  renderShell(`
    <div class="card"><h1>✏️ Edit Salary</h1><button class="secondary btn-sm" onclick="renderSalaryTracker()">← Back</button></div>
    <div class="card">
      <div class="sub">${s.employees?.name || s.emp_id}</div>
      <div class="form-grid">
        <div class="form-group"><label>Month</label><input id="sMo" type="month" value="${s.month || ''}" /></div>
        <div class="form-group"><label>Due ₹</label><input id="sDue" type="number" value="${s.salary_due || 0}" /></div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Paid ₹</label><input id="sPaid" type="number" value="${s.salary_paid || 0}" /></div>
        <div class="form-group"><label>Date</label><input id="sDate" type="date" value="${s.payment_date || ''}" /></div>
      </div>
      <div class="form-group"><label>Payment Mode</label>
        <select id="sMode">
          <option value="" ${!s.payment_mode ? 'selected' : ''}>--</option>
          <option ${s.payment_mode === 'Cash' ? 'selected' : ''}>Cash</option>
          <option ${s.payment_mode === 'UPI' ? 'selected' : ''}>UPI</option>
          <option ${s.payment_mode === 'Bank' ? 'selected' : ''}>Bank</option>
        </select>
      </div>
      <button onclick="updSal(${id})" style="width:100%;">💾 Update</button>
    </div>
  `, 'salary');
}

async function updSal(id) {
  await sb.from('salary_tracker').update({
    month: document.getElementById('sMo').value,
    salary_due: parseFloat(document.getElementById('sDue').value) || 0,
    salary_paid: parseFloat(document.getElementById('sPaid').value) || 0,
    payment_date: document.getElementById('sDate').value || null,
    payment_mode: document.getElementById('sMode').value?.trim() || null,
  }).eq('id', id);
  renderSalaryTracker();
}

async function delSal(id) {
  if (confirm('Delete?')) { await sb.from('salary_tracker').delete().eq('id', id); renderSalaryTracker(); }
}

// ============ ADVANCE TRACKER ============
window._advTrackerFilter = window._advTrackerFilter || { empId: 'all', fromDate: '', toDate: '', showInactive: false };

async function renderAdvanceTracker() {
  renderShell(`<div class="loading">Loading advances...</div>`, 'advance');
  const [{ data: advs }, { data: emps }] = await Promise.all([
    sb.from('advance_tracker').select('*, employees(emp_id, name, role, phone, status, is_active)').order('date_given', { ascending: false }),
    sb.from('employees').select('emp_id, name, role, phone, status, is_active').order('name')
  ]);
  const isO = ['owner','admin','moderator','developer'].includes(SESSION.role);

  const filter = window._advTrackerFilter;
  const currMonth = new Date().toISOString().slice(0, 7);

  // Active vs Inactive separation
  const activeEmps = (emps || []).filter(isEmployeeActive);
  const inactiveEmps = (emps || []).filter(e => !isEmployeeActive(e));

  // If currently selected employee was disabled and showInactive is false, reset to all
  if (filter.empId !== 'all' && !filter.showInactive && !activeEmps.some(e => e.emp_id === filter.empId)) {
    filter.empId = 'all';
  }

  // Filter advances
  const filtered = (advs || []).filter(a => {
    if (filter.empId && filter.empId !== 'all') {
      if (a.emp_id !== filter.empId) return false;
    } else if (!filter.showInactive) {
      // By default, exclude disabled/inactive employees
      const empObj = a.employees || (emps || []).find(e => e.emp_id === a.emp_id);
      if (empObj && !isEmployeeActive(empObj)) return false;
    }
    const d = a.date_given || (a.created_at || '').slice(0, 10);
    if (filter.fromDate && d < filter.fromDate) return false;
    if (filter.toDate && d > filter.toDate) return false;
    return true;
  });

  // Save in memory for universal export functions
  window._currentFilteredAdvs = filtered;
  window._currentAdvEmps = emps || [];
  window._currentAdvActiveEmps = activeEmps;
  window._currentAdvAllAdvs = advs || [];

  // 1. Total All Time (for selected employee or all)
  const empAllAdvs = (advs || []).filter(a => {
    if (filter.empId !== 'all') return a.emp_id === filter.empId;
    if (!filter.showInactive) {
      const empObj = a.employees || (emps || []).find(e => e.emp_id === a.emp_id);
      if (empObj && !isEmployeeActive(empObj)) return false;
    }
    return true;
  });
  const totalAllTimeGiven = empAllAdvs.reduce((s, a) => s + Number(a.advance_amount || 0), 0);
  const totalAllTimeRepaid = empAllAdvs.reduce((s, a) => s + Number(a.repaid_amount || 0), 0);
  const totalAllTimeBalance = totalAllTimeGiven - totalAllTimeRepaid;

  // 2. Monthly Given (Current Month)
  const totalMonthlyGiven = empAllAdvs
    .filter(a => (a.date_given || (a.created_at || '')).slice(0, 7) === currMonth)
    .reduce((s, a) => s + Number(a.advance_amount || 0), 0);

  // 3. Between Range Given
  const totalBetweenGiven = filtered.reduce((s, a) => s + Number(a.advance_amount || 0), 0);
  const totalBetweenRepaid = filtered.reduce((s, a) => s + Number(a.repaid_amount || 0), 0);
  const totalBetweenBalance = totalBetweenGiven - totalBetweenRepaid;

  const isNonDeductible = a => {
    const r = (a.reason || '').toUpperCase();
    return r.includes('[PETROL]') || r.includes('[RAPIDO]') || r.includes('[ITEMS]') || r.includes('NON-DEDUCTIBLE');
  };
  const totalTravelPetrol = filtered.filter(isNonDeductible).reduce((s, a) => s + Number(a.advance_amount || 0), 0);
  const totalDeductibleAdv = filtered.filter(a => !isNonDeductible(a)).reduce((s, a) => s + Number(a.advance_amount || 0), 0);
  const totalDeductibleBal = filtered.filter(a => !isNonDeductible(a)).reduce((s, a) => s + (Number(a.advance_amount || 0) - Number(a.repaid_amount || 0)), 0);

  const selEmp = filter.empId !== 'all' ? (emps || []).find(e => e.emp_id === filter.empId) : null;
  const selEmpName = selEmp ? selEmp.name : (filter.empId !== 'all' ? filter.empId : (filter.showInactive ? 'All Employees' : 'All Active Staff'));

  renderShell(`
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <h1 style="margin:0;">💵 Staff Advances Tracker</h1>
          <div class="sub">${filtered.length} records shown (${activeEmps.length} active staff)</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button type="button" onclick="window.exportAdvancesCSV()" style="background:#059669;color:#fff;font-weight:700;display:inline-flex;align-items:center;gap:6px;border:none;padding:8px 14px;border-radius:7px;cursor:pointer;box-shadow:0 1px 3px rgba(5,150,105,0.25);" title="Download CSV / Excel spreadsheet of advances">
            📥 Export CSV / Excel
          </button>
          <button type="button" onclick="window.printAdvancesReport()" style="background:#0F172A;color:#fff;font-weight:700;display:inline-flex;align-items:center;gap:6px;border:none;padding:8px 14px;border-radius:7px;cursor:pointer;box-shadow:0 1px 3px rgba(15,23,42,0.25);" title="Print or Save PDF Advance Statement / Slip">
            📄 Print / PDF Report
          </button>
          <button type="button" onclick="window.shareAdvancesWhatsApp()" style="background:#16A34A;color:#fff;font-weight:700;display:inline-flex;align-items:center;gap:6px;border:none;padding:8px 14px;border-radius:7px;cursor:pointer;box-shadow:0 1px 3px rgba(22,163,74,0.25);" title="Share mobile advance statement on WhatsApp">
            💬 WhatsApp Slip
          </button>
          ${isO ? `<button onclick="renderAddAdv()" style="background:#0F766E;color:#fff;font-weight:700;border:none;padding:8px 14px;border-radius:7px;cursor:pointer;">➕ Give Advance</button>` : ''}
        </div>
      </div>
    </div>

    <!-- FILTER BAR -->
    <div class="card" style="background:#F8FAFC;border:1px solid #E2E8F0;padding:14px;">
      <div style="font-size:13px;font-weight:700;margin-bottom:8px;color:#334155;">🔍 Filter by Employee &amp; Date Range</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(160px, 1fr));gap:10px;align-items:end;">
        <div>
          <label style="font-size:11px;font-weight:700;color:#64748B;display:block;margin-bottom:3px;">👤 Employee (Active Staff)</label>
          <select id="advEmpFilter" onchange="updateAdvTrackerFilter()" style="width:100%;padding:7px;font-size:12px;border:1px solid #CBD5E1;border-radius:6px;background:#fff;">
            <option value="all" ${filter.empId==='all'?'selected':''}>${filter.showInactive ? 'All Staff (Active + Disabled)' : 'All Active Staff (' + activeEmps.length + ')'}</option>
            ${filter.showInactive ? `
              <optgroup label="Active Staff (${activeEmps.length})">
                ${activeEmps.map(e => `<option value="${e.emp_id}" ${filter.empId===e.emp_id?'selected':''}>${e.name}</option>`).join('')}
              </optgroup>
              <optgroup label="Disabled / Inactive Staff (${inactiveEmps.length})">
                ${inactiveEmps.map(e => `<option value="${e.emp_id}" ${filter.empId===e.emp_id?'selected':''}>${e.name} (Disabled)</option>`).join('')}
              </optgroup>
            ` : `
              ${activeEmps.map(e => `<option value="${e.emp_id}" ${filter.empId===e.emp_id?'selected':''}>${e.name}</option>`).join('')}
            `}
          </select>
        </div>
        <div>
          <label style="font-size:11px;font-weight:700;color:#64748B;display:block;margin-bottom:3px;">📅 Between: From Date</label>
          <input id="advFromDate" type="date" value="${filter.fromDate}" onchange="updateAdvTrackerFilter()" style="width:100%;padding:6px;font-size:12px;border:1px solid #CBD5E1;border-radius:6px;box-sizing:border-box;">
        </div>
        <div>
          <label style="font-size:11px;font-weight:700;color:#64748B;display:block;margin-bottom:3px;">📅 Between: To Date</label>
          <input id="advToDate" type="date" value="${filter.toDate}" onchange="updateAdvTrackerFilter()" style="width:100%;padding:6px;font-size:12px;border:1px solid #CBD5E1;border-radius:6px;box-sizing:border-box;">
        </div>
      </div>
      <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <span style="font-size:10.5px;color:#64748B;font-weight:700;">Quick Presets:</span>
          <button type="button" onclick="setAdvTrackerDates('${currMonth}-01', '${new Date().toISOString().slice(0, 10)}')" style="background:#E0E7FF;color:#3730A3;border:1px solid #C7D2FE;padding:3px 8px;border-radius:4px;font-size:11px;font-weight:600;cursor:pointer;">📅 This Month</button>
          <button type="button" onclick="setAdvTrackerDates('2026-09-17', '${new Date().toISOString().slice(0, 10)}')" style="background:#E0E7FF;color:#3730A3;border:1px solid #C7D2FE;padding:3px 8px;border-radius:4px;font-size:11px;font-weight:600;cursor:pointer;">⚡ Post-Checkpoint (17-Sep)</button>
          <button type="button" onclick="setAdvTrackerDates('', '')" style="background:#F1F5F9;color:#475569;border:1px solid #CBD5E1;padding:3px 8px;border-radius:4px;font-size:11px;font-weight:600;cursor:pointer;">🌐 All Dates</button>
          <label style="font-size:11px;color:#475569;font-weight:600;display:inline-flex;align-items:center;gap:4px;cursor:pointer;background:#fff;padding:3px 8px;border-radius:4px;border:1px solid #CBD5E1;margin-left:4px;">
            <input type="checkbox" id="advShowInactive" ${filter.showInactive ? 'checked' : ''} onchange="window.toggleAdvInactive(this.checked)" style="margin:0;cursor:pointer;">
            Include Disabled Staff (${inactiveEmps.length})
          </label>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <span style="font-size:11px;color:#475569;font-weight:600;">Active Filter: <strong>${escapeHtml(selEmpName)}</strong> (${filtered.length} records)</span>
        </div>
      </div>
    </div>

    <!-- METRICS BREAKDOWN -->
    <div class="card" style="padding:14px;">
      <div class="adv-kpi-grid" style="display:grid;grid-template-columns:repeat(4, 1fr);gap:10px;">
        <div style="text-align:center;padding:12px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
          <div style="font-size:11px;color:#475569;font-weight:700;">💰 TOTAL GIVEN</div>
          <div style="font-size:20px;font-weight:800;color:#0F172A;margin-top:2px;">₹${totalBetweenGiven.toLocaleString('en-IN')}</div>
          <div style="font-size:10px;color:#64748B;">All entries in range</div>
        </div>
        <div style="text-align:center;padding:12px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;">
          <div style="font-size:11px;color:#3A071E;font-weight:700;">⛽ PETROL &amp; RAPIDO (CO.)</div>
          <div style="font-size:20px;font-weight:800;color:#3A071E;margin-top:2px;">₹${totalTravelPetrol.toLocaleString('en-IN')}</div>
          <div style="font-size:10px;color:#3A071E;font-weight:700;">🛡️ ZERO Salary Deduction</div>
        </div>
        <div style="text-align:center;padding:12px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;">
          <div style="font-size:11px;color:#92400E;font-weight:700;">💵 SALARY ADVANCES</div>
          <div style="font-size:20px;font-weight:800;color:#B45309;margin-top:2px;">₹${totalDeductibleAdv.toLocaleString('en-IN')}</div>
          <div style="font-size:10px;color:#666;">Recoverable from salary</div>
        </div>
        <div style="text-align:center;padding:12px;background:${totalDeductibleBal > 0 ? '#FEF2F2' : '#F0FDF4'};border:1px solid ${totalDeductibleBal > 0 ? '#FCA5A5' : '#86EFAC'};border-radius:8px;">
          <div style="font-size:11px;color:${totalDeductibleBal > 0 ? '#991B1B' : '#166534'};font-weight:700;">⚖️ RECOVERABLE BALANCE</div>
          <div style="font-size:20px;font-weight:800;color:${totalDeductibleBal > 0 ? '#DC2626' : '#059669'};margin-top:2px;">₹${totalDeductibleBal.toLocaleString('en-IN')}</div>
          <div style="font-size:10px;color:#666;">Repaid: ₹${totalBetweenRepaid.toLocaleString('en-IN')}</div>
        </div>
      </div>
    </div>

    <div class="card"><div class="table-wrap"><table>
      <thead><tr>
        <th>Employee</th><th>Date</th><th>Given ₹</th>
        <th>Repaid ₹</th><th>Repaid On</th><th>Balance ₹</th>
        <th>Account</th><th>Mode</th><th>Reason &amp; Purpose</th>
        ${isO ? '<th>Actions</th>' : ''}
      </tr></thead>
      <tbody>${filtered.length === 0 ? '<tr><td colspan="10" style="text-align:center;padding:24px;color:#94A3B8;">No advance records found for this filter</td></tr>' : filtered.map(a => {
        const bal = (a.advance_amount || 0) - (a.repaid_amount || 0);
        const nonDed = isNonDeductible(a);
        return `<tr>
          <td><strong style="color:var(--primary);cursor:pointer;text-decoration:underline;" onclick="showEmpDetailModal('${a.emp_id}')">${a.employees?.name || a.emp_id}</strong></td>
          <td style="font-size:12px;">${a.date_given || '-'}</td>
          <td style="color:var(--red);font-weight:700;">₹${(a.advance_amount || 0).toLocaleString('en-IN')}</td>
          <td style="color:var(--green);">₹${(a.repaid_amount || 0).toLocaleString('en-IN')}</td>
          <td style="font-size:12px;">${a.repaid_date || '-'}</td>
          <td style="color:${bal > 0 ? 'var(--red)' : 'var(--green)'};font-weight:700;">
            ${nonDed ? '<span style="font-size:10px;color:#3A071E;font-weight:700;">₹0 (Company)</span>' : `₹${bal.toLocaleString('en-IN')}`}
          </td>
          <td>${window.UHHSODManager ? UHHSODManager.getBadge(a.paid_by) : (a.paid_by || '-')}</td>
          <td style="font-size:12px;">${a.payment_mode || '-'}</td>
          <td style="font-size:12px;">
            ${nonDed ? `<span style="display:inline-block;margin-bottom:3px;font-size:9.5px;font-weight:800;color:#3A071E;background:#FFFBEB;padding:2px 6px;border-radius:4px;border:1px solid #FDE68A;">🛡️ Company Paid (Non-deductible)</span><br>` : ''}
            ${escapeHtml(a.reason || '-')}
          </td>
          ${isO ? `<td class="table-actions">
            <button class="btn-sm" onclick="editAdv(${a.id})">✏️</button>
            ${window.canDelete && window.canDelete() ? `<button class="btn-sm danger" onclick="delAdv(${a.id})">🗑️</button>` : ''}
          </td>` : ''}
        </tr>`;
      }).join('')}</tbody>
      ${filtered.length > 0 ? `
      <tfoot style="background:#F8FAFC;border-top:2px solid #CBD5E1;font-weight:700;">
        <tr>
          <td colspan="2" style="padding:10px 8px;text-align:right;font-weight:800;color:#334155;">
            Total (${filtered.length} records):
          </td>
          <td style="padding:10px 8px;color:var(--red);font-weight:800;font-size:13px;">₹${totalBetweenGiven.toLocaleString('en-IN')}</td>
          <td style="padding:10px 8px;color:var(--green);font-weight:800;font-size:13px;">₹${totalBetweenRepaid.toLocaleString('en-IN')}</td>
          <td></td>
          <td style="padding:10px 8px;color:${totalBetweenBalance > 0 ? 'var(--red)' : 'var(--green)'};font-weight:900;font-size:14px;">₹${totalBetweenBalance.toLocaleString('en-IN')}</td>
          <td colspan="${isO ? 4 : 3}"></td>
        </tr>
      </tfoot>` : ''}
    </table></div></div>
  `, 'advance');
}

window.updateAdvTrackerFilter = function() {
  window._advTrackerFilter.empId = document.getElementById('advEmpFilter')?.value || 'all';
  window._advTrackerFilter.fromDate = document.getElementById('advFromDate')?.value || '';
  window._advTrackerFilter.toDate = document.getElementById('advToDate')?.value || '';
  renderAdvanceTracker();
};

window.setAdvTrackerDates = function(f, t) {
  window._advTrackerFilter.fromDate = f;
  window._advTrackerFilter.toDate = t;
  renderAdvanceTracker();
};

window.toggleAdvInactive = function(show) {
  window._advTrackerFilter.showInactive = !!show;
  if (!show && window._advTrackerFilter.empId !== 'all') {
    const isStillActive = (window._currentAdvActiveEmps || []).some(e => e.emp_id === window._advTrackerFilter.empId);
    if (!isStillActive) window._advTrackerFilter.empId = 'all';
  }
  renderAdvanceTracker();
};

// ============ EXPORT STAFF ADVANCES TO CSV / EXCEL ============
window.exportAdvancesCSV = async function(targetEmpId = null) {
  let advs = window._currentFilteredAdvs || [];
  let emps = window._currentAdvEmps || [];
  let filterEmpId = targetEmpId || window._advTrackerFilter?.empId || 'all';

  // If called directly with a specific employee ID or if memory empty, fetch fresh
  if (targetEmpId || !advs.length) {
    let query = sb.from('advance_tracker').select('*, employees(emp_id, name, role, phone)').order('date_given', { ascending: false });
    if (filterEmpId && filterEmpId !== 'all') {
      query = query.eq('emp_id', filterEmpId);
    }
    const { data } = await query;
    advs = data || [];
  }

  if (!advs.length) {
    if (window.fsn) fsn.info('No Records', 'Export karne ke liye koi advance record nahi mila.');
    else alert('No advance records found to export.');
    return;
  }

  // Determine employee info
  let empName = 'All Employees';
  let empSub = 'Consolidated Staff Advances';
  if (filterEmpId && filterEmpId !== 'all') {
    const matched = (emps || []).find(e => e.emp_id === filterEmpId) || advs[0]?.employees;
    empName = matched?.name || filterEmpId;
    empSub = `ID: ${filterEmpId}${matched?.role ? ' · ' + matched.role : ''}`;
  }

  const fromDate = targetEmpId ? '' : (window._advTrackerFilter?.fromDate || '');
  const toDate = targetEmpId ? '' : (window._advTrackerFilter?.toDate || '');
  let periodStr = 'All Historical Dates';
  if (fromDate && toDate) periodStr = `${fromDate} to ${toDate}`;
  else if (fromDate) periodStr = `From ${fromDate}`;
  else if (toDate) periodStr = `Up to ${toDate}`;

  const totalGiven = advs.reduce((s, a) => s + Number(a.advance_amount || 0), 0);
  const totalRepaid = advs.reduce((s, a) => s + Number(a.repaid_amount || 0), 0);
  const totalBal = totalGiven - totalRepaid;

  let csv = `THE UNIQUE HAVEN HOMES PRIVATE LIMITED - STAFF ADVANCES & REPAYMENTS REGISTER\n`;
  csv += `CIN: U55101UP2024PTC202863 · Corporate Office: Lucknow, UP\n`;
  csv += `Employee / Scope,"${empName} (${empSub})"\n`;
  csv += `Period / Date Filter,"${periodStr}"\n`;
  csv += `Exported On,"${new Date().toLocaleString('en-IN')}"\n`;
  csv += `Total Records,"${advs.length}"\n`;
  csv += `Total Advance Given (INR),${totalGiven}\n`;
  csv += `Total Repaid (INR),${totalRepaid}\n`;
  csv += `Net Outstanding Balance (INR),${totalBal}\n\n`;

  // Column Headers
  csv += `Sr,Employee Name,Employee ID,Date Given,Advance Given (INR),Repaid Amount (INR),Repaid Date,Balance Amount (INR),Account / Source,Payment Mode,Reason / Purpose,Status,Record ID\n`;

  advs.forEach((a, idx) => {
    const eName = (a.employees?.name || a.emp_id || '-').replace(/"/g, '""');
    const eId = (a.emp_id || '-').replace(/"/g, '""');
    const dGiven = a.date_given || (a.created_at || '').slice(0, 10) || '-';
    const amtGiven = Number(a.advance_amount || 0);
    const amtRepaid = Number(a.repaid_amount || 0);
    const dRepaid = a.repaid_date || '-';
    const bal = amtGiven - amtRepaid;
    const paidBy = (a.paid_by || '-').replace(/"/g, '""');
    const mode = (a.payment_mode || '-').replace(/"/g, '""');
    const reason = (a.reason || '-').replace(/"/g, '""').replace(/\n/g, ' ');
    const status = bal <= 0 ? 'Fully Repaid' : (amtRepaid > 0 ? 'Partially Repaid' : 'Outstanding');
    const id = a.id || '';

    csv += `${idx + 1},"${eName}","${eId}","${dGiven}",${amtGiven},${amtRepaid},"${dRepaid}",${bal},"${paidBy}","${mode}","${reason}","${status}",${id}\n`;
  });

  csv += `\n"Total",,,,"${totalGiven}","${totalRepaid}",,"${totalBal}",,,,,\n`;
  csv += `\n"THE UNIQUE HAVEN HOMES PRIVATE LIMITED"\n"CIN: U55101UP2024PTC202863 · uniquehavenhomesstay.com"\n`;

  const cleanEmpSlug = String(empName).replace(/[^a-zA-Z0-9]/g, '_');
  const today = new Date().toISOString().slice(0, 10);
  const fileName = `TUHH_Staff_Advance_${cleanEmpSlug}_${today}.csv`;

  if (typeof window.exportCSV === 'function') {
    window.exportCSV(csv, fileName);
  } else if (typeof window.downloadExportFile === 'function') {
    window.downloadExportFile(csv, fileName, 'text/csv;charset=utf-8');
  } else {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
  }

  if (window.fsn) {
    fsn.success('Advance Report Exported', `Advance register for ${empName} downloaded!`);
  }
};

// ============ WHATSAPP STAFF ADVANCE STATEMENT (MOBILE SLIP) ============
window.shareAdvancesWhatsApp = async function(targetEmpId = null) {
  let advs = window._currentFilteredAdvs || [];
  let emps = window._currentAdvEmps || [];
  let filterEmpId = targetEmpId || window._advTrackerFilter?.empId || 'all';

  if (targetEmpId || !advs.length) {
    let query = sb.from('advance_tracker').select('*, employees(emp_id, name, role, phone)').order('date_given', { ascending: false });
    if (filterEmpId && filterEmpId !== 'all') {
      query = query.eq('emp_id', filterEmpId);
    }
    const { data } = await query;
    advs = data || [];
  }

  if (!advs.length) {
    if (window.fsn) fsn.info('No Records', 'WhatsApp par share karne ke liye koi advance record nahi mila.');
    else alert('No advance records found to share.');
    return;
  }

  let empMeta = null;
  let empName = 'All Staff Consolidated';
  const isSingle = Boolean(filterEmpId && filterEmpId !== 'all');
  if (isSingle) {
    empMeta = (emps || []).find(e => e.emp_id === filterEmpId) || advs[0]?.employees;
    empName = empMeta?.name || filterEmpId;
  }

  const totalGiven = advs.reduce((s, a) => s + Number(a.advance_amount || 0), 0);
  const totalRepaid = advs.reduce((s, a) => s + Number(a.repaid_amount || 0), 0);
  const totalBal = totalGiven - totalRepaid;

  let msg = `*THE UNIQUE HAVEN HOMES PRIVATE LIMITED*\n`;
  msg += `*📄 Staff Salary Advance & Repayment Slip*\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `👤 *Employee:* ${empName}\n`;
  if (empMeta?.role) msg += `💼 *Role:* ${empMeta.role}\n`;
  if (empMeta?.emp_id) msg += `🆔 *ID:* ${empMeta.emp_id}\n`;
  msg += `📅 *Date:* ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `💰 *Total Advances:* ₹${totalGiven.toLocaleString('en-IN')}\n`;
  msg += `✅ *Total Repaid:* ₹${totalRepaid.toLocaleString('en-IN')}\n`;
  msg += `⚖️ *Balance Due:* ₹${totalBal.toLocaleString('en-IN')} ${totalBal > 0 ? '(⚠️ Pending Deduction)' : '(✓ Cleared)'}\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `*Itemized Entries (${advs.length}):*\n`;

  const topAdvs = advs.slice(0, 6);
  topAdvs.forEach((a, i) => {
    const bal = Number(a.advance_amount || 0) - Number(a.repaid_amount || 0);
    const dt = a.date_given || (a.created_at || '').slice(0, 10);
    msg += `${i + 1}. ${dt}: ₹${Number(a.advance_amount || 0).toLocaleString('en-IN')} (Repaid: ₹${Number(a.repaid_amount || 0).toLocaleString('en-IN')}, Due: ₹${bal.toLocaleString('en-IN')}) [${a.paid_by || 'TUHH'}]\n`;
  });
  if (advs.length > 6) {
    msg += `_...and ${advs.length - 6} more historical entries_\n`;
  }

  msg += `━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `_Official computer-generated payroll record._\n`;
  msg += `🌐 uniquehavenhomesstay.com`;

  const phone = empMeta?.phone ? String(empMeta.phone).replace(/\D/g, '') : '';
  const fullPhone = phone.length === 10 ? '91' + phone : phone;
  const waUrl = fullPhone
    ? `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, '_blank');
};

// ============ PRINT / PDF STAFF ADVANCE STATEMENT ============
window.printAdvancesReport = async function(targetEmpId = null) {
  let advs = window._currentFilteredAdvs || [];
  let emps = window._currentAdvEmps || [];
  let filterEmpId = targetEmpId || window._advTrackerFilter?.empId || 'all';

  if (targetEmpId || !advs.length) {
    let query = sb.from('advance_tracker').select('*, employees(emp_id, name, role, phone)').order('date_given', { ascending: false });
    if (filterEmpId && filterEmpId !== 'all') {
      query = query.eq('emp_id', filterEmpId);
    }
    const { data } = await query;
    advs = data || [];
  }

  if (!advs.length) {
    if (window.fsn) fsn.info('No Records', 'Print karne ke liye koi advance record nahi mila.');
    else alert('No advance records found to print.');
    return;
  }

  let empName = 'All Employees (Consolidated)';
  let empMeta = null;
  const isSingleEmp = Boolean(filterEmpId && filterEmpId !== 'all');

  if (isSingleEmp) {
    empMeta = (emps || []).find(e => e.emp_id === filterEmpId) || advs[0]?.employees;
    empName = empMeta?.name || filterEmpId;
  }

  const fromDate = targetEmpId ? '' : (window._advTrackerFilter?.fromDate || '');
  const toDate = targetEmpId ? '' : (window._advTrackerFilter?.toDate || '');

  const fmtD = dStr => {
    if (!dStr) return '';
    try {
      const parts = dStr.split('-');
      if (parts.length === 3) {
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    } catch(e) {}
    return dStr;
  };

  let periodStr = 'All Historical Records';
  if (fromDate && toDate) periodStr = `${fmtD(fromDate)} – ${fmtD(toDate)}`;
  else if (fromDate) periodStr = `From ${fmtD(fromDate)}`;
  else if (toDate) periodStr = `Up to ${fmtD(toDate)}`;

  const totalGiven = advs.reduce((s, a) => s + Number(a.advance_amount || 0), 0);
  const totalRepaid = advs.reduce((s, a) => s + Number(a.repaid_amount || 0), 0);
  const totalBal = totalGiven - totalRepaid;

  // Table rows with exact column widths and zero awkward wrapping
  const rows = advs.map((a, idx) => {
    const bal = Number(a.advance_amount || 0) - Number(a.repaid_amount || 0);
    const isSettled = bal <= 0;
    return `
      <tr style="border-bottom:1px solid #CBD5E1;background:${idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'};">
        <td style="padding:5px 4px;text-align:center;color:#64748B;font-size:10.5px;border:1px solid #CBD5E1;">${idx + 1}</td>
        ${!isSingleEmp ? `<td style="padding:5px 6px;font-weight:700;color:#0F172A;font-size:11px;white-space:nowrap;border:1px solid #CBD5E1;">${escapeHtml(a.employees?.name || a.emp_id)}</td>` : ''}
        <td style="padding:5px 6px;text-align:center;font-size:11px;color:#334155;white-space:nowrap;border:1px solid #CBD5E1;">${escapeHtml(a.date_given || (a.created_at || '').slice(0, 10) || '-')}</td>
        <td style="padding:5px 6px;text-align:right;font-weight:700;color:#DC2626;font-size:11.5px;white-space:nowrap;border:1px solid #CBD5E1;">₹${Number(a.advance_amount || 0).toLocaleString('en-IN')}</td>
        <td style="padding:5px 6px;text-align:right;font-weight:700;color:#059669;font-size:11.5px;white-space:nowrap;border:1px solid #CBD5E1;">₹${Number(a.repaid_amount || 0).toLocaleString('en-IN')}</td>
        <td style="padding:5px 6px;text-align:center;font-size:10.5px;color:#64748B;white-space:nowrap;border:1px solid #CBD5E1;">${escapeHtml(a.repaid_date || '-')}</td>
        <td style="padding:5px 6px;text-align:right;font-weight:800;color:${bal > 0 ? '#DC2626' : '#059669'};font-size:11.5px;white-space:nowrap;border:1px solid #CBD5E1;">₹${bal.toLocaleString('en-IN')}</td>
        <td style="padding:5px 6px;text-align:center;font-size:10.5px;color:#334155;white-space:nowrap;border:1px solid #CBD5E1;">${escapeHtml(a.paid_by || '-')}</td>
        <td style="padding:5px 6px;text-align:center;font-size:10.5px;color:#64748B;white-space:nowrap;border:1px solid #CBD5E1;">${escapeHtml(a.payment_mode || '-')}</td>
        <td style="padding:5px 6px;font-size:10.5px;color:#475569;border:1px solid #CBD5E1;word-break:break-word;">${escapeHtml(a.reason || '-')}</td>
        <td style="padding:5px 4px;text-align:center;font-size:10px;white-space:nowrap;border:1px solid #CBD5E1;">
          <span style="display:inline-block;padding:2px 6px;border-radius:10px;font-weight:700;white-space:nowrap;${isSettled ? 'background:#DCFCE7;color:#166534;' : 'background:#FEE2E2;color:#991B1B;'}">
            ${isSettled ? '✓ Repaid' : '● Due'}
          </span>
        </td>
      </tr>
    `;
  }).join('');

  const html = `
    <div style="width:100%;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;line-height:1.35;">

      <!-- HEADER -->
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2.5px solid #0F766E;padding-bottom:10px;margin-bottom:10px;">
        <div style="flex:1;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:22px;">🏡</span>
            <div>
              <h1 style="margin:0;font-size:17px;font-weight:900;letter-spacing:-0.2px;color:#0F172A;">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</h1>
              <div style="font-size:10.5px;color:#64748B;font-weight:600;margin-top:2px;">CIN: U55101UP2024PTC202863 · HRMS &amp; Staff Payroll Portal</div>
            </div>
          </div>
          <div style="margin-top:6px;display:inline-block;background:#F0FDFA;border:1px solid #99F6E4;padding:3px 9px;border-radius:6px;font-size:11px;font-weight:800;color:#0F766E;letter-spacing:0.4px;">
            📄 STAFF SALARY ADVANCE &amp; REPAYMENT STATEMENT
          </div>
        </div>
        <div style="text-align:right;white-space:nowrap;min-width:180px;">
          <div style="font-size:10.5px;color:#64748B;font-weight:600;">Statement Date</div>
          <div style="font-size:13px;font-weight:900;color:#0F172A;margin-top:1px;">${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
          <div style="font-size:10.5px;color:#64748B;margin-top:3px;white-space:nowrap;">Period: <strong style="color:#0F172A;">${escapeHtml(periodStr)}</strong></div>
        </div>
      </div>

      <!-- EMPLOYEE / SCOPE INFO -->
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:8px 12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div>
          <div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:0.5px;">Employee Details</div>
          <div style="font-size:15px;font-weight:900;color:#0F172A;margin-top:1px;">${escapeHtml(empName)}</div>
          ${empMeta ? `
            <div style="font-size:11px;color:#475569;margin-top:2px;">
              <span><strong>ID:</strong> ${escapeHtml(filterEmpId)}</span>
              ${empMeta.role ? ` · <span><strong>Role:</strong> ${escapeHtml(empMeta.role)}</span>` : ''}
              ${empMeta.phone ? ` · <span><strong>Phone:</strong> ${escapeHtml(empMeta.phone)}</span>` : ''}
            </div>
          ` : `
            <div style="font-size:11px;color:#475569;margin-top:2px;">Consolidated ledger for all employees in system (${advs.length} entries)</div>
          `}
        </div>
        <div style="text-align:right;">
          <div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;">Generated By</div>
          <div style="font-size:11.5px;font-weight:700;color:#334155;">${escapeHtml(window.SESSION?.name || window.SESSION?.user || 'Admin')} (${escapeHtml(window.SESSION?.role || 'Management')})</div>
        </div>
      </div>

      <!-- KPI METRIC BOXES -->
      <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:10px;margin-bottom:12px;">
        <div style="background:#FEF2F2;border:1.5px solid #FECDD3;padding:8px 10px;border-radius:8px;text-align:center;">
          <div style="font-size:10px;font-weight:800;color:#991B1B;letter-spacing:0.4px;">💰 TOTAL ADVANCES GIVEN</div>
          <div style="font-size:18px;font-weight:900;color:#DC2626;margin-top:2px;">₹${totalGiven.toLocaleString('en-IN')}</div>
          <div style="font-size:9.5px;color:#7F1D1D;margin-top:1px;">${advs.length} ${advs.length === 1 ? 'disbursement' : 'disbursements'}</div>
        </div>
        <div style="background:#F0FDF4;border:1.5px solid #BBF7D0;padding:8px 10px;border-radius:8px;text-align:center;">
          <div style="font-size:10px;font-weight:800;color:#166534;letter-spacing:0.4px;">✅ TOTAL REPAID / DEDUCTED</div>
          <div style="font-size:18px;font-weight:900;color:#059669;margin-top:2px;">₹${totalRepaid.toLocaleString('en-IN')}</div>
          <div style="font-size:9.5px;color:#14532D;margin-top:1px;">Salary recovery / cash return</div>
        </div>
        <div style="background:${totalBal > 0 ? '#FEF2F2' : '#F0FDF4'};border:1.5px solid ${totalBal > 0 ? '#FCA5A5' : '#86EFAC'};padding:8px 10px;border-radius:8px;text-align:center;">
          <div style="font-size:10px;font-weight:800;color:${totalBal > 0 ? '#991B1B' : '#166534'};letter-spacing:0.4px;">⚖️ OUTSTANDING DUE BALANCE</div>
          <div style="font-size:18px;font-weight:900;color:${totalBal > 0 ? '#DC2626' : '#059669'};margin-top:2px;">₹${totalBal.toLocaleString('en-IN')}</div>
          <div style="font-size:9.5px;color:${totalBal > 0 ? '#7F1D1D' : '#14532D'};margin-top:1px;">${totalBal > 0 ? 'To be deducted in upcoming salary' : 'Fully Cleared / Nil Balance'}</div>
        </div>
      </div>

      <!-- TABLE -->
      <div style="margin-bottom:14px;overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:11px;background:#fff;border:1.5px solid #0F172A;">
          <thead>
            <tr style="background:#0F172A;color:#fff;text-align:left;">
              <th style="padding:6px 5px;text-align:center;width:26px;border:1px solid #334155;font-size:10.5px;">#</th>
              ${!isSingleEmp ? `<th style="padding:6px 8px;white-space:nowrap;width:110px;border:1px solid #334155;font-size:10.5px;">Employee</th>` : ''}
              <th style="padding:6px 6px;text-align:center;white-space:nowrap;width:78px;border:1px solid #334155;font-size:10.5px;">Date Given</th>
              <th style="padding:6px 6px;text-align:right;white-space:nowrap;width:78px;border:1px solid #334155;font-size:10.5px;">Given (₹)</th>
              <th style="padding:6px 6px;text-align:right;white-space:nowrap;width:78px;border:1px solid #334155;font-size:10.5px;">Repaid (₹)</th>
              <th style="padding:6px 6px;text-align:center;white-space:nowrap;width:78px;border:1px solid #334155;font-size:10.5px;">Repaid Date</th>
              <th style="padding:6px 6px;text-align:right;white-space:nowrap;width:82px;border:1px solid #334155;font-size:10.5px;">Balance (₹)</th>
              <th style="padding:6px 6px;text-align:center;white-space:nowrap;width:72px;border:1px solid #334155;font-size:10.5px;">Account</th>
              <th style="padding:6px 6px;text-align:center;white-space:nowrap;width:55px;border:1px solid #334155;font-size:10.5px;">Mode</th>
              <th style="padding:6px 8px;border:1px solid #334155;font-size:10.5px;">Reason / Purpose</th>
              <th style="padding:6px 5px;text-align:center;white-space:nowrap;width:62px;border:1px solid #334155;font-size:10.5px;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
          <tfoot>
            <tr style="background:#F1F5F9;border-top:2px solid #0F172A;font-weight:900;">
              <td colspan="${isSingleEmp ? 2 : 3}" style="padding:7px 8px;text-align:right;font-size:11px;font-weight:900;color:#0F172A;border:1px solid #CBD5E1;background:#F1F5F9;">GRAND TOTAL:</td>
              <td style="padding:7px 6px;text-align:right;color:#DC2626;font-size:11.5px;font-weight:900;white-space:nowrap;border:1px solid #CBD5E1;background:#F1F5F9;">₹${totalGiven.toLocaleString('en-IN')}</td>
              <td style="padding:7px 6px;text-align:right;color:#059669;font-size:11.5px;font-weight:900;white-space:nowrap;border:1px solid #CBD5E1;background:#F1F5F9;">₹${totalRepaid.toLocaleString('en-IN')}</td>
              <td style="border:1px solid #CBD5E1;background:#F1F5F9;text-align:center;color:#94A3B8;font-size:11px;">—</td>
              <td style="padding:7px 6px;text-align:right;color:${totalBal > 0 ? '#DC2626' : '#059669'};font-size:12px;font-weight:900;white-space:nowrap;border:1px solid #CBD5E1;background:#F1F5F9;">₹${totalBal.toLocaleString('en-IN')}</td>
              <td colspan="4" style="border:1px solid #CBD5E1;background:#F1F5F9;"></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- SIGN-OFF & ACKNOWLEDGMENT SECTION -->
      <div style="border:1px solid #CBD5E1;border-radius:8px;padding:10px 14px;background:#FAFAFA;margin-top:12px;page-break-inside:avoid;break-inside:avoid;">
        <div style="font-size:10px;font-weight:800;color:#475569;text-transform:uppercase;margin-bottom:6px;letter-spacing:0.5px;">Verification &amp; Acknowledgment</div>
        <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:16px;margin-top:10px;text-align:center;">
          <div>
            <div style="border-bottom:1px dashed #94A3B8;height:30px;margin-bottom:5px;"></div>
            <div style="font-weight:700;font-size:11px;color:#0F172A;">Prepared By</div>
            <div style="font-size:10px;color:#64748B;">HR &amp; Payroll Officer</div>
          </div>
          <div>
            <div style="border-bottom:1px dashed #94A3B8;height:30px;margin-bottom:5px;"></div>
            <div style="font-weight:700;font-size:11px;color:#0F172A;">Employee Signature</div>
            <div style="font-size:9.5px;color:#64748B;">I accept advance records &amp; balance due</div>
          </div>
          <div>
            <div style="border-bottom:1px dashed #94A3B8;height:30px;margin-bottom:5px;"></div>
            <div style="font-weight:700;font-size:11px;color:#0F172A;">Authorized Signatory</div>
            <div style="font-size:10px;color:#64748B;">Director / Finance TUHH</div>
          </div>
        </div>
      </div>

      <!-- FOOTER NOTE -->
      <div style="margin-top:12px;border-top:1px solid #E2E8F0;padding-top:6px;font-size:9.5px;color:#94A3B8;text-align:center;">
        THE UNIQUE HAVEN HOMES PRIVATE LIMITED · CIN: U55101UP2024PTC202863 · This is a computer generated payroll advance document · uniquehavenhomesstay.com
      </div>
    </div>
  `;

  const cleanTitle = `Staff_Advance_${String(empName).replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().slice(0, 10)}`;

  if (typeof window.printDocumentHTML === 'function') {
    window.printDocumentHTML(html, cleanTitle);
  } else {
    const printWin = window.open('', '_blank');
    if (printWin) {
      printWin.document.write(`<html><head><title>${cleanTitle}</title><style>@page{size:auto;margin:0 !important;}body{margin:0 !important;padding:10mm 14mm !important;font-family:sans-serif;}@media print{@page{margin:0 !important;}body{padding:10mm 14mm !important;}}</style></head><body>${html}</body></html>`);
      printWin.document.close();
      printWin.focus();
      setTimeout(() => { printWin.print(); }, 500);
    } else {
      alert('Popup blocked. Please allow popups to print.');
    }
  }
};

async function renderAddAdv() {
  const { data: emps } = await sb.from('employees').select('emp_id,name').eq('status', 'Active').order('name');
  renderShell(`
    <div class="card"><h1>➕ Advance</h1><button class="secondary btn-sm" onclick="renderAdvanceTracker()">← Back</button></div>
    <div class="card">
      <div class="form-group"><label>Employee *</label>
        <select id="aEmp"><option value="">Select</option>
          ${(emps || []).map(e => `<option value="${e.emp_id}">${e.name}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Advance Type / Purpose *</label>
        <select id="aType" style="border: 1.5px solid #EA3829; font-weight: 700; color: #1e293b;">
          <option value="ADVANCE">💵 Salary Advance (Recoverable — Monthly Salary se deduct hoga)</option>
          <option value="PETROL">⛽ Petrol Allowance (Paid by Company — Salary se ZERO deduction)</option>
          <option value="RAPIDO">🛵 Rapido / Transport Ride (Paid by Company — Salary se ZERO deduction)</option>
          <option value="ITEMS">🛒 Property Grocery / Items Purchase (Paid by Company — Non-deductible)</option>
        </select>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Date Given</label><input id="aDate" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
        <div class="form-group"><label>Amount ₹ *</label><input id="aAmt" type="number" /></div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Payment Mode</label>
          <select id="aMode">
            <option value="">--</option>
            <option>Cash</option><option>UPI</option><option>Bank</option>
          </select>
        </div>
        <div class="form-group">
          <label>Payment Source / Account *</label>
          <select id="aPaidBy" style="border: 1.5px solid #0d6efd; font-weight: 600;">
            <option value="COMPANY">🏢 COMPANY (Guest Rent / Cash in Hand)</option>
            <option value="UHHS-OD" selected>🏦 TUHH-OD (Overdraft Account)</option>
            <option value="FIROZ">👤 FIROZ (Direct Personal)</option>
          </select>
        </div>
      </div>
      <div class="form-group"><label>Reason</label><input id="aReason" /></div>
      <button onclick="saveAdv()" style="width:100%;">💾 Save</button>
      <div id="advErr"></div>
    </div>
  `, 'advance');
}

async function saveAdv() {
  const _btn = document.querySelector('button[onclick="saveAdv()"]');
  if (_btn) { if (_btn.disabled) return; _btn.disabled = true; _btn.textContent = '⏳ Saving...'; }
  const eid = document.getElementById('aEmp').value;
  const amt = parseFloat(document.getElementById('aAmt').value) || 0;
  if (!eid || amt <= 0) {
    document.getElementById('advErr').innerHTML = '<div class="error">Employee & amount required</div>';
    if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save Advance'; }
    return;
  }
  const paidByVal = document.getElementById('aPaidBy')?.value || 'UHHS-OD';
  const dateVal = document.getElementById('aDate').value || null;

  // 🚨 DUPLICATE ADVANCE CHECK
  if (dateVal) {
    const { data: existingAdv } = await sb.from('advance_tracker')
      .select('id, emp_id, advance_amount, date_given')
      .eq('emp_id', eid)
      .eq('advance_amount', amt)
      .eq('date_given', dateVal)
      .limit(1);

    if (existingAdv && existingAdv.length > 0) {
      const ok = confirm(
        `⚠️ DUPLICATE ADVANCE WARNING!\n\n` +
        `Is employee ke liye date ${dateVal} par already ₹${amt.toLocaleString('en-IN')} ka advance recorded hai.\n\n` +
        `Kya aap sach me duplicate advance add karna chahte hain?`
      );
      if (!ok) {
        if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save Advance'; }
        return;
      }
    }
  }

  const advType = document.getElementById('aType')?.value || 'ADVANCE';
  let reasonText = document.getElementById('aReason')?.value?.trim() || '';
  if (advType === 'PETROL') {
    reasonText = `[PETROL] ${reasonText || 'Staff Petrol Allowance (Company Paid - Non-deductible)'}`;
  } else if (advType === 'RAPIDO') {
    reasonText = `[RAPIDO] ${reasonText || 'Rapido / Travel (Company Paid - Non-deductible)'}`;
  } else if (advType === 'ITEMS') {
    reasonText = `[ITEMS] ${reasonText || 'Property Purchase / Supplies (Non-deductible)'}`;
  }

  const { error } = await sb.from('advance_tracker').insert({
    emp_id: eid,
    date_given: dateVal,
    advance_amount: amt,
    repaid_amount: 0,
    payment_mode: document.getElementById('aMode').value || null,
    paid_by: paidByVal,
    reason: reasonText || null,
    is_deducted: false
  });
  if (error) {
    document.getElementById('advErr').innerHTML = `<div class="error">${error.message}</div>`;
    if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save Advance'; }
    return;
  }

  // 📋 Audit log for Developer
  if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
    const empSelect = document.getElementById('aEmp');
    const empName = empSelect?.options?.[empSelect.selectedIndex]?.text || eid;
    window.UserActionAudit.recordAction('advance_give', {
      empId: eid,
      empName: empName,
      amount: amt,
      paidBy: paidByVal,
      reason: reasonText,
      dateGiven: dateVal,
      mode: document.getElementById('aMode')?.value || 'Cash'
    });
  }
  try {
    const empSelect = document.getElementById('aEmp');
    const empLabel = empSelect?.options?.[empSelect.selectedIndex]?.text || eid;
    window.notifications?.sendEventPush?.({
      title: `🧾 Staff Advance: ₹${Number(amt || 0).toLocaleString('en-IN')}`,
      body: `${empLabel}${reasonText ? ' • ' + reasonText : ''}`,
      category: 'hr',
      targetEmpIds: [eid],
      page: 'employees',
      entityType: 'hr',
      tag: `adv-${eid}-${Math.round(amt || 0)}-${dateVal}`
    });
  } catch (e) {}
  if (window.notifyDataChanged) window.notifyDataChanged();
  renderAdvanceTracker();
}

async function editAdv(id) {
  const { data: a } = await sb.from('advance_tracker').select('*, employees(name)').eq('id', id).single();
  if (!a) return;
  renderShell(`
    <div class="card"><h1>✏️ Edit Advance</h1><button class="secondary btn-sm" onclick="renderAdvanceTracker()">← Back</button></div>
    <div class="card">
      <div class="sub" style="font-weight:600;font-size:14px;">${a.employees?.name || a.emp_id}</div>
      <div class="form-grid">
        <div class="form-group"><label>Given Date</label><input id="aDate" type="date" value="${a.date_given || ''}" /></div>
        <div class="form-group"><label>Amount ₹</label><input id="aAmt" type="number" value="${a.advance_amount || 0}" /></div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Repaid ₹</label><input id="aRep" type="number" value="${a.repaid_amount || 0}" /></div>
        <div class="form-group"><label>Repaid Date</label><input id="aRepDate" type="date" value="${a.repaid_date || ''}" /></div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Payment Mode</label>
          <select id="aMode">
            <option value="" ${!a.payment_mode ? 'selected' : ''}>--</option>
            <option ${a.payment_mode === 'Cash' ? 'selected' : ''}>Cash</option>
            <option ${a.payment_mode === 'UPI' ? 'selected' : ''}>UPI</option>
            <option ${a.payment_mode === 'Bank' ? 'selected' : ''}>Bank</option>
          </select>
        </div>
        <div class="form-group"><label>Payment Source / Account *</label>
          <select id="aPaidBy" style="border: 1.5px solid #0d6efd; font-weight: 600;">
            <option value="COMPANY" ${a.paid_by === 'COMPANY' ? 'selected' : ''}>🏢 COMPANY (Guest Rent / Cash in Hand)</option>
            <option value="UHHS-OD" ${a.paid_by === 'UHHS-OD' || !a.paid_by ? 'selected' : ''}>🏦 TUHH-OD (Overdraft Account)</option>
            <option value="FIROZ" ${a.paid_by === 'FIROZ' ? 'selected' : ''}>👤 FIROZ (Direct Personal)</option>
          </select>
        </div>
      </div>
      <div class="form-group"><label>Reason</label><input id="aReason" value="${a.reason || ''}" /></div>
      <button onclick="updAdv(${id})" style="width:100%;">💾 Update</button>
    </div>
  `, 'advance');
}

async function updAdv(id) {
  await sb.from('advance_tracker').update({
    date_given: document.getElementById('aDate').value || null,
    advance_amount: parseFloat(document.getElementById('aAmt').value) || 0,
    repaid_amount: parseFloat(document.getElementById('aRep').value) || 0,
    repaid_date: document.getElementById('aRepDate').value || null,
    payment_mode: document.getElementById('aMode').value || null,
    paid_by: document.getElementById('aPaidBy')?.value || 'UHHS-OD',
    reason: document.getElementById('aReason').value.trim() || null
  }).eq('id', id);
  if (window.notifyDataChanged) window.notifyDataChanged();
  renderAdvanceTracker();
}

async function delAdv(id) {
  if (confirm('Delete?')) {
    await sb.from('advance_tracker').delete().eq('id', id);
    if (window.notifyDataChanged) window.notifyDataChanged();
    renderAdvanceTracker();
  }
}

// ============ EMPLOYEE GENERAL EXPENSES ============
async function renderEmpExpenses() {
  renderShell(`<div class="loading">Loading...</div>`, 'emp-expenses');

  const [{ data: exps }, { data: emps }, { data: rooms }] = await Promise.all([
    sb.from('daily_expenses')
      .select('*')
      .order('expense_date', { ascending: false })
      .limit(200),
    sb.from('employees').select('emp_id, name').eq('status', 'Active').order('name'),
    sb.from('rooms').select('room_id, nickname').order('room_id')
  ]);

  const empMap = {};
  (emps || []).forEach(e => { empMap[e.emp_id] = e.name; });
  const roomMap = {};
  (rooms || []).forEach(r => { roomMap[r.room_id] = r.nickname; });

  window._empExpData = exps || [];
  window._empExpEmpMap = empMap;
  window._empExpRoomMap = roomMap;
  window._empExpEmps = emps || [];
  window._empExpRooms = rooms || [];

  renderShell(`
    <div class="card">
      <h1>🧾 Employee Expenses</h1>
      <div class="sub">Daily / General expenses by staff</div>
      <div class="btn-row">
        <button onclick="renderAddEmpExpense()">➕ Log Expense</button>
      </div>
    </div>

    <div class="card">
      <div class="section-title">🔍 Filter</div>
      <div class="form-grid">
        <div class="form-group"><label>Employee</label>
          <select id="eeEmpFilter" onchange="filterEmpExpenses()">
            <option value="">All Employees</option>
            ${(emps || []).map(e => `<option value="${e.emp_id}">${e.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Category</label>
          <select id="eeCatFilter" onchange="filterEmpExpenses()">
            <option value="">All Categories</option>
            ${['🧹 Cleaning Supplies','🛒 Grocery/Food','🚗 Travel/Fuel','🔧 Maintenance','💡 Utilities','📱 Recharge/Internet','🎁 Guest Requests','📦 Other']
              .map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Month</label>
          <input type="month" id="eeMonthFilter"
            value="${new Date().toISOString().slice(0,7)}"
            onchange="filterEmpExpenses()" />
        </div>
      </div>
    </div>

    <div id="eeTableWrap"></div>
  `, 'emp-expenses');

  filterEmpExpenses();
}

function filterEmpExpenses() {
  const wrap = document.getElementById('eeTableWrap');
  if (!wrap) return;

  const empVal   = document.getElementById('eeEmpFilter')?.value || '';
  const catVal   = document.getElementById('eeCatFilter')?.value || '';
  const monthVal = document.getElementById('eeMonthFilter')?.value || '';

  let filtered = (window._empExpData || []);
  if (empVal)   filtered = filtered.filter(e => e.emp_id === empVal);
  if (catVal)   filtered = filtered.filter(e => e.category === catVal);
  if (monthVal) filtered = filtered.filter(e => (e.expense_date || '').startsWith(monthVal));

  const total = filtered.reduce((s, e) => s + (e.amount || 0), 0);
  const isO = ['owner','admin','moderator','developer'].includes(SESSION.role) || SESSION.role === 'manager';

  wrap.innerHTML = `
    <div class="card">
      <div class="section-title">
        Expenses
        <span class="badge red" style="float:right;">
          Total: ₹${total.toLocaleString('en-IN')}
        </span>
      </div>
      <div class="table-wrap"><table>
        <thead><tr>
          <th>Date</th><th>Employee</th><th>Category</th>
          <th>Property</th><th>Amount</th><th>Description</th>
          <th>Paid To</th><th>Mode</th>
          ${isO ? '<th>Actions</th>' : ''}
        </tr></thead>
        <tbody>
          ${filtered.length === 0
            ? `<tr><td colspan="${isO ? 9 : 8}" class="sub" style="text-align:center;">No expenses</td></tr>`
            : filtered.map(e => `
              <tr>
                <td style="font-size:12px;">${e.expense_date || '-'}</td>
                <td><strong>${window._empExpEmpMap[e.emp_id] || e.emp_id || '-'}</strong></td>
                <td><span class="badge yellow">${e.category || '-'}</span></td>
                <td style="font-size:12px;">${window._empExpRoomMap[e.room_id] || e.room_id || 'General'}</td>
                <td style="color:var(--red);font-weight:700;">₹${(e.amount || 0).toLocaleString('en-IN')}</td>
                <td style="font-size:12px;max-width:160px;">${e.description || '-'}</td>
                <td style="font-size:12px;">${e.paid_to || '-'}</td>
                <td style="font-size:12px;">${e.payment_mode || '-'}</td>
                ${isO ? `<td class="table-actions">
                  <button class="btn-sm" onclick="editEmpExpense(${e.id})">✏️</button>
                  ${window.canDelete && window.canDelete() ? `<button class="btn-sm danger" onclick="delEmpExpense(${e.id})">🗑️</button>` : ''}
                </td>` : ''}
              </tr>
            `).join('')}
        </tbody>
        ${filtered.length > 0 ? `
        <tfoot>
          <tr style="font-weight:700;background:#fafafa;">
            <td colspan="4">Total</td>
            <td style="color:var(--red);">₹${total.toLocaleString('en-IN')}</td>
            <td colspan="${isO ? 4 : 3}"></td>
          </tr>
        </tfoot>` : ''}
      </table></div>
    </div>
  `;
}

async function renderAddEmpExpense() {
  const today = new Date().toISOString().slice(0, 10);

  renderShell(`
    <div class="card">
      <h1>➕ Log Employee Expense</h1>
      <button class="secondary btn-sm" onclick="renderEmpExpenses()">← Back</button>
    </div>
    <div class="card">
      <div class="form-grid">
        <div class="form-group"><label>Employee *</label>
          <select id="eeEmp">
            <option value="">Select Employee</option>
            ${(window._empExpEmps || []).map(e =>
              `<option value="${e.emp_id}">${e.name}</option>`
            ).join('')}
          </select>
        </div>
        <div class="form-group"><label>Date *</label>
          <input id="eeDate" type="date" value="${today}" />
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Category *</label>
          <select id="eeCat">
            <option value="">Select</option>
            ${['🧹 Cleaning Supplies','🛒 Grocery/Food','🚗 Travel/Fuel','🔧 Maintenance','💡 Utilities','📱 Recharge/Internet','🎁 Guest Requests','📦 Other']
              .map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Amount ₹ *</label>
          <input id="eeAmt" type="number" placeholder="0" />
        </div>
      </div>
      <div class="form-group"><label>Description *</label>
        <textarea id="eeDesc" placeholder="Kya kharcha kiya..."></textarea>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Property</label>
          <select id="eeRoom">
            <option value="">General / All</option>
            ${(window._empExpRooms || []).map(r =>
              `<option value="${r.room_id}">${propLabel(r)}</option>`
            ).join('')}
          </select>
        </div>
        <div class="form-group"><label>Paid To</label>
          <input id="eePaidTo" placeholder="Vendor / Shop name" />
        </div>
      </div>
      <div class="form-group"><label>Payment Mode</label>
        <select id="eeMode">
          <option value="">--</option>
          <option>Cash</option>
          <option>UPI</option>
          <option>Bank</option>
        </select>
      </div>
      <div class="form-group"><label>Notes</label>
        <textarea id="eeNotes" placeholder="Optional"></textarea>
      </div>
      <button onclick="saveEmpExpense()" style="width:100%;margin-top:10px;">
        💾 Save Expense
      </button>
      <div id="eeErr"></div>
    </div>
  `, 'emp-expenses');
}

async function saveEmpExpense() {
  const _btn = document.querySelector('button[onclick="saveEmpExpense()"]');
  if (_btn) { if (_btn.disabled) return; _btn.disabled = true; _btn.textContent = '⏳ Saving...'; }

  const empId = document.getElementById('eeEmp').value;
  const date  = document.getElementById('eeDate').value;
  const cat   = document.getElementById('eeCat').value;
  const amt   = parseFloat(document.getElementById('eeAmt').value) || 0;
  const desc  = document.getElementById('eeDesc').value.trim();

  if (!empId || !date || !cat || amt <= 0 || !desc) {
    document.getElementById('eeErr').innerHTML =
      '<div class="error">Employee, Date, Category, Amount & Description required</div>';
    if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save Expense'; }
    return;
  }

  // 🚨 DUPLICATE DAILY EXPENSE CHECK
  const { data: existingEmpExps } = await sb.from('daily_expenses')
    .select('id, emp_id, expense_date, category, amount, description')
    .eq('emp_id', empId)
    .eq('expense_date', date)
    .eq('category', cat)
    .eq('amount', amt)
    .limit(1);

  if (existingEmpExps && existingEmpExps.length > 0) {
    const ok = confirm(
      `⚠️ DUPLICATE EXPENSE WARNING!\n\n` +
      `Date: ${date}\n` +
      `Category: ${cat}\n` +
      `Amount: ₹${amt.toLocaleString('en-IN')}\n` +
      `Description: "${existingEmpExps[0].description || desc}"\n\n` +
      `Is employee ke liye same date aur category me ₹${amt.toLocaleString('en-IN')} ka expense pehle se recorded hai.\n\n` +
      `Kya aap sach me duplicate expense add karna chahte hain?`
    );
    if (!ok) {
      if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save Expense'; }
      return;
    }
  }

  const { error } = await sb.from('daily_expenses').insert({
    emp_id:       empId,
    expense_date: date,
    category:     cat,
    amount:       amt,
    description:  desc,
    room_id:      document.getElementById('eeRoom').value || null,
    paid_to:      document.getElementById('eePaidTo').value.trim() || null,
    payment_mode: document.getElementById('eeMode').value || null,
    notes:        document.getElementById('eeNotes').value.trim() || null,
    created_by:   SESSION.userId || null
  });

  if (error) {
    document.getElementById('eeErr').innerHTML =
      `<div class="error">${error.message}</div>`;
    if (_btn) { _btn.disabled = false; _btn.textContent = '💾 Save Expense'; }
    return;
  }

  fsn.success('Success', '✅ Expense saved!');
  renderEmpExpenses();
}

async function editEmpExpense(id) {
  const { data: ex } = await sb.from('daily_expenses').select('*').eq('id', id).single();
  if (!ex) { fsn.error('Error', 'Not found'); return; }

  renderShell(`
    <div class="card">
      <h1>✏️ Edit Expense</h1>
      <button class="secondary btn-sm" onclick="renderEmpExpenses()">← Back</button>
    </div>
    <div class="card">
      <div class="form-grid">
        <div class="form-group"><label>Employee</label>
          <select id="eeEmp">
            ${(window._empExpEmps || []).map(e =>
              `<option value="${e.emp_id}" ${e.emp_id === ex.emp_id ? 'selected' : ''}>${e.name}</option>`
            ).join('')}
          </select>
        </div>
        <div class="form-group"><label>Date</label>
          <input id="eeDate" type="date" value="${ex.expense_date || ''}" />
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Category</label>
          <select id="eeCat">
            ${['🧹 Cleaning Supplies','🛒 Grocery/Food','🚗 Travel/Fuel','🔧 Maintenance','💡 Utilities','📱 Recharge/Internet','🎁 Guest Requests','📦 Other']
              .map(c => `<option value="${c}" ${c === ex.category ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label>Amount ₹</label>
          <input id="eeAmt" type="number" value="${ex.amount || 0}" />
        </div>
      </div>
      <div class="form-group"><label>Description</label>
        <textarea id="eeDesc">${ex.description || ''}</textarea>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Property</label>
          <select id="eeRoom">
            <option value="">General / All</option>
            ${(window._empExpRooms || []).map(r =>
              `<option value="${r.room_id}" ${r.room_id === ex.room_id ? 'selected' : ''}>${propLabel(r)}</option>`
            ).join('')}
          </select>
        </div>
        <div class="form-group"><label>Paid To</label>
          <input id="eePaidTo" value="${ex.paid_to || ''}" />
        </div>
      </div>
      <div class="form-group"><label>Payment Mode</label>
        <select id="eeMode">
          <option value="" ${!ex.payment_mode ? 'selected' : ''}>--</option>
          <option ${ex.payment_mode === 'Cash' ? 'selected' : ''}>Cash</option>
          <option ${ex.payment_mode === 'UPI' ? 'selected' : ''}>UPI</option>
          <option ${ex.payment_mode === 'Bank' ? 'selected' : ''}>Bank</option>
        </select>
      </div>
      <div class="form-group"><label>Notes</label>
        <textarea id="eeNotes">${ex.notes || ''}</textarea>
      </div>
      <button onclick="updateEmpExpense(${id})" style="width:100%;margin-top:10px;">
        💾 Update
      </button>
      <div id="eeErr"></div>
    </div>
  `, 'emp-expenses');
}

async function updateEmpExpense(id) {
  const amt  = parseFloat(document.getElementById('eeAmt').value) || 0;
  const desc = document.getElementById('eeDesc').value.trim();
  if (!desc || amt <= 0) {
    document.getElementById('eeErr').innerHTML =
      '<div class="error">Amount & Description required</div>';
    return;
  }

  const { error } = await sb.from('daily_expenses').update({
    emp_id:       document.getElementById('eeEmp').value || null,
    expense_date: document.getElementById('eeDate').value || null,
    category:     document.getElementById('eeCat').value || null,
    amount:       amt,
    description:  desc,
    room_id:      document.getElementById('eeRoom').value || null,
    paid_to:      document.getElementById('eePaidTo').value.trim() || null,
    payment_mode: document.getElementById('eeMode').value || null,
    notes:        document.getElementById('eeNotes').value.trim() || null
  }).eq('id', id);

  if (error) {
    document.getElementById('eeErr').innerHTML =
      `<div class="error">${error.message}</div>`;
    return;
  }

  fsn.success('Success', '✅ Updated!');
  renderEmpExpenses();
}

async function delEmpExpense(id) {
  if (!confirm('Delete this expense?')) return;
  const { error } = await sb.from('daily_expenses').delete().eq('id', id);
  if (error) { fsn.error('Error', '❌ ' + error.message); return; }
  fsn.success('Success', '✅ Deleted');
  renderEmpExpenses();
}

// ============ EMPLOYEE DETAIL MODAL ============
async function showEmpDetailModal(empId) {
  const [{ data: emp }, { data: sals }, { data: advs }, { data: exps }, { data: att }, { data: tasks }] = await Promise.all([
    sb.from('employees').select('*').eq('emp_id', empId).single(),
    sb.from('salary_tracker').select('*').eq('emp_id', empId).order('month', { ascending: false }),
    sb.from('advance_tracker').select('*').eq('emp_id', empId).order('date_given', { ascending: false }),
    sb.from('daily_expenses').select('*').eq('emp_id', empId).order('expense_date', { ascending: false }).limit(50),
    sb.from('attendance_log').select('status, att_date').eq('emp_id', empId).gte('att_date', new Date().toISOString().slice(0,7) + '-01'),
    sb.from('employee_tasks').select('*').eq('emp_id', empId).order('assigned_date', { ascending: false }).limit(20)
  ]);

  if (!emp) { fsn.error('Error', 'Employee not found'); return; }

  const totalDue = (sals || []).reduce((s, r) => s + (r.salary_due || 0), 0);
  const totalPaid = (sals || []).reduce((s, r) => s + (r.salary_paid || 0), 0);
  const salBalance = totalDue - totalPaid;

  const totalAdvGiven = (advs || []).reduce((s, r) => s + (r.advance_amount || 0), 0);
  const totalAdvRepaid = (advs || []).reduce((s, r) => s + (r.repaid_amount || 0), 0);
  const advBalance = totalAdvGiven - totalAdvRepaid;

  const totalGenExp = (exps || []).reduce((s, r) => s + (r.amount || 0), 0);

  const presentDays = (att || []).filter(a => a.status === 'Present').length;
  const absentDays = (att || []).filter(a => a.status === 'Absent').length;

  const pendingTasks = (tasks || []).filter(t => t.status === 'Pending').length;

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:700px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2>👤 ${emp.name}</h2>
      <div class="sub">${emp.role || '-'} · 📞 ${emp.phone || '-'} · <span class="badge ${(emp.status === 'Active' || emp.is_active === true) ? 'green' : 'red'}">${(emp.status === 'Active' || emp.is_active === true) ? 'Active' : 'Disabled'}</span></div>

      <div class="stat-grid" style="margin-top:12px;">
        <div class="stat-card" style="border-left:4px solid var(--red);">
          <div class="stat-num" style="color:var(--red);font-size:18px;">₹${salBalance.toLocaleString('en-IN')}</div>
          <div class="stat-label">Salary Pending</div>
        </div>
        <div class="stat-card" style="border-left:4px solid var(--red);">
          <div class="stat-num" style="color:var(--red);font-size:18px;">₹${advBalance.toLocaleString('en-IN')}</div>
          <div class="stat-label">Advance Due</div>
        </div>
        <div class="stat-card" style="border-left:4px solid var(--blue);">
          <div class="stat-num" style="color:var(--blue);font-size:18px;">₹${totalGenExp.toLocaleString('en-IN')}</div>
          <div class="stat-label">Staff Expense</div>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-card" style="border-left:4px solid var(--green);">
          <div class="stat-num" style="color:var(--green);">${presentDays}</div>
          <div class="stat-label">Present (${new Date().toISOString().slice(0,7)})</div>
        </div>
        <div class="stat-card" style="border-left:4px solid var(--red);">
          <div class="stat-num" style="color:var(--red);">${absentDays}</div>
          <div class="stat-label">Absent</div>
        </div>
        <div class="stat-card" style="border-left:4px solid var(--yellow);">
          <div class="stat-num" style="color:var(--yellow);">${pendingTasks}</div>
          <div class="stat-label">Pending Tasks</div>
        </div>
      </div>

      <div class="section-title" style="margin-top:14px;">💰 Salary History</div>
      ${(sals || []).length === 0 ? '<div class="sub">No records</div>' : `
        <div class="table-wrap"><table>
          <thead><tr><th>Month</th><th>Due</th><th>Paid</th><th>Balance</th></tr></thead>
          <tbody>${sals.map(r => {
            const b = (r.salary_due || 0) - (r.salary_paid || 0);
            return `<tr>
              <td>${r.month || '-'}</td>
              <td style="color:var(--red);">₹${(r.salary_due || 0).toLocaleString('en-IN')}</td>
              <td style="color:var(--green);">₹${(r.salary_paid || 0).toLocaleString('en-IN')}</td>
              <td style="color:${b > 0 ? 'var(--red)' : 'var(--green)'};">₹${b.toLocaleString('en-IN')}</td>
            </tr>`;
          }).join('')}</tbody>
        </table></div>`}

      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;flex-wrap:wrap;gap:6px;">
        <div class="section-title" style="margin:0;">💵 Advance History</div>
        ${(advs || []).length > 0 ? `
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn-sm" onclick="window.exportAdvancesCSV('${emp.emp_id}')" style="background:#059669;color:#fff;font-weight:700;border:none;border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer;">📥 Export CSV</button>
            <button type="button" class="btn-sm" onclick="window.printAdvancesReport('${emp.emp_id}')" style="background:#0F172A;color:#fff;font-weight:700;border:none;border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer;">📄 Print Slip</button>
            <button type="button" class="btn-sm" onclick="window.shareAdvancesWhatsApp('${emp.emp_id}')" style="background:#16A34A;color:#fff;font-weight:700;border:none;border-radius:6px;padding:4px 10px;font-size:11px;cursor:pointer;">💬 WhatsApp</button>
          </div>
        ` : ''}
      </div>
      ${(advs || []).length === 0 ? '<div class="sub">No advances</div>' : `
        <div class="table-wrap"><table>
          <thead><tr><th>Date</th><th>Given</th><th>Repaid</th><th>Balance</th><th>Reason</th></tr></thead>
          <tbody>${advs.map(r => {
            const b = (r.advance_amount || 0) - (r.repaid_amount || 0);
            return `<tr>
              <td style="font-size:12px;">${r.date_given || '-'}</td>
              <td style="color:var(--red);">₹${(r.advance_amount || 0).toLocaleString('en-IN')}</td>
              <td style="color:var(--green);">₹${(r.repaid_amount || 0).toLocaleString('en-IN')}</td>
              <td style="color:${b > 0 ? 'var(--red)' : 'var(--green)'};">₹${b.toLocaleString('en-IN')}</td>
              <td style="font-size:12px;">${r.reason || '-'}</td>
            </tr>`;
          }).join('')}</tbody>
          <tfoot style="background:#F8FAFC;font-weight:700;border-top:2px solid #CBD5E1;">
            <tr>
              <td style="padding:6px 8px;font-weight:800;">Total:</td>
              <td style="color:var(--red);padding:6px 8px;font-weight:800;">₹${totalAdvGiven.toLocaleString('en-IN')}</td>
              <td style="color:var(--green);padding:6px 8px;font-weight:800;">₹${totalAdvRepaid.toLocaleString('en-IN')}</td>
              <td style="color:${advBalance > 0 ? 'var(--red)' : 'var(--green)'};padding:6px 8px;font-weight:900;">₹${advBalance.toLocaleString('en-IN')}</td>
              <td></td>
            </tr>
          </tfoot>
        </table></div>`}

      <div class="section-title" style="margin-top:14px;">🧾 Staff Expenses</div>
      ${(exps || []).length === 0 ? '<div class="sub">No expenses</div>' : `
        <div class="table-wrap"><table>
          <thead><tr><th>Date</th><th>Category</th><th>Property</th><th>Amount</th><th>Description</th></tr></thead>
          <tbody>${exps.map(r => `
            <tr>
              <td style="font-size:12px;">${r.expense_date || '-'}</td>
              <td><span class="badge yellow">${r.category || '-'}</span></td>
              <td style="font-size:12px;">${r.room_id || 'General'}</td>
              <td style="color:var(--red);">₹${(r.amount || 0).toLocaleString('en-IN')}</td>
              <td style="font-size:12px;max-width:150px;">${r.description || '-'}</td>
            </tr>
          `).join('')}</tbody>
        </table></div>`}

      <div class="btn-row" style="margin-top:12px;">
        <button class="outline" onclick="this.closest('.modal-overlay').remove()">Close</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

console.log("✅ Employees Module v8 loaded");

// ============================================================
// 💰 EMPLOYEE PAY REPORT (Per-Flat Cleaners + Fixed Monthly Staff)
// Compares: Earned (Flats or Salary) vs Paid vs Advance vs Balance
// Filters: Excludes fired/disabled staff by default, supports Custom Date Range
// ============================================================
async function renderEmployeePayReport() {
  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = today.slice(0, 7) + '-01';

  const fromKey = 'tuhh_epr_from';
  const toKey   = 'tuhh_epr_to';
  const typeKey = 'tuhh_epr_type';
  const inactKey = 'tuhh_epr_show_inact';

  // Owner note (1 Jan 2027): sab calculation 1 Jan 2027 se start.
  // Usse pehle ka data touch nahi hoga aur calculation me count bhi nahi hoga.
  const CALC_START = '2027-01-01';
  let dateFrom  = sessionStorage.getItem(fromKey) || firstOfMonth;
  let dateTo    = sessionStorage.getItem(toKey)   || today;
  if (dateFrom < CALC_START) dateFrom = CALC_START;
  if (dateTo < CALC_START) dateTo = today;
  let typeFilter = sessionStorage.getItem(typeKey) || 'ALL';
  let showInactive = sessionStorage.getItem(inactKey) === 'true';

  renderShell('<div class="loading">Loading Employee Pay Report...</div>', 'employee-pay-report');

  try {
    const [
      { data: emps, error: empErr },
      { data: tasks, error: taskErr },
      { data: salaries, error: salErr },
      { data: advances, error: advErr },
      { data: attendance }
    ] = await Promise.all([
      sb.from('employees').select('emp_id,name,role,per_flat_rate,employee_type,monthly_salary,status,is_active,phone').order('name'),
      sb.from('employee_tasks').select('emp_id,status,assigned_date,task_type').gte('assigned_date', dateFrom).lte('assigned_date', dateTo),
      sb.from('salary_tracker').select('emp_id,salary_due,salary_paid,payment_date,month,is_opening_balance'),
      sb.from('advance_tracker').select('emp_id,advance_amount,repaid_amount,date_given,reason,is_deducted,deducted_in_month'),
      sb.from('attendance_log').select('emp_id,status,att_date').gte('att_date', dateFrom).lte('att_date', dateTo)
    ]);

    if (empErr) console.error('Error fetching employees:', empErr);
    if (advErr) console.error('Error fetching advance_tracker:', advErr);
    if (salErr) console.error('Error fetching salary_tracker:', salErr);

    // 1. Filter out fired/disabled/inactive staff unless explicitly requested
    const allEmps = emps || [];
    const activeStaff = allEmps.filter(isEmployeeActive);
    const inactiveStaff = allEmps.filter(e => !isEmployeeActive(e));
    const targetEmps = showInactive ? allEmps : activeStaff;

    // 2. Build tasks map for date range
    const tasksByEmp = {};
    (tasks || []).forEach(t => {
      if (!tasksByEmp[t.emp_id]) tasksByEmp[t.emp_id] = [];
      tasksByEmp[t.emp_id].push(t);
    });

    // 3. Filter salaries within date range
    const salByEmp = {};
    (salaries || []).forEach(s => {
      if (s.is_opening_balance) return;
      const pDate = (s.payment_date || '').slice(0, 10);
      const isDateInRange = pDate && (pDate >= dateFrom && pDate <= dateTo);
      const isMonthInRange = s.month && (s.month >= dateFrom.slice(0,7) && s.month <= dateTo.slice(0,7));
      if (isDateInRange || (!pDate && isMonthInRange)) {
        salByEmp[s.emp_id] = (salByEmp[s.emp_id] || 0) + Number(s.salary_paid || 0);
      }
    });

    // 3b. Opening balance: pichhle month tak ka pending (Dec-2026 se Jan-2027 carry)
    const openingByEmp = {};
    (salaries || []).forEach(s => {
      // Sirf owner-set opening balance row count hoga (1 Jan 2027 se carry).
      // Purani salary payment rows opening me nahi judengi.
      if (s.is_opening_balance) {
        openingByEmp[s.emp_id] = (openingByEmp[s.emp_id] || 0) + Number(s.salary_due || 0) - Number(s.salary_paid || 0);
      }
    });
    const attByEmp = {};
    (attendance || []).forEach(a => { (attByEmp[a.emp_id] = attByEmp[a.emp_id] || []).push(a); });

    // 4. Advance split: period me diya gaya vs purana outstanding (salary/final-payment entries advance nahi)
    // Rule (owner, 1 Jan 2027): jitni salary banti hai utna salary payment, usse zyada mila to advance.
    const advGivenByEmp = {};
    const advPuranaByEmp = {};
    (advances || []).forEach(a => {
      const aDate = (a.date_given || '').slice(0, 10);
      const r = String(a.reason || '').toUpperCase();
      const isSalaryEntry = r.includes('SALARY') || r.includes('FINAL PAYMENT');
      const nonDeduct = r.includes('[PETROL]') || r.includes('[RAPIDO]') || r.includes('[ITEMS]') || r.includes('NON-DEDUCTIBLE');
      if (!aDate || aDate < CALC_START || aDate > dateTo || nonDeduct) return; // 1 Jan 2027 se pehle ka data count nahi
      const pending = Math.max(0, Number(a.advance_amount || 0) - Number(a.repaid_amount || 0));
      // Payment jahan se bhi ho link rahe: advance entry me 'Salary Paid' likha hai
      // to wo salary payment hai, gayab nahi hoga aur advance me double bhi nahi hoga.
      if (isSalaryEntry) {
        if (aDate >= dateFrom) salByEmp[a.emp_id] = (salByEmp[a.emp_id] || 0) + pending;
        return;
      }
      if (aDate >= dateFrom) {
        // Is period me diya advance total mila me count hoga (settle ho gaya ho tab bhi)
        advGivenByEmp[a.emp_id] = (advGivenByEmp[a.emp_id] || 0) + pending;
      } else if (!a.is_deducted || a.deducted_in_month === dateFrom.slice(0,7)) {
        // Purana advance jo is month ki salary se minus hona hai
        advPuranaByEmp[a.emp_id] = (advPuranaByEmp[a.emp_id] || 0) + pending;
      }
    });

    // Calculate days in period for pro-rata fixed salary
    const dFrom = new Date(dateFrom);
    const dTo = new Date(dateTo);
    const diffDays = Math.max(1, Math.round((dTo - dFrom) / (1000 * 60 * 60 * 24)) + 1);

    // Grand totals
    let grandFlats = 0;
    let grandEarned = 0;
    let grandPaid = 0;
    let grandAdv = 0;
    let grandOpening = 0;
    let grandAdvGiven = 0;
    let countedEmployees = 0;

    // Prepare processed list
    const processed = [];

    targetEmps.forEach(e => {
      const savedType = localStorage.getItem('tuhh_emp_type_' + e.emp_id);
      const isPerFlat = isEmpCleanerPieceRate(e);

      // Apply type filter
      if (typeFilter === 'per_flat' && !isPerFlat) return;
      if (typeFilter === 'monthly' && isPerFlat) return;

      const isActive = isEmployeeActive(e);
      const empTasks = tasksByEmp[e.emp_id] || [];
      const doneFlats = empTasks.filter(t => t.status === 'Completed' && t.task_type === 'Cleaning').length;
      const pendFlats = empTasks.filter(t => t.status === 'Pending').length;

      let earned = 0;
      let rateDisplay = '';
      let workDetails = '';

      if (isPerFlat) {
        const rate = Number(e.per_flat_rate) > 0 ? Number(e.per_flat_rate) : 133;
        earned = doneFlats * rate;
        rateDisplay = `₹${rate}/flat`;
        workDetails = `${doneFlats} flats cleaned`;
        grandFlats += doneFlats;
      } else {
        const mSal = Number(e.monthly_salary) || 0;
        rateDisplay = `₹${mSal.toLocaleString('en-IN')}/mo`;
        const att = attByEmp[e.emp_id] || [];
        const present = att.filter(a => a.status === 'Present').length;
        const absent = att.filter(a => a.status === 'Absent').length;
        const half = att.filter(a => a.status === 'Half Day').length;
        // Owner rule (1 Jan 2027): earned sirf attendance ke hisab se.
        // 1 din kaam = 1 din ki salary. Attendance mark nahi = earned 0, full month assume nahi.
        // Divisor 30 (purana consistent rule): per day = monthly salary / 30.
        const perDay = mSal / 30;
        const workedDays = present + half * 0.5;
        earned = Math.min(mSal, Math.round(perDay * workedDays));
        workDetails = att.length
          ? `${workedDays} din present${half ? ' (' + half + ' half)' : ''}${absent ? ' · ' + absent + ' absent' : ''} @ ₹${Math.round(perDay).toLocaleString('en-IN')}/din (salary ÷ 30)`
          : `Attendance mark nahi · earned ₹0 (@ ₹${Math.round(perDay).toLocaleString('en-IN')}/din, salary ÷ 30)`;
      }

      const salaryPayments = salByEmp[e.emp_id] || 0;
      const advanceGiven = advGivenByEmp[e.emp_id] || 0;
      const puranaAdvance = advPuranaByEmp[e.emp_id] || 0;
      const opening = openingByEmp[e.emp_id] || 0;
      const due = opening + earned;
      const totalRcvd = salaryPayments + advanceGiven;
      // Owner rule: due tak salary payment, due se zyada mila to advance
      const paid = Math.min(totalRcvd, Math.max(due, 0));
      const advanceExtra = Math.max(0, totalRcvd - Math.max(due, 0));
      const advance = puranaAdvance + advanceExtra;
      const balance = due - totalRcvd - puranaAdvance;

      grandEarned += earned;
      grandPaid += salaryPayments;
      grandAdv += advance;
      grandOpening += opening;
      grandAdvGiven += advanceGiven;
      countedEmployees++;

      processed.push({
        ...e,
        isPerFlat,
        isActive,
        doneFlats,
        pendFlats,
        rateDisplay,
        workDetails,
        earned,
        opening,
        due,
        paid,
        salaryPayments,
        advanceGiven,
        advanceExtra,
        puranaAdvance,
        advance,
        totalRcvd,
        balance
      });
    });

    const grandBalance = processed.reduce((sum, i) => sum + i.balance, 0);
    const grandBalColor = grandBalance > 0 ? '#B91C1C' : grandBalance < 0 ? '#B45309' : '#059669';

    // Store in window for CSV export
    window._currentPayReportData = {
      dateFrom,
      dateTo,
      items: processed
    };

    const rows = processed.map(item => {
      const balColor = item.balance > 0 ? '#7A1F2B' : item.balance < 0 ? '#9A6B1F' : '#5F7052';
      const balLabel = item.balance > 0 ? `₹${item.balance.toLocaleString('en-IN')} बाकी ` :
                       item.balance < 0 ? `₹${Math.abs(item.balance).toLocaleString('en-IN')} ज़्यादा दिया ` :
                                          'Clear';

      const typeBadge = item.isPerFlat ?
        `<span style="font-size:10px;font-weight:700;color:#8A6414;background:#FBF3DF;border:1px solid #E8D5A8;padding:2px 6px;border-radius:12px;">Per-Flat</span>` :
        `<span style="font-size:10px;font-weight:700;color:#3A071E;background:#FBF3DF;border:1px solid #E8D5A8;padding:2px 6px;border-radius:12px;">Fixed Monthly</span>`;

      return `
        <tr style="border-bottom:1px solid var(--border);background:${item.isActive ? 'transparent' : '#FBF3EC'};">
          <td style="padding:10px 8px;">
            <div style="font-weight:700;font-size:13.5px;color:var(--dark);">${escapeHtml(item.name)}</div>
            <div style="display:flex;align-items:center;gap:5px;margin-top:2px;flex-wrap:wrap;">
              ${getEmpRoleBadge(item.role)}
              ${typeBadge}
              ${!item.isActive ? '<span style="font-size:9.5px;color:#9B2226;background:#F7E3E0;padding:1px 5px;border-radius:4px;font-weight:800;">DISABLED / FIRED</span>' : ''}
            </div>
          </td>
          <td style="text-align:center;padding:10px 8px;">
            ${item.isPerFlat ? `
              <span style="font-size:18px;font-weight:800;color:#4A1228;">${item.doneFlats}</span>
              <div style="font-size:10px;color:var(--muted);font-weight:600;">flats</div>
              ${item.pendFlats > 0 ? `<div style="font-size:10px;color:#9A6B1F;font-weight:600;">${item.pendFlats} pend</div>` : ''}
            ` : `
              <span style="font-size:13px;font-weight:700;color:#3D2C2C;">${item.workDetails}</span>
            `}
          </td>
          <td style="text-align:center;padding:10px 8px;color:#8A7A72;font-weight:700;font-size:12.5px;">${item.rateDisplay}</td>
          <td style="text-align:right;padding:10px 8px;color:#8A6414;font-weight:700;font-size:13px;white-space:nowrap;">₹${item.opening.toLocaleString('en-IN')}
            <button class="btn-sm" style="background:#FBF3DF;color:#6B4E12;padding:2px 7px;font-size:10.5px;font-weight:800;border:1px solid #E8D5A8;border-radius:6px;cursor:pointer;margin-left:4px;"
              onclick="editOpeningBalance('${item.emp_id}','${escapeHtml(item.name).replace(/'/g,"\\'")}',${item.opening})" title="Opening balance set karo">Set</button>
          </td>
          <td style="text-align:right;padding:10px 8px;font-weight:800;color:#3A071E;font-size:14px;">₹${item.earned.toLocaleString('en-IN')}</td>
          <td style="text-align:right;padding:10px 8px;color:#5F7052;font-weight:700;font-size:13px;">₹${item.salaryPayments.toLocaleString('en-IN')}</td>
          <td style="text-align:right;padding:10px 8px;color:#9A6B1F;font-weight:700;font-size:13px;">₹${item.advanceGiven.toLocaleString('en-IN')}</td>
          <td style="text-align:right;padding:10px 8px;color:#9B2226;font-weight:800;font-size:13px;">₹${item.advance.toLocaleString('en-IN')}</td>
          <td style="text-align:right;padding:10px 8px;font-weight:800;color:${balColor};font-size:13px;">${balLabel}</td>
          <td style="text-align:center;padding:10px 8px;white-space:nowrap;">
            <button class="btn-sm" style="background:#4A1228;color:#fff;padding:4px 9px;font-size:11px;font-weight:700;border:none;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:3px;"
              onclick="printEmployeePaySlip('${item.emp_id}')" title="Print or Save PDF Salary Slip">
              <span>📄</span> PDF Slip
            </button>
            <button class="btn-sm" style="background:#8A6414;color:#fff;padding:4px 8px;font-size:11px;font-weight:700;border:none;border-radius:6px;cursor:pointer;margin-left:4px;"
              onclick="shareEmployeePaySlip('${item.emp_id}')" title="Send WhatsApp Salary Slip">
              <span>📲</span>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    // 📱 Native Mobile Staff Cards for high-end phone experience
    const mobileCards = processed.map(item => {
      const balColor = item.balance > 0 ? '#7A1F2B' : item.balance < 0 ? '#9A6B1F' : '#5F7052';
      const balBadge = item.balance > 0 ? `<span style="background:#F7E3E0;color:#7A1F2B;font-weight:800;padding:3px 8px;border-radius:6px;font-size:11.5px;">₹${item.balance.toLocaleString('en-IN')} बाकी </span>` :
                       item.balance < 0 ? `<span style="background:#FBF3DF;color:#6B4E12;font-weight:800;padding:3px 8px;border-radius:6px;font-size:11.5px;">₹${Math.abs(item.balance).toLocaleString('en-IN')} ज़्यादा </span>` :
                                          `<span style="background:#EDF2E6;color:#4E6440;font-weight:800;padding:3px 8px;border-radius:6px;font-size:11.5px;">Clear</span>`;

      const typeBadge = item.isPerFlat ?
        `<span style="font-size:10px;font-weight:700;color:#8A6414;background:#FBF3DF;border:1px solid #E8D5A8;padding:2px 6px;border-radius:12px;">Per-Flat</span>` :
        `<span style="font-size:10px;font-weight:700;color:#3A071E;background:#FBF3DF;border:1px solid #E8D5A8;padding:2px 6px;border-radius:12px;">Fixed</span>`;

      return `
        <div class="card" style="padding:14px;border-radius:14px;border-left:4px solid ${item.balance > 0 ? '#9B2226' : item.balance < 0 ? '#C9973F' : '#7C8B6F'};margin-bottom:10px;background:${item.isActive ? '#fff' : '#FBF3EC'};">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
            <div>
              <div style="font-weight:800;font-size:15px;color:var(--dark);">${escapeHtml(item.name)}</div>
              <div style="display:flex;align-items:center;gap:5px;margin-top:3px;flex-wrap:wrap;">
                ${getEmpRoleBadge(item.role)}
                ${typeBadge}
                ${!item.isActive ? '<span style="font-size:9.5px;color:#9B2226;background:#F7E3E0;padding:1px 5px;border-radius:4px;font-weight:800;">FIRED</span>' : ''}
              </div>
            </div>
            <div>${balBadge}</div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0;background:#FBF8F3;padding:10px;border-radius:10px;border:1px solid #EADFC8;">
            <div>
              <div style="font-size:10px;font-weight:700;color:#8A7A72;text-transform:uppercase;">Work Done</div>
              <div style="font-size:13px;font-weight:800;color:#3D2C2C;margin-top:2px;">
                ${item.isPerFlat ? `${item.doneFlats} flats <span style="font-size:10.5px;color:#8A7A72;">(@ ${item.rateDisplay})</span>` : `${item.workDetails}`}
              </div>
            </div>
            <div>
              <div style="font-size:10px;font-weight:700;color:#8A7A72;text-transform:uppercase;">Gross Earned</div>
              <div style="font-size:14px;font-weight:900;color:#3A071E;margin-top:2px;">₹${item.earned.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div style="font-size:10px;font-weight:700;color:#8A7A72;text-transform:uppercase;">Opening Balance</div>
              <div style="font-size:13px;font-weight:800;color:#8A6414;margin-top:2px;">₹${item.opening.toLocaleString('en-IN')}
                <button type="button" style="background:#FBF3DF;color:#6B4E12;padding:2px 8px;font-size:10.5px;font-weight:800;border:1px solid #E8D5A8;border-radius:6px;cursor:pointer;margin-left:4px;"
                  onclick="editOpeningBalance('${item.emp_id}','${escapeHtml(item.name).replace(/'/g,"\\'")}',${item.opening})">Set</button>
              </div>
            </div>
            <div>
              <div style="font-size:10px;font-weight:700;color:#8A7A72;text-transform:uppercase;">Salary Paid</div>
              <div style="font-size:13px;font-weight:800;color:#5F7052;margin-top:2px;">₹${item.salaryPayments.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div style="font-size:10px;font-weight:700;color:#8A7A72;text-transform:uppercase;">Advance Diya</div>
              <div style="font-size:13px;font-weight:800;color:#9A6B1F;margin-top:2px;">₹${item.advanceGiven.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <div style="font-size:10px;font-weight:700;color:#8A7A72;text-transform:uppercase;">Advance Outstanding</div>
              <div style="font-size:13px;font-weight:800;color:#9B2226;margin-top:2px;">₹${item.advance.toLocaleString('en-IN')}</div>
            </div>
          </div>

          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="btn-sm" style="flex:1;background:#4A1228;color:#fff;padding:8px 12px;font-size:12px;font-weight:800;border:none;border-radius:8px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;"
              onclick="printEmployeePaySlip('${item.emp_id}')">
              PDF Salary Slip
            </button>
            <button type="button" class="btn-sm" style="background:#8A6414;color:#fff;padding:8px 14px;font-size:12px;font-weight:800;border:none;border-radius:8px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;"
              onclick="shareEmployeePaySlip('${item.emp_id}')" title="Share WhatsApp Slip">
              WhatsApp
            </button>
          </div>
        </div>
      `;
    }).join('');

    renderShell(`
      <style>
        .epr-mobile-cards { display: none; }
        .epr-desktop-table { display: block; }
        .epr-head { border-top: 4px solid #C9973F; }
        .epr-head h1 { letter-spacing: .2px; }
        .epr-kpis .card { border-radius: 14px; padding: 14px 10px !important; }
        .epr-table th { text-transform: uppercase; letter-spacing: .6px; font-size: 10.5px !important; padding: 12px 8px !important; }
        .epr-table tbody tr:hover { background: #FBF6EA !important; }
        .epr-table td { padding: 12px 8px !important; }
        .epr-note li { margin-bottom: 3px; }
        @media (max-width: 768px) {
          .epr-mobile-cards { display: flex; flex-direction: column; gap: 8px; }
          .epr-desktop-table { display: none; }
          .epr-view-toggle { display: inline-flex !important; }
          .epr-kpis { grid-template-columns: repeat(2, 1fr) !important; }
          .epr-head { padding: 14px !important; }
        }
      </style>

      <!-- Header -->
      <div class="card epr-head" style="padding:18px;border-radius:16px;margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <h1 style="margin:0;font-size:clamp(18px, 4.5vw, 22px);font-weight:800;color:var(--dark);">Employee Pay Report</h1>
            <div class="sub" style="margin-top:2px;font-size:12px;">
              Per-Flat Cleaners + Fixed Monthly Staff &bull; <strong>${dateFrom} to ${dateTo}</strong>
            </div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <button class="btn-sm" style="background:#4A1228;color:#fff;font-weight:800;padding:7px 14px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;gap:5px;"
              onclick="downloadEmployeePayReportPDF()" title="PDF Report download karo">
              PDF Report
            </button>
            <button class="btn-sm" style="background:#5F7052;color:#fff;font-weight:700;padding:7px 12px;border-radius:8px;border:none;cursor:pointer;"
              onclick="exportEmployeePayReportCSV()">
              CSV
            </button>
            <button class="btn-sm outline" onclick="renderEmployeePayReport()"></button>
          </div>
        </div>

        <!-- Filter Controls -->
        <div style="display:flex;align-items:stretch;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:14px;padding:12px;background:#FBF8F3;border-radius:10px;border:1px solid var(--border);">
          <!-- Date Range Controls -->
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:1;">
            <span style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;">Dates:</span>
            <input type="date" id="eprFrom" value="${dateFrom}" min="2027-01-01" max="${today}"
              style="padding:6px 9px;border-radius:7px;border:1px solid var(--border);font-size:12.5px;font-weight:600;"
              onchange="sessionStorage.setItem('tuhh_epr_from',this.value);renderEmployeePayReport();" />
            <span style="color:var(--muted);font-weight:700;font-size:12px;">to</span>
            <input type="date" id="eprTo" value="${dateTo}" min="2027-01-01" max="${today}"
              style="padding:6px 9px;border-radius:7px;border:1px solid var(--border);font-size:12.5px;font-weight:600;"
              onchange="sessionStorage.setItem('tuhh_epr_to',this.value);renderEmployeePayReport();" />

            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              <button class="btn-sm" style="font-size:11px;background:#3A071E;color:#fff;padding:5px 9px;border-radius:6px;border:none;"
                onclick="sessionStorage.setItem('tuhh_epr_from','${today.slice(0,7)}-01');sessionStorage.setItem('tuhh_epr_to','${today}');renderEmployeePayReport();">This Month</button>
              <button class="btn-sm" style="font-size:11px;background:#8A6414;color:#fff;padding:5px 9px;border-radius:6px;border:none;"
                onclick="sessionStorage.setItem('tuhh_epr_from','${new Date(new Date().setDate(new Date().getDate()-29)).toISOString().slice(0,10)}');sessionStorage.setItem('tuhh_epr_to','${today}');renderEmployeePayReport();">Last 30 Days</button>
            </div>
          </div>

          <!-- Type & Status Filters -->
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <select onchange="sessionStorage.setItem('tuhh_epr_type',this.value);renderEmployeePayReport();"
              style="padding:6px 9px;border-radius:7px;border:1px solid var(--border);font-size:12px;font-weight:600;">
              <option value="ALL" ${typeFilter==='ALL'?'selected':''}>All Staff Types</option>
              <option value="per_flat" ${typeFilter==='per_flat'?'selected':''}>Per-Flat Staff Only</option>
              <option value="monthly" ${typeFilter==='monthly'?'selected':''}>Fixed Monthly Staff Only</option>
            </select>

            <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;color:#8A7A72;cursor:pointer;user-select:none;">
              <input type="checkbox" id="eprShowInactive" ${showInactive ? 'checked' : ''}
                onchange="sessionStorage.setItem('tuhh_epr_show_inact', this.checked);renderEmployeePayReport();" />
              <span>Include Fired (${inactiveStaff.length})</span>
            </label>
          </div>
        </div>
      </div>

      <!-- KPI Ribbon -->
      <div class="epr-kpis" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:12px;">
        <div class="card" style="padding:10px;text-align:center;border-left:4px solid #4A1228;">
          <div style="font-size:22px;font-weight:800;color:#4A1228;">${countedEmployees}</div>
          <div style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;">Active Staff</div>
        </div>
        <div class="card" style="padding:10px;text-align:center;border-left:4px solid #8A6414;">
          <div style="font-size:22px;font-weight:800;color:#8A6414;">${grandFlats}</div>
          <div style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;">Flats Cleaned</div>
        </div>
        <div class="card" style="padding:10px;text-align:center;border-left:4px solid #3A071E;">
          <div style="font-size:18px;font-weight:800;color:#3A071E;">₹${grandEarned.toLocaleString('en-IN')}</div>
          <div style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;">Total Earned</div>
        </div>
        <div class="card" style="padding:10px;text-align:center;border-left:4px solid #5F7052;">
          <div style="font-size:18px;font-weight:800;color:#5F7052;">₹${grandPaid.toLocaleString('en-IN')}</div>
          <div style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;">Salary Paid</div>
        </div>
        <div class="card" style="padding:10px;text-align:center;border-left:4px solid #9A6B1F;">
          <div style="font-size:18px;font-weight:800;color:#9A6B1F;">₹${grandAdv.toLocaleString('en-IN')}</div>
          <div style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;">Advance Outstanding</div>
        </div>
        <div class="card" style="padding:10px;text-align:center;border-left:4px solid ${grandBalColor};">
          <div style="font-size:18px;font-weight:800;color:${grandBalColor};">₹${Math.abs(grandBalance).toLocaleString('en-IN')}</div>
          <div style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;">${grandBalance > 0 ? 'Total Baki ' : grandBalance < 0 ? 'ज़्यादा दिया ' : 'All Clear ✅'}</div>
        </div>
      </div>

      <!-- 📱 Native Mobile Staff Cards View -->
      <div class="epr-mobile-cards">
        ${mobileCards || '<div class="card" style="padding:20px;text-align:center;color:var(--muted);">No staff found matching current filters.</div>'}
      </div>

      <!-- Desktop Table View -->
      <div class="epr-desktop-table card" style="padding:0;overflow:hidden;border-radius:14px;">
        <div style="overflow-x:auto;-webkit-overflow-scrolling:touch;">
          <table class="epr-table" style="width:100%;border-collapse:collapse;min-width:980px;">
            <thead>
              <tr style="background:#F6EEDD;border-bottom:2px solid var(--border);">
                <th style="padding:10px 8px;text-align:left;font-size:11.5px;color:var(--muted);">Employee</th>
                <th style="padding:10px 8px;text-align:center;font-size:11.5px;color:var(--muted);">Work / Flats</th>
                <th style="padding:10px 8px;text-align:center;font-size:11.5px;color:var(--muted);">Salary Rate</th>
                <th style="padding:10px 8px;text-align:right;font-size:11.5px;color:var(--muted);">Opening Balance</th>
                <th style="padding:10px 8px;text-align:right;font-size:11.5px;color:var(--muted);">Salary Earned</th>
                <th style="padding:10px 8px;text-align:right;font-size:11.5px;color:var(--muted);">Salary Paid</th>
                <th style="padding:10px 8px;text-align:right;font-size:11.5px;color:var(--muted);">Advance Diya</th>
                <th style="padding:10px 8px;text-align:right;font-size:11.5px;color:var(--muted);">Advance Outstanding</th>
                <th style="padding:10px 8px;text-align:right;font-size:11.5px;color:var(--muted);">Net Payable</th>
                <th style="padding:10px 8px;text-align:center;font-size:11.5px;color:var(--muted);">📲</th>
              </tr>
            </thead>
            <tbody>
              ${rows || '<tr><td colspan="11" style="padding:28px;text-align:center;color:var(--muted);">No active staff found matching current filters.</td></tr>'}
            </tbody>
            <tfoot>
              <tr style="background:#FBF8F3;border-top:2px solid var(--border);font-weight:800;">
                <td style="padding:10px 8px;font-size:13px;">GRAND TOTAL (${countedEmployees} Staff)</td>
                <td style="text-align:center;padding:10px 8px;color:#8A6414;font-size:16px;">${grandFlats > 0 ? `${grandFlats} flats` : '-'}</td>
                <td></td>
                <td style="text-align:right;padding:10px 8px;color:#8A6414;font-size:13px;">₹${grandOpening.toLocaleString('en-IN')}</td>
                <td style="text-align:right;padding:10px 8px;color:#3A071E;font-size:14px;">₹${grandEarned.toLocaleString('en-IN')}</td>
                <td style="text-align:right;padding:10px 8px;color:#5F7052;font-size:13px;">₹${grandPaid.toLocaleString('en-IN')}</td>
                <td style="text-align:right;padding:10px 8px;color:#9A6B1F;font-size:13px;">₹${grandAdvGiven.toLocaleString('en-IN')}</td>
                <td style="text-align:right;padding:10px 8px;color:#9B2226;font-size:13px;">₹${grandAdv.toLocaleString('en-IN')}</td>
                <td style="text-align:right;padding:10px 8px;color:${grandBalColor};font-size:14px;">
                  ${grandBalance > 0 ? `₹${grandBalance.toLocaleString('en-IN')} बाकी` : grandBalance < 0 ? `₹${Math.abs(grandBalance).toLocaleString('en-IN')} ज़्यादा` : 'Clear'}
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- Explanatory note -->
      <div class="epr-note" style="margin-top:12px;padding:14px 16px;background:#FBF8F3;border-radius:12px;border:1px solid #EADFC8;font-size:12.5px;line-height:1.6;color:#5C4A42;">
        <strong>Calculation Rules:</strong>
        <ul style="margin:4px 0 0 16px;padding:0;">
          <li><strong>Per-Flat Staff:</strong> Earned = Completed Flats × Rate per flat.</li>
          <li><strong>Fixed Monthly Staff:</strong> Earned = (Monthly salary ÷ 30) × present din. Attendance mark nahi to earned ₹0.</li>
          <li><strong>Opening Balance:</strong> Owner Set button se har employee ka opening balance set kar sakta hai.</li>
          <li><strong>Salary Paid / Advance Diya:</strong> Payment jahan se bhi karo wahi dikhega — salary payment salary me, advance entry advance me. Advance entry me 'Salary Paid' likha hai to wo bhi salary payment me count hoga. Dono milakar Total Mila, double count nahi.</li>
          <li><strong>Advance Outstanding:</strong> Total Due se zyada mila hua hissa aage ki salary se minus hoga. Net Payable = Opening + Earned − Salary Paid − Advance Diya.</li>
          <li><strong style="color:#7A1F2B;">बाकी:</strong> Amount payable to employee (Company due).</li>
          <li><strong style="color:#9A6B1F;">ज़्यादा दिया:</strong> Employee overpaid or advance balance recoverable.</li>
        </ul>
      </div>
    `, 'employee-pay-report');

  } catch(err) {
    console.error('Error rendering Employee Pay Report:', err);
    renderShell(`<div class="card" style="padding:20px;text-align:center;color:#9B2226;">
      <div style="font-size:18px;">❌ Error loading report</div>
      <div style="font-size:13px;margin-top:8px;">${err.message || err}</div>
      <button class="btn-sm" style="margin-top:12px;" onclick="renderEmployeePayReport()"> Retry</button>
    </div>`, 'employee-pay-report');
  }
}
window.renderEmployeePayReport = renderEmployeePayReport;
window.renderCleanerPayReport = renderEmployeePayReport; // Backward compatibility alias

// 📅 Opening balance set/edit (owner/admin/manager only)
window.editOpeningBalance = function(empId, empName, current) {
  const role = (typeof SESSION !== 'undefined' && SESSION.role) || '';
  if (!['developer', 'owner', 'admin', 'manager'].includes(role)) { alert('❌ Sirf owner/admin opening balance set kar sakta hai'); return; }
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.innerHTML = `
    <div class="modal-box" style="max-width:440px;border-radius:14px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <h2 style="margin:0 0 4px;font-size:19px;font-weight:800;">📅 Opening Balance — ${escapeHtml(empName)}</h2>
      <div style="font-size:13px;color:#6B7280;margin-bottom:14px;">1 Jan 2027 se carry hone wala pending balance. Salary baki hai to positive, zyada diya hai to negative likho. Abhi sabka ₹0 hai.</div>
      <div class="form-group">
        <label style="font-weight:700;">Opening Balance ₹</label>
        <input id="openingBalAmt" type="number" value="${Number(current) || 0}" style="width:100%;padding:10px;border:1.5px solid #D1D5DB;border-radius:8px;font-size:16px;font-weight:700;" />
      </div>
      <button onclick="window.saveOpeningBalance('${empId}')" style="width:100%;padding:12px;background:#7C3AED;color:#fff;border:none;border-radius:8px;font-weight:800;font-size:15px;cursor:pointer;margin-top:10px;">💾 Save Opening Balance</button>
    </div>`;
  document.body.appendChild(modal);
  document.getElementById('openingBalAmt')?.focus();
};

window.saveOpeningBalance = async function(empId) {
  const amt = parseFloat(document.getElementById('openingBalAmt').value);
  if (isNaN(amt)) { alert('⚠️ Valid amount likho'); return; }
  const note = 'Opening balance owner set 1 Jan 2027 se: ' + amt;
  const { data: existing } = await sb.from('salary_tracker').select('id').eq('emp_id', empId).eq('is_opening_balance', true).limit(1);
  let error;
  if (existing && existing.length) {
    ({ error } = await sb.from('salary_tracker').update({ salary_due: amt, salary_paid: 0, month: '2026-12', notes: note }).eq('id', existing[0].id));
  } else {
    ({ error } = await sb.from('salary_tracker').insert({ emp_id: empId, month: '2026-12', salary_due: amt, salary_paid: 0, payment_date: '2026-12-31', is_opening_balance: true, notes: note }));
  }
  if (error) { alert('❌ Error: ' + error.message); return; }
  document.querySelector('.modal-overlay')?.remove();
  if (window.fsn?.success) fsn.success('Opening Balance Saved', '✅ ₹' + amt.toLocaleString('en-IN') + ' set ho gaya');
  if (typeof renderEmployeePayReport === 'function' && location.hash.includes('employee-pay-report')) renderEmployeePayReport();
  else if (window.renderEmployeeLedger) renderEmployeeLedger();
};

// ============================================================
// 📲 SHARE WHATSAPP PAY SLIP
// ============================================================
window.shareEmployeePaySlip = function(empId) {
  const data = window._currentPayReportData;
  if (!data || !data.items) return;
  const item = data.items.find(i => i.emp_id === empId);
  if (!item) return;

  const todayStr = new Date().toLocaleDateString('en-IN');
  let msg = `📄 *Employee Pay Slip — TUHH*\n`;
  msg += `📅 Date: ${todayStr}\n`;
  msg += `🗓️ Period: *${data.dateFrom} to ${data.dateTo}*\n`;
  msg += `👤 Staff: *${item.name}*\n`;
  msg += `💼 Role / Type: *${item.role || 'Staff'}* (${item.isPerFlat ? 'Per-Flat Piece Rate' : 'Fixed Monthly'})\n\n`;

  if (item.isPerFlat) {
    msg += `🏠 Flats Cleaned: *${item.doneFlats}*\n`;
    msg += `💰 Rate: *${item.rateDisplay}*\n`;
  } else {
    msg += `💼 Salary Basis: *${item.rateDisplay}* (${item.workDetails})\n`;
  }

  msg += `📅 Opening Balance (pichhla baki): ₹${(item.opening||0).toLocaleString('en-IN')}\n`;
  msg += `📊 *Earned (is period): ₹${item.earned.toLocaleString('en-IN')}*\n`;
  msg += `🧮 *Total Due: ₹${((item.opening||0)+item.earned).toLocaleString('en-IN')}*\n\n`;
  msg += `✅ Salary Paid: ₹${(item.salaryPayments||0).toLocaleString('en-IN')}\n`;
  msg += `🔸 Advance Diya: ₹${(item.advanceGiven||0).toLocaleString('en-IN')}\n`;
  msg += `🎁 Advance Outstanding: ₹${item.advance.toLocaleString('en-IN')}\n`;
  msg += `💵 Total Received: ₹${item.totalRcvd.toLocaleString('en-IN')}\n\n`;

  if (item.balance > 0) {
    msg += `⚖️ *Net Payable: ₹${item.balance.toLocaleString('en-IN')} (बाकी है)*\n\n`;
  } else if (item.balance < 0) {
    msg += `⚖️ *Net Balance: ₹${Math.abs(item.balance).toLocaleString('en-IN')} (ज़्यादा दिया / Advance due)*\n\n`;
  } else {
    msg += `⚖️ *Net Balance: All Clear (₹0)*\n\n`;
  }

  msg += `_The Unique Haven Homes Pvt. Ltd._`;

  const phone = (item.phone || '').replace(/\D/g, '');
  const url = phone.length === 10 ?
    `https://wa.me/91${phone}?text=${encodeURIComponent(msg)}` :
    `https://wa.me/?text=${encodeURIComponent(msg)}`;

  window.open(url, '_blank');
};

// ============================================================
// 📥 EXPORT CSV (Excel & LibreOffice Compatible)
// ============================================================
window.exportEmployeePayReportCSV = function() {
  const data = window._currentPayReportData;
  if (!data || !data.items || !data.items.length) {
    if (window.fsn) fsn.info('No Data', 'Export karne ke liye koi data nahi hai.');
    else alert('No data to export.');
    return;
  }

  let csv = `Employee Pay Report (${data.dateFrom} to ${data.dateTo})\n`;
  csv += `Employee,Role,Type,Status,Work Done,Rate Basis,Opening Balance (Rs),Earned (Rs),Salary Paid (Rs),Advance Diya (Rs),Advance Outstanding (Rs),Net Payable (Rs),Balance Status\n`;

  data.items.forEach(i => {
    const balStatus = i.balance > 0 ? 'Due to Staff (Baki)' : i.balance < 0 ? 'Overpaid / Advance' : 'Settled';
    const row = [
      `"${(i.name || '').replace(/"/g, '""')}"`,
      `"${(i.role || '').replace(/"/g, '""')}"`,
      i.isPerFlat ? 'Per-Flat' : 'Fixed Monthly',
      i.isActive ? 'Active' : 'Disabled/Fired',
      `"${(i.isPerFlat ? `${i.doneFlats} flats` : i.workDetails).replace(/"/g, '""')}"`,
      `"${(i.rateDisplay || '').replace(/"/g, '""')}"`,
      i.opening || 0,
      i.earned,
      i.salaryPayments || 0,
      i.advanceGiven || 0,
      i.advance,
      i.balance,
      `"${balStatus}"`
    ];
    csv += row.join(',') + '\n';
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `TUHH_Employee_Pay_Report_${data.dateFrom}_to_${data.dateTo}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// ============================================================
// 📄 PRINT / PDF INDIVIDUAL SALARY PAY SLIP
// ============================================================
window.printEmployeePaySlip = function(empId) {
  const data = window._currentPayReportData;
  if (!data || !data.items) {
    if (window.fsn) fsn.error('Error', 'Report data not loaded');
    return;
  }
  const item = data.items.find(i => i.emp_id === empId);
  if (!item) {
    if (window.fsn) fsn.error('Error', 'Employee record not found');
    return;
  }

  const todayStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const slipNo = `TUHH/PAY/${(data.dateFrom || '').replace(/-/g, '')}/${String(item.emp_id || '000').slice(-6).toUpperCase()}`;
  const pdfTitle = `Salary_Slip_${String(item.name || 'Staff').replace(/\s+/g, '_')}_${data.dateFrom}_to_${data.dateTo}`;

  const balColor = item.balance > 0 ? '#B91C1C' : item.balance < 0 ? '#B45309' : '#059669';
  const balStatusLabel = item.balance > 0 ? 'NET DUE PAYABLE TO STAFF' :
                         item.balance < 0 ? 'ADVANCE / EXCESS DUE TO COMPANY' :
                         'ALL ACCOUNTS SETTLED';
  const balAmountDisplay = item.balance > 0 ? `₹${item.balance.toLocaleString('en-IN')} (बाकी है)` :
                           item.balance < 0 ? `₹${Math.abs(item.balance).toLocaleString('en-IN')} (ज़्यादा दिया)` :
                           '₹0 (Clear)';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${pdfTitle}</title>
      <style>
        * { box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 24px; color: #0F172A; background: #fff; line-height: 1.45; }
        .voucher-wrap { max-width: 760px; margin: 0 auto; border: 2px solid #0F172A; border-radius: 12px; padding: 24px; background: #fff; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #E2E8F0; padding-bottom: 16px; margin-bottom: 18px; }
        .company-title { font-size: 20px; font-weight: 800; color: #0F172A; letter-spacing: -0.3px; margin: 0; }
        .company-sub { font-size: 11px; color: #64748B; margin-top: 3px; font-weight: 600; }
        .doc-badge { background: #0F172A; color: #fff; padding: 6px 14px; border-radius: 6px; font-size: 12px; font-weight: 800; text-align: right; text-transform: uppercase; letter-spacing: 0.5px; }
        
        .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px; }
        .meta-row { display: flex; justify-content: space-between; font-size: 12.5px; padding: 3px 0; }
        .meta-lbl { color: #64748B; font-weight: 600; }
        .meta-val { color: #0F172A; font-weight: 700; text-align: right; }

        table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12.5px; }
        th { background: #F1F5F9; color: #334155; padding: 9px 12px; text-align: left; font-weight: 700; border-top: 1px solid #CBD5E1; border-bottom: 2px solid #CBD5E1; }
        td { padding: 10px 12px; border-bottom: 1px solid #E2E8F0; vertical-align: middle; }
        .amt-col { text-align: right; font-weight: 700; }

        .summary-card { background: #F8FAFC; border: 2px solid ${item.balance > 0 ? '#FECACA' : item.balance < 0 ? '#FED7AA' : '#A7F3D0'}; border-radius: 10px; padding: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
        .summary-lbl { font-size: 11px; font-weight: 800; color: #475569; text-transform: uppercase; }
        .summary-amt { font-size: 22px; font-weight: 900; color: ${balColor}; margin-top: 2px; }

        .sig-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; margin-top: 40px; text-align: center; }
        .sig-line { border-top: 1.5px solid #0F172A; padding-top: 6px; font-size: 11.5px; font-weight: 700; color: #334155; }
        .sig-sub { font-size: 10px; color: #64748B; margin-top: 2px; }

        .footer-note { margin-top: 24px; text-align: center; font-size: 10.5px; color: #94A3B8; border-top: 1px dashed #E2E8F0; padding-top: 10px; }

        @media (max-width: 640px) {
          body { padding: 8px !important; }
          .voucher-wrap { padding: 14px 10px !important; border-radius: 8px !important; }
          .header { flex-direction: column !important; align-items: flex-start !important; gap: 8px !important; }
          .doc-badge { text-align: left !important; }
          .meta-grid { grid-template-columns: 1fr !important; gap: 4px !important; padding: 10px !important; }
          .summary-card { flex-direction: column !important; align-items: flex-start !important; gap: 6px !important; }
          .sig-row { grid-template-columns: 1fr !important; gap: 20px !important; }
        }

        @media print {
          body { padding: 0 !important; background: #fff !important; }
          .voucher-wrap { border: 1.5px solid #000 !important; max-width: 100% !important; margin: 0 !important; }
        }
      </style>
    </head>
    <body>
      <div class="voucher-wrap">
        <div class="header">
          <div>
            <h1 class="company-title">THE UNIQUE HAVEN HOMES PVT. LTD.</h1>
            <div class="company-sub">Luxury Serviced Stays &bull; Hospitality &bull; Property Operations</div>
            <div class="company-sub">Blossom Skyline, Vikalp Khand, Gomti Nagar, Lucknow, UP - 226010</div>
          </div>
          <div>
            <div class="doc-badge">OFFICIAL SALARY SLIP</div>
            <div style="font-size:11px;color:#64748B;font-weight:700;margin-top:6px;text-align:right;">Ref: ${slipNo}</div>
          </div>
        </div>

        <div class="meta-grid">
          <div>
            <div class="meta-row"><span class="meta-lbl">Employee Name:</span> <span class="meta-val">${escapeHtml(item.name)}</span></div>
            <div class="meta-row"><span class="meta-lbl">Role / Designation:</span> <span class="meta-val">${escapeHtml(item.role || 'Staff')}</span></div>
            <div class="meta-row"><span class="meta-lbl">Contact Phone:</span> <span class="meta-val">${item.phone || '-'}</span></div>
          </div>
          <div>
            <div class="meta-row"><span class="meta-lbl">Pay Period:</span> <span class="meta-val">${data.dateFrom} to ${data.dateTo}</span></div>
            <div class="meta-row"><span class="meta-lbl">Salary Structure:</span> <span class="meta-val">${item.isPerFlat ? '🧹 Per-Flat Piece Rate' : '💼 Fixed Monthly Salary'}</span></div>
            <div class="meta-row"><span class="meta-lbl">Generated On:</span> <span class="meta-val">${todayStr}</span></div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Description / Particulars</th>
              <th style="text-align:center;">Work / Basis</th>
              <th style="text-align:center;">Rate</th>
              <th class="amt-col">Amount Earned</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>${item.isPerFlat ? 'Apartment Housekeeping & Deep Cleaning' : 'Operational Property & Staff Duties'}</strong>
                <div style="font-size:11px;color:#64748B;margin-top:2px;">
                  ${item.isPerFlat ? `Verified housekeeping tasks completed in period` : `Staff salary for period (${item.workDetails})`}
                </div>
              </td>
              <td style="text-align:center;font-weight:700;">
                ${item.isPerFlat ? `${item.doneFlats} flats` : item.workDetails}
              </td>
              <td style="text-align:center;font-weight:700;color:#64748B;">
                ${item.rateDisplay}
              </td>
              <td class="amt-col" style="color:#3A071E;font-size:14px;">
                ₹${item.earned.toLocaleString('en-IN')}
              </td>
            </tr>
          </tbody>
        </table>

        <table>
          <thead>
            <tr>
              <th>Disbursal &amp; Advance Ledger Summary</th>
              <th class="amt-col">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Opening Balance (pichhla baki)</td>
              <td class="amt-col" style="color:#8A6414;">+ ₹${(item.opening||0).toLocaleString('en-IN')}</td>
            </tr>
            <tr>
              <td><strong>Salary Earned (is period)</strong></td>
              <td class="amt-col" style="color:#3A071E;">+ ₹${item.earned.toLocaleString('en-IN')}</td>
            </tr>
            <tr style="background:#FBF6EC;font-weight:800;">
              <td><strong>Total Due (Opening + Earned)</strong></td>
              <td class="amt-col">₹${((item.opening||0)+item.earned).toLocaleString('en-IN')}</td>
            </tr>
            <tr>
              <td>Direct Salary Disbursed / Paid</td>
              <td class="amt-col" style="color:#059669;">- ₹${item.salaryPayments.toLocaleString('en-IN')}</td>
            </tr>
            <tr>
              <td>Advance Diya</td>
              <td class="amt-col" style="color:#B45309;">- ₹${(item.advanceGiven||0).toLocaleString('en-IN')}</td>
            </tr>
            ${(item.puranaAdvance||0) > 0 ? `<tr>
              <td>Purana Advance (minus)</td>
              <td class="amt-col" style="color:#B45309;">- ₹${item.puranaAdvance.toLocaleString('en-IN')}</td>
            </tr>` : ''}
            <tr style="background:#F8FAFC;font-weight:800;">
              <td><strong>Total Mila (Salary Paid + Advance Diya)</strong></td>
              <td class="amt-col">₹${item.totalRcvd.toLocaleString('en-IN')}</td>
            </tr>
          </tbody>
        </table>

        <div class="summary-card">
          <div>
            <div class="summary-lbl">${balStatusLabel}</div>
            <div style="font-size:12px;color:#64748B;margin-top:3px;">
              ${item.balance > 0 ? 'Company is due to pay this balance to the employee' : item.balance < 0 ? 'Employee has received excess / advance recoverable' : 'All accounts for this period are settled'}
            </div>
          </div>
          <div style="text-align:right;">
            <div class="summary-lbl">Net Balance</div>
            <div class="summary-amt">${balAmountDisplay}</div>
          </div>
        </div>

        <div class="sig-row">
          <div>
            <div class="sig-line">Prepared By</div>
            <div class="sig-sub">HR &amp; Operations Dept.</div>
          </div>
          <div>
            <div class="sig-line">Verified &amp; Approved By</div>
            <div class="sig-sub">Director / Operations</div>
          </div>
          <div>
            <div class="sig-line">Employee Signature</div>
            <div class="sig-sub">${escapeHtml(item.name)}</div>
          </div>
        </div>

        <div class="footer-note">
          This is a computer-generated employee salary pay voucher issued by The Unique Haven Homes Private Limited. Valid without physical seal when verified in CRM.
        </div>
      </div>
    </body>
    </html>
  `;

  if (typeof window.printDocumentHTML === 'function') {
    window.printDocumentHTML(html, pdfTitle);
  } else {
    const w = window.open('', '_blank');
    if (w) {
      w.document.write(html);
      w.document.close();
      setTimeout(() => { w.print(); }, 400);
    }
  }
};

// ============================================================
// 📥 DIRECT PDF DOWNLOAD — EMPLOYEE PAY REPORT (mobile + desktop)
// Print dialog nahi, asli PDF file download hoti hai (investor report jaisa)
// ============================================================
window.downloadEmployeePayReportPDF = async function() {
  const data = window._currentPayReportData;
  if (!data || !data.items || !data.items.length) {
    if (window.fsn) fsn.error('Error', 'Report data not loaded');
    return;
  }
  if (typeof html2canvas !== 'function') { window.printEmployeePayReportConsolidated(); return; }
  if (window.fsn) fsn.info('PDF ban raha hai', 'Ek minute rukiye…');

  const inr = n => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
  const todayStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const fmtDate = d => { const x = new Date(d + 'T00:00:00'); return isNaN(x) ? d : x.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); };
  const tot = k => data.items.reduce((s, i) => s + (Number(i[k]) || 0), 0);
  const totalOpening = tot('opening'), totalEarned = tot('earned'), totalPaid = tot('salaryPayments');
  const totalAdv = data.items.reduce((s, i) => s + (i.advanceGiven || 0), 0);
  const totalBal = tot('balance');
  const balTxt = b => b > 0 ? inr(b) + ' Baki' : b < 0 ? inr(Math.abs(b)) + ' Zyada' : 'Clear';
  const balCol = b => b > 0 ? '#B91C1C' : b < 0 ? '#B45309' : '#059669';

  const rows = data.items.map((i, idx) => {
    const work = i.isPerFlat ? `${i.doneFlats} flats` : String(i.workDetails || '').split('@')[0].trim();
    const adv = i.advanceGiven || 0;
    const td = 'padding:9px 6px;border-bottom:1px solid #E7DFD3;vertical-align:middle;';
    return `<tr>
      <td style="${td}text-align:center;color:#8A7A6A;">${idx + 1}</td>
      <td style="${td}"><div style="font-weight:800;font-size:13.5px;color:#2B0A1A;">${escapeHtml(i.name)}</div>
        <div style="font-size:10.5px;color:#8A7A6A;margin-top:1px;">${escapeHtml(i.role || 'Staff')} · ${i.isPerFlat ? 'Per-Flat' : 'Fixed'} · ${escapeHtml(i.rateDisplay || '')}</div></td>
      <td style="${td}text-align:center;font-size:12px;font-weight:700;color:#4A3728;">${escapeHtml(work)}</td>
      <td style="${td}text-align:right;font-weight:700;color:#7C3AED;">${inr(i.opening)}</td>
      <td style="${td}text-align:right;font-weight:800;color:#3A071E;">${inr(i.earned)}</td>
      <td style="${td}text-align:right;font-weight:700;color:#059669;">${inr(i.salaryPayments)}</td>
      <td style="${td}text-align:right;font-weight:700;color:#B45309;">${inr(adv)}</td>
      <td style="${td}text-align:right;font-weight:900;color:${balCol(i.balance)};">${balTxt(i.balance)}</td>
    </tr>`;
  }).join('');

  const kpi = (lbl, val, col) => `<div style="flex:1;background:#FBF6EC;border:1px solid #E7D9BE;border-radius:10px;padding:10px 6px;text-align:center;">
    <div style="font-size:9.5px;font-weight:800;color:#8A7A6A;letter-spacing:.6px;">${lbl}</div>
    <div style="font-size:16px;font-weight:900;color:${col};margin-top:3px;">${val}</div></div>`;

  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#2B0A1A;';
  wrap.innerHTML = `<div style="padding:28px 24px;">
    <div style="display:flex;align-items:center;gap:14px;background:#3A071E;border-radius:14px;padding:16px 18px;">
      <img src="assets/logo-emblem.png" style="width:54px;height:54px;object-fit:contain;" />
      <div style="flex:1;">
        <div style="font-size:19px;font-weight:900;color:#F3D9A4;letter-spacing:.3px;">THE UNIQUE HAVEN HOMES PVT. LTD.</div>
        <div style="font-size:12px;color:#E8DCC8;margin-top:2px;">Employee Pay Report · ${fmtDate(data.dateFrom)} to ${fmtDate(data.dateTo)}</div>
      </div>
      <div style="text-align:right;font-size:11px;color:#E8DCC8;">${data.items.length} Staff<br/>${todayStr}</div>
    </div>
    <div style="display:flex;gap:8px;margin:14px 0;">
      ${kpi('OPENING', inr(totalOpening), '#7C3AED')}
      ${kpi('EARNED', inr(totalEarned), '#3A071E')}
      ${kpi('SALARY PAID', inr(totalPaid), '#059669')}
      ${kpi('ADVANCE', inr(totalAdv), '#B45309')}
      ${kpi('NET PAYABLE', balTxt(totalBal), balCol(totalBal))}
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;table-layout:fixed;">
      <colgroup><col style="width:30px"/><col style="width:172px"/><col style="width:118px"/><col style="width:80px"/><col style="width:82px"/><col style="width:82px"/><col style="width:80px"/><col style="width:102px"/></colgroup>
      <thead><tr style="background:#3A071E;color:#F3D9A4;">
        ${['#','Employee','Work','Opening','Earned','Paid','Advance','Net Payable'].map((h, j) =>
          `<th style="padding:10px 6px;font-size:11px;letter-spacing:.4px;text-align:${j < 2 ? 'left' : j === 2 ? 'center' : 'right'};">${h}</th>`).join('')}
      </tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr style="background:#FBF6EC;font-weight:900;border-top:2px solid #3A071E;">
        <td colspan="3" style="padding:11px 6px;">TOTAL (${data.items.length} Staff)</td>
        <td style="padding:11px 6px;text-align:right;color:#7C3AED;">${inr(totalOpening)}</td>
        <td style="padding:11px 6px;text-align:right;color:#3A071E;">${inr(totalEarned)}</td>
        <td style="padding:11px 6px;text-align:right;color:#059669;">${inr(totalPaid)}</td>
        <td style="padding:11px 6px;text-align:right;color:#B45309;">${inr(totalAdv)}</td>
        <td style="padding:11px 6px;text-align:right;color:${balCol(totalBal)};">${balTxt(totalBal)}</td>
      </tr></tfoot>
    </table>
    <div style="margin-top:14px;font-size:11px;color:#8A7A6A;line-height:1.5;">
      Salary earned attendance / per-flat hisab se hai (1 Jan 2027 se). Due tak mila paisa salary payment, due se zyada advance.
    </div>
    <div style="display:flex;gap:60px;margin-top:44px;text-align:center;">
      <div style="flex:1;border-top:1.5px solid #3A071E;padding-top:6px;font-size:11.5px;font-weight:700;">Prepared By<div style="font-size:10px;color:#8A7A6A;font-weight:600;">HR &amp; Operations</div></div>
      <div style="flex:1;border-top:1.5px solid #3A071E;padding-top:6px;font-size:11.5px;font-weight:700;">Authorized Signatory<div style="font-size:10px;color:#8A7A6A;font-weight:600;">The Unique Haven Homes Pvt. Ltd.</div></div>
    </div>
  </div>`;
  document.body.appendChild(wrap);
  try {
    await Promise.race([
      Promise.all([...wrap.querySelectorAll('img')].map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; }))),
      new Promise(r => setTimeout(r, 2500))
    ]);
    wrap.querySelectorAll('img').forEach(img => { if (!img.complete || !img.naturalWidth) img.remove(); });
    const top = wrap.getBoundingClientRect().top;
    const rowBreaks = [...wrap.querySelectorAll('tr')].map(tr => Math.round((tr.getBoundingClientRect().bottom - top) * 2)).sort((a, b) => a - b);
    const canvas = await html2canvas(wrap, { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 900, imageTimeout: 5000, logging: false });
    const pageW = 595.28, pageH = 841.89, margin = 24;
    const imgW = pageW - margin * 2;
    const pxPerPt = canvas.width / imgW;
    const pagePx = Math.floor((pageH - margin * 2) * pxPerPt);
    const pages = [];
    for (let y = 0; y < canvas.height;) {
      let end = Math.min(y + pagePx, canvas.height);
      if (end < canvas.height) {
        const cand = rowBreaks.filter(b => b > y + pagePx * 0.55 && b <= end);
        if (cand.length) end = cand[cand.length - 1];
      }
      const h = end - y, startY = y; y = end;
      const c = document.createElement('canvas'); c.width = canvas.width; c.height = h;
      c.getContext('2d').drawImage(canvas, 0, startY, canvas.width, h, 0, 0, canvas.width, h);
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
      pages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), w: c.width, h, drawH: h / pxPerPt });
    }
    const enc = new TextEncoder(); const chunks = []; let len = 0; const offsets = [];
    const push = d => { const b = typeof d === 'string' ? enc.encode(d) : d; chunks.push(b); len += b.length; };
    push('%PDF-1.4\n');
    const total = 3 + pages.length * 3;
    const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n`); if (typeof body === 'function') body(); else push(body); push('\nendobj\n'); };
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => (4 + i * 3) + ' 0 R').join(' ')}] /Count ${pages.length} >>`);
    obj(3, '<< /Producer (TUHH CRM) >>');
    pages.forEach((pg, i) => {
      const pO = 4 + i * 3, iO = pO + 1, cO = pO + 2;
      obj(pO, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im${i} ${iO} 0 R >> >> /Contents ${cO} 0 R >>`);
      obj(iO, () => { push(`<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>\nstream\n`); push(pg.bytes); push('\nendstream'); });
      const content = `q ${imgW.toFixed(2)} 0 0 ${pg.drawH.toFixed(2)} ${margin} ${(pageH - margin - pg.drawH).toFixed(2)} cm /Im${i} Do Q`;
      obj(cO, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    });
    const xrefAt = len;
    push(`xref\n0 ${total + 1}\n0000000000 65535 f \n`);
    for (let n = 1; n <= total; n++) push(String(offsets[n]).padStart(10, '0') + ' 00000 n \n');
    push(`trailer\n<< /Size ${total + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefAt}\n%%EOF`);
    const pdfBlob = new Blob(chunks, { type: 'application/pdf' });
    await window.downloadExportFile(pdfBlob, `TUHH_Employee_Pay_Report_${data.dateFrom}_to_${data.dateTo}.pdf`, 'application/pdf');
  } catch (e) {
    console.error('Pay report PDF error', e);
    window.printEmployeePayReportConsolidated();
  } finally { wrap.remove(); }
};

// ============================================================
// 🖨️ PRINT CONSOLIDATED EMPLOYEE PAY REPORT (ALL STAFF)
// ============================================================
window.printEmployeePayReportConsolidated = function() {
  const data = window._currentPayReportData;
  if (!data || !data.items || !data.items.length) {
    if (window.fsn) fsn.error('Error', 'Report data not loaded');
    return;
  }

  const todayStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const pdfTitle = `TUHH_Employee_Pay_Report_${data.dateFrom}_to_${data.dateTo}`;

  let totalFlats = 0;
  let totalEarned = 0;
  let totalPaid = 0;
  let totalAdv = 0;

  data.items.forEach(i => {
    totalFlats += (i.doneFlats || 0);
    totalEarned += (i.earned || 0);
    totalPaid += (i.salaryPayments || 0);
    totalAdv += (i.advance || 0);
  });

  const totalBal = data.items.reduce((sum, i) => sum + (i.balance || 0), 0);
  const balColor = totalBal > 0 ? '#B91C1C' : totalBal < 0 ? '#B45309' : '#059669';

  const rowsHtml = data.items.map((i, idx) => {
    const bColor = i.balance > 0 ? '#B91C1C' : i.balance < 0 ? '#B45309' : '#059669';
    const bLabel = i.balance > 0 ? `₹${i.balance.toLocaleString('en-IN')} बाकी` :
                   i.balance < 0 ? `₹${Math.abs(i.balance).toLocaleString('en-IN')} ज़्यादा` : 'Clear';

    return `
      <tr style="border-bottom:1px solid #E2E8F0;">
        <td style="padding:8px 6px;text-align:center;">${idx + 1}</td>
        <td style="padding:8px 6px;">
          <strong>${escapeHtml(i.name)}</strong>
          <div style="font-size:10px;color:#64748B;">${escapeHtml(i.role || 'Staff')} &bull; ${i.isPerFlat ? '🧹 Per-Flat' : '💼 Fixed'}</div>
        </td>
        <td style="padding:8px 6px;text-align:center;">${i.isPerFlat ? `${i.doneFlats} flats` : i.workDetails}</td>
        <td style="padding:8px 6px;text-align:center;color:#64748B;">${i.rateDisplay}</td>
        <td style="padding:8px 6px;text-align:right;font-weight:700;color:#3A071E;">₹${i.earned.toLocaleString('en-IN')}</td>
        <td style="padding:8px 6px;text-align:right;color:#059669;">₹${(i.salaryPayments||0).toLocaleString('en-IN')}</td>
        <td style="padding:8px 6px;text-align:right;color:#B45309;">₹${i.advance.toLocaleString('en-IN')}</td>
        <td style="padding:8px 6px;text-align:right;font-weight:800;color:${bColor};">${bLabel}</td>
      </tr>
    `;
  }).join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${pdfTitle}</title>
      <style>
        * { box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 20px; color: #0F172A; background: #fff; line-height: 1.4; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F172A; padding-bottom: 14px; margin-bottom: 16px; }
        .company-title { font-size: 20px; font-weight: 800; color: #0F172A; margin: 0; }
        .company-sub { font-size: 11px; color: #64748B; margin-top: 2px; }
        .doc-badge { background: #0F172A; color: #fff; padding: 6px 12px; border-radius: 6px; font-size: 11px; font-weight: 800; text-transform: uppercase; }

        .kpi-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 16px; }
        .kpi-box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 10px; text-align: center; }
        .kpi-lbl { font-size: 9.5px; font-weight: 700; color: #64748B; text-transform: uppercase; }
        .kpi-val { font-size: 16px; font-weight: 800; margin-top: 3px; }

        table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 20px; }
        th { background: #F1F5F9; color: #334155; padding: 8px 6px; text-align: left; font-weight: 700; border-top: 1px solid #CBD5E1; border-bottom: 2px solid #CBD5E1; }
        td { vertical-align: middle; }

        .sig-row { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 36px; text-align: center; }
        .sig-line { border-top: 1.5px solid #0F172A; padding-top: 6px; font-size: 11.5px; font-weight: 700; color: #334155; }
        .sig-sub { font-size: 10px; color: #64748B; margin-top: 2px; }

        @media (max-width: 640px) {
          body { padding: 8px !important; }
          .header { flex-direction: column !important; align-items: flex-start !important; gap: 8px !important; }
          .company-title { font-size: 16px !important; }
          .kpi-row { grid-template-columns: repeat(2, 1fr) !important; gap: 6px !important; }
          .kpi-box:last-child { grid-column: span 2 !important; }
          .table-scroll-container { overflow-x: auto !important; -webkit-overflow-scrolling: touch !important; border: 1px solid #E2E8F0 !important; border-radius: 8px !important; }
          .mobile-swipe-notice { display: block !important; }
        }
        .table-scroll-container { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
        .mobile-swipe-notice { display: none; font-size: 11px; font-weight: 700; color: #64748B; margin-bottom: 6px; text-align: right; }

        @media print {
          body { padding: 0 !important; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <h1 class="company-title">THE UNIQUE HAVEN HOMES PVT. LTD.</h1>
          <div class="company-sub">Consolidated Staff Pay, Attendance &amp; Advance Settlement Statement</div>
          <div class="company-sub">Report Period: <strong>${data.dateFrom}</strong> to <strong>${data.dateTo}</strong> &bull; Printed: ${todayStr}</div>
        </div>
        <div style="text-align:right;">
          <div class="doc-badge">PAY STATEMENT</div>
          <div style="font-size:11px;color:#64748B;margin-top:4px;">${data.items.length} Active Staff Members</div>
        </div>
      </div>

      <div class="kpi-row">
        <div class="kpi-box"><div class="kpi-lbl">Total Flats</div><div class="kpi-val" style="color:#7E22CE;">${totalFlats}</div></div>
        <div class="kpi-box"><div class="kpi-lbl">Gross Earned</div><div class="kpi-val" style="color:#3A071E;">₹${totalEarned.toLocaleString('en-IN')}</div></div>
        <div class="kpi-box"><div class="kpi-lbl">Salary Paid</div><div class="kpi-val" style="color:#059669;">₹${totalPaid.toLocaleString('en-IN')}</div></div>
        <div class="kpi-box"><div class="kpi-lbl">Advance Outstanding</div><div class="kpi-val" style="color:#B45309;">₹${totalAdv.toLocaleString('en-IN')}</div></div>
        <div class="kpi-box"><div class="kpi-lbl">Net Balance</div><div class="kpi-val" style="color:${balColor};">${totalBal > 0 ? `₹${totalBal.toLocaleString('en-IN')} बाकी` : totalBal < 0 ? `₹${Math.abs(totalBal).toLocaleString('en-IN')} ज़्यादा` : 'Clear'}</div></div>
      </div>

      <div class="mobile-swipe-notice">👉 Swipe left/right for full breakdown</div>
      <div class="table-scroll-container">
        <table>
          <thead>
            <tr>
              <th style="width:30px;text-align:center;">#</th>
              <th>Employee &amp; Role</th>
              <th style="text-align:center;">Work / Basis</th>
              <th style="text-align:center;">Rate</th>
              <th style="text-align:right;">Earned</th>
              <th style="text-align:right;">Salary Paid</th>
              <th style="text-align:right;">Advance</th>
              <th style="text-align:right;">Net Balance</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
          <tfoot>
            <tr style="background:#F8FAFC;border-top:2px solid #CBD5E1;font-weight:800;">
              <td colspan="2" style="padding:10px 6px;">TOTAL (${data.items.length} Staff)</td>
              <td style="text-align:center;padding:10px 6px;color:#7E22CE;">${totalFlats} flats</td>
              <td></td>
              <td style="text-align:right;padding:10px 6px;color:#3A071E;">₹${totalEarned.toLocaleString('en-IN')}</td>
              <td style="text-align:right;padding:10px 6px;color:#059669;">₹${totalPaid.toLocaleString('en-IN')}</td>
              <td style="text-align:right;padding:10px 6px;color:#B45309;">₹${totalAdv.toLocaleString('en-IN')}</td>
              <td style="text-align:right;padding:10px 6px;color:${balColor};">${totalBal > 0 ? `₹${totalBal.toLocaleString('en-IN')} बाकी` : totalBal < 0 ? `₹${Math.abs(totalBal).toLocaleString('en-IN')} ज़्यादा` : 'Clear'}</td>
            </tr>
          </tfoot>
        </table>
      </div>
        <tfoot>
          <tr style="background:#F8FAFC;border-top:2px solid #0F172A;font-weight:800;font-size:12px;">
            <td colspan="2" style="padding:10px 6px;">TOTAL (${data.items.length} Staff)</td>
            <td style="text-align:center;padding:10px 6px;color:#7E22CE;">${totalFlats} flats</td>
            <td></td>
            <td style="text-align:right;padding:10px 6px;color:#3A071E;">₹${totalEarned.toLocaleString('en-IN')}</td>
            <td style="text-align:right;padding:10px 6px;color:#059669;">₹${totalPaid.toLocaleString('en-IN')}</td>
            <td style="text-align:right;padding:10px 6px;color:#B45309;">₹${totalAdv.toLocaleString('en-IN')}</td>
            <td style="text-align:right;padding:10px 6px;color:${balColor};">
              ${totalBal > 0 ? `₹${totalBal.toLocaleString('en-IN')} बाकी` : totalBal < 0 ? `₹${Math.abs(totalBal).toLocaleString('en-IN')} ज़्यादा` : 'Clear'}
            </td>
          </tr>
        </tfoot>
      </table>

      <div class="sig-row">
        <div>
          <div class="sig-line">Prepared &amp; Audited By</div>
          <div class="sig-sub">HR &amp; Operations Team</div>
        </div>
        <div>
          <div class="sig-line">Authorized Signatory / Manager</div>
          <div class="sig-sub">Director (The Unique Haven Homes Pvt. Ltd.)</div>
        </div>
      </div>
    </body>
    </html>
  `;

  if (typeof window.printDocumentHTML === 'function') {
    window.printDocumentHTML(html, pdfTitle);
  } else {
    const w = window.open('', '_blank');
    if (w) {
      w.document.write(html);
      w.document.close();
      setTimeout(() => { w.print(); }, 400);
    }
  }
};


window.toggleEmpSalaryTypeInputs = function() {
  const type = document.getElementById('eSalaryType')?.value;
  const fix = document.getElementById('groupFixedSalary');
  const pf = document.getElementById('groupPerFlatRate');
  if (fix) fix.style.display = type === 'per_flat' ? 'none' : 'block';
  if (pf) pf.style.display = type === 'per_flat' ? 'block' : 'none';
};
