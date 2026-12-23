/**
 * Maintenance Module (v2)
 * THE UNIQUE HAVEN HOMES PRIVATE LIMITED
 */

const MAINT_TYPES = [
  '🔌 Electrical', '🚿 Plumbing', '🪑 Furniture', '📱 Appliance',
  '🎨 Painting', '🧹 Cleaning', '🌡️ AC/Heater', '📶 WiFi/Internet',
  '🔑 Locks/Keys', '💡 Lighting', '🛁 Bathroom', '🍽️ Kitchen', '📦 Other'
];

const MAINT_PRIORITIES = ['🔴 Urgent', '🟡 High', '🟢 Normal', '🔵 Low'];
const MAINT_STATUSES = ['Pending', 'In Progress', 'Resolved', 'Verified'];

async function renderMaintenanceLog() {
  renderShell(`<div class="loading">Loading...</div>`, 'maintenance');
  if (window._initMaintPhotoInputs) window._initMaintPhotoInputs();

  const monthFilter = (window._maintMonth || 'All').trim();
  const statusFilter = (window._maintStatus || 'All').trim();
  const propFilter = (window._maintProp || 'All').trim();
  const priorityFilter = (window._maintPriority || 'All').trim();

  const [{ data: logs }, { data: rooms }, { data: emps }] = await Promise.all([
    sb.from('maintenance_log').select('*').order('reported_date', { ascending: false }),
    sb.from('rooms').select('room_id, nickname, unit_no').order('room_id'),
    sb.from('employees').select('emp_id, name').eq('status', 'Active')
  ]);

  const roomMap = {};
  (rooms || []).forEach(r => { roomMap[r.room_id] = r; });
  const empMap = {};
  (emps || []).forEach(e => { empMap[e.emp_id] = e.name; });

  // Apply filters (Safe Case-Insensitive 'ALL' handling)
  let filtered = logs || [];
  if (monthFilter && monthFilter.toUpperCase() !== 'ALL') {
    filtered = filtered.filter(l => (l.reported_date || '').startsWith(monthFilter));
  }
  if (statusFilter && statusFilter.toUpperCase() !== 'ALL') {
    filtered = filtered.filter(l => (l.status || 'Pending') === statusFilter);
  }
  if (propFilter && propFilter.toUpperCase() !== 'ALL') {
    filtered = filtered.filter(l => l.room_id === propFilter);
  }
  if (priorityFilter && priorityFilter.toUpperCase() !== 'ALL') {
    filtered = filtered.filter(l => (l.priority || 'Normal') === priorityFilter);
  }

  // Stats
  const totalCost = filtered.reduce((s, l) => s + Number(l.cost || 0), 0);
  const pending = filtered.filter(l => (l.status || 'Pending') === 'Pending').length;
  const inProgress = filtered.filter(l => l.status === 'In Progress').length;
  const resolved = filtered.filter(l => l.status === 'Resolved' || l.status === 'Verified').length;
  const urgent = filtered.filter(l => l.priority === '🔴 Urgent' && (l.status || 'Pending') !== 'Resolved' && l.status !== 'Verified').length;

  // Month options (from data)
  const months = [...new Set((logs || []).map(l => (l.reported_date || '').slice(0, 7)).filter(Boolean))].sort().reverse();

  renderShell(`
    <div class="card" style="margin-bottom:12px;padding:14px 16px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div>
          <h1 style="margin:0;font-size:20px;font-weight:900;color:#0F172A;display:flex;align-items:center;gap:8px;">
            <span>🔧</span> Maintenance &amp; Repairs
          </h1>
          <div class="sub" style="margin-top:2px;font-size:12.5px;color:#64748B;">${filtered.length} of ${(logs||[]).length} entries recorded</div>
        </div>
        <button onclick="renderAddMaintenance()" style="background:#3A071E;color:#fff;font-weight:700;font-size:12.5px;padding:7px 14px;border-radius:8px;border:none;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
          <span>➕</span> Add Issue
        </button>
      </div>
    </div>

    <!-- COMPACT RESPONSIVE KPI METRICS -->
    <div class="card" style="margin-bottom:12px;padding:12px 14px;">
      <div class="maint-kpi-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(95px,1fr));gap:8px;">
        <div style="text-align:center;padding:10px 6px;background:#FFFBEB;border-radius:10px;border:1px solid #FEF3C7;">
          <div style="font-size:18px;font-weight:900;color:#3A071E;">₹${totalCost.toLocaleString('en-IN')}</div>
          <div style="font-size:11px;font-weight:700;color:#B5892D;margin-top:2px;">Total Cost</div>
        </div>
        <div style="text-align:center;padding:10px 6px;background:#FEF2F2;border-radius:10px;border:1px solid #FEE2E2;">
          <div style="font-size:18px;font-weight:900;color:#DC2626;">${pending}</div>
          <div style="font-size:11px;font-weight:700;color:#EF4444;margin-top:2px;">⏳ Pending</div>
        </div>
        <div style="text-align:center;padding:10px 6px;background:#FEF3C7;border-radius:10px;border:1px solid #FDE68A;">
          <div style="font-size:18px;font-weight:900;color:#B45309;">${inProgress}</div>
          <div style="font-size:11px;font-weight:700;color:#D97706;margin-top:2px;">🔧 In Progress</div>
        </div>
        <div style="text-align:center;padding:10px 6px;background:#F0FDF4;border-radius:10px;border:1px solid #DCFCE7;">
          <div style="font-size:18px;font-weight:900;color:#059669;">${resolved}</div>
          <div style="font-size:11px;font-weight:700;color:#10B981;margin-top:2px;">✅ Resolved</div>
        </div>
        <div style="text-align:center;padding:10px 6px;background:#FEE2E2;border-radius:10px;border:1px solid #FECACA;">
          <div style="font-size:18px;font-weight:900;color:#991B1B;">${urgent}</div>
          <div style="font-size:11px;font-weight:700;color:#DC2626;margin-top:2px;">🔴 Urgent</div>
        </div>
      </div>
    </div>

    <!-- RESPONSIVE FILTER GRID (Mobile 2x2 Clean Grid, Desktop 4-in-a-row) -->
    <div class="card" style="margin-bottom:12px;padding:12px 14px;">
      <div class="section-title" style="margin:0 0 8px 0;font-size:12px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.4px;">🔍 Filter Maintenance Issues</div>
      <div class="maint-filter-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(135px,1fr));gap:8px;">
        <select style="width:100%;box-sizing:border-box;padding:8px 10px;font-size:12px;font-weight:600;border:1px solid #CBD5E1;border-radius:8px;background:#ffffff;color:#0F172A;min-width:0;appearance:menulist;-webkit-appearance:menulist;" onchange="window._maintMonth=this.value;renderMaintenanceLog()">
          <option value="All" ${!monthFilter || monthFilter.toUpperCase()==='ALL'?'selected':''}>📅 All Months</option>
          ${months.map(m => `<option value="${m}" ${monthFilter===m?'selected':''}>${m}</option>`).join('')}
        </select>
        <select style="width:100%;box-sizing:border-box;padding:8px 10px;font-size:12px;font-weight:600;border:1px solid #CBD5E1;border-radius:8px;background:#ffffff;color:#0F172A;min-width:0;appearance:menulist;-webkit-appearance:menulist;" onchange="window._maintStatus=this.value;renderMaintenanceLog()">
          <option value="All" ${!statusFilter || statusFilter.toUpperCase()==='ALL'?'selected':''}>📊 All Status</option>
          ${MAINT_STATUSES.map(s => `<option value="${s}" ${statusFilter===s?'selected':''}>${s}</option>`).join('')}
        </select>
        <select style="width:100%;box-sizing:border-box;padding:8px 10px;font-size:12px;font-weight:600;border:1px solid #CBD5E1;border-radius:8px;background:#ffffff;color:#0F172A;min-width:0;appearance:menulist;-webkit-appearance:menulist;" onchange="window._maintProp=this.value;renderMaintenanceLog()">
          <option value="All" ${!propFilter || propFilter.toUpperCase()==='ALL'?'selected':''}>🏠 All Properties</option>
          ${(rooms || []).map(r => `<option value="${r.room_id}" ${propFilter===r.room_id?'selected':''}>${r.nickname || r.unit_no}</option>`).join('')}
        </select>
        <select style="width:100%;box-sizing:border-box;padding:8px 10px;font-size:12px;font-weight:600;border:1px solid #CBD5E1;border-radius:8px;background:#ffffff;color:#0F172A;min-width:0;appearance:menulist;-webkit-appearance:menulist;" onchange="window._maintPriority=this.value;renderMaintenanceLog()">
          <option value="All" ${!priorityFilter || priorityFilter.toUpperCase()==='ALL'?'selected':''}>⚡ All Priority</option>
          ${MAINT_PRIORITIES.map(p => `<option value="${p}" ${priorityFilter===p?'selected':''}>${p}</option>`).join('')}
        </select>
      </div>
    </div>

    <!-- HORIZONTALLY SCROLLABLE TABLE WRAPPER -->
    <div class="card" style="margin-bottom:12px;padding:12px 14px;">
      <div class="table-wrap maint-table-wrap preserve-table" style="overflow-x:auto;-webkit-overflow-scrolling:touch;">
        <table class="preserve-table" style="min-width:760px;width:100%;">
      <thead><tr>
        <th>Priority</th><th>Account</th><th>Property</th><th>Type</th><th>Description</th>
        <th>Assigned</th><th>Cost</th><th>Status</th><th>Date</th><th>Photo</th><th>Actions</th>
      </tr></thead>
      <tbody>
        ${filtered.length === 0 ? '<tr><td colspan="11" style="text-align:center;padding:20px;color:#999;">No entries found</td></tr>' : ''}
        ${filtered.map(l => {
          const status = l.status || 'Pending';
          const statusClass = status === 'Resolved' || status === 'Verified' ? 'green' : status === 'In Progress' ? 'yellow' : 'red';
          const priority = l.priority || 'Normal';
          return `<tr>
            <td><span class="badge" style="font-size:10px;">${priority.startsWith('🔴')?'🔴':priority.startsWith('🟡')?'🟡':priority.startsWith('🟢')?'🟢':'🔵'}</span></td>
            <td>${window.UHHSODManager ? UHHSODManager.getBadge(l.payment_source) : (l.payment_source || 'COMPANY')}</td>
            <td>${propLabel(roomMap[l.room_id]) || l.room_id || 'General'}</td>
            <td><span class="badge blue" style="font-size:10px;">${l.issue_type || '-'}</span></td>
            <td style="max-width:200px;font-size:12px;">${l.description || '-'}</td>
            <td style="font-size:11px;">${empMap[l.assigned_to] || l.vendor_name || '-'}</td>
            <td>₹${Number(l.cost || 0).toLocaleString('en-IN')}</td>
            <td><span class="badge ${statusClass}" style="font-size:10px;">${status}</span></td>
            <td style="font-size:11px;">${l.reported_date || '-'}</td>
            <td>${(() => {
              const getPath = (p) => p.includes('/id-proofs/') ? p.split('/id-proofs/')[1] : p;
              const btns = [];
              if (l.photo_before) {
                btns.push(`<button class="btn-sm" style="background:#F59E0B;color:#fff;padding:3px 8px;font-size:10px;margin:1px 0;display:block;" onclick="dlIdPhoto('${getPath(l.photo_before)}')" title="Bill">🧾 Bill</button>`);
              }
              if (l.payment_photo) {
                btns.push(`<button class="btn-sm" style="background:#B5892D;color:#fff;padding:3px 8px;font-size:10px;margin:1px 0;display:block;" onclick="dlIdPhoto('${getPath(l.payment_photo)}')" title="Payment">💳 Pay</button>`);
              }
              if (l.photo_after) {
                btns.push(`<button class="btn-sm" style="background:#10B981;color:#fff;padding:3px 8px;font-size:10px;margin:1px 0;display:block;" onclick="dlIdPhoto('${getPath(l.photo_after)}')" title="After">✅ After</button>`);
              }
              return btns.length ? btns.join('') : '-';
            })()}</td>
            <td class="table-actions">
              <button class="btn-sm" onclick="editMaintenance(${l.id})">✏️</button>
              ${window.canDelete && window.canDelete() ? `<button class="btn-sm danger" onclick="delMaintenance(${l.id})">🗑️</button>` : ''}
            </td>
          </tr>`;
        }).join('')}
      </tbody>
    </table></div></div>
  `, 'maintenance');
  if (window._initMaintPhotoInputs) window._initMaintPhotoInputs();
}

async function renderAddMaintenance() {
  const [{ data: rooms }, { data: emps }] = await Promise.all([
    sb.from('rooms').select('room_id, nickname, unit_no').order('room_id'),
    sb.from('employees').select('emp_id, name').eq('status', 'Active').order('name')
  ]);

  renderShell(`
    <div class="card"><h1>➕ Add Maintenance Issue</h1><button class="secondary btn-sm" onclick="renderMaintenanceLog()">← Back</button></div>
    <div class="card">
      <div class="form-grid">
        <div class="form-group">
          <label>Property</label>
          <select id="mRoom">
            <option value="">General</option>
            ${(rooms || []).map(r => `<option value="${r.room_id}">${propLabel(r)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Priority *</label>
          <select id="mPriority">
            ${MAINT_PRIORITIES.map(p => `<option value="${p}" ${p==='🟢 Normal'?'selected':''}>${p}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group">
        <label>Issue Type *</label>
        <select id="mType" onchange="handleMaintTypeChange(this)">
          ${MAINT_TYPES.map(t => `<option>${t}</option>`).join('')}
          <option value="__custom__" style="color:#059669;font-weight:700;">✏️ Custom (type your own)...</option>
        </select>
        <input id="mTypeCustom" type="text" placeholder="Enter custom type..." style="display:none;margin-top:8px;">
      </div>
      <div class="form-group">
        <label>Description *</label>
        <textarea id="mDesc" rows="3" placeholder="What happened? Details..."></textarea>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Cost ₹</label>
          <input id="mCost" type="number" value="0" oninput="onMaintCostChange()">
        </div>
      </div>

      <!-- 💰 Payment Info (shown only if cost > 0) -->
      <div id="maintPaymentSection" style="display:none;padding:12px;background:#FFF9E6;border:1px solid #FCD34D;border-radius:8px;margin:8px 0;">
        <div style="font-weight:700;font-size:13px;margin-bottom:8px;color:#92400E;">💰 Payment Info</div>
        <div class="form-grid">
                    <div class="form-group">
            <label>Payment Source / Account <span class="warn">*</span></label>
            <select id="mPaymentSource" style="border: 1.5px solid #0d6efd; font-weight: 600;">
              <option value="COMPANY">🏢 COMPANY (Guest Rent / Cash in Hand)</option>
              <option value="UHHS-OD" selected>🏦 TUHH-OD (Overdraft Account)</option>
              <option value="FIROZ">👤 FIROZ (Direct Personal)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Payment Mode</label>
            <select id="mPaymentMode">
              <option value="">-- Select --</option>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank">Bank</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Payment Date</label>
          <input id="mPaymentDate" type="date" value="${new Date().toISOString().slice(0,10)}">
        </div>
      </div>
      <div class="form-group" style="display:none;">
        <div>
        </div>
        <div class="form-group">
          <label>Date</label>
          <input id="mDate" type="date" value="${new Date().toISOString().slice(0,10)}">
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Assigned To (Employee)</label>
          <select id="mAssigned">
            <option value="">-- None --</option>
            ${(emps || []).map(e => `<option value="${e.emp_id}">${e.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Vendor Name (external)</label>
          <input id="mVendor" type="text" placeholder="e.g. ABC Electrician">
        </div>
      </div>
      <div class="form-group">
        <label>Status</label>
        <select id="mStatus">
          ${MAINT_STATUSES.map(s => `<option>${s}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>🧾 Bill Photo (Vendor Receipt)</label>
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <button type="button" class="btn-sm" style="background:#B5892D;color:#fff;padding:8px 14px;" onclick="document.getElementById('mBillCam').click()">📷 Camera</button>
          <button type="button" class="btn-sm" style="background:#6B7280;color:#fff;padding:8px 14px;" onclick="document.getElementById('mBillGal').click()">🖼️ Gallery</button>
        </div>
        <input id="mBillCam" type="file" accept="image/*" capture="environment" style="display:none;">
        <input id="mBillGal" type="file" accept="image/*,image/heic,image/heif,.heic,.heif" style="display:none;">
        <div id="mBillPreview" style="margin-top:8px;"></div>
      </div>
      <div class="form-group">
        <label>💳 Payment Screenshot (After Pay)</label>
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <button type="button" class="btn-sm" style="background:#10B981;color:#fff;padding:8px 14px;" onclick="document.getElementById('mPayCam').click()">📷 Camera</button>
          <button type="button" class="btn-sm" style="background:#6B7280;color:#fff;padding:8px 14px;" onclick="document.getElementById('mPayGal').click()">🖼️ Gallery</button>
        </div>
        <input id="mPayCam" type="file" accept="image/*" capture="environment" style="display:none;">
        <input id="mPayGal" type="file" accept="image/*,image/heic,image/heif,.heic,.heif" style="display:none;">
        <div id="mPayPreview" style="margin-top:8px;"></div>
      </div>
      <div class="form-group">
        <label>Notes</label>
        <textarea id="mNotes" rows="2" placeholder="Additional notes..."></textarea>
      </div>
      <button onclick="saveMaintenance()" style="width:100%;">💾 Save Issue</button>
      <div id="mErr"></div>
    </div>
  `, 'maintenance');
  if (window._initMaintPhotoInputs) window._initMaintPhotoInputs();

  // Photo handler factory (bill + payment)
  const _attachMaintPhoto = (inputIds, previewId, blobKey) => {
    inputIds.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const preview = document.getElementById(previewId);
        preview.innerHTML = '<div style="color:#666;">Compressing...</div>';
        try {
          const compressed = await maintCompressImage(file);
          window[blobKey] = compressed;
          const url = URL.createObjectURL(compressed);
          preview.innerHTML = `<img src="${url}" style="max-width:150px;border-radius:8px;border:1px solid #ddd;">
            <div style="font-size:11px;color:#666;">Size: ${Math.round(compressed.size/1024)}KB</div>`;
        } catch (err) {
          preview.innerHTML = '<div style="color:#DC2626;">Error: ' + err.message + '</div>';
        }
      });
    });
  };
  _attachMaintPhoto(['mBillCam', 'mBillGal'], 'mBillPreview', '_maintBillBlob');
  _attachMaintPhoto(['mPayCam', 'mPayGal'], 'mPayPreview', '_maintPayBlob');
}

async function maintCompressImage(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    // Check file size (max 10MB before compression)
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('File too large (max 10MB)'));
      return;
    }

    const reader = new FileReader();
    const timeout = setTimeout(() => {
      reject(new Error('Read timeout — file may be corrupt'));
    }, 30000);

    reader.onload = e => {
      clearTimeout(timeout);
      const img = new Image();
      const imgTimeout = setTimeout(() => {
        reject(new Error('Image load timeout — HEIC not supported? Try JPEG'));
      }, 15000);

      img.onload = () => {
        clearTimeout(imgTimeout);
        try {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(blob => {
            if (blob) resolve(blob);
            else reject(new Error('Compression failed — try smaller image'));
          }, 'image/jpeg', quality);
        } catch (err) {
          reject(new Error('Canvas error: ' + err.message));
        }
      };
      img.onerror = () => {
        clearTimeout(imgTimeout);
        reject(new Error('Cannot read image (HEIC not supported in browser). Please convert to JPEG.'));
      };
      img.src = e.target.result;
    };
    reader.onerror = () => {
      clearTimeout(timeout);
      reject(new Error('File read failed'));
    };
    reader.readAsDataURL(file);
  });
}

window.handleMaintTypeChange = function(select) {
  const customInput = document.getElementById('mTypeCustom');
  if (select.value === '__custom__') {
    customInput.style.display = 'block';
    customInput.focus();
  } else {
    customInput.style.display = 'none';
    customInput.value = '';
  }
};

function getMaintType() {
  const sel = document.getElementById('mType');
  if (sel.value === '__custom__') {
    return document.getElementById('mTypeCustom').value.trim() || 'Other';
  }
  return sel.value;
}

async function saveMaintenance() {
  const desc = document.getElementById('mDesc').value.trim();
  if (!desc) {
    document.getElementById('mErr').innerHTML = '<div class="error">Description required</div>';
    return;
  }

  // Upload both photos (bill + payment)
  let billPhotoUrl = null;
  let payPhotoUrl = null;
  const _uploadMaintPhoto = async (blob, prefix) => {
    if (!blob) return null;
    const path = `maintenance/${prefix}_${Date.now()}_${Math.random().toString(36).substr(2,6)}.jpg`;
    const { error: upErr } = await sb.storage.from('id-proofs').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false });
    if (upErr) throw upErr;
    return path;
  };
  try {
    if (window._maintBillBlob) billPhotoUrl = await _uploadMaintPhoto(window._maintBillBlob, 'bill');
    if (window._maintPayBlob) payPhotoUrl = await _uploadMaintPhoto(window._maintPayBlob, 'pay');
  } catch (err) {
    document.getElementById('mErr').innerHTML = '<div class="error">Photo upload: ' + err.message + '</div>';
    return;
  }

  const cost = parseFloat(document.getElementById('mCost').value) || 0;
  const payMode = document.getElementById('mPaymentMode')?.value || null;
  const payDate = document.getElementById('mPaymentDate')?.value || null;

  // Validation: if cost > 0, payment mode required
  if (cost > 0 && !payMode) {
    document.getElementById('mErr').innerHTML = '<div class="error">⚠️ Payment Mode required hai (cost > 0)</div>';
    return;
  }

  const { data: newMaint, error } = await sb.from('maintenance_log').insert({
    payment_source: document.getElementById('mPaymentSource')?.value || 'UHHS-OD',
    room_id: document.getElementById('mRoom').value || null,
    issue_type: getMaintType(),
    priority: document.getElementById('mPriority').value,
    description: desc,
    cost: cost,
    reported_date: document.getElementById('mDate').value,
    assigned_to: document.getElementById('mAssigned').value || null,
    vendor_name: document.getElementById('mVendor').value.trim() || null,
    status: document.getElementById('mStatus').value || 'Pending',
    claim_status: 'unclaimed',
    photo_before: billPhotoUrl,
    payment_photo: payPhotoUrl,
    notes: document.getElementById('mNotes').value.trim() || null,
    paid_by: cost > 0 ? (document.getElementById('mPaymentSource')?.value || 'UHHS-OD') : null,
    payment_mode: cost > 0 ? payMode : null,
    payment_date: cost > 0 ? (payDate || new Date().toISOString().slice(0,10)) : null
  }).select().single();

  // Cash Book no longer tracks maintenance (separate module)

  if (error) {
    document.getElementById('mErr').innerHTML = '<div class="error">' + error.message + '</div>';
    return;
  }

  window._maintBillBlob = null;
  window._maintPayBlob = null;
  fsn.success('Success', '✅ Issue saved!');
  try {
    const maintRoom = document.getElementById('mRoom')?.value || null;
    const assignedEmp = document.getElementById('mAssigned')?.value || null;
    window.notifications?.sendEventPush?.({
      title: `🔧 Maintenance Alert${maintRoom ? ': ' + maintRoom : ''}`,
      body: `${getMaintType()} • ${desc}`,
      category: 'maintenance',
      roomId: maintRoom,
      targetEmpIds: assignedEmp ? [assignedEmp] : undefined,
      page: 'maintenance',
      entityId: newMaint?.id ? String(newMaint.id) : null,
      entityType: 'maintenance',
      tag: `maint-${newMaint?.id || Date.now()}`
    });
  } catch (e) {}
  if (window.notifyDataChanged) window.notifyDataChanged();
  renderMaintenanceLog();
}

async function editMaintenance(id) {
  window._editMaintData = null;
  const [{ data: m }, { data: rooms }, { data: emps }] = await Promise.all([
    sb.from('maintenance_log').select('*').eq('id', id).single(),
    // stored later via _editMaintData
    sb.from('rooms').select('room_id, nickname, unit_no').order('room_id'),
    sb.from('employees').select('emp_id, name').eq('status', 'Active').order('name')
  ]);

  if (!m) { fsn.error('Error', 'Not found'); return; }
  window._maintEditId = id;
  window._maintEditPhotoBefore = m.photo_before;
  window._maintEditPhotoAfter = m.photo_after;
  window._maintEditPaymentPhoto = m.payment_photo;
  window._maintEditPayBlob = null;

  renderShell(`
    <div class="card"><h1>✏️ Edit Issue</h1><button class="secondary btn-sm" onclick="renderMaintenanceLog()">← Back</button></div>
    <div class="card">
      <div class="form-grid">
        <div class="form-group">
          <label>Property</label>
          <select id="mRoom">
            <option value="">General</option>
            ${(rooms || []).map(r => `<option value="${r.room_id}" ${r.room_id===m.room_id?'selected':''}>${propLabel(r)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Priority</label>
          <select id="mPriority">
            ${MAINT_PRIORITIES.map(p => `<option value="${p}" ${p===(m.priority||'🟢 Normal')?'selected':''}>${p}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group">
        <label>Issue Type</label>
        <select id="mType" onchange="handleMaintTypeChange(this)">
          ${MAINT_TYPES.map(t => `<option ${t===m.issue_type?'selected':''}>${t}</option>`).join('')}
          ${m.issue_type && !MAINT_TYPES.includes(m.issue_type) ? `<option value="${m.issue_type}" selected>${m.issue_type}</option>` : ''}
          <option value="__custom__" style="color:#059669;font-weight:700;">✏️ Custom (type your own)...</option>
        </select>
        <input id="mTypeCustom" type="text" placeholder="Enter custom type..." style="display:none;margin-top:8px;">
      </div>
      <div class="form-group">
        <label>Description *</label>
        <textarea id="mDesc" rows="3">${m.description || ''}</textarea>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Cost ₹</label>
          <input id="mCost" type="number" value="${m.cost || 0}" oninput="onMaintCostChange()">
        </div>
      </div>

      <!-- 💰 Payment Info -->
      <div id="maintPaymentSection" style="display:${(m.cost || 0) > 0 ? 'block' : 'none'};padding:12px;background:#FFF9E6;border:1px solid #FCD34D;border-radius:8px;margin:8px 0;">
        <div style="font-weight:700;font-size:13px;margin-bottom:8px;color:#92400E;">💰 Payment Info</div>
        <div class="form-grid">
          <div class="form-group">
            <label>Payment Source / Account <span class="warn">*</span></label>
            <select id="mPaymentSourceEdit" style="border: 1.5px solid #0d6efd; font-weight: 600;">
              <option value="COMPANY" ${m.payment_source === 'COMPANY' ? 'selected' : ''}>🏢 COMPANY (Guest Rent / Cash in Hand)</option>
              <option value="UHHS-OD" ${m.payment_source === 'UHHS-OD' || !m.payment_source ? 'selected' : ''}>🏦 TUHH-OD (Overdraft Account)</option>
              <option value="FIROZ" ${m.payment_source === 'FIROZ' ? 'selected' : ''}>👤 FIROZ (Direct Personal)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Payment Mode</label>
            <select id="mPaymentMode">
              <option value="">-- Select --</option>
              <option value="Cash" ${m.payment_mode === 'Cash' ? 'selected' : ''}>Cash</option>
              <option value="UPI" ${m.payment_mode === 'UPI' ? 'selected' : ''}>UPI</option>
              <option value="Bank" ${m.payment_mode === 'Bank' ? 'selected' : ''}>Bank</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Payment Date</label>
          <input id="mPaymentDate" type="date" value="${m.payment_date || new Date().toISOString().slice(0,10)}">
        </div>
      </div>
      <div class="form-group" style="display:none;">
        <div>
        </div>
        <div class="form-group">
          <label>Reported Date</label>
          <input id="mDate" type="date" value="${m.reported_date || ''}">
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Assigned To</label>
          <select id="mAssigned">
            <option value="">-- None --</option>
            ${(emps || []).map(e => `<option value="${e.emp_id}" ${e.emp_id===m.assigned_to?'selected':''}>${e.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Vendor Name</label>
          <input id="mVendor" type="text" value="${m.vendor_name || ''}">
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Status</label>
          <select id="mStatus">
            ${MAINT_STATUSES.map(s => `<option ${s===(m.status||'Pending')?'selected':''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Resolved Date</label>
          <input id="mResolvedDate" type="date" value="${m.resolved_date || ''}">
        </div>
      </div>

      ${m.photo_before ? `<div class="form-group">
        <label>📸 Before Photo (existing)</label>
        <div><button type="button" class="btn-sm" style="background:#F59E0B;color:#fff;padding:6px 12px;" onclick="dlIdPhoto('${m.photo_before && m.photo_before.includes('/id-proofs/') ? m.photo_before.split('/id-proofs/')[1] : m.photo_before}')">📷 View Before Photo</button></div>
      </div>` : ''}

      <div class="form-group">
        <label>✅ After Photo (post-repair)</label>
        ${m.photo_after ? `<div style="margin-bottom:8px;padding:8px;background:#F0FDF4;border-radius:6px;">
          <button type="button" class="btn-sm" style="background:#10B981;color:#fff;padding:6px 12px;" onclick="dlIdPhoto('${m.photo_after.includes('/id-proofs/') ? m.photo_after.split('/id-proofs/')[1] : m.photo_after}')">📷 View Existing</button>
        </div>` : ''}
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <button type="button" class="btn-sm" style="background:#B5892D;color:#fff;padding:8px 14px;" onclick="document.getElementById('mPhotoAfterCam').click()">📷 Camera</button>
          <button type="button" class="btn-sm" style="background:#6B7280;color:#fff;padding:8px 14px;" onclick="document.getElementById('mPhotoAfterGal').click()">🖼️ Gallery</button>
        </div>
        <input id="mPhotoAfterCam" type="file" accept="image/*" capture="environment" style="display:none;">
        <input id="mPhotoAfterGal" type="file" accept="image/*,image/heic,image/heif,.heic,.heif" style="display:none;">
        <div id="mPhotoAfterPreview" style="margin-top:8px;"></div>
      </div>

      <div class="form-group">
        <label>💳 Payment Screenshot</label>
        ${m.payment_photo ? `<div style="margin-bottom:8px;padding:8px;background:#FFFBEB;border-radius:6px;">
          <button type="button" class="btn-sm" style="background:#B5892D;color:#fff;padding:6px 12px;" onclick="dlIdPhoto('${m.payment_photo.includes('/id-proofs/') ? m.payment_photo.split('/id-proofs/')[1] : m.payment_photo}')">💳 View Existing</button>
        </div>` : ''}
        <div style="display:flex;gap:8px;margin-bottom:8px;">
          <button type="button" class="btn-sm" style="background:#10B981;color:#fff;padding:8px 14px;" onclick="document.getElementById('mPhotoPayCam').click()">📷 Camera</button>
          <button type="button" class="btn-sm" style="background:#6B7280;color:#fff;padding:8px 14px;" onclick="document.getElementById('mPhotoPayGal').click()">🖼️ Gallery</button>
        </div>
        <input id="mPhotoPayCam" type="file" accept="image/*" capture="environment" style="display:none;">
        <input id="mPhotoPayGal" type="file" accept="image/*,image/heic,image/heif,.heic,.heif" style="display:none;">
        <div id="mPhotoPayPreview" style="margin-top:8px;"></div>
      </div>

      <div class="form-group">
        <label>Notes</label>
        <textarea id="mNotes" rows="2">${m.notes || ''}</textarea>
      </div>
      <button onclick="updateMaintenance()" style="width:100%;">💾 Update Issue</button>
      <div id="mErr"></div>
    </div>
  `, 'maintenance');
  if (window._initMaintPhotoInputs) window._initMaintPhotoInputs();

  // Photo handler factory - attach to both after and payment
  const _attachEditPhoto = (inputIds, previewId, blobKey) => {
    inputIds.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const preview = document.getElementById(previewId);
        preview.innerHTML = '<div style="color:#666;">Compressing...</div>';
        try {
          const compressed = await maintCompressImage(file);
          window[blobKey] = compressed;
          const url = URL.createObjectURL(compressed);
          preview.innerHTML = `<img src="${url}" style="max-width:150px;border-radius:8px;border:1px solid #ddd;">`;
        } catch (err) {
          preview.innerHTML = '<div style="color:#DC2626;">Error: ' + err.message + '</div>';
        }
      });
    });
  };
  _attachEditPhoto(['mPhotoAfterCam', 'mPhotoAfterGal'], 'mPhotoAfterPreview', '_maintAfterPhotoBlob');
  _attachEditPhoto(['mPhotoPayCam', 'mPhotoPayGal'], 'mPhotoPayPreview', '_maintEditPayBlob');
}

async function updateMaintenance() {
  const id = window._maintEditId;
  const desc = document.getElementById('mDesc').value.trim();
  if (!desc) {
    document.getElementById('mErr').innerHTML = '<div class="error">Description required</div>';
    return;
  }

  let photoAfterUrl = window._maintEditPhotoAfter;
  if (window._maintAfterPhotoBlob) {
    try {
      const path = `maintenance/after_${Date.now()}_${Math.random().toString(36).substr(2,6)}.jpg`;
      const { error: upErr } = await sb.storage.from('id-proofs').upload(path, window._maintAfterPhotoBlob, { contentType: window._maintAfterPhotoBlob.type || 'image/jpeg', upsert: false });
      if (upErr) throw upErr;
      if (window._maintEditPhotoAfter) {
        try {
          const oldP = window._maintEditPhotoAfter.includes('/id-proofs/') ? window._maintEditPhotoAfter.split('/id-proofs/')[1] : window._maintEditPhotoAfter;
          if (oldP) await sb.storage.from('id-proofs').remove([oldP]);
        } catch (e) {}
      }
      photoAfterUrl = path;
    } catch (err) {
      document.getElementById('mErr').innerHTML = '<div class="error">After Photo: ' + err.message + '</div>';
      return;
    }
  }

  // Upload new payment photo if provided
  let paymentPhotoUrl = window._maintEditPaymentPhoto;
  if (window._maintEditPayBlob) {
    try {
      const path = `maintenance/pay_${Date.now()}_${Math.random().toString(36).substr(2,6)}.jpg`;
      const { error: upErr } = await sb.storage.from('id-proofs').upload(path, window._maintEditPayBlob, { contentType: window._maintEditPayBlob.type || 'image/jpeg', upsert: false });
      if (upErr) throw upErr;
      if (window._maintEditPaymentPhoto) {
        try {
          const oldP = window._maintEditPaymentPhoto.includes('/id-proofs/') ? window._maintEditPaymentPhoto.split('/id-proofs/')[1] : window._maintEditPaymentPhoto;
          if (oldP) await sb.storage.from('id-proofs').remove([oldP]);
        } catch (e) {}
      }
      paymentPhotoUrl = path;
    } catch (err) {
      document.getElementById('mErr').innerHTML = '<div class="error">Payment Photo: ' + err.message + '</div>';
      return;
    }
  }

  const status = document.getElementById('mStatus').value;
  const updateObj = {
    room_id: document.getElementById('mRoom').value || null,
    issue_type: getMaintType(),
    priority: document.getElementById('mPriority').value,
    description: desc,
    cost: parseFloat(document.getElementById('mCost').value) || 0,
    reported_date: document.getElementById('mDate').value,
    resolved_date: document.getElementById('mResolvedDate').value || null,
    assigned_to: document.getElementById('mAssigned').value || null,
    vendor_name: document.getElementById('mVendor').value.trim() || null,
    status,
    photo_after: photoAfterUrl,
    payment_photo: paymentPhotoUrl,
    notes: document.getElementById('mNotes').value.trim() || null,
    paid_by: (parseFloat(document.getElementById('mCost').value) || 0) > 0 ? (document.getElementById('mPaymentSourceEdit')?.value || 'UHHS-OD') : null,
    payment_mode: (parseFloat(document.getElementById('mCost').value) || 0) > 0 ? (document.getElementById('mPaymentMode')?.value || null) : null,
    payment_date: (parseFloat(document.getElementById('mCost').value) || 0) > 0 ? (document.getElementById('mPaymentDate')?.value || null) : null
  };

  // Validation
  const _cost = parseFloat(document.getElementById('mCost').value) || 0;
  if (_cost > 0 && !updateObj.payment_mode) {
    document.getElementById('mErr').innerHTML = '<div class="error">⚠️ Payment Mode required hai (cost > 0)</div>';
    return;
  }

  // Auto-set resolved date if status changed to resolved
  if ((status === 'Resolved' || status === 'Verified') && !updateObj.resolved_date) {
    updateObj.resolved_date = new Date().toISOString().slice(0, 10);
  }

  updateObj.payment_source = document.getElementById('mPaymentSourceEdit')?.value || 'UHHS-OD';
  const { error } = await sb.from('maintenance_log').update(updateObj).eq('id', id);
  if (error) {
    document.getElementById('mErr').innerHTML = '<div class="error">' + error.message + '</div>';
    return;
  }

  // Cash Book no longer tracks maintenance updates

  window._maintAfterPhotoBlob = null;
  fsn.success('Success', '✅ Updated!');
  if (window.notifyDataChanged) window.notifyDataChanged();
  renderMaintenanceLog();
}

async function delMaintenance(id) {
  if (!confirm('Delete this maintenance record?')) return;
  await sb.from('maintenance_log').delete().eq('id', id);
  fsn.success('Success', '✅ Deleted');
  if (window.notifyDataChanged) window.notifyDataChanged();
  renderMaintenanceLog();
}


// ═══════════════════════════════════════════════════════════
// 📷 MAINTENANCE PHOTO HELPERS (uses booking's openCropModal)
// ═══════════════════════════════════════════════════════════

function setupMaintPhotoInput(camId, galId, previewId, blobVar) {
  const camEl = document.getElementById(camId);
  const galEl = document.getElementById(galId);
  const previewEl = document.getElementById(previewId);
  if (!camEl || !galEl || !previewEl) return;

  function handleFile(file) {
    if (!file) return;
    if (typeof openCropModal === 'function') {
      openCropModal(file, (croppedFile) => {
        window[blobVar] = croppedFile;
        showMaintPreview(croppedFile, previewEl, blobVar);
      });
    } else {
      window[blobVar] = file;
      showMaintPreview(file, previewEl, blobVar);
    }
  }

  camEl.addEventListener('change', e => { handleFile(e.target.files[0]); e.target.value = ''; });
  galEl.addEventListener('change', e => { handleFile(e.target.files[0]); e.target.value = ''; });
}

function showMaintPreview(file, previewEl, blobVar) {
  const url = URL.createObjectURL(file);
  const sizeMB = (file.size / 1024 / 1024).toFixed(2);
  previewEl.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;padding:8px;background:#f0fff4;border-radius:8px;border:1.5px solid #10B981;margin:6px 0;">
      <img src="${url}" style="width:70px;height:50px;object-fit:cover;border-radius:6px;" />
      <div style="flex:1;">
        <div style="font-size:12px;color:#059669;font-weight:700;">✅ Photo Ready</div>
        <div style="font-size:10px;color:#666;">${sizeMB} MB</div>
      </div>
      <button type="button" class="btn-sm danger" style="padding:4px 10px;font-size:11px;"
        onclick="window['${blobVar}']=null;this.parentElement.parentElement.innerHTML='';">🗑️</button>
    </div>`;
}

// Auto-init on page render (delegated via setTimeout hook)
const _origRenderMaintAdd = window.renderMaintenance;
window._initMaintPhotoInputs = function() {
  setTimeout(() => {
    setupMaintPhotoInput('mPhotoCam', 'mPhotoGal', 'mPhotoPreview', '_maintPhotoBlob');
    setupMaintPhotoInput('mPhotoAfterCam', 'mPhotoAfterGal', 'mPhotoAfterPreview', '_maintAfterPhotoBlob');
  }, 200);
};

// ═══════════════════════════════════════════════════════════
// 💰 MAINTENANCE — Paid By dropdown handlers
// ═══════════════════════════════════════════════════════════
window.onMaintCostChange = function() {
  const cost = parseFloat(document.getElementById('mCost')?.value) || 0;
  const section = document.getElementById('maintPaymentSection');
  if (section) section.style.display = cost > 0 ? 'block' : 'none';
};

console.log('✅ Maintenance Paid-By module loaded');
