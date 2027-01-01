/**
 * Expenses & P&L Module
 * THE UNIQUE HAVEN HOMES PRIVATE LIMITED
 */

// ============ EXPENSE RECEIPT STORAGE (private bucket) ============
// Bucket `expense-receipts` (private, staff RLS) + expenses.receipt_path
// created in production Supabase on 2026-12-31 (owner-approved prod fix).
// If upload ever fails, expense still saves and staff sees a warning.
function tuhhReceiptStorageEnabled() {
  return true;
}
window._pendingReceiptFile = null;

async function tuhhUploadExpenseReceipt(file) {
  if (!file || !tuhhReceiptStorageEnabled()) return null;
  window._lastReceiptError = null;
  try {
    // Phone photos can exceed the bucket 10MB limit / arrive as HEIC.
    // Compress to JPEG (max 1600px) like ID uploads; fall back to original.
    let blob = file;
    let ext = ((file.name || '').split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    let contentType = file.type || 'image/jpeg';
    if (typeof compressImage === 'function' && /^image\//.test(contentType)) {
      try {
        const compressed = await compressImage(file, 1600, 0.82);
        if (compressed && compressed.size) { blob = compressed; ext = 'jpg'; contentType = 'image/jpeg'; }
      } catch (ce) { console.warn('Receipt compress failed, using original:', ce); }
    }
    if (blob.size > 10 * 1024 * 1024) {
      window._lastReceiptError = 'Photo 10MB se badi hai (' + (blob.size / 1048576).toFixed(1) + 'MB)';
      return null;
    }
    const now = new Date();
    const path = 'expenses/' + now.getFullYear() + '/' + String(now.getMonth() + 1).padStart(2, '0') +
      '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 10) + '.' + ext;
    const { error } = await sb.storage.from('expense-receipts')
      .upload(path, blob, { contentType, upsert: false });
    if (error) {
      console.warn('Receipt upload failed:', error.message);
      window._lastReceiptError = error.message || 'upload failed';
      return null;
    }
    return path;
  } catch (e) {
    console.warn('Receipt upload failed:', e);
    window._lastReceiptError = (e && e.message) || String(e);
    return null;
  }
}

window.viewExpenseReceipt = async function(path) {
  if (!path) return;
  try {
    const { data, error } = await sb.storage.from('expense-receipts').createSignedUrl(path, 600);
    if (error || !data?.signedUrl) { if (window.fsn) fsn.error('Error', '⚠️ Receipt load failed'); return; }
    if (typeof showPhotoViewer === 'function') showPhotoViewer(data.signedUrl, path);
    else window.open(data.signedUrl, '_blank');
  } catch (e) { if (window.fsn) fsn.error('Error', '⚠️ Receipt load failed'); }
};

// ============ MAIN EXPENSES VIEW ============
async function renderExpenses() {
  if (window.showLoadingSkeleton) window.showLoadingSkeleton('list');

  renderShell(`<div class="loading">Loading Unified Company Expenses &amp; Outflows...</div>`, 'expenses');

  try {
    const cm = new Date().toISOString().slice(0, 7);
    const now = new Date();
    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const ml = `${monthNames[now.getMonth()]}-${now.getFullYear()}`;

    // 🧹 One-time auto-purge for accidental 2026-11-22 'Monthly bulk entry' test records requested by user
    if (!window._hasPurged22NovBulkExps) {
      window._hasPurged22NovBulkExps = true;
      try {
        await sb.from('expenses').delete().eq('notes', 'Monthly bulk entry').eq('entry_date', '2026-11-22');
      } catch (purgeErr) {
        console.warn('Purge 2026-11-22 bulk expenses:', purgeErr);
      }
    }

    // Fetch all 5 expense channels concurrently with safe fallback
    const [
      catsRes,
      expsRes,
      gsRes,
      roomsRes,
      reimbsRes,
      maintRes,
      laundryPaysRes,
      advsRes,
      empsRes
    ] = await Promise.all([
      sb.from('expense_categories').select('*').order('category_name'),
      sb.from('expenses').select('*, expense_categories(category_name), rooms(nickname,unit_no)').order('entry_date', { ascending: false }),
      sb.from('guest_register').select('booking_id, check_in, total_amount'),
      sb.from('rooms').select('room_id, nickname, unit_no').order('unit_no'),
      sb.from('reimbursements').select('*').order('expense_date', { ascending: false }),
      sb.from('maintenance_log').select('*').gt('cost', 0).order('reported_date', { ascending: false }),
      sb.from('laundry_payments').select('*, laundry_records(vendor_name, room_id)').order('payment_date', { ascending: false }),
      sb.from('advance_tracker').select('*, employees(name, role)').order('date_given', { ascending: false }),
      sb.from('employees').select('emp_id, name, role, phone, monthly_salary').order('name')
    ]);

    const cats = catsRes?.data || [];
    // Strict filter: Exclude accidental 2026-11-22 Monthly bulk entries
    const exps = (expsRes?.data || []).filter(e => !(e.notes === 'Monthly bulk entry' && (e.entry_date === '2026-11-22' || (e.created_at || '').startsWith('2026-11-22'))));
    const gs = gsRes?.data || [];
    const rooms = roomsRes?.data || [];
    const reimbs = reimbsRes?.data || [];
    const maint = maintRes?.data || [];
    const laundryPays = ['owner','admin','developer'].includes(window.SESSION?.role) ? (laundryPaysRes?.data || []) : []; // 🔒 laundry sirf Owner/Admin
    const advs = advsRes?.data || [];
    const emps = empsRes?.data || [];

  // Employee mapping
  const empMap = {};
  (emps || []).forEach(e => { if (e.emp_id) empMap[e.emp_id] = e; });
  window._allEmployeesList = emps || [];

  // Helper normalizer for payment source (OD vs Company/Firoz)
  function normSource(raw) {
    if (!raw) return 'COMPANY';
    const s = String(raw).trim().toUpperCase();
    if (s.includes('OD') || s.includes('UHHS') || s.includes('OVERDRAFT')) return 'UHHS-OD';
    if (s.includes('FIROZ') || s.includes('DIRECT')) return 'FIROZ';
    return 'COMPANY';
  }

  // Helper: parse employee reference out of reimbursement description/notes
  function resolveReimbStaff(r) {
    if (r.paid_to) {
      const m = (emps || []).find(e => (e.name || '').toLowerCase().trim() === String(r.paid_to).toLowerCase().trim());
      return { staffName: r.paid_to, empId: m?.emp_id || r.created_by || null };
    }
    const tagMatch = String(r.notes || '').match(/\[Staff Travel:\s*([^•\]]+)/i);
    const idMatch = String(r.notes || '').match(/empId:([^\s•\]]+)/i);
    if (tagMatch) {
      const tagName = tagMatch[1].trim();
      const matched = (idMatch && empMap[idMatch[1].trim()]) ||
        (emps || []).find(e => (e.name || '').toLowerCase().trim() === tagName.toLowerCase());
      return { staffName: matched?.name || tagName, empId: matched?.emp_id || (idMatch ? idMatch[1].trim() : r.created_by || null) };
    }
    const hay = `${r.description || ''} ${r.notes || ''}`.toLowerCase();
    const sortedEmps = [...(emps || [])].filter(e => e.name).sort((a, b) => b.name.length - a.name.length);
    for (const emp of sortedEmps) {
      const full = emp.name.toLowerCase().trim();
      if (full.length >= 3 && new RegExp(`\\b${full.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(hay)) {
        return { staffName: emp.name, empId: emp.emp_id };
      }
      const first = full.split(/\s+/)[0];
      if (first.length >= 3 && new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(hay)) {
        const dupFirst = sortedEmps.filter(x => x.name.toLowerCase().trim().split(/\s+/)[0] === first).length > 1;
        if (!dupFirst) return { staffName: emp.name, empId: emp.emp_id };
      }
    }
    return { staffName: r.paid_by || '-', empId: r.created_by || null };
  }

  // Helper: Identify Investor / System auto-generated entries (shown inside Investors page, hidden from Operational Expenses tab)
  function isInvestorSystemExpenseRow(e) {
    const cat = String(e.expense_categories?.category_name || '').trim().toLowerCase();
    const notes = String(e.notes || '').trim().toLowerCase();
    const catNotes = String(e.expense_categories?.notes || '').trim().toLowerCase();
    if (
      notes.includes('monthly bulk entry') ||
      notes.includes('[investor') ||
      notes.includes('system entry') ||
      notes.includes('auto-generated') ||
      notes.includes('auto generated') ||
      notes.includes('investor settlement') ||
      notes.includes('owner payout') ||
      notes.includes('papa ammi') ||
      catNotes.includes('papa ammi')
    ) return true;
    // Monthly fixed owner allocations (Rent, Co-host, Review Booking, fixed Maid) belong in Investors reports
    if (cat === 'rent' || cat === 'co-host' || cat === 'cohost' || cat === 'review booking') return true;
    return false;
  }

  // Helper: Granular 7-category operational classifier (Respects explicit category first, then keyword fallback)
  function classifySpendBucket(rawCat = '', title = '', notes = '', baseChannel = 'general') {
    const cLow = String(rawCat || '').toLowerCase();
    if (cLow && !['general', 'other', 'reimbursements', 'uncategorized', 'operational'].includes(cLow.replace(/[^\w\s]/g, '').trim())) {
      if (/\b(electric|electricity|bijli)\b/.test(cLow)) return 'electricity';
      if (/\b(wi-?fi|internet|broadband)\b/.test(cLow)) return 'wifi';
      if (/\b(petrol|travel|fuel|transport|delivery)\b/.test(cLow)) return 'petrol';
      if (/\b(laundry|wash|linen)\b/.test(cLow)) return 'laundry';
      if (/\b(staff|salary|advance)\b/.test(cLow)) return 'staff';
      if (/\b(maint|maintenance|repair)\b/.test(cLow)) return 'maintenance';
      if (/\b(clean|suppl|grocery|food|rent|fixed|general|other)\b/.test(cLow)) return 'general';
    }
    const hay = `${rawCat} ${title} ${notes}`.toLowerCase();
    if (baseChannel === 'laundry' || /\b(laundry|bedsheet|linen|dhobi|towel|pressing)\b/.test(hay)) return 'laundry';
    if (/\b(wi-?fi|broadband|internet|jio\s*fiber|airtel\s*xstream|recharge\b.*net)\b/.test(hay)) return 'wifi';
    if (/\b(electric|electricity|bijli|uppcl|mcb|inverter|power\s*bill|meter\s*recharge)\b/.test(hay)) return 'electricity';
    if (/\b(petrol|diesel|fuel|cng|rapido|uber|ola|cab|bike|conveyance|transport|travel)\b/.test(hay)) return 'petrol';
    if (baseChannel === 'advance' || baseChannel === 'staff_spend' || /\b(staff|salary|advance|maid|caretaker|chai|tea|snack|allowance|emp)\b/.test(hay)) return 'staff';
    if (baseChannel === 'maintenance' || /\b(repair|maint|maintenance|plumb|ac|geyser|ro\s*service|carpenter|lock|paint|hardware|electrician)\b/.test(hay)) return 'maintenance';
    return 'general';
  }

  // Build Master Unified Expenses Collection
  const masterList = [];
  let hiddenInvestorSystemCount = 0;

  // 1. General Expenses & Electricity & Wi-Fi & Travel
  (exps || []).forEach(e => {
    const isSysInv = isInvestorSystemExpenseRow(e);
    const catName = e.expense_categories?.category_name || 'General';
    const isTravel = (e.notes || '').includes('[Staff Travel:') || catName.toLowerCase().includes('travel') || (e.notes || '').toLowerCase().includes('rapido') || (e.notes || '').toLowerCase().includes('petrol');
    const travelEmpMatch = String(e.notes || '').match(/\[Staff Travel:\s*([^•\]]+)/i);
    const resolvedStaff = e.paid_to || (travelEmpMatch ? travelEmpMatch[1].trim() : '-');
    const expSrc = normSource(e.payment_source || e.paid_by);
    const spendBucket = classifySpendBucket(catName, e.notes || catName, e.notes || '', isTravel ? 'staff_spend' : 'general');
    const bucketLabels = {
      electricity: '⚡ Electricity',
      wifi: '📶 Internet & Wi-Fi',
      petrol: '⛽ Petrol / Travel',
      laundry: '🧺 Laundry',
      staff: '👷 Staff Spend',
      maintenance: '🔧 Maintenance',
      general: '🧾 General Expense'
    };
    if (isSysInv) hiddenInvestorSystemCount++;
    masterList.push({
      uniqId: 'exp_' + e.id,
      id: e.id,
      channel: isTravel ? 'staff_spend' : (spendBucket === 'wifi' || spendBucket === 'maintenance' ? 'maintenance' : spendBucket === 'laundry' ? 'laundry' : 'general'),
      spendBucket,
      isSystemInvestorEntry: isSysInv,
      channelLabel: bucketLabels[spendBucket] || '🧾 General Expense',
      channelBadge: spendBucket === 'electricity' ? 'badge-warning' : (spendBucket === 'wifi' ? 'badge-info' : 'badge-neutral'),
      title: e.notes || catName || 'Expense',
      category: catName,
      amount: Number(e.amount || 0),
      date: e.entry_date || (e.created_at || '').slice(0, 10),
      month: e.month || (e.entry_date ? `${monthNames[parseInt(e.entry_date.slice(5,7),10)-1]}-${e.entry_date.slice(0,4)}` : ml),
      monthYm: (e.entry_date || '').slice(0, 7) || cm,
      roomId: e.room_id || null,
      roomLabel: propLabel(e.rooms) || e.room_id || 'General Business',
      staffName: resolvedStaff,
      empId: null,
      paidBy: expSrc,
      isSalaryDeductible: false,
      deductionStatus: expSrc === 'UHHS-OD' ? 'TUHH-OD Paid' : 'Company Paid',
      notes: e.notes || '',
      raw: e
    });
  });

  // 2. Laundry Expenses
  (laundryPays || []).forEach(lp => {
    const vName = lp.laundry_records?.vendor_name || 'Laundry Vendor';
    const dStr = lp.payment_date || (lp.created_at || '').slice(0, 10);
    const mYm = dStr.slice(0, 7);
    const mLabel = dStr ? `${monthNames[parseInt(dStr.slice(5,7),10)-1]}-${dStr.slice(0,4)}` : ml;
    masterList.push({
      uniqId: 'laundry_' + lp.id,
      id: lp.id,
      channel: 'laundry',
      spendBucket: 'laundry',
      isSystemInvestorEntry: false,
      channelLabel: '🧺 Laundry',
      channelBadge: 'badge-info',
      title: `Linen Wash: ${vName}`,
      category: 'Laundry & Linen',
      amount: Number(lp.amount || 0),
      date: dStr,
      month: mLabel,
      monthYm: mYm,
      roomId: lp.laundry_records?.room_id || null,
      roomLabel: lp.laundry_records?.room_id ? (window.getRoomNickname ? window.getRoomNickname(lp.laundry_records.room_id) : lp.laundry_records.room_id) : 'All Units',
      staffName: vName,
      empId: null,
      paidBy: normSource(lp.payment_source || lp.paid_by),
      isSalaryDeductible: false,
      deductionStatus: 'Company Operational',
      notes: lp.notes || `Vendor: ${vName}`,
      raw: lp
    });
  });

  // 3. Maintenance & Property Repairs (reclassify Electricity / WiFi if logged via maintenance)
  (maint || []).forEach(m => {
    const dStr = m.reported_date || (m.created_at || '').slice(0, 10);
    const mYm = dStr.slice(0, 7);
    const mLabel = dStr ? `${monthNames[parseInt(dStr.slice(5,7),10)-1]}-${dStr.slice(0,4)}` : ml;
    const staffObj = empMap[m.assigned_to];
    const staffName = staffObj?.name || m.assigned_to || m.vendor_name || '-';
    const spendBucket = classifySpendBucket(m.issue_type || '', m.description || '', m.notes || '', 'maintenance');
    const bucketLabel = spendBucket === 'electricity' ? '⚡ Electricity' : (spendBucket === 'wifi' ? '📶 Internet & Wi-Fi' : '🔧 Maintenance');
    masterList.push({
      uniqId: 'maint_' + m.id,
      id: m.id,
      channel: 'maintenance',
      spendBucket,
      isSystemInvestorEntry: false,
      channelLabel: bucketLabel,
      channelBadge: 'badge-warning',
      title: `${m.issue_type || 'Repair'}: ${(m.description || '').slice(0, 60)}`,
      category: 'Maintenance & Repairs',
      amount: Number(m.cost || 0),
      date: dStr,
      month: mLabel,
      monthYm: mYm,
      roomId: m.room_id || null,
      roomLabel: m.room_id ? (window.getRoomNickname ? window.getRoomNickname(m.room_id) : m.room_id) : 'General',
      staffName: staffName,
      empId: m.assigned_to || null,
      paidBy: normSource(m.payment_source || m.paid_by),
      isSalaryDeductible: false,
      deductionStatus: 'Company Operational',
      notes: m.description || m.notes || '',
      raw: m
    });
  });

  // 4. Staff Advances & Allowances
  (advs || []).forEach(adv => {
    const dStr = adv.date_given || (adv.created_at || '').slice(0, 10);
    const mYm = dStr.slice(0, 7);
    const mLabel = dStr ? `${monthNames[parseInt(dStr.slice(5,7),10)-1]}-${dStr.slice(0,4)}` : ml;
    const staffName = adv.employees?.name || empMap[adv.emp_id]?.name || 'Staff Member';
    const isDeducted = Boolean(adv.is_deducted);
    const reasonRaw = String(adv.reason || '');
    const reasonUpper = reasonRaw.toUpperCase();
    const isNonDeductible = reasonUpper.includes('[PETROL]') || reasonUpper.includes('[RAPIDO]') || reasonUpper.includes('[ITEMS]') || reasonUpper.includes('NON-DEDUCTIBLE');
    const isDeductibleRapido = reasonUpper.includes('[RAPIDO-DEDUCTIBLE]');
    const advSrc = normSource(adv.paid_by);
    const srcStatus = advSrc === 'UHHS-OD' ? 'TUHH-OD Paid' : 'Company Paid';
    const spendBucket = (reasonUpper.includes('[PETROL]') || reasonUpper.includes('[RAPIDO]') || reasonUpper.includes('PETROL') || reasonUpper.includes('FUEL')) ? 'petrol' : 'staff';
    masterList.push({
      uniqId: 'adv_' + adv.id,
      id: adv.id,
      channel: isNonDeductible ? 'staff_spend' : 'advance',
      spendBucket,
      isSystemInvestorEntry: false,
      channelLabel: spendBucket === 'petrol'
        ? '⛽ Petrol / Travel'
        : (isDeductibleRapido ? '🛵 Rapido (Deductible)' : (isNonDeductible ? '👷 Staff Allowance' : '👷 Staff Advance')),
      channelBadge: isNonDeductible ? 'badge-neutral' : 'badge-primary',
      title: isNonDeductible ? `${staffName}: ${reasonRaw}` : `Advance to ${staffName} (${reasonRaw || 'Personal / General'})`,
      category: isNonDeductible ? 'Travel & Allowances' : (isDeductibleRapido ? 'Rapido (Salary Deductible)' : 'Staff Advance'),
      amount: Number(adv.advance_amount || 0),
      date: dStr,
      month: mLabel,
      monthYm: mYm,
      roomId: null,
      roomLabel: isNonDeductible ? 'General Operations' : 'Staff Account',
      staffName: staffName,
      empId: adv.emp_id,
      paidBy: advSrc,
      isSalaryDeductible: !isNonDeductible,
      deductionStatus: isNonDeductible ? srcStatus : (isDeducted ? '✅ Deducted from Salary' : '⏳ Pending Salary Deduction'),
      isAdvanceRow: true,
      notes: reasonRaw,
      raw: adv
    });
  });

  // 5. Staff Other Spends (Electricity, Petrol, Wi-Fi, Rapido, Grocery, Delivery)
  (reimbs || []).forEach(r => {
    const dStr = r.expense_date || (r.created_at || '').slice(0, 10);
    const mYm = dStr.slice(0, 7);
    const mLabel = dStr ? `${monthNames[parseInt(dStr.slice(5,7),10)-1]}-${dStr.slice(0,4)}` : ml;
    const resolved = resolveReimbStaff(r);
    const reimbSrc = normSource(r.payment_source || r.paid_by);
    const spendBucket = classifySpendBucket(r.category || '', r.description || '', r.notes || '', 'staff_spend');
    const bucketLabels = {
      electricity: '⚡ Electricity',
      wifi: '📶 Internet & Wi-Fi',
      petrol: '⛽ Petrol / Travel',
      laundry: '🧺 Laundry',
      staff: '👷 Staff Spend',
      maintenance: '🔧 Maintenance',
      general: '🧾 Operational Spend'
    };
    masterList.push({
      uniqId: 'reimb_' + r.id,
      id: r.id,
      channel: 'staff_spend',
      spendBucket,
      isSystemInvestorEntry: false,
      channelLabel: bucketLabels[spendBucket] || '👷 Staff Spend',
      channelBadge: 'badge-neutral',
      title: r.description || r.notes || r.category || 'Staff Spend',
      category: r.category || 'Reimbursements',
      amount: Number(r.amount || 0),
      date: dStr,
      month: mLabel,
      monthYm: mYm,
      roomId: r.room_id || r.from_property || null,
      roomLabel: r.room_id ? (window.getRoomNickname ? window.getRoomNickname(r.room_id) : r.room_id) : (r.from_property || r.to_property || 'General Operations'),
      staffName: resolved.staffName,
      empId: resolved.empId,
      paidBy: reimbSrc,
      isSalaryDeductible: false,
      deductionStatus: reimbSrc === 'UHHS-OD' ? 'TUHH-OD Paid' : 'Company Paid',
      notes: r.notes || r.description || '',
      raw: r
    });
  });

  // Sort latest first
  masterList.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  // Operational list excludes Investor/System allocation entries by default (kept cleanly inside Investors page)
  const operationalMasterList = masterList.filter(item => !item.isSystemInvestorEntry);

  // Calculate Running Month Totals (strictly Operational Expenses)
  const thisMonthList = operationalMasterList.filter(item => item.monthYm === cm);
  const thisMonthExps = thisMonthList;
  const totalMonthExp = thisMonthList.reduce((s, x) => s + x.amount, 0);
  const totalOdExp = thisMonthList.filter(x => x.paidBy === 'UHHS-OD').reduce((s, x) => s + x.amount, 0);
  const totalCompanyExp = thisMonthList.filter(x => x.paidBy !== 'UHHS-OD').reduce((s, x) => s + x.amount, 0);
  const pendingStaffAdvs = operationalMasterList.filter(x => x.channel === 'advance' && x.isSalaryDeductible && !x.raw?.is_deducted).reduce((s, x) => s + x.amount, 0);
  const pendingStaffAdvances = pendingStaffAdvs;

  // Store globally for filtering & exports
  window._expCats = cats || [];
  window._expRooms = rooms || [];
  window._masterExpensesList = operationalMasterList;
  window._allExpensesIncludingInvestor = masterList;
  window._hiddenInvestorSystemCount = hiddenInvestorSystemCount;
  // Income for this month from bookings (safe chunked query for this month only)
  const thisMonthBookings = (gs || []).filter(g => g.check_in?.startsWith(cm));
  const pm = await getPaidMap(thisMonthBookings.map(g => g.booking_id));
  const inc = thisMonthBookings.reduce((s, g) => s + (pm[g.booking_id] || 0), 0);
  const profit = inc - totalMonthExp;

  window._currentML = ml;
  window._currentMonthYm = cm;

  // Group per staff breakdown: "Kis employee pe kitna"
  const staffExpenseMap = {};
  (emps || []).forEach(e => {
    staffExpenseMap[e.emp_id] = {
      emp_id: e.emp_id,
      name: e.name,
      role: e.role || 'Staff',
      advances: 0,
      advancesPending: 0,
      otherSpends: 0,
      odPaid: 0,
      companyPaid: 0,
      totalOutflow: 0
    };
  });

  operationalMasterList.forEach(item => {
    let matchedEmpId = item.empId;
    if (!matchedEmpId && item.staffName) {
      const match = (emps || []).find(e => (e.name || '').toLowerCase().trim() === String(item.staffName || '').toLowerCase().trim());
      if (match) matchedEmpId = match.emp_id;
    }
    if (matchedEmpId && staffExpenseMap[matchedEmpId]) {
      const rec = staffExpenseMap[matchedEmpId];
      if (item.channel === 'advance') {
        rec.advances += item.amount;
        if (!item.raw?.is_deducted) rec.advancesPending += item.amount;
      } else {
        rec.otherSpends += item.amount;
      }
      if (item.paidBy === 'UHHS-OD') rec.odPaid += item.amount;
      else rec.companyPaid += item.amount;
      rec.totalOutflow += item.amount;
    }
  });

  const staffSummaryList = Object.values(staffExpenseMap).filter(s => s.totalOutflow > 0 || s.advancesPending > 0);

  renderShell(`
    <!-- ─── EXECUTIVE EXPENSES HEADER & COMPACT ACTIONS ─── -->
    <div class="card exp-header-card" style="margin-bottom:12px;padding:14px 16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div>
          <h1 style="margin:0;font-size:20px;font-weight:900;color:#0F172A;display:flex;align-items:center;gap:8px;">
            <span>💼</span> Expenses &amp; Outflow
          </h1>
        </div>

        <div class="exp-actions-row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button onclick="if(window.renderAddReimbursement) window.renderAddReimbursement('expenses'); else navigate('expenses');" style="background:#3A071E;color:#fff;font-weight:800;font-size:13px;padding:8px 16px;border-radius:10px;border:none;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(58,7,30,0.25);">
            <span>➕</span> Add Expense
          </button>
        </div>
      </div>
    </div>

    <!-- ─── UNIFIED COMPACT FINANCIAL DASHBOARD CARD ─── -->
    <div class="card exp-dashboard-card" style="margin-bottom:12px;padding:14px 16px;background:#ffffff;border:1px solid #E2E8F0;border-radius:14px;">
      <!-- Row 1: High Level P&L -->
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;padding-bottom:10px;border-bottom:1px dashed #E2E8F0;flex-wrap:wrap;gap:8px;">
        <span style="font-size:12px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.5px;">
          📊 Financial Health &amp; Operational P&amp;L (${ml})
        </span>
        <span style="font-size:11.5px;color:#64748B;">
          ${thisMonthExps.length} operational records${hiddenInvestorSystemCount > 0 ? ` · <a href="#" onclick="event.preventDefault();navigate('investors')" style="color:#4F46E5;font-weight:700;text-decoration:none;" title="Auto/Monthly Investor allocations sirf Investors page me dikhte hain">${hiddenInvestorSystemCount} Investor system entries in Investors tab →</a>` : ''}
        </span>
      </div>

      <div class="exp-kpi-grid" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:10px;margin-bottom:12px;">
        <div style="background:#F0FDF4;padding:10px 12px;border-radius:10px;border:1px solid #DCFCE7;">
          <div style="font-size:10.5px;font-weight:700;color:#166534;text-transform:uppercase;">Bookings Revenue</div>
          <div style="font-size:18px;font-weight:900;color:#15803D;margin-top:2px;">₹${inc.toLocaleString('en-IN')}</div>
        </div>
        <div style="background:#FEF2F2;padding:10px 12px;border-radius:10px;border:1px solid #FEE2E2;">
          <div style="font-size:10.5px;font-weight:700;color:#991B1B;text-transform:uppercase;">Total Outflow</div>
          <div style="font-size:18px;font-weight:900;color:#DC2626;margin-top:2px;">₹${totalMonthExp.toLocaleString('en-IN')}</div>
        </div>
        <div style="background:#F8FAFC;padding:10px 12px;border-radius:10px;border:1px solid #E2E8F0;">
          <div style="font-size:10.5px;font-weight:700;color:#334155;text-transform:uppercase;">Net Operating Profit</div>
          <div style="font-size:18px;font-weight:900;color:${profit >= 0 ? '#059669' : '#DC2626'};margin-top:2px;">₹${profit.toLocaleString('en-IN')}</div>
        </div>
      </div>

      <!-- Row 2: Payment Source Quick Breakdown Badges -->
      <div class="exp-source-grid" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(160px, 1fr));gap:8px;">
        <div style="background:#F8FAFC;padding:8px 12px;border-radius:8px;border:1px solid #E2E8F0;display:flex;align-items:center;justify-content:space-between;cursor:pointer;" onclick="window.filterExpensesBySource('UHHS-OD')" title="Click to filter by TUHH-OD">
          <span style="font-size:11.5px;font-weight:700;color:#475569;">🏦 TUHH-OD Paid</span>
          <span style="font-size:13px;font-weight:800;color:#059669;">₹${totalOdExp.toLocaleString('en-IN')}</span>
        </div>
        <div style="background:#F8FAFC;padding:8px 12px;border-radius:8px;border:1px solid #E2E8F0;display:flex;align-items:center;justify-content:space-between;cursor:pointer;" onclick="window.filterExpensesBySource('COMPANY')" title="Click to filter by Cash/Company">
          <span style="font-size:11.5px;font-weight:700;color:#475569;">🏢 Company / Firoz</span>
          <span style="font-size:13px;font-weight:800;color:#D97706;">₹${totalCompanyExp.toLocaleString('en-IN')}</span>
        </div>
        <div style="background:#FAF5FF;padding:8px 12px;border-radius:8px;border:1px solid #F3E8FF;display:flex;align-items:center;justify-content:space-between;cursor:pointer;" onclick="window.filterExpensesByChannel('advance')" title="Click to filter by Staff Advances">
          <span style="font-size:11.5px;font-weight:700;color:#6B21A8;">🎁 Advances Pending</span>
          <span style="font-size:13px;font-weight:800;color:#7C3AED;">₹${pendingStaffAdvances.toLocaleString('en-IN')}</span>
        </div>
      </div>
    </div>

    <!-- ─── UNIFIED RESPONSIVE FILTER & SEARCH TOOLBAR ─── -->
    <div class="card exp-filter-card" style="margin-bottom:12px;padding:12px 14px;">
      <div class="exp-filter-bar" style="display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap;">
        <div class="exp-search-wrap" style="flex:1;min-width:200px;position:relative;">
          <input type="text" id="expSearchInput" placeholder="🔍 Search description, notes, staff, amount..." oninput="applyExpenseFilters()" style="width:100%;box-sizing:border-box;padding:8px 12px;font-size:13px;border:1px solid #CBD5E1;border-radius:8px;">
        </div>
        <div class="exp-filter-secondary-row" style="display:flex;gap:8px;align-items:center;">
          <div class="exp-month-wrap" style="min-width:140px;">
            <input type="month" id="expMonthFilter" value="${cm}" onchange="applyExpenseFilters()" style="width:100%;box-sizing:border-box;padding:8px 10px;font-size:12.5px;border:1px solid #CBD5E1;border-radius:8px;">
          </div>
          <div class="exp-reset-wrap">
            <button type="button" onclick="window.resetExpenseFilters()" class="btn-sm" style="background:#F1F5F9;color:#475569;border:1px solid #CBD5E1;padding:8px 12px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">
              ↺ Reset
            </button>
          </div>
        </div>
      </div>

      <div class="uh-chip-strip" id="expQuickCategoryChips" style="margin-bottom:10px;">
        <button type="button" class="uh-chip-btn active" data-ch="all" onclick="window.setExpenseChannelChip('all')">All</button>
        <button type="button" class="uh-chip-btn" data-ch="electricity" onclick="window.setExpenseChannelChip('electricity')">⚡ Electricity</button>
        <button type="button" class="uh-chip-btn" data-ch="staff" onclick="window.setExpenseChannelChip('staff')">👷 Staff</button>
        <button type="button" class="uh-chip-btn" data-ch="petrol" onclick="window.setExpenseChannelChip('petrol')">⛽ Petrol</button>
        <button type="button" class="uh-chip-btn" data-ch="laundry" onclick="window.setExpenseChannelChip('laundry')">🧺 Laundry</button>
        <button type="button" class="uh-chip-btn" data-ch="wifi" onclick="window.setExpenseChannelChip('wifi')">📶 Internet &amp; Wi-Fi</button>
        <button type="button" class="uh-chip-btn" data-ch="maintenance" onclick="window.setExpenseChannelChip('maintenance')">🔧 Maintenance</button>
        <button type="button" class="uh-chip-btn" data-ch="general" onclick="window.setExpenseChannelChip('general')">🧾 General</button>
      </div>

      <div class="exp-dropdowns-grid" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:8px;">
        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:3px;">Category / Spend Type</label>
          <select id="expChannelFilter" onchange="applyExpenseFilters()" style="width:100%;box-sizing:border-box;padding:7px 8px;font-size:12px;border:1px solid #CBD5E1;border-radius:8px;">
            <option value="all">All Categories</option>
            <option value="electricity">⚡ Electricity</option>
            <option value="staff">👷 Staff &amp; Advances</option>
            <option value="petrol">⛽ Petrol &amp; Travel</option>
            <option value="laundry">🧺 Laundry</option>
            <option value="wifi">📶 Internet &amp; Wi-Fi Recharge</option>
            <option value="maintenance">🔧 Maintenance &amp; Repairs</option>
            <option value="general">🧾 General Supplies</option>
          </select>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:3px;">Account / Paid By</label>
          <select id="expSourceFilter" onchange="applyExpenseFilters()" style="width:100%;box-sizing:border-box;padding:7px 8px;font-size:12px;border:1px solid #CBD5E1;border-radius:8px;">
            <option value="all">All Accounts</option>
            <option value="UHHS-OD">🏦 TUHH-OD</option>
            <option value="COMPANY">🏢 Company / Cash</option>
          </select>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:3px;">Staff / Employee</label>
          <select id="expStaffFilter" onchange="applyExpenseFilters()" style="width:100%;box-sizing:border-box;padding:7px 8px;font-size:12px;border:1px solid #CBD5E1;border-radius:8px;">
            <option value="all">All Staff</option>
            ${(emps || []).map(e => `<option value="${escapeHtml(e.name)}">👤 ${escapeHtml(e.name)}</option>`).join('')}
          </select>
        </div>

        <div>
          <label style="display:block;font-size:11px;font-weight:700;color:#64748B;margin-bottom:3px;">Property / Unit</label>
          <select id="expRoomFilter" onchange="applyExpenseFilters()" style="width:100%;box-sizing:border-box;padding:7px 8px;font-size:12px;border:1px solid #CBD5E1;border-radius:8px;">
            <option value="all">All Properties</option>
            ${(rooms || []).map(r => `<option value="${r.room_id}">${escapeHtml(propLabel(r))}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>

    <!-- ─── UNIFIED EXPENSE TABLE WRAPPER ─── -->
    <div id="expTableWrap"></div>
  `, 'expenses');

    if (window.UHHSODManager) { window.UHHSODManager.calculateBalance(sb); }
    applyExpenseFilters();
  } catch (err) {
    console.error("❌ CRITICAL ERROR in renderExpenses:", err);
    renderShell(`
      <div class="card" style="padding:28px;text-align:center;margin:30px auto;max-width:520px;border-radius:18px;border:1px solid #E2E8F0;box-shadow:0 10px 25px -5px rgba(0,0,0,0.05);">
        <div style="font-size:42px;margin-bottom:12px;">⚠️</div>
        <h3 style="margin:0 0 8px 0;font-size:18px;font-weight:800;color:#0F172A;">Failed to load Expenses</h3>
        <p style="font-size:13px;color:#64748B;margin:0 0 18px 0;line-height:1.5;">${escapeHtml(err?.message || String(err))}</p>
        <button type="button" style="background:#3A071E;color:#fff;border:none;padding:10px 24px;border-radius:10px;font-weight:800;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;" onclick="renderExpenses()">
          <i class="ti ti-refresh"></i> <span>Retry</span>
        </button>
      </div>
    `, 'expenses');
  }
}

// ============ FILTER + TABLE RENDERING ============
function applyExpenseFilters() {
  const wrap = document.getElementById('expTableWrap');
  if (!wrap) return;

  const searchVal = (document.getElementById('expSearchInput')?.value || '').trim().toLowerCase();
  const monthVal = document.getElementById('expMonthFilter')?.value || '';
  const channelVal = document.getElementById('expChannelFilter')?.value || 'all';
  const sourceVal = document.getElementById('expSourceFilter')?.value || 'all';
  const staffVal = document.getElementById('expStaffFilter')?.value || 'all';
  const roomVal = document.getElementById('expRoomFilter')?.value || 'all';

  let list = (window._masterExpensesList || []);

  if (monthVal) {
    list = list.filter(e => (e.date || '').startsWith(monthVal) || e.monthYm === monthVal);
  }
  if (channelVal !== 'all') {
    list = list.filter(e => e.spendBucket === channelVal || e.channel === channelVal);
  }
  if (sourceVal !== 'all') {
    list = list.filter(e => {
      if (sourceVal === 'UHHS-OD') return e.paidBy === 'UHHS-OD';
      return e.paidBy !== 'UHHS-OD';
    });
  }
  if (staffVal !== 'all') {
    list = list.filter(e => (e.staffName || '').toLowerCase().includes(staffVal.toLowerCase()));
  }
  if (roomVal !== 'all') {
    list = list.filter(e => e.roomId === roomVal);
  }
  if (searchVal) {
    list = list.filter(e => {
      const title = (e.title || '').toLowerCase();
      const notes = (e.notes || '').toLowerCase();
      const staff = (e.staffName || '').toLowerCase();
      const room = (e.roomLabel || '').toLowerCase();
      const ch = (e.channelLabel || '').toLowerCase();
      const amt = String(e.amount || '');
      return title.includes(searchVal) || notes.includes(searchVal) || staff.includes(searchVal) || room.includes(searchVal) || ch.includes(searchVal) || amt.includes(searchVal);
    });
  }

  const total = list.reduce((s, e) => s + (e.amount || 0), 0);
  window._currentFilteredExps = list;
  window._currentExpenseMonth = monthVal || 'All';

  // Sync 1-tap category chip active state
  document.querySelectorAll('#expQuickCategoryChips .uh-chip-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-ch') === channelVal);
  });

  // Build Category Breakdown Visual Summary (All 7 key operational buckets)
  const catTotals = {};
  const catMeta = {
    electricity: { label: '⚡ Electricity', color: '#EAB308' },
    staff: { label: '👷 Staff & Advances', color: '#7C3AED' },
    petrol: { label: '⛽ Petrol & Travel', color: '#0F172A' },
    laundry: { label: '🧺 Laundry', color: '#3A071E' },
    wifi: { label: '📶 Internet & Wi-Fi', color: '#3A071E' },
    maintenance: { label: '🔧 Maintenance', color: '#D97706' },
    general: { label: '🧾 General Supplies', color: '#DC2626' }
  };
  list.forEach(item => {
    const k = item.spendBucket || item.channel || 'general';
    catTotals[k] = (catTotals[k] || 0) + (item.amount || 0);
  });
  const breakdownRows = Object.entries(catTotals)
    .filter(([, amt]) => amt > 0)
    .sort((a, b) => b[1] - a[1]);

  const breakdownHtml = breakdownRows.length ? `
    <div class="uh-cat-breakdown-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:13px;color:#0F172A;">Expense Summary</strong>
        <span style="font-size:11.5px;color:#64748B;font-weight:700;">${list.length} transactions</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px 16px;">
        ${breakdownRows.map(([k, amt]) => {
          const meta = catMeta[k] || { label: k, color: '#475569' };
          const pct = total > 0 ? Math.max(2, Math.round((amt / total) * 100)) : 0;
          return `
            <div class="uh-cat-bar-row" onclick="window.setExpenseChannelChip('${k}')" title="Filter by ${meta.label}">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
                <span style="font-weight:700;color:#1E293B;">${meta.label}</span>
                <span><span style="color:#64748B;font-size:11px;margin-right:6px;">${pct}%</span><strong style="color:#0F172A;">₹${amt.toLocaleString('en-IN')}</strong></span>
              </div>
              <div class="uh-cat-bar-track">
                <div class="uh-cat-bar-fill" style="width:${pct}%;background:${meta.color};"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  wrap.innerHTML = `
    ${breakdownHtml}
    <div class="card exp-table-card">
      <div class="section-title exp-table-header-row" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span>🧾 Filtered Entries</span>
          <span style="background:#FEE2E2;color:#991B1B;font-weight:800;font-size:12.5px;padding:3px 10px;border-radius:999px;">
            Total: ₹${total.toLocaleString('en-IN')} (${list.length} entries)
          </span>
        </div>
        <div class="exp-table-actions-btns" style="display:flex;gap:6px;align-items:center;">
          <button type="button" class="btn-sm" onclick="window.exportExpensesCSV()" style="background:#059669;color:#fff;font-weight:700;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;">
            📥 Export CSV
          </button>
          <button type="button" class="btn-sm" onclick="window.printExpensesReport()" style="background:#4F46E5;color:#fff;font-weight:700;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;">
            🖨️ Print / PDF
          </button>
          <button type="button" class="btn-sm" onclick="window.shareExpensesWhatsApp()" style="background:#16A34A;color:#fff;font-weight:700;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;" title="Share on WhatsApp">
            💬 WhatsApp
          </button>
        </div>
      </div>

      <div class="table-wrap exp-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Channel</th>
              <th>Description / Purpose</th>
              <th>Property / Flat</th>
              <th>Staff / Payee</th>
              <th>Account (Source)</th>
              <th>Amount</th>
              <th>Salary Deductible?</th>
              <th style="text-align:center;">Action</th>
            </tr>
          </thead>
          <tbody>
            ${list.length === 0
              ? '<tr><td colspan="9" class="sub" style="text-align:center;padding:20px;">No expenses match the selected filters</td></tr>'
              : list.map(item => `
                <tr>
                  <td data-label="Date" style="font-size:12px;white-space:nowrap;">${item.date || '-'}</td>
                  <td data-label="Channel">
                    <span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:${getChannelBg(item.channel)};color:${getChannelColor(item.channel)};border:1px solid ${getChannelBorder(item.channel)};white-space:nowrap;">
                      ${item.channelLabel}
                    </span>
                  </td>
                  <td data-label="Description" style="font-size:12.5px;max-width:220px;word-break:break-word;">
                    <strong>${escapeHtml(item.title)}</strong>
                    ${item.notes && item.notes !== item.title ? `<div style="font-size:11px;color:#64748B;">${escapeHtml(item.notes.slice(0, 60))}</div>` : ''}
                  </td>
                  <td data-label="Property" style="font-size:12px;white-space:nowrap;">${escapeHtml(item.roomLabel || 'General')}</td>
                  <td data-label="Staff / Payee" style="font-size:12px;font-weight:600;white-space:nowrap;">${escapeHtml(item.staffName || '-')}</td>
                  <td data-label="Account">
                    <span style="font-size:11px;font-weight:800;padding:2px 8px;border-radius:6px;background:${item.paidBy === 'UHHS-OD' ? '#FEF3C7' : '#FEF3C7'};color:${item.paidBy === 'UHHS-OD' ? '#5E1438' : '#92400E'};white-space:nowrap;">
                      ${item.paidBy === 'UHHS-OD' ? '🏦 TUHH-OD' : '🏢 COMPANY (Firoz)'}
                    </span>
                  </td>
                  <td data-label="Amount" style="font-weight:800;color:#DC2626;font-size:13.5px;white-space:nowrap;">
                    ₹${item.amount.toLocaleString('en-IN')}
                  </td>
                  <td data-label="Salary Deductible?">
                    ${item.isSalaryDeductible
                      ? `<span style="background:#FEE2E2;color:#991B1B;font-weight:700;padding:2px 8px;border-radius:999px;font-size:10.5px;white-space:nowrap;">⚠️ YES (${item.deductionStatus})</span>`
                      : `<span style="color:#059669;font-size:11px;font-weight:600;white-space:nowrap;">🛡️ No (${item.paidBy === 'UHHS-OD' ? 'TUHH-OD Paid' : 'Company Paid'})</span>`
                    }
                  </td>
                  <td data-label="Action" style="text-align:center;white-space:nowrap;">
                    ${item.id ? `
                      <button type="button" class="btn-sm" onclick="window.openEditUnifiedExpense('${item.uniqId}')" title="Modify / Edit Expense, Channel & Account" style="background:#EFF6FF;color:#1D4ED8;border:1px solid #BFDBFE;border-radius:6px;padding:4px 8px;cursor:pointer;font-weight:700;font-size:11px;display:inline-flex;align-items:center;gap:3px;margin-right:4px;">
                        <span>✏️</span>
                      </button>
                      ${(item.channel === 'staff_spend' || (item.channel === 'advance' && !item.raw?.is_deducted && (String(item.notes || '').toUpperCase().includes('[RAPIDO') || String(item.notes || '').toUpperCase().includes('[PETROL]') || String(item.notes || '').toUpperCase().includes('[ITEMS]') || String(item.notes || '').toUpperCase().includes('NON-DEDUCTIBLE')))) ? `
                        <button type="button" class="btn-sm" onclick="window.openSwitchRapidoDeductibleModal('${item.uniqId}')" title="Switch Salary Deductible / Non-Deductible" style="background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;border-radius:6px;padding:4px 7px;cursor:pointer;font-weight:700;font-size:11px;display:inline-flex;align-items:center;gap:2px;margin-right:4px;">
                          <span>⇄</span>
                        </button>
                      ` : ''}
                      ${item.raw?.receipt_path ? `<button type="button" class="btn-sm" onclick="window.viewExpenseReceipt('${item.raw.receipt_path}')" title="View Receipt Photo" style="background:#ECFDF5;color:#047857;border:1px solid #A7F3D0;border-radius:6px;padding:4px 8px;cursor:pointer;font-weight:700;font-size:11px;display:inline-flex;align-items:center;gap:3px;margin-right:4px;"><span>🧾</span></button>` : ''}
                      <button type="button" class="btn-sm" onclick="window.delExpense('${item.id}', '${item.uniqId?.startsWith('adv_') ? 'advance' : item.channel}')" title="Delete Expense" style="background:#FEE2E2;color:#DC2626;border:1px solid #FECACA;border-radius:6px;padding:4px 8px;cursor:pointer;font-weight:700;font-size:11px;display:inline-flex;align-items:center;gap:3px;">
                        <span>🗑️</span>
                      </button>
                    ` : '-'}
                  </td>
                </tr>
              `).join('')
            }
          </tbody>
          ${list.length > 0 ? `
            <tfoot>
              <tr style="font-weight:800;background:#F8FAFC;">
                <td colspan="6" style="text-align:right;">Total Filtered Outflow:</td>
                <td style="color:#DC2626;font-size:15px;">₹${total.toLocaleString('en-IN')}</td>
                <td colspan="2"></td>
              </tr>
            </tfoot>` : ''
          }
        </table>
      </div>
    </div>
  `;
}

function getChannelBg(ch) {
  if (ch === 'laundry') return '#FEF3C7';
  if (ch === 'maintenance') return '#FEF3C7';
  if (ch === 'advance') return '#F3E8FF';
  if (ch === 'staff_spend') return '#F1F5F9';
  return '#F8FAFC';
}

function getChannelColor(ch) {
  if (ch === 'laundry') return '#5E1438';
  if (ch === 'maintenance') return '#92400E';
  if (ch === 'advance') return '#6B21A8';
  if (ch === 'staff_spend') return '#334155';
  return '#475569';
}

function getChannelBorder(ch) {
  if (ch === 'laundry') return '#FDE68A';
  if (ch === 'maintenance') return '#FDE68A';
  if (ch === 'advance') return '#E9D5FF';
  if (ch === 'staff_spend') return '#CBD5E1';
  return '#E2E8F0';
}

window.filterExpensesByStaff = function(staffName) {
  const staffSelect = document.getElementById('expStaffFilter');
  if (staffSelect) {
    staffSelect.value = staffName;
    applyExpenseFilters();
  }
};

window.filterExpensesBySource = function(sourceKey) {
  const srcSelect = document.getElementById('expSourceFilter');
  if (srcSelect) {
    srcSelect.value = (srcSelect.value === sourceKey) ? 'all' : sourceKey;
    applyExpenseFilters();
  }
};

window.filterExpensesByChannel = function(chKey) {
  const chSelect = document.getElementById('expChannelFilter');
  if (chSelect) {
    chSelect.value = (chSelect.value === chKey) ? 'all' : chKey;
    applyExpenseFilters();
  }
};

window.setExpenseChannelChip = function(chKey) {
  const chSelect = document.getElementById('expChannelFilter');
  if (chSelect) {
    chSelect.value = chKey || 'all';
    applyExpenseFilters();
  }
};

window.resetExpenseFilters = function() {
  const s = document.getElementById('expSearchInput'); if (s) s.value = '';
  const c = document.getElementById('expChannelFilter'); if (c) c.value = 'all';
  const src = document.getElementById('expSourceFilter'); if (src) src.value = 'all';
  const st = document.getElementById('expStaffFilter'); if (st) st.value = 'all';
  const r = document.getElementById('expRoomFilter'); if (r) r.value = 'all';
  applyExpenseFilters();
};

// ═══════════════════════════════════════════════════════════
// 🎁 QUICK STAFF ADVANCE MODAL (SALARY LINKED DEDUCTION)
// ═══════════════════════════════════════════════════════════
window.openStaffAdvanceModal = async function(preselectedEmpId = '') {
  const { data: emps } = await sb.from('employees').select('emp_id, name, role, monthly_salary').eq('status', 'Active').order('name');
  const modalId = 'staffAdvanceModal';
  const existing = document.getElementById(modalId);
  if (existing) existing.remove();

  const today = new Date().toISOString().slice(0, 10);

  const html = `
    <div id="${modalId}" class="modal-backdrop active" style="display:flex;align-items:center;justify-content:center;z-index:99999;position:fixed;inset:0;background:rgba(15,23,42,0.6);backdrop-filter:blur(4px);padding:16px;">
      <div class="card" style="max-width:520px;width:100%;border-radius:18px;box-shadow:0 20px 40px rgba(0,0,0,0.25);position:relative;background:#fff;max-height:92vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid #f1f5f9;padding-bottom:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:26px;">🎁</span>
            <div>
              <h2 style="margin:0;font-size:17px;font-weight:800;color:#1e293b;">Give Advance to Staff</h2>
              <div style="font-size:12px;color:#64748b;">Linked to employee salary ledger (Deductible on payout)</div>
            </div>
          </div>
          <button type="button" onclick="document.getElementById('${modalId}').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;color:#94a3b8;">✕</button>
        </div>

        <div style="background:#FAF5FF;border:1.5px solid #D8B4FE;border-radius:10px;padding:12px 14px;margin-bottom:14px;font-size:12px;color:#6B21A8;line-height:1.45;">
          📌 <strong>SALARY LINKED ADVANCE:</strong> Ye amount employee ke record me save hoga aur jab aap uski monthly salary denge, to ye paisa <strong>automatically deduct</strong> ho jayega.
        </div>

        <form id="staffAdvanceForm" onsubmit="window.saveStaffAdvance(event)">
          <div class="form-group" style="margin-bottom:12px;">
            <label style="font-size:12.5px;font-weight:700;">Employee *</label>
            <select id="advEmpId" required style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;font-weight:600;">
              <option value="">Select Employee</option>
              ${(emps || []).map(e => `<option value="${e.emp_id}" ${preselectedEmpId === e.emp_id ? 'selected' : ''}>${escapeHtml(e.name)} (${e.role || 'Staff'}) — Salary: ₹${Number(e.salary||0).toLocaleString('en-IN')}</option>`).join('')}
            </select>
          </div>

          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Advance Amount ₹ *</label>
              <input id="advAmount" type="number" required placeholder="e.g. 3000" min="1" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;font-weight:700;" />
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Date Given *</label>
              <input id="advDate" type="date" value="${today}" required style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
            </div>
          </div>

          <div class="form-group" style="margin-bottom:12px;">
            <label style="font-size:12.5px;font-weight:700;">Reason / Purpose *</label>
            <input id="advReason" required placeholder="e.g. Personal emergency, Festival advance, Rent help" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
          </div>

          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Paid From (Source) *</label>
              <select id="advPaidBy" style="width:100%;padding:9px;border:1.5px solid #0d6efd;border-radius:10px;font-weight:700;">
                <option value="UHHS-OD">🏦 TUHH-OD Account</option>
                <option value="COMPANY">🏢 COMPANY / FIROZ</option>
              </select>
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Payment Mode</label>
              <select id="advMode" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;">
                <option value="UPI / Online">📱 UPI / Online Transfer</option>
                <option value="Cash">💵 Cash in Hand</option>
                <option value="Bank Transfer">🏛️ Net Banking</option>
              </select>
            </div>
          </div>

          <div style="display:flex;gap:10px;">
            <button type="button" class="secondary" onclick="document.getElementById('${modalId}').remove()" style="flex:1;">Cancel</button>
            <button type="submit" id="advSubmitBtn" style="flex:2;background:#7C3AED;color:#fff;font-weight:800;border:none;border-radius:10px;padding:10px;">💾 Save &amp; Link to Salary</button>
          </div>
          <div id="advModalErr" style="margin-top:8px;"></div>
        </form>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.saveStaffAdvance = async function(e) {
  e.preventDefault();
  const btn = document.getElementById('advSubmitBtn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Saving...'; }

  try {
    const empId = document.getElementById('advEmpId').value;
    const amount = parseFloat(document.getElementById('advAmount').value) || 0;
    const date = document.getElementById('advDate').value;
    const reason = document.getElementById('advReason').value.trim();
    const paidBy = document.getElementById('advPaidBy').value;
    const mode = document.getElementById('advMode').value;

    if (!empId || amount <= 0 || !reason) {
      document.getElementById('advModalErr').innerHTML = '<div class="error">Please fill all required fields.</div>';
      if (btn) { btn.disabled = false; btn.textContent = '💾 Save & Link to Salary'; }
      return;
    }

    const { error } = await sb.from('advance_tracker').insert({
      emp_id: empId,
      date_given: date,
      advance_amount: amount,
      repaid_amount: 0,
      reason: reason,
      payment_mode: mode,
      paid_by: paidBy,
      is_deducted: false
    });

    if (error) throw error;

    document.getElementById('staffAdvanceModal')?.remove();
    if (window.fsn?.success) fsn.success('Advance Saved', `✅ ₹${amount.toLocaleString('en-IN')} advance recorded. Linked to next salary payout.`);
    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
    renderExpenses();
  } catch (err) {
    document.getElementById('advModalErr').innerHTML = `<div class="error">${err.message || 'Error saving advance'}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save & Link to Salary'; }
  }
};

// ═══════════════════════════════════════════════════════════
// 🧺 QUICK LAUNDRY BILL MODAL
// ═══════════════════════════════════════════════════════════
window.openLaundryQuickModal = async function() {
  const { data: rooms } = await sb.from('rooms').select('room_id, unit_no, nickname').order('unit_no');
  const modalId = 'laundryQuickModal';
  const existing = document.getElementById(modalId);
  if (existing) existing.remove();

  const today = new Date().toISOString().slice(0, 10);

  const html = `
    <div id="${modalId}" class="modal-backdrop active" style="display:flex;align-items:center;justify-content:center;z-index:99999;position:fixed;inset:0;background:rgba(15,23,42,0.6);backdrop-filter:blur(4px);padding:16px;">
      <div class="card" style="max-width:520px;width:100%;border-radius:18px;box-shadow:0 20px 40px rgba(0,0,0,0.25);position:relative;background:#fff;max-height:92vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid #f1f5f9;padding-bottom:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:26px;">🧺</span>
            <div>
              <h2 style="margin:0;font-size:17px;font-weight:800;color:#1e293b;">Log Laundry Payment</h2>
              <div style="font-size:12px;color:#64748b;">Record washerman / dry cleaning bill for properties</div>
            </div>
          </div>
          <button type="button" onclick="document.getElementById('${modalId}').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;color:#94a3b8;">✕</button>
        </div>

        <form id="laundryQuickForm" onsubmit="window.saveLaundryQuick(event)">
          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Vendor / Washerman Name *</label>
              <input id="lqVendor" required placeholder="e.g. Ramesh Dhobi / Star Cleaners" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Property / Unit</label>
              <select id="lqRoomId" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;">
                <option value="">All Units / General</option>
                ${(rooms || []).map(r => `<option value="${r.room_id}">${escapeHtml(propLabel(r))}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Bill Amount ₹ *</label>
              <input id="lqAmount" type="number" required placeholder="e.g. 1450" min="1" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;font-weight:700;" />
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Payment Date *</label>
              <input id="lqDate" type="date" value="${today}" required style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
            </div>
          </div>

          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Paid Via *</label>
              <select id="lqPaidBy" style="width:100%;padding:9px;border:1.5px solid #0d6efd;border-radius:10px;font-weight:700;">
                <option value="UHHS-OD">🏦 TUHH-OD Account</option>
                <option value="COMPANY">🏢 COMPANY / FIROZ</option>
              </select>
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Payment Mode</label>
              <select id="lqMode" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;">
                <option value="UPI">📱 UPI QR Transfer</option>
                <option value="Cash">💵 Cash</option>
                <option value="Bank Transfer">🏛️ Net Banking</option>
              </select>
            </div>
          </div>

          <div class="form-group" style="margin-bottom:14px;">
            <label style="font-size:12.5px;font-weight:700;">Notes / Description</label>
            <input id="lqNotes" placeholder="e.g. 40 Bedsheets, 60 Pillow covers washed" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
          </div>

          <div style="display:flex;gap:10px;">
            <button type="button" class="secondary" onclick="document.getElementById('${modalId}').remove()" style="flex:1;">Cancel</button>
            <button type="submit" id="lqSubmitBtn" style="flex:2;background:#3A071E;color:#fff;font-weight:800;border:none;border-radius:10px;padding:10px;">💾 Save Laundry Bill</button>
          </div>
          <div id="lqModalErr" style="margin-top:8px;"></div>
        </form>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.saveLaundryQuick = async function(e) {
  e.preventDefault();
  const btn = document.getElementById('lqSubmitBtn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Saving...'; }

  try {
    const vendor = document.getElementById('lqVendor').value.trim();
    const roomId = document.getElementById('lqRoomId').value || null;
    const amount = parseFloat(document.getElementById('lqAmount').value) || 0;
    const date = document.getElementById('lqDate').value;
    const paidBy = document.getElementById('lqPaidBy').value;
    const mode = document.getElementById('lqMode').value;
    const notes = document.getElementById('lqNotes').value.trim();

    if (!vendor || amount <= 0) {
      document.getElementById('lqModalErr').innerHTML = '<div class="error">Vendor and Amount are required.</div>';
      if (btn) { btn.disabled = false; btn.textContent = '💾 Save Laundry Bill'; }
      return;
    }

    const { error } = await sb.from('laundry_payments').insert({
      amount: amount,
      payment_date: date,
      payment_mode: mode,
      notes: `[Vendor: ${vendor}] ${notes}`,
      payment_source: paidBy,
      claim_status: 'unclaimed'
    });

    if (error) throw error;

    document.getElementById('laundryQuickModal')?.remove();
    window.notifications?.sendEventPush?.({
      title: '🧺 Laundry Payment', body: `Laundry payment ₹${Number(amount).toLocaleString('en-IN')} (${mode}) record ho gaya.`,
      category: 'payment', page: 'laundry', laundryPayment: true, ownerOnly: true, strictTargetOnly: true,
      entityType: 'laundry_payment', tag: `laundry-pay-quick-${Date.now()}`
    });
    if (window.fsn?.success) fsn.success('Laundry Saved', `✅ ₹${amount.toLocaleString('en-IN')} laundry bill logged.`);
    renderExpenses();
  } catch (err) {
    document.getElementById('lqModalErr').innerHTML = `<div class="error">${err.message || 'Error saving laundry bill'}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Laundry Bill'; }
  }
};

// ============ EXPORT EXPENSES TO CSV / EXCEL ============
window.exportExpensesCSV = function() {
  const exps = window._currentFilteredExps || window._allExps || [];
  if (!exps.length) {
    if (window.fsn) fsn.info('Info', 'No expenses found to export.');
    return;
  }

  const mName = window._currentExpenseMonth || 'All';
  let csv = `THE UNIQUE HAVEN HOMES PRIVATE LIMITED - EXPENSES & P&L REGISTER\n`;
  csv += `Period,${mName}\n`;
  csv += `Exported On,${new Date().toLocaleString('en-IN')}\n`;
  csv += `Total Expenses Count,${exps.length}\n`;
  const totalAmt = exps.reduce((s, e) => s + (e.amount || 0), 0);
  csv += `Total Amount,Rs. ${totalAmt.toLocaleString('en-IN')}\n\n`;

  // Headers
  csv += `Month,Category,Property / Unit,Amount (INR),Date,Source / Account,Notes,Entry ID\n`;

  exps.forEach(e => {
    const m = (e.month || '').replace(/"/g, '""');
    const c = (e.expense_categories?.category_name || '-').replace(/"/g, '""');
    const p = (propLabel(e.rooms) || e.room_id || 'General').replace(/"/g, '""');
    const a = e.amount || 0;
    const d = e.entry_date || '-';
    const s = (e.payment_source || '-').replace(/"/g, '""');
    const n = (e.notes || '').replace(/"/g, '""').replace(/\n/g, ' ');
    const id = e.id || '';
    csv += `"${m}","${c}","${p}",${a},"${d}","${s}","${n}",${id}\n`;
  });

  csv += `\n"Total",,,"${totalAmt}",,,,\n`;
  csv += `\n"THE UNIQUE HAVEN HOMES PRIVATE LIMITED"\n"CIN: U55101UP2024PTC202863 · uniquehavenhomesstay.com"\n`;

  const fileName = `TUHH_Expenses_${String(mName).replace(/[\s\/-]/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`;
  window.exportCSV(csv, fileName);
};

// ============ PRINT EXPENSES REPORT ============
window.printExpensesReport = function() {
  const exps = window._currentFilteredExps || window._allExps || [];
  if (!exps.length) {
    if (window.fsn) fsn.info('Info', 'No expenses to print.');
    return;
  }

  const mName = window._currentExpenseMonth || 'All Months';
  const totalAmt = exps.reduce((s, e) => s + (e.amount || 0), 0);

  // Group by category for summary
  const catMap = {};
  exps.forEach(e => {
    const c = e.expense_categories?.category_name || 'Uncategorized';
    catMap[c] = (catMap[c] || 0) + (e.amount || 0);
  });

  const catRows = Object.entries(catMap)
    .sort((a, b) => b[1] - a[1])
    .map(([cat, amt]) => `
      <tr style="border-bottom:1px solid #CBD5E1;">
        <td style="padding:6px 10px;font-weight:600;border:1px solid #CBD5E1;">${escapeHtml(cat)}</td>
        <td style="padding:6px 10px;text-align:right;font-weight:700;color:#DC2626;white-space:nowrap;border:1px solid #CBD5E1;">₹${amt.toLocaleString('en-IN')}</td>
        <td style="padding:6px 10px;text-align:right;color:#64748B;white-space:nowrap;border:1px solid #CBD5E1;">${((amt / (totalAmt || 1)) * 100).toFixed(1)}%</td>
      </tr>
    `).join('');

  const rows = exps.map((e, idx) => `
    <tr style="border-bottom:1px solid #CBD5E1;background:${idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC'};">
      <td style="padding:5px 6px;text-align:center;color:#64748B;font-size:11px;border:1px solid #CBD5E1;">${idx + 1}</td>
      <td style="padding:5px 6px;font-weight:600;white-space:nowrap;font-size:11px;border:1px solid #CBD5E1;">${escapeHtml(e.month || '-')}</td>
      <td style="padding:5px 6px;font-size:11px;border:1px solid #CBD5E1;">${escapeHtml(e.expense_categories?.category_name || '-')}</td>
      <td style="padding:5px 6px;font-size:11px;border:1px solid #CBD5E1;">${escapeHtml(propLabel(e.rooms) || e.room_id || 'General')}</td>
      <td style="padding:5px 6px;text-align:right;font-weight:700;color:#DC2626;white-space:nowrap;font-size:11.5px;border:1px solid #CBD5E1;">₹${(e.amount || 0).toLocaleString('en-IN')}</td>
      <td style="padding:5px 6px;font-size:11px;color:#475569;white-space:nowrap;text-align:center;border:1px solid #CBD5E1;">${escapeHtml(e.entry_date || '-')}</td>
      <td style="padding:5px 6px;font-size:11px;color:#334155;white-space:nowrap;text-align:center;border:1px solid #CBD5E1;">${escapeHtml(e.payment_source || '-')}</td>
      <td style="padding:5px 6px;font-size:10.5px;color:#64748B;border:1px solid #CBD5E1;word-break:break-word;">${escapeHtml(e.notes || '-')}</td>
    </tr>
  `).join('');

  const html = `
    <div style="width:100%;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b;line-height:1.35;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2.5px solid #0F766E;padding-bottom:10px;margin-bottom:12px;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:22px;">🏡</span>
            <div>
              <h1 style="margin:0;font-size:17px;font-weight:900;color:#0F172A;">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</h1>
              <div style="font-size:11px;color:#64748B;font-weight:600;margin-top:2px;">CIN: U55101UP2024PTC202863 · Expenses &amp; Cost Disbursement Ledger</div>
            </div>
          </div>
          <div style="margin-top:6px;display:inline-block;background:#F0FDFA;border:1px solid #99F6E4;padding:3px 9px;border-radius:6px;font-size:11px;font-weight:800;color:#0F766E;">
            📊 Period: <strong>${escapeHtml(mName)}</strong>
          </div>
        </div>
        <div style="text-align:right;background:#FEF2F2;border:1.5px solid #FCA5A5;padding:8px 14px;border-radius:8px;min-width:160px;">
          <div style="font-size:10px;color:#991B1B;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;">TOTAL EXPENSES</div>
          <div style="font-size:20px;color:#DC2626;font-weight:900;margin-top:2px;">₹${totalAmt.toLocaleString('en-IN')}</div>
          <div style="font-size:10px;color:#64748B;">${exps.length} Total Records</div>
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <h3 style="margin:0 0 6px;font-size:13px;color:#1E293B;">📊 Category-wise Expense Breakdown</h3>
        <table style="width:100%;border-collapse:collapse;font-size:11px;background:#F8FAFC;border:1.5px solid #CBD5E1;">
          <thead>
            <tr style="background:#0F172A;color:#fff;text-align:left;">
              <th style="padding:6px 10px;border:1px solid #334155;">Category</th>
              <th style="padding:6px 10px;text-align:right;border:1px solid #334155;">Total Spent (₹)</th>
              <th style="padding:6px 10px;text-align:right;border:1px solid #334155;">Share %</th>
            </tr>
          </thead>
          <tbody>${catRows}</tbody>
        </table>
      </div>

      <div style="margin-bottom:14px;overflow-x:auto;">
        <h3 style="margin:0 0 6px;font-size:13px;color:#1E293B;">🧾 Itemized Expense Entries (${exps.length})</h3>
        <table style="width:100%;border-collapse:collapse;font-size:11px;border:1.5px solid #0F172A;">
          <thead>
            <tr style="background:#0F172A;color:#fff;text-align:left;">
              <th style="padding:6px 5px;text-align:center;width:26px;border:1px solid #334155;">#</th>
              <th style="padding:6px 6px;white-space:nowrap;width:65px;border:1px solid #334155;">Month</th>
              <th style="padding:6px 8px;border:1px solid #334155;">Category</th>
              <th style="padding:6px 8px;border:1px solid #334155;">Property / Unit</th>
              <th style="padding:6px 8px;text-align:right;white-space:nowrap;width:80px;border:1px solid #334155;">Amount (₹)</th>
              <th style="padding:6px 6px;text-align:center;white-space:nowrap;width:75px;border:1px solid #334155;">Date</th>
              <th style="padding:6px 6px;text-align:center;white-space:nowrap;width:75px;border:1px solid #334155;">Account</th>
              <th style="padding:6px 8px;border:1px solid #334155;">Notes</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
          <tfoot>
            <tr style="background:#F1F5F9;font-weight:900;border-top:2px solid #0F172A;">
              <td colspan="4" style="padding:7px 8px;text-align:right;font-size:11px;border:1px solid #CBD5E1;">GRAND TOTAL:</td>
              <td style="padding:7px 8px;text-align:right;color:#DC2626;font-size:12px;white-space:nowrap;border:1px solid #CBD5E1;">₹${totalAmt.toLocaleString('en-IN')}</td>
              <td colspan="3" style="border:1px solid #CBD5E1;"></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div style="margin-top:14px;padding-top:8px;border-top:1px solid #E2E8F0;font-size:10px;color:#94A3B8;text-align:center;">
        THE UNIQUE HAVEN HOMES PRIVATE LIMITED · CIN: U55101UP2024PTC202863 · uniquehavenhomesstay.com
      </div>
    </div>
  `;

  window.printDocumentHTML(html, `TUHH_Expenses_Report_${String(mName).replace(/[\s\/-]/g, '_')}`);
};

// ============ WHATSAPP EXPENSES SUMMARY ============
window.shareExpensesWhatsApp = function(monthStr = null) {
  const mName = monthStr || window.CURRENT_MONTH || 'Current Month';
  const exps = window._currentFilteredExpenses || window._lastFetchedExpenses || [];
  const totalAmt = exps.reduce((s, e) => s + (e.amount || 0), 0);

  if (!exps.length) {
    if (window.fsn) fsn.info('No Data', 'Share karne ke liye koi expense data nahi mila.');
    else alert('No expenses to share.');
    return;
  }

  const byCat = {};
  exps.forEach(e => {
    const c = e.expense_categories?.category_name || 'General';
    byCat[c] = (byCat[c] || 0) + (e.amount || 0);
  });

  let msg = `*THE UNIQUE HAVEN HOMES PRIVATE LIMITED*\n`;
  msg += `*📊 Monthly Expenses & Cost Summary*\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `📅 *Period:* ${mName}\n`;
  msg += `💰 *Total Spent:* ₹${totalAmt.toLocaleString('en-IN')}\n`;
  msg += `🧾 *Total Entries:* ${exps.length}\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `*Category Breakdown:*\n`;

  Object.entries(byCat)
    .sort((a, b) => b[1] - a[1])
    .forEach(([cat, amt]) => {
      const pct = ((amt / (totalAmt || 1)) * 100).toFixed(1);
      msg += `• ${cat}: ₹${amt.toLocaleString('en-IN')} (${pct}%)\n`;
    });

  msg += `━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `_Hospitality Operations Financial Summary_\n`;
  msg += `🌐 uniquehavenhomesstay.com`;

  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
};

// ============ CATEGORY BADGE COLOR ============
function getCategoryBadge(catName) {
  if (!catName) return 'yellow';
  const n = catName.toLowerCase();
  if (n.includes('salary') || n.includes('wage'))       return 'blue';
  if (n.includes('electric') || n.includes('utility'))  return 'yellow';
  if (n.includes('repair') || n.includes('maintenance'))return 'red';
  if (n.includes('grocery') || n.includes('food'))      return 'green';
  if (n.includes('laundry') || n.includes('wash'))      return 'blue';
  if (n.includes('tax') || n.includes('govt'))          return 'red';
  return 'yellow';
}

// ============ ADD CATEGORY ============
async function renderAddExpCat() {
  renderShell(`
    <div class="card">
      <h1>➕ Add Category</h1>
      <button class="secondary btn-sm" onclick="renderExpenses()">← Back</button>
    </div>
    <div class="card">
      <div class="form-group">
        <label>Category Name *</label>
        <input id="cName" placeholder="e.g. Electricity, Salary, WiFi" />
      </div>
      <div class="form-group">
        <label>Default Monthly ₹</label>
        <input id="cAmt" type="number" placeholder="Optional" />
      </div>
      <button onclick="saveExpCat()" style="width:100%;margin-top:10px;">
        💾 Save Category
      </button>
      <div id="cErr"></div>
    </div>
  `, 'expenses');
}

async function saveExpCat() {
  const _btn = document.querySelector('button[onclick="saveExpCat()"]');
  if (_btn) { if (_btn.disabled) return; _btn.disabled = true; _btn.textContent = '⏳ Saving...'; }
  const name = document.getElementById('cName').value.trim();
  if (!name) {
    document.getElementById('cErr').innerHTML =
      '<div class="error">Name required</div>';
    return;
  }
  const amt = parseFloat(document.getElementById('cAmt').value) || null;

  const { error } = await sb.from('expense_categories').insert({
    category_id: 'CAT' + Date.now(),
    category_name: name,
    default_monthly_amount: amt
  });

  if (error) {
    document.getElementById('cErr').innerHTML =
      `<div class="error">${error.message}</div>`;
    return;
  }
  fsn.success('Success', '✅ Category saved!');
  renderExpenses();
}

// ============ LOG EXPENSE ============
async function renderAddExpEntry() {
  const [{ data: cats }, { data: rooms }] = await Promise.all([
    sb.from('expense_categories').select('*').order('category_name'),
    sb.from('rooms').select('room_id, unit_no, nickname').order('unit_no')
  ]);
  window._expCats = cats || [];

  const ml = new Date()
    .toLocaleString('en-IN', { month: 'short', year: 'numeric' })
    .replace(' ', '-');
  const today = new Date().toISOString().slice(0, 10);

  renderShell(`
    <div class="card">
      <h1>🧾 Log Expense</h1>
      <button class="secondary btn-sm" onclick="renderExpenses()">← Back</button>
    </div>

    <!-- 📸 AI SMART RECEIPT SCANNER -->
    <div class="card" style="background: linear-gradient(135deg, #ECFDF5 0%, #F0FDF4 60%, #EEF2FF 100%); border: 1.5px dashed #10B981; border-radius: 14px; padding: 18px; margin-bottom: 16px;">
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 28px;">📸</span>
          <div>
            <div style="font-weight: 800; font-size: 15px; color: #065F46;">Smart AI Receipt &amp; Bill Scanner</div>
            <div style="font-size: 12px; color: #047857;">Grocery, plumbing, repairs, store ya utility bill ka photo upload karein — AI auto-fill kar dega!</div>
          </div>
        </div>
        <span class="badge green" style="font-weight: 700; font-size: 11px; padding: 4px 10px;">1-Tap Auto Extract</span>
      </div>

      <div style="display: flex; gap: 10px; margin-top: 14px; flex-wrap: wrap; align-items: center;">
        <button type="button" onclick="document.getElementById('receiptFileInput').click()" style="background: #059669; color: #fff; font-weight: 700; border: none; padding: 10px 18px; border-radius: 8px; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; box-shadow: 0 4px 12px rgba(5,150,105,0.25); font-size: 13px;">
          📷 Camera / Upload Bill Photo
        </button>
        <span style="font-size: 12px; color: #6B7280;">Supports JPG, PNG, WebP (Handwritten &amp; Printed)</span>
        <input type="file" id="receiptFileInput" accept="image/*" capture="environment" style="display: none;" onchange="window.handleReceiptScan(event)" />
      </div>

      <div id="receiptScanStatus" style="display: none; margin-top: 12px;"></div>
    </div>

    <div class="card">
      <div class="form-group">
        <label>Category *</label>
        <div style="display:flex;gap:8px;align-items:center;">
          <select id="exCat" onchange="onExpCatChg()" style="flex:1;">
            <option value="">Select</option>
            ${(cats || []).map(c =>
              `<option value="${c.category_id}">${c.category_name}</option>`
            ).join('')}
          </select>
          <button type="button" class="btn-sm secondary"
            onclick="toggleInlineCatForm()"
            style="white-space:nowrap;padding:8px 12px;">
            ➕ New
          </button>
        </div>
      </div>

      <div id="inlineCatForm" style="display:none;background:#f0f7ff;
        border-left:3px solid var(--blue);padding:12px;
        border-radius:8px;margin-bottom:8px;">
        <div style="font-weight:600;margin-bottom:8px;font-size:13px;">
          ➕ Add New Category
        </div>
        <div class="form-grid" style="margin-bottom:8px;">
          <div class="form-group" style="margin:0;">
            <input id="inlineCatName" placeholder="Category name *"
              style="font-size:13px;" />
          </div>
          <div class="form-group" style="margin:0;">
            <input id="inlineCatAmt" type="number"
              placeholder="Default ₹/month"
              style="font-size:13px;" />
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" onclick="saveInlineCategory()"
            style="flex:1;padding:8px;font-size:13px;">
            💾 Save Category
          </button>
          <button type="button" class="secondary"
            onclick="toggleInlineCatForm()"
            style="padding:8px 12px;font-size:13px;">
            ✕
          </button>
        </div>
        <div id="inlineCatErr" style="margin-top:6px;"></div>
      </div>

      <div id="exCatInfo" class="sub" style="margin-bottom:8px;"></div>
      <div class="form-group">
        <label>Property</label>
        <select id="exRoom">
          <option value="">General / All</option>
          ${(rooms || []).map(r =>
            `<option value="${r.room_id}">${propLabel(r)}</option>`
          ).join('')}
        </select>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Month *</label>
          <input id="exMo" value="${ml}" placeholder="e.g. Jun-2025" />
        </div>
        <div class="form-group">
          <label>Amount ₹ *</label>
          <input id="exAmt" type="number" placeholder="0" />
        </div>
      </div>
      <div class="form-group">
        <label>Date</label>
        <input id="exDate" type="date" value="${today}" />
      </div>
      
      <!-- 💰 Payment Info -->
      <div style="padding:12px;background:#FFF9E6;border:1px solid #FCD34D;border-radius:8px;margin:8px 0;">
        <div style="font-weight:700;font-size:13px;margin-bottom:8px;color:#92400E;">💰 Payment Info</div>
        <div class="form-grid">
          <div class="form-group">
            <label>Payment Mode *</label>
            <select id="exPayMode" onchange="onExpPayModeChange()">
              <option value="">-- Select --</option>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank">Bank</option>
            </select>
          </div>
          <div class="form-group">
            <label id="exPaidByLabel">💵 Paid By *</label>
            <select id="exPaidBy">
              <option value="">-- Select --</option>
            </select>
            <input id="exPaidByCustom" type="text" placeholder="Custom name..." style="display:none;margin-top:6px;" />
          </div>
        </div>
      </div>
      
      <div class="form-group">
        <label>Notes</label>
        <textarea id="exNotes" placeholder="Optional details..."></textarea>
      </div>
      <button onclick="saveExpEntry()" style="width:100%;margin-top:10px;">
        💾 Save Expense
      </button>
      <div id="exErr"></div>
    </div>
  `, 'expenses');
}

// ═══════════════════════════════════════════════════════════
// 📸 SMART AI RECEIPT & BILL SCANNER ENGINE
// ═══════════════════════════════════════════════════════════
window.handleReceiptScan = async function(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  window._pendingReceiptFile = file;

  const statusEl = document.getElementById('receiptScanStatus');
  if (statusEl) {
    statusEl.style.display = 'block';
    statusEl.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;color:#065F46;font-weight:600;padding:10px 14px;background:#F0FDF4;border-radius:8px;border:1px solid #A7F3D0;">
        <span class="spinner" style="width:16px;height:16px;border:2px solid #059669;border-top-color:transparent;border-radius:50%;display:inline-block;animation:spin 0.8s linear infinite;"></span>
        <span>AI is scanning bill details (Vendor, Total Amount, Date, Category)...</span>
      </div>
    `;
  }

  try {
    // 1. Read file as base64
    const base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = reader.result;
        const b64 = res.split(',')[1];
        resolve({ full: res, base64: b64, mimeType: file.type || 'image/jpeg' });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    let extractedData = null;

    // 2. Try Gemini Vision AI if API key is present
    const apiKey = (typeof window !== 'undefined' && window.GEMINI_API_KEY) ||
      localStorage.getItem('uhh_gemini_api_key') ||
      sessionStorage.getItem('uhh_gemini_api_key') || '';

    if (apiKey && apiKey.length > 15) {
      try {
        const promptText = `You are an expert expense parser for The Unique Haven Homes homestays (Lucknow). Analyze this bill/receipt photo (could be handwritten, Hindi, English, cash memo, grocery kirana, plumbing, hardware, repairs, electricity, laundry).
Extract the following information and output ONLY valid JSON without markdown codeblocks:
{
  "vendor": "Name of shop, store or person (e.g. Sharma Kirana, Gupta Hardware, Plumber Rohit)",
  "amount": 1250,
  "date": "YYYY-MM-DD",
  "category_hint": "Maintenance & Repairs | Grocery & Kitchen | Housekeeping & Toiletries | Electricity & Utilities | Laundry | Staff & Salary | Miscellaneous",
  "notes": "Short itemized list of items/services"
}`;

        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: promptText },
                { inlineData: { mimeType: base64Data.mimeType, data: base64Data.base64 } }
              ]
            }],
            generationConfig: { temperature: 0.1, maxOutputTokens: 300 }
          })
        });

        if (resp.ok) {
          const resJson = await resp.json();
          const rawText = resJson.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const cleanJson = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
          const parsed = JSON.parse(cleanJson);
          if (parsed && (parsed.amount || parsed.vendor)) {
            extractedData = parsed;
            console.log('🤖 Gemini Vision extracted receipt:', extractedData);
          }
        }
      } catch(err) {
        console.warn('Gemini vision API error, falling back to heuristic parser:', err);
      }
    }

    // 3. Fallback Heuristics / Fast Offline Parser
    if (!extractedData) {
      const todayIso = new Date().toISOString().slice(0, 10);
      const filename = (file.name || '').toLowerCase();
      let hintCat = 'Maintenance & Repairs';
      if (/kirana|grocery|sabzi|ration|milk|food/i.test(filename)) hintCat = 'Grocery & Kitchen';
      else if (/plumb|hardware|paint|repair|ac|pipe/i.test(filename)) hintCat = 'Maintenance & Repairs';
      else if (/toilet|soap|harpic|clean|surf|phenyl/i.test(filename)) hintCat = 'Housekeeping & Toiletries';
      else if (/bijli|electric|power|bill|uppcl/i.test(filename)) hintCat = 'Electricity & Utilities';

      extractedData = {
        vendor: 'Receipt Scan',
        amount: null,
        date: todayIso,
        category_hint: hintCat,
        notes: `Bill photo scanned (${file.name || 'Receipt'})`
      };
    }

    // 4. Auto-populate Form Fields
    if (extractedData.amount) {
      const amtInput = document.getElementById('exAmt');
      if (amtInput) amtInput.value = extractedData.amount;
    }
    if (extractedData.date) {
      const dateInput = document.getElementById('exDate');
      if (dateInput) {
        dateInput.value = extractedData.date;
        const moInput = document.getElementById('exMo');
        if (moInput && extractedData.date) {
          try {
            const d = new Date(extractedData.date);
            moInput.value = d.toLocaleString('en-IN', { month: 'short', year: 'numeric' }).replace(' ', '-');
          } catch(e) {}
        }
      }
    }
    if (extractedData.vendor || extractedData.notes) {
      const notesInput = document.getElementById('exNotes');
      if (notesInput) {
        const parts = [];
        if (extractedData.vendor && extractedData.vendor !== 'Receipt Scan') parts.push(extractedData.vendor);
        if (extractedData.notes) parts.push(extractedData.notes);
        notesInput.value = parts.join(' — ') || notesInput.value;
      }
    }

    // Auto-match category dropdown
    const catSelect = document.getElementById('exCat');
    if (catSelect && extractedData.category_hint) {
      const hint = extractedData.category_hint.toLowerCase();
      let matchedOpt = null;
      for (let i = 0; i < catSelect.options.length; i++) {
        const optText = catSelect.options[i].text.toLowerCase();
        if (
          (hint.includes('repair') && optText.includes('repair')) ||
          (hint.includes('maint') && optText.includes('maint')) ||
          (hint.includes('groc') && optText.includes('groc')) ||
          (hint.includes('kitchen') && optText.includes('kitchen')) ||
          (hint.includes('electr') && optText.includes('electr')) ||
          (hint.includes('clean') && optText.includes('clean')) ||
          (hint.includes('toilet') && optText.includes('toilet')) ||
          (hint.includes('laund') && optText.includes('laund'))
        ) {
          matchedOpt = catSelect.options[i].value;
          break;
        }
      }
      if (matchedOpt) {
        catSelect.value = matchedOpt;
        if (typeof onExpCatChg === 'function') onExpCatChg();
      }
    }

    // Default payment mode to Cash or UPI
    const payModeSel = document.getElementById('exPayMode');
    if (payModeSel && !payModeSel.value) {
      payModeSel.value = 'Cash';
      if (typeof onExpPayModeChange === 'function') onExpPayModeChange();
    }

    // 5. Update UI with Success Badge & Thumbnail
    if (statusEl) {
      const amtStr = extractedData.amount ? `₹${Number(extractedData.amount).toLocaleString('en-IN')}` : 'Enter amount';
      statusEl.style.display = 'block';
      statusEl.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;background:#ECFDF5;border:1.5px solid #10B981;border-radius:10px;padding:12px 14px;">
          <img src="${base64Data.full}" alt="Receipt" style="width:52px;height:52px;object-fit:cover;border-radius:8px;border:1px solid #6EE7B7;box-shadow:0 2px 6px rgba(0,0,0,0.1);" />
          <div style="flex:1;">
            <div style="font-weight:800;color:#065F46;font-size:14px;display:flex;align-items:center;gap:6px;">
              <span>✅ Bill Scanned Successfully!</span>
              <span class="badge green" style="font-size:12px;">${amtStr}</span>
            </div>
            <div style="font-size:12px;color:#047857;margin-top:2px;">
              <strong>${extractedData.vendor || 'Vendor'}</strong> • ${extractedData.category_hint || 'Expense'} • Date: ${extractedData.date || 'Today'}
            </div>
            <div style="font-size:11px;color:#6B7280;margin-top:2px;">
              Details auto-filled below. Review and tap "💾 Save Expense"!
            </div>
          </div>
        </div>
      `;
    }

    if (window.fsn) fsn.success('Scanned', `✅ Bill details extracted: ${extractedData.amount ? '₹' + extractedData.amount : 'Ready to save'}`);

  } catch(err) {
    console.error('Receipt scan error:', err);
    if (statusEl) {
      statusEl.style.display = 'block';
      statusEl.innerHTML = `
        <div style="color:#DC2626;font-size:13px;padding:8px 12px;background:#FEE2E2;border-radius:8px;">
          ⚠️ Could not auto-read receipt: ${err.message}. Please enter details manually below.
        </div>
      `;
    }
  }
};

function onExpCatChg() {
  const c = (window._expCats || [])
    .find(x => x.category_id === document.getElementById('exCat').value);
  if (c?.default_monthly_amount) {
    document.getElementById('exCatInfo').innerHTML =
      `💡 Default: ₹${c.default_monthly_amount.toLocaleString('en-IN')}`;
    document.getElementById('exAmt').value = c.default_monthly_amount;
  } else {
    document.getElementById('exCatInfo').innerHTML = '';
  }
}

// ============ INLINE CATEGORY (from expense form) ============
function toggleInlineCatForm() {
  const form = document.getElementById('inlineCatForm');
  if (!form) return;
  const isHidden = form.style.display === 'none';
  form.style.display = isHidden ? 'block' : 'none';
  if (isHidden) {
    document.getElementById('inlineCatName').focus();
    document.getElementById('inlineCatErr').innerHTML = '';
  }
}

async function saveInlineCategory() {
  const btn = document.querySelector('button[onclick="saveInlineCategory()"]');
  if (btn) { if (btn.disabled) return; btn.disabled = true; btn.textContent = '⏳...'; }

  const name = (document.getElementById('inlineCatName')?.value || '').trim();
  const amt  = parseFloat(document.getElementById('inlineCatAmt')?.value) || null;

  if (!name) {
    document.getElementById('inlineCatErr').innerHTML =
      '<div class="error" style="font-size:12px;">Category name required</div>';
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Category'; }
    return;
  }

  const newId = 'EXP' + Date.now();

  const { error } = await sb.from('expense_categories').insert({
    category_id: newId,
    category_name: name,
    default_monthly_amount: amt
  });

  if (error) {
    document.getElementById('inlineCatErr').innerHTML =
      `<div class="error" style="font-size:12px;">${error.message}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Category'; }
    return;
  }

  // Add to window cache
  const newCat = { category_id: newId, category_name: name, default_monthly_amount: amt };
  window._expCats = [...(window._expCats || []), newCat];

  // Add to dropdown + select it
  const sel = document.getElementById('exCat');
  if (sel) {
    const opt = document.createElement('option');
    opt.value = newId;
    opt.textContent = name;
    sel.appendChild(opt);
    sel.value = newId;
  }

  // Show default hint if amt given
  if (amt) {
    document.getElementById('exCatInfo').innerHTML =
      `💡 Default: ₹${amt.toLocaleString('en-IN')}`;
    const amtInput = document.getElementById('exAmt');
    if (amtInput && !amtInput.value) amtInput.value = amt;
  }

  // Hide form + reset
  document.getElementById('inlineCatName').value = '';
  document.getElementById('inlineCatAmt').value  = '';
  document.getElementById('inlineCatErr').innerHTML = '';
  document.getElementById('inlineCatForm').style.display = 'none';

  fsn.success('Success', `✅ "${name}" category added!`);

  if (btn) { btn.disabled = false; btn.textContent = '💾 Save Category'; }
}

async function saveExpEntry() {
  if (window._isSavingExpEntry) return;
  window._isSavingExpEntry = true;

  const btn = document.querySelector('button[onclick="saveExpEntry()"]');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Saving...'; }

  const cid    = document.getElementById('exCat').value;
  const mo     = document.getElementById('exMo').value.trim();
  const amt    = parseFloat(document.getElementById('exAmt').value) || 0;
  const roomId = document.getElementById('exRoom').value || null;
  const date   = document.getElementById('exDate').value || null;
  const notes  = document.getElementById('exNotes').value.trim() || null;

  if (!cid || !mo || amt <= 0) {
    document.getElementById('exErr').innerHTML =
      '<div class="error">Category, month & amount required</div>';
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Expense'; }
    window._isSavingExpEntry = false;
    return;
  }

  const paidBy = getExpPaidBy();
  const payMode = document.getElementById('exPayMode')?.value || null;
  
  if (!paidBy || !payMode) {
    document.getElementById('exErr').innerHTML = '<div class="error">⚠️ Payment Mode aur Paid By required hain</div>';
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Expense'; }
    window._isSavingExpEntry = false;
    return;
  }

  try {
    // 🚨 DUPLICATE EXPENSE CHECK
    let dupeQuery = sb.from('expenses')
      .select('id, amount, month, category_id, entry_date, notes')
      .eq('category_id', cid)
      .eq('amount', amt)
      .eq('month', mo);
    if (roomId) dupeQuery = dupeQuery.eq('room_id', roomId);
    if (date) dupeQuery = dupeQuery.eq('entry_date', date);

    const { data: existingDupes } = await dupeQuery.limit(1);
    if (existingDupes && existingDupes.length > 0) {
      const ok = confirm(
        `⚠️ DUPLICATE EXPENSE WARNING!\n\n` +
        `Amount: ₹${amt.toLocaleString('en-IN')}\n` +
        `Month: ${mo}\n` +
        (date ? `Date: ${date}\n` : '') +
        `Is category ke liye same amount (₹${amt.toLocaleString('en-IN')}) ka expense already saved hai.\n\n` +
        `Kya aap sach me duplicate expense add karna chahte hain?`
      );
      if (!ok) {
        if (btn) { btn.disabled = false; btn.textContent = '💾 Save Expense'; }
        window._isSavingExpEntry = false;
        return;
      }
    }
    
    const expPayload = {
      category_id: cid,
      room_id: roomId,
      month: mo,
      amount: amt,
      paid_by: paidBy,
      payment_mode: payMode,
      entry_date: date,
      notes: notes,
      created_by: SESSION.userId
    };
    if (window._pendingReceiptFile && tuhhReceiptStorageEnabled()) {
      const receiptPath = await tuhhUploadExpenseReceipt(window._pendingReceiptFile);
      if (receiptPath) expPayload.receipt_path = receiptPath;
      else if (window.fsn) fsn.error('Receipt', '⚠️ Receipt photo save nahi hui: ' + (window._lastReceiptError || 'unknown error') + ' — expense bina photo save hoga');
    }
    const { data: newExp, error } = await sb.from('expenses').insert(expPayload);

    if (error) {
      document.getElementById('exErr').innerHTML =
        `<div class="error">${error.message}</div>`;
      if (btn) { btn.disabled = false; btn.textContent = '💾 Save Expense'; }
      window._isSavingExpEntry = false;
      return;
    }

    // 📋 Audit log for Developer
    if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
      const catEl = document.getElementById('exCategory');
      const catName = catEl?.options?.[catEl.selectedIndex]?.text || cid;
      const roomEl = document.getElementById('exRoom');
      const roomName = roomEl?.options?.[roomEl.selectedIndex]?.text || roomId;
      window.UserActionAudit.recordAction('expense_add', {
        amount: amt,
        categoryName: catName,
        roomName: roomName,
        paidBy: paidBy,
        mode: payMode,
        entryDate: date,
        notes: notes
      });
    }

    window._pendingReceiptFile = null;
    fsn.success('Success', '✅ Expense saved!');
    renderExpenses();
  } catch (err) {
    if (window.fsn) fsn.error('Error', err.message);
    else alert('Error: ' + err.message);
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Expense'; }
  } finally {
    window._isSavingExpEntry = false;
  }
}

// ============ EDIT EXPENSE ============
async function editExpense(id) {
  const [{ data: exp }, { data: cats }, { data: rooms }] = await Promise.all([
    sb.from('expenses').select('*').eq('id', id).single(),
    sb.from('expense_categories').select('*').order('category_name'),
    sb.from('rooms').select('room_id, unit_no, nickname').order('unit_no')
  ]);

  if (!exp) { fsn.error('Error', 'Expense not found'); return; }

  renderShell(`
    <div class="card">
      <h1>✏️ Edit Expense</h1>
      <button class="secondary btn-sm" onclick="renderExpenses()">← Back</button>
    </div>
    <div class="card">
      <div class="form-group">
        <label>Category *</label>
        <select id="exCat">
          <option value="">Select</option>
          ${(cats || []).map(c =>
            `<option value="${c.category_id}"
              ${c.category_id === exp.category_id ? 'selected' : ''}>
              ${c.category_name}
            </option>`
          ).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Property</label>
        <select id="exRoom">
          <option value="">General / All</option>
          ${(rooms || []).map(r =>
            `<option value="${r.room_id}"
              ${r.room_id === exp.room_id ? 'selected' : ''}>
              ${propLabel(r)}
            </option>`
          ).join('')}
        </select>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Month *</label>
          <input id="exMo" value="${exp.month || ''}" />
        </div>
        <div class="form-group">
          <label>Amount ₹ *</label>
          <input id="exAmt" type="number" value="${exp.amount || 0}" />
        </div>
      </div>
      <div class="form-group">
        <label>Date</label>
        <input id="exDate" type="date" value="${exp.entry_date || ''}" />
      </div>
      <div class="form-group">
        <label>Notes</label>
        <textarea id="exNotes">${exp.notes || ''}</textarea>
      </div>
      <button onclick="updateExpense(${id})" style="width:100%;margin-top:10px;">
        💾 Update Expense
      </button>
      <div id="exErr"></div>
    </div>
  `, 'expenses');
}

async function updateExpense(id) {
  const cid    = document.getElementById('exCat').value;
  const mo     = document.getElementById('exMo').value.trim();
  const amt    = parseFloat(document.getElementById('exAmt').value) || 0;
  const roomId = document.getElementById('exRoom').value || null;
  const date   = document.getElementById('exDate').value || null;
  const notes  = document.getElementById('exNotes').value.trim() || null;

  if (!cid || !mo || amt <= 0) {
    document.getElementById('exErr').innerHTML =
      '<div class="error">Category, month & amount required</div>';
    return;
  }

  const { error } = await sb.from('expenses').update({
    category_id: cid,
    room_id: roomId,
    month: mo,
    amount: amt,
    entry_date: date,
    notes: notes
  }).eq('id', id);

  if (error) {
    document.getElementById('exErr').innerHTML =
      `<div class="error">${error.message}</div>`;
    return;
  }

  fsn.success('Success', '✅ Expense updated!');
  renderExpenses();
}

// ============ DELETE EXPENSE ============
async function delExpense(id, channel) {
  if (!confirm('Are you sure you want to delete this expense record?')) return;
  try {
    let error = null;
    let exp = null;

    if (channel === 'advance') {
      const res = await sb.from('advance_tracker').delete().eq('id', id);
      error = res.error;
    } else if (channel === 'laundry') {
      const res = await sb.from('laundry_payments').delete().eq('id', id);
      error = res.error;
    } else if (channel === 'maintenance') {
      const { data: expRow } = await sb.from('expenses').select('id').eq('id', id).maybeSingle();
      if (expRow) {
        const res = await sb.from('expenses').delete().eq('id', id);
        error = res.error;
      } else {
        const res = await sb.from('maintenance_log').delete().eq('id', id);
        error = res.error;
      }
    } else if (channel === 'staff_spend') {
      const { data: expRow } = await sb.from('expenses').select('id').eq('id', id).maybeSingle();
      if (expRow) {
        const res = await sb.from('expenses').delete().eq('id', id);
        error = res.error;
      } else {
        const res = await sb.from('reimbursements').delete().eq('id', id);
        error = res.error;
      }
    } else {
      // Default: regular expenses table
      const resExp = await sb.from('expenses').select('amount, notes, expense_categories(category_name), rooms(nickname)').eq('id', id).maybeSingle();
      exp = resExp.data;
      const res = await sb.from('expenses').delete().eq('id', id);
      error = res.error;
    }

    if (error) {
      if (window.fsn) fsn.error('Error', '❌ ' + error.message);
      else alert('Error: ' + error.message);
      return;
    }

    // 📋 Audit log for Developer
    if (window.UserActionAudit && typeof window.UserActionAudit.recordAction === 'function') {
      window.UserActionAudit.recordAction('expense_delete', {
        expenseId: id,
        channel: channel || 'general',
        amount: exp?.amount,
        categoryName: exp?.expense_categories?.category_name,
        roomName: exp?.rooms?.nickname,
        notes: exp?.notes
      });
    }

    if (window.fsn) fsn.success('Success', '✅ Expense record deleted');
    else alert('Deleted');
    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
    renderExpenses();
  } catch (err) {
    console.error('Delete expense error:', err);
    alert('Delete failed: ' + err.message);
  }
}
window.delExpense = delExpense;

// ============ PROPERTY REPORT ============
async function renderPropertyReport(roomId, range = 'Month') {
  renderShell(`<div class="loading">Loading...</div>`, 'property-report');

  const { data: rooms } = await sb.from('rooms')
    .select('room_id, unit_no, nickname, property_name')
    .order('unit_no');

  const sel = roomId || rooms?.[0]?.room_id;
  if (!sel) {
    renderShell(
      `<div class="card"><h1>No properties</h1></div>`,
      'property-report'
    );
    return;
  }

  const now = new Date();
  let s, e, label;

  if (range === 'Month') {
    s = new Date(now.getFullYear(), now.getMonth(), 1)
      .toISOString().slice(0, 10);
    e = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      .toISOString().slice(0, 10);
    label = now.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  } else if (range === 'Quarter') {
    const q = Math.floor(now.getMonth() / 3);
    s = new Date(now.getFullYear(), q * 3, 1).toISOString().slice(0, 10);
    e = new Date(now.getFullYear(), q * 3 + 3, 0).toISOString().slice(0, 10);
    label = `Q${q + 1} ${now.getFullYear()}`;
  } else {
    s = `${now.getFullYear()}-01-01`;
    e = `${now.getFullYear()}-12-31`;
    label = `${now.getFullYear()}`;
  }

  const ml = now
    .toLocaleString('en-IN', { month: 'short', year: 'numeric' })
    .replace(' ', '-');

  const [{ data: gs }, { data: exs }] = await Promise.all([
    sb.from('guest_register')
      .select('*')
      .eq('room_id', sel)
      .gte('check_in', s)
      .lte('check_in', e),
    sb.from('expenses')
      .select('*, expense_categories(category_name)')
      .eq('room_id', sel)
      .eq('month', ml)
  ]);

  const pm = await getPaidMap((gs || []).map(g => g.booking_id));
  const onBks  = (gs || []).filter(g => g.booking_mode === 'Online-Airbnb');
  const offBks = (gs || []).filter(g => g.booking_mode !== 'Online-Airbnb');
  const onRev  = onBks.reduce((a, g) => a + (pm[g.booking_id] || 0), 0);
  const offRev = offBks.reduce((a, g) => a + (pm[g.booking_id] || 0), 0);
  const totRev = onRev + offRev;
  const totExp = (exs || []).reduce((a, ex) => a + (ex.amount || 0), 0);
  const profit = totRev - totExp;
  const room   = rooms.find(r => r.room_id === sel);

  renderShell(`
    <div class="card">
      <h1>🏘️ Property Report</h1>
      <div class="form-group" style="margin-top:8px;">
        <select id="rpRoom">
          ${rooms.map(r =>
            `<option value="${r.room_id}"
              ${r.room_id === sel ? 'selected' : ''}>
              ${propLabel(r)}
            </option>`
          ).join('')}
        </select>
      </div>
      <div class="btn-row">
        <button
          class="${range === 'Month' ? '' : 'secondary'} btn-sm"
          onclick="renderPropertyReport(document.getElementById('rpRoom').value,'Month')">
          Month
        </button>
        <button
          class="${range === 'Quarter' ? '' : 'secondary'} btn-sm"
          onclick="renderPropertyReport(document.getElementById('rpRoom').value,'Quarter')">
          Quarter
        </button>
        <button
          class="${range === 'Year' ? '' : 'secondary'} btn-sm"
          onclick="renderPropertyReport(document.getElementById('rpRoom').value,'Year')">
          Year
        </button>
      </div>
    </div>

    <div class="card">
      <div class="section-title">${room?.property_name || room?.nickname || ''}</div>
      <div class="sub" style="margin-bottom:12px;">${label}</div>
      <div class="metric-row">
        <span class="metric-label">Total Revenue</span>
        <span class="metric-value">₹${totRev.toLocaleString('en-IN')}</span>
      </div>
      <div class="metric-row">
        <span class="metric-label">🌐 Online (Airbnb)</span>
        <span class="metric-value" style="color:#FF385C;">
          ₹${onRev.toLocaleString('en-IN')}
        </span>
      </div>
      <div class="metric-row">
        <span class="metric-label">🏠 Offline (Direct)</span>
        <span class="metric-value" style="color:#6C5CE0;">
          ₹${offRev.toLocaleString('en-IN')}
        </span>
      </div>
      <div class="metric-row">
        <span class="metric-label">Expenses (${ml})</span>
        <span class="metric-value warn">₹${totExp.toLocaleString('en-IN')}</span>
      </div>
      <div class="metric-row">
        <span class="metric-label">Net Profit</span>
        <span class="metric-value"
          style="color:${profit >= 0 ? 'var(--green)' : 'var(--red)'};">
          ₹${profit.toLocaleString('en-IN')}
        </span>
      </div>
    </div>

    <div class="card">
      <div class="section-title">💰 Revenue Breakdown by Source</div>
      <div class="stat-grid">
        <div class="stat-card" style="border-left:4px solid #FF385C;">
          <div class="stat-num" style="color:#FF385C;font-size:22px;">₹${onRev.toLocaleString('en-IN')}</div>
          <div class="stat-label">🌐 Online (Airbnb)</div>
          <div style="font-size:11px;color:var(--muted);margin-top:4px;">${onBks.length} bookings</div>
        </div>
        <div class="stat-card" style="border-left:4px solid #6C5CE0;">
          <div class="stat-num" style="color:#6C5CE0;font-size:22px;">₹${offRev.toLocaleString('en-IN')}</div>
          <div class="stat-label">🏠 Offline (Direct)</div>
          <div style="font-size:11px;color:var(--muted);margin-top:4px;">${offBks.length} bookings</div>
        </div>
        <div class="stat-card" style="border-left:4px solid var(--green);">
          <div class="stat-num" style="color:var(--green);font-size:22px;">₹${totRev.toLocaleString('en-IN')}</div>
          <div class="stat-label">📊 Total Revenue</div>
          <div style="font-size:11px;color:var(--muted);margin-top:4px;">${(gs || []).length} total bookings</div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="section-title">🌐 Online Bookings (Airbnb) — ${label}</div>
      <div class="table-wrap"><table>
        <thead><tr>
          <th>Guest</th><th>Check-in</th><th>Check-out</th><th>Nights</th><th>Amount</th>
        </tr></thead>
        <tbody>
          ${onBks.length === 0
            ? '<tr><td colspan="5" class="sub">No online bookings</td></tr>'
            : onBks.map(g => `
                <tr>
                  <td><strong>${g.guest_name || '-'}</strong></td>
                  <td style="font-size:12px;">${g.check_in || '-'}</td>
                  <td style="font-size:12px;">${g.check_out || '-'}</td>
                  <td>${g.check_in && g.check_out ? calcNights(g.check_in, g.check_out) : '-'}</td>
                  <td style="color:var(--blue);font-weight:700;">
                    ₹${(pm[g.booking_id] || 0).toLocaleString('en-IN')}
                  </td>
                </tr>
              `).join('')}
          ${onBks.length > 0 ? `
          <tr style="background:#EBF5FF;font-weight:700;">
            <td colspan="3">Online Total</td>
            <td>${onBks.reduce((s,b) => s + (b.check_in && b.check_out ? calcNights(b.check_in, b.check_out) : 0), 0)}</td>
            <td style="color:var(--blue);">₹${onRev.toLocaleString('en-IN')}</td>
          </tr>` : ''}
        </tbody>
      </table></div>
    </div>

    <div class="card">
      <div class="section-title">🏠 Offline Bookings (Direct) — ${label}</div>
      <div class="table-wrap"><table>
        <thead><tr>
          <th>Guest</th><th>Check-in</th><th>Check-out</th><th>Nights</th><th>Amount</th>
        </tr></thead>
        <tbody>
          ${offBks.length === 0
            ? '<tr><td colspan="5" class="sub">No offline bookings</td></tr>'
            : offBks.map(g => `
                <tr>
                  <td><strong>${g.guest_name || '-'}</strong></td>
                  <td style="font-size:12px;">${g.check_in || '-'}</td>
                  <td style="font-size:12px;">${g.check_out || '-'}</td>
                  <td>${g.check_in && g.check_out ? calcNights(g.check_in, g.check_out) : '-'}</td>
                  <td style="color:var(--yellow);font-weight:700;">
                    ₹${(pm[g.booking_id] || 0).toLocaleString('en-IN')}
                  </td>
                </tr>
              `).join('')}
          ${offBks.length > 0 ? `
          <tr style="background:#FEF3C7;font-weight:700;">
            <td colspan="3">Offline Total</td>
            <td>${offBks.reduce((s,b) => s + (b.check_in && b.check_out ? calcNights(b.check_in, b.check_out) : 0), 0)}</td>
            <td style="color:var(--yellow);">₹${offRev.toLocaleString('en-IN')}</td>
          </tr>` : ''}
        </tbody>
      </table></div>
    </div>

    <div class="card">
      <div class="section-title">🧾 Expenses — ${ml}</div>
      <div class="table-wrap"><table>
        <thead><tr>
          <th>Category</th><th>Amount</th><th>Date</th><th>Notes</th>
        </tr></thead>
        <tbody>
          ${(exs || []).length === 0
            ? '<tr><td colspan="4" class="sub">No expenses</td></tr>'
            : (exs || []).map(ex => `
                <tr>
                  <td>${ex.expense_categories?.category_name || '-'}</td>
                  <td style="color:var(--red);font-weight:600;">
                    ₹${(ex.amount || 0).toLocaleString('en-IN')}
                  </td>
                  <td style="font-size:12px;">${ex.entry_date || '-'}</td>
                  <td style="font-size:12px;">${ex.notes || '-'}</td>
                </tr>
              `).join('')}
        </tbody>
      </table></div>
    </div>
  `, 'property-report');

  document.getElementById('rpRoom').onchange = ev =>
    renderPropertyReport(ev.target.value, range);
}

// ============ DEFAULT EXPENSES ============
async function renderDefaultExpenses() {
  renderShell(`<div class="loading">Loading...</div>`, 'expenses');

  const [{ data: defaults }, { data: rooms }] = await Promise.all([
    sb.from('property_default_expenses')
      .select('*, rooms(nickname, unit_no)')
      .order('room_id'),
    sb.from('rooms').select('room_id, nickname, unit_no').order('room_id')
  ]);

  // Group by room
  const byRoom = {};
  (defaults || []).forEach(d => {
    const k = d.room_id;
    if (!byRoom[k]) byRoom[k] = { room: d.rooms, items: [] };
    byRoom[k].items.push(d);
  });

  renderShell(`
    <div class="card">
      <h1>⚙️ Default Expenses</h1>
      <div class="sub">
        Per-property monthly defaults.<br>
        Used in investor reports when actuals not logged.
      </div>
      <div class="btn-row">
        <button onclick="renderAddDefaultExpense()">➕ Add Default</button>
        <button class="secondary btn-sm" onclick="renderExpenses()">← Back</button>
      </div>
    </div>

    ${Object.entries(byRoom).length === 0
      ? `<div class="card"><div class="sub">No defaults configured</div></div>`
      : Object.entries(byRoom).map(([roomId, g]) => `
          <div class="card">
            <div class="section-title">
              🏠 ${propLabel(g.room) || roomId}
              <span class="badge red" style="float:right;">
                ₹${g.items
                  .reduce((s, i) => s + (i.default_amount || 0), 0)
                  .toLocaleString('en-IN')}/mo
              </span>
            </div>
            <div class="table-wrap"><table>
              <thead><tr>
                <th>Expense</th><th>Amount</th><th>Type</th><th>Actions</th>
              </tr></thead>
              <tbody>
                ${g.items.map(item => `
                  <tr>
                    <td>${item.expense_name}</td>
                    <td style="color:var(--red);font-weight:600;">
                      ₹${(item.default_amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span class="badge ${item.is_fixed ? 'green' : 'yellow'}">
                        ${item.is_fixed ? 'Fixed' : 'Variable'}
                      </span>
                    </td>
                    <td class="table-actions">
                      <button class="btn-sm"
                        onclick="editDefaultExpense('${item.id}')">✏️</button>
                      <button class="btn-sm danger"
                        onclick="deleteDefaultExpense('${item.id}','${item.expense_name}')">
                        🗑️
                      </button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table></div>
          </div>
        `).join('')}
  `, 'expenses');
}

// ============ ADD DEFAULT EXPENSE ============
async function renderAddDefaultExpense() {
  const { data: rooms } = await sb.from('rooms')
    .select('room_id, nickname, unit_no').order('room_id');

  renderShell(`
    <div class="card">
      <h1>➕ Add Default Expense</h1>
      <button class="secondary btn-sm" onclick="renderDefaultExpenses()">← Back</button>
    </div>
    <div class="card">
      <div class="form-group">
        <label>Property *</label>
        <select id="defRoom">
          <option value="">Select Property</option>
          ${(rooms || []).map(r =>
            `<option value="${r.room_id}">${propLabel(r)}</option>`
          ).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Expense Name *</label>
        <input id="defName" placeholder="e.g. Electricity, WiFi, Housekeeping" />
      </div>
      <div class="form-group">
        <label>Default Amount ₹/month *</label>
        <input id="defAmount" type="number" min="0" placeholder="e.g. 3000" />
      </div>
      <div class="form-group">
        <label>Type</label>
        <select id="defFixed">
          <option value="true">Fixed (same every month)</option>
          <option value="false">Variable (changes monthly)</option>
        </select>
      </div>
      <button onclick="saveDefaultExpense()" style="width:100%;margin-top:10px;">
        💾 Save Default
      </button>
      <div id="defErr"></div>
    </div>
  `, 'expenses');
}

async function saveDefaultExpense() {
  const _btn = document.querySelector('button[onclick="saveDefaultExpense()"]');
  if (_btn) { if (_btn.disabled) return; _btn.disabled = true; _btn.textContent = '⏳ Saving...'; }
  const roomId  = document.getElementById('defRoom').value;
  const name    = document.getElementById('defName').value.trim();
  const amount  = parseFloat(document.getElementById('defAmount').value);
  const isFixed = document.getElementById('defFixed').value === 'true';

  if (!roomId || !name || !amount) {
    document.getElementById('defErr').innerHTML =
      '<div class="error">All fields required</div>';
    return;
  }

  const expSource = document.getElementById('defPaymentSource')?.value || 'UHHS-OD';
  const { error } = await sb.from('property_default_expenses').insert({
    room_id: roomId,
    expense_name: name,
    default_amount: amount,
    is_fixed: isFixed,
    notes: `[SOURCE: ${expSource}]`
  });

  if (error) {
    document.getElementById('defErr').innerHTML =
      `<div class="error">${error.message}</div>`;
    return;
  }
  fsn.success('Success', '✅ Default expense added!');
  renderDefaultExpenses();
}

// ============ EDIT DEFAULT EXPENSE ============
async function editDefaultExpense(id) {
  const [{ data: def }, { data: rooms }] = await Promise.all([
    sb.from('property_default_expenses').select('*').eq('id', id).single(),
    sb.from('rooms').select('room_id, nickname, unit_no').order('room_id')
  ]);

  if (!def) { fsn.error('Error', 'Not found'); return; }

  renderShell(`
    <div class="card">
      <h1>✏️ Edit Default Expense</h1>
      <button class="secondary btn-sm" onclick="renderDefaultExpenses()">← Back</button>
    </div>
    <div class="card">
      <div class="form-group">
        <label>Property *</label>
        <select id="defRoom">
          ${(rooms || []).map(r =>
            `<option value="${r.room_id}"
              ${r.room_id === def.room_id ? 'selected' : ''}>
              ${propLabel(r)}
            </option>`
          ).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Expense Name *</label>
        <input id="defName" value="${def.expense_name || ''}" />
      </div>
      <div class="form-group">
        <label>Default Amount ₹/month *</label>
        <input id="defAmount" type="number" value="${def.default_amount || ''}" />
      </div>
      <div class="form-group">
        <label>Type</label>
        <select id="defFixed">
          <option value="true"  ${def.is_fixed ? 'selected' : ''}>Fixed</option>
          <option value="false" ${!def.is_fixed ? 'selected' : ''}>Variable</option>
        </select>
      </div>
      <button onclick="updateDefaultExpense('${id}')" style="width:100%;margin-top:10px;">
        💾 Update
      </button>
      <div id="defErr"></div>
    </div>
  `, 'expenses');
}

async function updateDefaultExpense(id) {
  const roomId  = document.getElementById('defRoom').value;
  const name    = document.getElementById('defName').value.trim();
  const amount  = parseFloat(document.getElementById('defAmount').value);
  const isFixed = document.getElementById('defFixed').value === 'true';

  if (!roomId || !name || !amount) {
    document.getElementById('defErr').innerHTML =
      '<div class="error">All fields required</div>';
    return;
  }

  const expSource = document.getElementById('editDefPaymentSource')?.value || 'UHHS-OD';
  const { error } = await sb.from('property_default_expenses').update({
    room_id: roomId,
    expense_name: name,
    default_amount: amount,
    is_fixed: isFixed,
    notes: `[SOURCE: ${expSource}]`
  }).eq('id', id);

  if (error) {
    document.getElementById('defErr').innerHTML =
      `<div class="error">${error.message}</div>`;
    return;
  }
  fsn.success('Success', '✅ Updated!');
  renderDefaultExpenses();
}

// ============ DELETE DEFAULT EXPENSE ============
async function deleteDefaultExpense(id, name) {
  if (!confirm(`Delete "${name}"?`)) return;
  const { error } = await sb.from('property_default_expenses')
    .delete().eq('id', id);
  if (error) { fsn.error('Error', '❌ ' + error.message); return; }
  fsn.success('Success', '✅ Deleted');
  renderDefaultExpenses();
}

window.renderInvestors = function() {
  if (typeof renderManageInvestors === 'function') renderManageInvestors();
  else if (typeof window.renderManageInvestors === 'function') window.renderManageInvestors();
};

// ============ MONTHLY PROPERTY EXPENSE MANAGER ============
async function renderMonthlyExpenses(roomId, month, fromSource = 'investors') {
  if (fromSource) window._monthlyExpFrom = fromSource;
  const isFromInv = (window._monthlyExpFrom === 'investors' || window._monthlyExpFrom === 'investor' || !window._monthlyExpFrom);
  const activeTab = isFromInv ? 'investors' : 'expenses';
  const backAction = isFromInv ? 'renderManageInvestors()' : 'renderExpenses()';
  const backLabel = isFromInv ? '← Back to Investors' : '← Back to Expenses';

  renderShell(`<div class="card" style="padding:8px;margin-bottom:12px;"><div style="display:flex;gap:8px;"><button onclick="renderManageInvestors()" class="secondary" style="flex:1;">👥 Investors List</button><button style="flex:1;">📅 Monthly Expenses</button></div></div>
    ${window._investorTabsHtml || ""}
    <div class="loading">Loading...</div>`, activeTab);

  const now = new Date();
  const selMonth = month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthLabel = new Date(selMonth + '-01').toLocaleString('en-IN', { month: 'short', year: 'numeric' }).replace(' ', '-');

  // Previous month
  const prevDate = new Date(selMonth + '-01');
  prevDate.setMonth(prevDate.getMonth() - 1);
  const prevMonthLabel = prevDate.toLocaleString('en-IN', { month: 'short', year: 'numeric' }).replace(' ', '-');

  const [{ data: rooms }, { data: cats }, { data: defaults }] = await Promise.all([
    sb.from('rooms').select('room_id, nickname, unit_no').order('room_id'),
    sb.from('expense_categories').select('*').order('category_name'),
    sb.from('property_default_expenses').select('*')
  ]);

  const selRoom = roomId || rooms?.[0]?.room_id;
  const room = (rooms || []).find(r => r.room_id === selRoom);

  // Load current month expenses for this room
  const { data: currentExps } = await sb.from('expenses')
    .select('*, expense_categories(category_name)')
    .eq('room_id', selRoom)
    .eq('month', monthLabel);

  // Load previous month for auto-copy option
  const { data: prevExps } = await sb.from('expenses')
    .select('*, expense_categories(category_name)')
    .eq('room_id', selRoom)
    .eq('month', prevMonthLabel);

  // Get property defaults
  const roomDefaults = (defaults || []).filter(d => d.room_id === selRoom);

  // Build combined expense list
  const expenseMap = {};

  // Start with defaults
  roomDefaults.forEach(d => {
    expenseMap[d.expense_name] = {
      name: d.expense_name,
      defaultAmount: d.default_amount || 0,
      currentAmount: 0,
      prevAmount: 0,
      currentId: null,
      isFixed: d.is_fixed
    };
  });

  // Add previous month amounts
  (prevExps || []).forEach(e => {
    const catName = e.expense_categories?.category_name || 'Other';
    if (!expenseMap[catName]) {
      expenseMap[catName] = { name: catName, defaultAmount: 0, currentAmount: 0, prevAmount: 0, currentId: null, isFixed: false };
    }
    expenseMap[catName].prevAmount = e.amount || 0;
    expenseMap[catName].categoryId = e.category_id;
  });

  // Add current month amounts (override)
  (currentExps || []).forEach(e => {
    const catName = e.expense_categories?.category_name || 'Other';
    if (!expenseMap[catName]) {
      expenseMap[catName] = { name: catName, defaultAmount: 0, currentAmount: 0, prevAmount: 0, currentId: null, isFixed: false };
    }
    expenseMap[catName].currentAmount = e.amount || 0;
    expenseMap[catName].currentId = e.id;
    expenseMap[catName].categoryId = e.category_id;
  });

  // Add categories that don't exist yet
  (cats || []).forEach(c => {
    if (!expenseMap[c.category_name]) {
      expenseMap[c.category_name] = {
        name: c.category_name,
        defaultAmount: c.default_monthly_amount || 0,
        currentAmount: 0,
        prevAmount: 0,
        currentId: null,
        isFixed: false,
        categoryId: c.category_id
      };
    } else if (!expenseMap[c.category_name].categoryId) {
      expenseMap[c.category_name].categoryId = c.category_id;
    }
  });

  const expList = Object.values(expenseMap);
  const totalCurrent = expList.reduce((s, e) => s + (e.currentAmount || 0), 0);
  const totalPrev = expList.reduce((s, e) => s + (e.prevAmount || 0), 0);
  const totalDefault = expList.reduce((s, e) => s + (e.defaultAmount || 0), 0);

  // Month options (last 12)
  const months = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      val: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      lbl: d.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
    });
  }

  window._monthlyExpData = { selRoom, selMonth, monthLabel, prevMonthLabel, expList, cats: cats || [] };

  renderShell(`
    <div class="card">
      <h1>📅 Monthly Property Expenses</h1>
      <div class="sub">Simple month-end expense entry per property</div>
      <button class="secondary btn-sm" onclick="${backAction}">${backLabel}</button>
    </div>

    <div class="card">
      <div class="form-grid">
        <div class="form-group">
          <label>Property *</label>
          <select onchange="renderMonthlyExpenses(this.value, '${selMonth}')">
            ${(rooms || []).map(r =>
              `<option value="${r.room_id}" ${r.room_id === selRoom ? 'selected' : ''}>${propLabel(r)}</option>`
            ).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Month *</label>
          <select onchange="renderMonthlyExpenses('${selRoom}', this.value)">
            ${months.map(m =>
              `<option value="${m.val}" ${m.val === selMonth ? 'selected' : ''}>${m.lbl}</option>`
            ).join('')}
          </select>
        </div>
      </div>
      <div class="btn-row">
        ${(prevExps || []).length > 0 ? `<button class="btn-sm outline" onclick="copyPrevMonthExpenses()">📋 Copy from ${prevMonthLabel}</button>` : ''}
        <button class="btn-sm outline" onclick="applyDefaultExpenses()">⚙️ Apply Defaults</button>
        <button class="btn-sm secondary" onclick="toggleMonthlyInlineCat()">➕ New Category</button>
        <button class="btn-sm secondary" onclick="renderManageCategories()">⚙️ Manage Categories</button>
      </div>

      <div id="monthlyInlineCatForm" style="display:none;background:#f0f7ff;
        border-left:3px solid var(--blue);padding:12px;
        border-radius:8px;margin-top:10px;">
        <div style="font-weight:600;margin-bottom:8px;font-size:13px;">
          ➕ Add New Expense Category
        </div>
        <div class="form-grid" style="margin-bottom:8px;">
          <div class="form-group" style="margin:0;">
            <input id="monthlyCatName" placeholder="Category name *"
              style="font-size:13px;" />
          </div>
          <div class="form-group" style="margin:0;">
            <input id="monthlyCatAmt" type="number"
              placeholder="Default ₹/month (optional)"
              style="font-size:13px;" />
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" onclick="saveMonthlyInlineCat()"
            style="flex:1;padding:8px;font-size:13px;">
            💾 Save & Add to List
          </button>
          <button type="button" class="secondary"
            onclick="toggleMonthlyInlineCat()"
            style="padding:8px 12px;font-size:13px;">
            ✕
          </button>
        </div>
        <div id="monthlyCatErr" style="margin-top:6px;"></div>
      </div>
    </div>

    <div class="card">
      <div class="section-title">
        🏠 ${room?.nickname || selRoom} — ${monthLabel}
        <span class="badge red" style="float:right;">Total: ₹${totalCurrent.toLocaleString('en-IN')}</span>
      </div>

      <div class="table-wrap"><table>
        <thead><tr>
          <th>Expense</th>
          <th>Default</th>
          <th>${prevMonthLabel}</th>
          <th>Current Month ₹</th>
          <th>Action</th>
        </tr></thead>
        <tbody>
          ${expList.map((e, i) => `
            <tr>
              <td><strong>${e.name}</strong></td>
              <td style="color:var(--muted);font-size:12px;">₹${e.defaultAmount.toLocaleString('en-IN')}</td>
              <td style="color:var(--muted);font-size:12px;">₹${e.prevAmount.toLocaleString('en-IN')}</td>
              <td>
                <input type="number" id="expInput_${i}"
                  value="${e.currentAmount || ''}"
                  placeholder="0"
                  style="width:100%;font-size:13px;padding:6px 8px;"
                  data-cat="${e.categoryId || ''}"
                  data-name="${e.name}"
                  data-id="${e.currentId || ''}" />
              </td>
              <td>
                ${e.prevAmount > 0 && !e.currentAmount ?
                  `<button class="btn-sm outline" onclick="document.getElementById('expInput_${i}').value = ${e.prevAmount}">↺ Prev</button>` :
                  ''}
                ${e.defaultAmount > 0 && !e.currentAmount ?
                  `<button class="btn-sm outline" onclick="document.getElementById('expInput_${i}').value = ${e.defaultAmount}">↺ Default</button>` :
                  ''}
              </td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr style="font-weight:700;background:#fafafa;">
            <td>Total</td>
            <td style="color:var(--muted);">₹${totalDefault.toLocaleString('en-IN')}</td>
            <td style="color:var(--muted);">₹${totalPrev.toLocaleString('en-IN')}</td>
            <td style="color:var(--red);">₹${totalCurrent.toLocaleString('en-IN')}</td>
            <td></td>
          </tr>
        </tfoot>
      </table></div>

      <button onclick="saveMonthlyExpenses()" style="width:100%;margin-top:12px;padding:14px;">
        💾 Save All Expenses for ${monthLabel}
      </button>
      <div id="monthlyExpErr"></div>
    </div>

    <div class="card" style="background:#f0f7ff;border-left:4px solid var(--blue);">
      <div class="section-title">💡 How to Use</div>
      <div style="font-size:13px;line-height:2;">
        <p><strong>1.</strong> Property + Month select karo</p>
        <p><strong>2.</strong> "Copy from Prev" — pichle mahine ke amounts copy karo</p>
        <p><strong>3.</strong> "Apply Defaults" — property defaults apply karo</p>
        <p><strong>4.</strong> Har expense ka amount enter/edit karo</p>
        <p><strong>5.</strong> "↺ Prev" ya "↺ Default" button se quick fill</p>
        <p><strong>6.</strong> 💾 Save All — sab expenses ek saath save honge</p>
      </div>
    </div>
  `, activeTab);
}

async function copyPrevMonthExpenses() {
  const d = window._monthlyExpData;
  d.expList.forEach((e, i) => {
    if (e.prevAmount > 0) {
      const input = document.getElementById(`expInput_${i}`);
      if (input) input.value = e.prevAmount;
    }
  });
  fsn.success(`Success`, `✅ Copied from ${d.prevMonthLabel}`);
}

async function applyDefaultExpenses() {
  const d = window._monthlyExpData;
  d.expList.forEach((e, i) => {
    if (e.defaultAmount > 0) {
      const input = document.getElementById(`expInput_${i}`);
      if (input) input.value = e.defaultAmount;
    }
  });
  fsn.success('Success', '✅ Defaults applied');
}

async function saveMonthlyExpenses() {
  const btn = document.querySelector('button[onclick="saveMonthlyExpenses()"]');
  if (btn) { if (btn.disabled) return; btn.disabled = true; btn.textContent = '⏳ Saving...'; }

  const d = window._monthlyExpData;
  const inputs = document.querySelectorAll('input[id^="expInput_"]');

  const expSource = document.getElementById('monthlyPaymentSource')?.value || 'UHHS-OD';
  const errors = [];
  let saved = 0;

  for (const input of inputs) {
    const amount = parseFloat(input.value) || 0;
    const catId = input.dataset.cat;
    const name = input.dataset.name;
    const existingId = input.dataset.id;

    // Skip if no amount and no existing record
    if (amount === 0 && !existingId) continue;

    try {
      if (amount === 0 && existingId) {
        // Delete existing if amount is 0
        await sb.from('expenses').delete().eq('id', existingId);
        saved++;
      } else if (existingId) {
        // Update existing
        await sb.from('expenses').update({
          amount,
    payment_source: expSource,
          category_id: catId || null,
          month: d.monthLabel,
          room_id: d.selRoom
        }).eq('id', existingId);
        saved++;
      } else if (catId) {
        // Insert new
        await sb.from('expenses').insert({
          category_id: catId,
          room_id: d.selRoom,
          month: d.monthLabel,
          amount,
    payment_source: expSource,
          entry_date: new Date().toISOString().slice(0, 10),
          notes: `[Investor Entry] Monthly bulk entry`,
          created_by: SESSION.userId
        });
        saved++;
      } else {
        errors.push(`${name}: category missing`);
      }
    } catch (e) {
      errors.push(`${name}: ${e.message}`);
    }
  }

  if (errors.length) {
    document.getElementById('monthlyExpErr').innerHTML =
      `<div class="error">${errors.join('<br>')}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save All Expenses'; }
  } else {
    fsn.success(`Success`, `✅ ${saved} expenses saved for ${d.monthLabel}`);
    renderMonthlyExpenses(d.selRoom, d.selMonth, window._monthlyExpFrom || 'investors');
  }
}

// ============ MONTHLY EXPENSES — INLINE CATEGORY ============
function toggleMonthlyInlineCat() {
  const form = document.getElementById('monthlyInlineCatForm');
  if (!form) return;
  const isHidden = form.style.display === 'none';
  form.style.display = isHidden ? 'block' : 'none';
  if (isHidden) {
    document.getElementById('monthlyCatName').focus();
    document.getElementById('monthlyCatErr').innerHTML = '';
  }
}

async function saveMonthlyInlineCat() {
  const btn = document.querySelector('button[onclick="saveMonthlyInlineCat()"]');
  if (btn) { if (btn.disabled) return; btn.disabled = true; btn.textContent = '⏳...'; }

  const name = (document.getElementById('monthlyCatName')?.value || '').trim();
  const amt  = parseFloat(document.getElementById('monthlyCatAmt')?.value) || null;

  if (!name) {
    document.getElementById('monthlyCatErr').innerHTML =
      '<div class="error" style="font-size:12px;">Category name required</div>';
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save & Add to List'; }
    return;
  }

  const newId = 'EXP' + Date.now();

  const { error } = await sb.from('expense_categories').insert({
    category_id: newId,
    category_name: name,
    default_monthly_amount: amt
  });

  if (error) {
    document.getElementById('monthlyCatErr').innerHTML =
      `<div class="error" style="font-size:12px;">${error.message}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save & Add to List'; }
    return;
  }

  fsn.success('Success', `✅ "${name}" category added!`);

  const d = window._monthlyExpData;
  if (d) {
    renderMonthlyExpenses(d.selRoom, d.selMonth);
  }
}

// ============================================================
// MANAGE CATEGORIES — Full CRUD (Add/Edit/Delete)
// ============================================================
async function renderManageCategories() {
  renderShell(`<div class="loading">Loading...</div>`, 'expenses');

  const [{ data: cats }, { data: allExps }] = await Promise.all([
    sb.from('expense_categories').select('*').order('category_name'),
    sb.from('expenses').select('category_id')
  ]);

  const usageMap = {};
  (allExps || []).forEach(e => {
    if (e.category_id) usageMap[e.category_id] = (usageMap[e.category_id] || 0) + 1;
  });

  window._allCats = cats || [];

  renderShell(`
    <div class="card">
      <h1>⚙️ Manage Categories</h1>
      <div class="sub">Add, edit or delete expense categories</div>
      <div class="btn-row">
        <button onclick="toggleAddCatForm()">➕ Add New Category</button>
        <button class="secondary btn-sm" onclick="renderExpenses()">← Back to Expenses</button>
      </div>
    </div>

    <div id="addCatFormCard" style="display:none;">
      <div class="card" style="background:#f0f7ff;border-left:4px solid var(--blue);">
        <div class="section-title">➕ New Category</div>
        <div class="form-grid">
          <div class="form-group">
            <label>Category Name *</label>
            <input id="newCatName" placeholder="e.g. Internet, Gas" />
          </div>
          <div class="form-group">
            <label>Default ₹/month</label>
            <input id="newCatAmt" type="number" placeholder="Optional" />
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-top:8px;">
          <button onclick="saveNewCategory()" style="flex:1;">💾 Save</button>
          <button class="secondary" onclick="toggleAddCatForm()">✕ Cancel</button>
        </div>
        <div id="newCatErr"></div>
      </div>
    </div>

    <div class="card">
      <div class="section-title">
        📂 All Categories
        <span class="badge blue" style="float:right;">${(cats || []).length} total</span>
      </div>
      <div class="table-wrap"><table>
        <thead><tr>
          <th>Category</th>
          <th>Default ₹/month</th>
          <th>Used In</th>
          <th>Actions</th>
        </tr></thead>
        <tbody>
          ${(cats || []).length === 0
            ? '<tr><td colspan="4" class="sub" style="text-align:center;">No categories yet</td></tr>'
            : (cats || []).map(c => {
                const count = usageMap[c.category_id] || 0;
                return `
                  <tr>
                    <td><strong>${c.category_name}</strong>
                      ${c.notes ? `<div class="sub" style="font-size:11px;">${c.notes}</div>` : ''}
                    </td>
                    <td style="color:var(--red);font-weight:600;">
                      ₹${(c.default_monthly_amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span class="badge ${count > 0 ? 'green' : 'yellow'}">
                        ${count} ${count === 1 ? 'expense' : 'expenses'}
                      </span>
                    </td>
                    <td class="table-actions">
                      <button class="btn-sm" onclick="editCategoryInline('${c.category_id}')">✏️</button>
                      <button class="btn-sm danger" onclick="deleteCategory('${c.category_id}', '${(c.category_name || '').replace(/'/g, "\\'")}', ${count})">🗑️</button>
                    </td>
                  </tr>
                `;
              }).join('')}
        </tbody>
      </table></div>
    </div>

    <div class="card" style="background:#fef3c7;border-left:4px solid var(--yellow);">
      <div class="section-title">⚠️ Important</div>
      <div style="font-size:13px;line-height:1.8;">
        <p><strong>Edit:</strong> Category name/amount change kar sakte ho. Existing expenses auto-update honge (same ID).</p>
        <p><strong>Delete:</strong> Agar expenses use kar rahi hain to delete nahi hoga. Pehle expenses delete/reassign karo.</p>
      </div>
    </div>
  `, activeTab);
}

function toggleAddCatForm() {
  const card = document.getElementById('addCatFormCard');
  if (!card) return;
  const isHidden = card.style.display === 'none';
  card.style.display = isHidden ? 'block' : 'none';
  if (isHidden) {
    document.getElementById('newCatName').focus();
    document.getElementById('newCatErr').innerHTML = '';
  }
}

async function saveNewCategory() {
  const btn = document.querySelector('button[onclick="saveNewCategory()"]');
  if (btn) { if (btn.disabled) return; btn.disabled = true; btn.textContent = '⏳...'; }

  const name = document.getElementById('newCatName').value.trim();
  const amt  = parseFloat(document.getElementById('newCatAmt').value) || null;

  if (!name) {
    document.getElementById('newCatErr').innerHTML = '<div class="error">Name required</div>';
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save'; }
    return;
  }

  const { error } = await sb.from('expense_categories').insert({
    category_id: 'EXP' + Date.now(),
    category_name: name,
    default_monthly_amount: amt
  });

  if (error) {
    document.getElementById('newCatErr').innerHTML = `<div class="error">${error.message}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save'; }
    return;
  }

  fsn.success('Success', `✅ "${name}" added!`);
  renderManageCategories();
}

async function editCategoryInline(catId) {
  const cat = (window._allCats || []).find(c => c.category_id === catId);
  if (!cat) { fsn.error('Error', 'Category not found'); return; }

  renderShell(`
    <div class="card">
      <h1>✏️ Edit Category</h1>
      <button class="secondary btn-sm" onclick="renderManageCategories()">← Back</button>
    </div>
    <div class="card">
      <div class="form-group">
        <label>Category Name *</label>
        <input id="editCatName" value="${(cat.category_name || '').replace(/"/g, '&quot;')}" />
      </div>
      <div class="form-group">
        <label>Default ₹/month</label>
        <input id="editCatAmt" type="number" value="${cat.default_monthly_amount || ''}" placeholder="Optional" />
      </div>
      <div class="form-group">
        <label>Notes</label>
        <input id="editCatNotes" value="${(cat.notes || '').replace(/"/g, '&quot;')}" placeholder="Optional" />
      </div>
      <button onclick="updateCategory('${catId}')" style="width:100%;margin-top:10px;">
        💾 Update Category
      </button>
      <div id="editCatErr"></div>
    </div>

    <div class="card" style="background:#f0f7ff;">
      <div class="section-title">💡 Info</div>
      <div style="font-size:13px;line-height:1.8;">
        <p><strong>ID:</strong> <code>${cat.category_id}</code></p>
        <p>Naam badalne se existing expenses me auto-update ho jayega (same ID hai).</p>
      </div>
    </div>
  `, activeTab);
}

async function updateCategory(catId) {
  const btn = document.querySelector(`button[onclick="updateCategory('${catId}')"]`);
  if (btn) { if (btn.disabled) return; btn.disabled = true; btn.textContent = '⏳...'; }

  const name  = document.getElementById('editCatName').value.trim();
  const amt   = parseFloat(document.getElementById('editCatAmt').value) || null;
  const notes = document.getElementById('editCatNotes').value.trim() || null;

  if (!name) {
    document.getElementById('editCatErr').innerHTML = '<div class="error">Name required</div>';
    if (btn) { btn.disabled = false; btn.textContent = '💾 Update Category'; }
    return;
  }

  const { error } = await sb.from('expense_categories').update({
    category_name: name,
    default_monthly_amount: amt,
    notes: notes
  }).eq('category_id', catId);

  if (error) {
    document.getElementById('editCatErr').innerHTML = `<div class="error">${error.message}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Update Category'; }
    return;
  }

  fsn.success('Success', `✅ "${name}" updated!`);
  renderManageCategories();
}

async function deleteCategory(catId, catName, usageCount) {
  if (usageCount > 0) {
    fsn.error('Cannot Delete',
      `❌ "${catName}" is used in ${usageCount} expense(s). Delete/reassign those first.`);
    return;
  }

  if (!confirm(`Delete category "${catName}"?\n\nThis cannot be undone.`)) return;

  const { error } = await sb.from('expense_categories')
    .delete().eq('category_id', catId);

  if (error) {
    fsn.error('Error', '❌ ' + error.message);
    return;
  }

  fsn.success('Success', `✅ "${catName}" deleted`);
  renderManageCategories();
}

// ═══════════════════════════════════════════════════════════
// 💰 EXPENSES — Paid By dropdown handlers
// ═══════════════════════════════════════════════════════════
window.onExpPayModeChange = async function() {
  const mode = document.getElementById('exPayMode')?.value;
  const dropdown = document.getElementById('exPaidBy');
  const label = document.getElementById('exPaidByLabel');
  const custom = document.getElementById('exPaidByCustom');
  
  if (!dropdown) return;
  
  if (label) {
    if (mode === 'Cash') label.innerHTML = '💵 Cash Paid By *';
    else if (mode === 'UPI') label.innerHTML = '📱 UPI Paid From *';
    else if (mode === 'Bank') label.innerHTML = '🏦 Bank Account *';
    else label.innerHTML = '💵 Paid By *';
  }
  
  // Options: Director / Personal + Company
  let html = '<option value="">-- Select --</option>';
  html += '<option value="Director">💼 Director Paid (Owner Funds)</option>';
  html += '<option value="Company">🏢 Company (Company Account)</option>';
  dropdown.innerHTML = html;
  
  if (mode === 'UPI' || mode === 'Bank') {
    if (finalH.includes('Firoz')) dropdown.value = 'Firoz';
  }
  
  dropdown.onchange = function() {
    if (custom) {
      if (this.value === '__custom__') { custom.style.display = 'block'; setTimeout(() => custom.focus(), 50); }
      else { custom.style.display = 'none'; custom.value = ''; }
    }
  };
  
  if (custom) { custom.style.display = 'none'; custom.value = ''; }
};

window.getExpPaidBy = function() {
  const dropdown = document.getElementById('exPaidBy');
  if (!dropdown) return null;
  if (dropdown.value === '__custom__') {
    return document.getElementById('exPaidByCustom')?.value?.trim() || null;
  }
  return dropdown.value || null;
};

// ═══════════════════════════════════════════════════════════
// 📶 WI-FI RECHARGE & INSTALLATION TRACKER (19 HOMESTAYS)
// ═══════════════════════════════════════════════════════════
window.openWifiRechargeModal = async function() {
  const { data: rooms } = await sb.from('rooms').select('room_id, unit_no, nickname').order('unit_no');
  const modalId = 'wifiRechargeModal';
  const existing = document.getElementById(modalId);
  if (existing) existing.remove();

  const today = new Date().toISOString().slice(0, 10);

  const html = `
    <div id="${modalId}" class="modal-backdrop active" style="display:flex;align-items:center;justify-content:center;z-index:99999;position:fixed;inset:0;background:rgba(15,23,42,0.6);backdrop-filter:blur(4px);padding:16px;">
      <div class="card" style="max-width:540px;width:100%;border-radius:18px;box-shadow:0 20px 40px rgba(0,0,0,0.25);position:relative;background:#fff;max-height:92vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid #f1f5f9;padding-bottom:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:26px;">📶</span>
            <div>
              <h2 style="margin:0;font-size:17px;font-weight:800;color:#1e293b;">Wi-Fi Recharge &amp; Installation</h2>
              <div style="font-size:12px;color:#64748b;">Broadband tracking across all 19 homestays</div>
            </div>
          </div>
          <button type="button" onclick="document.getElementById('${modalId}').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;color:#94a3b8;">✕</button>
        </div>

        <form id="wifiRechargeForm" onsubmit="window.saveWifiRecharge(event)">
          <div class="form-group" style="margin-bottom:12px;">
            <label style="font-size:12.5px;font-weight:700;">Property / Flat *</label>
            <select id="wifiRoomId" required style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;font-weight:600;">
              <option value="">Select Property (18 Available)</option>
              ${(rooms || []).map(r => `<option value="${r.room_id}">${escapeHtml(propLabel(r))}</option>`).join('')}
            </select>
          </div>

          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Action Type *</label>
              <select id="wifiActionType" required style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;">
                <option value="Recharge">📶 Monthly Recharge</option>
                <option value="Installation">🛠️ New Line Installation</option>
              </select>
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">ISP Provider *</label>
              <select id="wifiIsp" required style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;">
                <option value="Airtel Fiber">Airtel Xstream Fiber</option>
                <option value="Jio Fiber">JioFiber</option>
                <option value="ACT Fibernet">ACT Fibernet</option>
                <option value="Tata Play">Tata Play Fiber</option>
                <option value="BSNL Fiber">BSNL Bharat Fiber</option>
                <option value="Other">Other Broadband</option>
              </select>
            </div>
          </div>

          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Account / Landline No</label>
              <input id="wifiAccountNo" placeholder="e.g. 0522-349812 / 1029384" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Plan Amount ₹ *</label>
              <input id="wifiAmount" type="number" required placeholder="e.g. 943" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
            </div>
          </div>

          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Recharge / Paid Date *</label>
              <input id="wifiDate" type="date" value="${today}" required style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Next Cycle Due Date</label>
              <input id="wifiNextCycle" type="date" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
            </div>
          </div>

          <div class="form-group" style="margin-bottom:16px;">
            <label style="font-size:12.5px;font-weight:700;">Payment Source *</label>
            <select id="wifiPaySource" style="width:100%;padding:9px;border:1.5px solid #0d6efd;border-radius:10px;font-weight:700;">
              <option value="UHHS-OD">🏦 TUHH-OD (Overdraft Account)</option>
              <option value="COMPANY">🏢 COMPANY (Cash / QR)</option>
            </select>
          </div>

          <div style="display:flex;gap:10px;">
            <button type="button" class="secondary" onclick="document.getElementById('${modalId}').remove()" style="flex:1;">Cancel</button>
            <button type="submit" id="wifiSubmitBtn" style="flex:2;background:#EA3829;color:#fff;font-weight:800;border:none;border-radius:10px;padding:10px;">💾 Save Wi-Fi Record</button>
          </div>
          <div id="wifiModalErr" style="margin-top:8px;"></div>
        </form>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.saveWifiRecharge = async function(e) {
  e.preventDefault();
  const btn = document.getElementById('wifiSubmitBtn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Saving...'; }

  try {
    const roomId = document.getElementById('wifiRoomId').value;
    const actionType = document.getElementById('wifiActionType').value;
    const isp = document.getElementById('wifiIsp').value;
    const accountNo = document.getElementById('wifiAccountNo').value.trim();
    const amount = parseFloat(document.getElementById('wifiAmount').value) || 0;
    const dateVal = document.getElementById('wifiDate').value;
    const nextDue = document.getElementById('wifiNextCycle').value;
    const paySource = document.getElementById('wifiPaySource').value;

    if (!roomId || amount <= 0) {
      document.getElementById('wifiModalErr').innerHTML = '<div class="error">Property &amp; Amount required</div>';
      if (btn) { btn.disabled = false; btn.textContent = '💾 Save Wi-Fi Record'; }
      return;
    }

    // Ensure category exists
    let { data: cat } = await sb.from('expense_categories')
      .select('category_id')
      .ilike('category_name', '%Wi-Fi%')
      .limit(1)
      .maybeSingle();

    if (!cat) {
      const { data: newCat } = await sb.from('expense_categories')
        .insert({ category_name: 'Wi-Fi & Internet' })
        .select()
        .single();
      cat = newCat;
    }

    const m = dateVal.slice(0, 7);
    const [y, mm] = m.split('-');
    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const ml = `${monthNames[parseInt(mm, 10) - 1]}-${y}`;

    const note = `[WiFi ${actionType}: ${isp} • Acct: ${accountNo || '-'} • Next Due: ${nextDue || '-'}]`;

    const { error } = await sb.from('expenses').insert({
      category_id: cat?.category_id || null,
      room_id: roomId,
      amount: amount,
      entry_date: dateVal,
      month: ml,
      paid_by: paySource,
      notes: note
    });

    if (error) throw error;

    document.getElementById('wifiRechargeModal')?.remove();
    fsn.success('Wi-Fi Saved', `✅ Wi-Fi ${actionType} recorded for ₹${amount.toLocaleString('en-IN')}`);
    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
    if (typeof renderExpenses === 'function') renderExpenses();
  } catch (err) {
    console.error('saveWifiRecharge error:', err);
    document.getElementById('wifiModalErr').innerHTML = `<div class="error">${err.message || 'Error saving'}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Wi-Fi Record'; }
  }
};

// ═══════════════════════════════════════════════════════════
// 🛵 EMPLOYEE RAPIDO & TRAVEL TRACKER (NON-DEDUCTIBLE / DEDUCTIBLE)
// ═══════════════════════════════════════════════════════════
window.updateTransportModeBanner = function() {
  const sel = document.getElementById('transportDeductMode');
  const banner = document.getElementById('transportModeBanner');
  if (!sel || !banner) return;
  if (sel.value === 'salary_deductible') {
    banner.style.background = '#FEF2F2';
    banner.style.borderColor = '#FECACA';
    banner.style.color = '#991B1B';
    banner.innerHTML = '⚠️ <strong>SALARY DEDUCTIBLE:</strong> Ye travel/Rapido amount employee ke salary advance ledger me save hoga aur next monthly salary se <strong>automatically deduct</strong> hoga.';
  } else {
    banner.style.background = '#FFFBEB';
    banner.style.borderColor = '#FDE68A';
    banner.style.color = '#3A071E';
    banner.innerHTML = '🛡️ <strong>COMPANY / TUHH-OD OPERATIONAL:</strong> Ye expense Company ya TUHH-OD se pay hota hai (Staff Spend &amp; OD/Company Statement me record hoga). Employee ki monthly salary se <strong>₹0 katenge</strong>.';
  }
};

window.openEmployeeTransportModal = async function() {
  const { data: emps } = await sb.from('employees').select('emp_id, name, phone').eq('status', 'Active').order('name');
  const modalId = 'empTransportModal';
  const existing = document.getElementById(modalId);
  if (existing) existing.remove();

  const today = new Date().toISOString().slice(0, 10);

  const html = `
    <div id="${modalId}" class="modal-backdrop active" style="display:flex;align-items:center;justify-content:center;z-index:99999;position:fixed;inset:0;background:rgba(15,23,42,0.6);backdrop-filter:blur(4px);padding:16px;">
      <div class="card" style="max-width:540px;width:100%;border-radius:18px;box-shadow:0 20px 40px rgba(0,0,0,0.25);position:relative;background:#fff;max-height:92vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid #f1f5f9;padding-bottom:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:26px;">🛵</span>
            <div>
              <h2 style="margin:0;font-size:17px;font-weight:800;color:#1e293b;">Staff Rapido &amp; Travel Tracker</h2>
              <div style="font-size:12px;color:#64748b;">Record rides &amp; petrol allowance (Synced to TUHH-OD / Company / Salary)</div>
            </div>
          </div>
          <button type="button" onclick="document.getElementById('${modalId}').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;color:#94a3b8;">✕</button>
        </div>

        <div id="transportModeBanner" style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:10px 14px;margin-bottom:14px;font-size:12px;color:#3A071E;line-height:1.4;">
          🛡️ <strong>COMPANY / TUHH-OD OPERATIONAL:</strong> Ye expense Company ya TUHH-OD se pay hota hai (Staff Spend &amp; OD/Company Statement me record hoga). Employee ki monthly salary se <strong>₹0 katenge</strong>.
        </div>

        <form id="empTransportForm" onsubmit="window.saveEmpTransport(event)">
          <div class="form-group" style="margin-bottom:12px;">
            <label style="font-size:12.5px;font-weight:700;">Employee *</label>
            <select id="transportEmpId" required style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;font-weight:600;">
              <option value="">Select Employee</option>
              ${(emps || []).map(e => `<option value="${e.emp_id}" data-name="${escapeHtml(e.name)}">${escapeHtml(e.name)} (${escapeHtml(e.phone || '-')})</option>`).join('')}
            </select>
          </div>

          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Travel Mode *</label>
              <select id="transportMode" required style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;">
                <option value="Rapido Bike">🛵 Rapido Bike</option>
                <option value="Rapido Auto">🛺 Rapido Auto</option>
                <option value="Cab / Uber">🚕 Cab / Uber / Ola</option>
                <option value="Petrol Allowance">⛽ Staff Petrol Allowance</option>
              </select>
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Number of Rides / Trips</label>
              <input id="transportRideCount" type="number" value="1" min="1" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
            </div>
          </div>

          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Total Amount ₹ *</label>
              <input id="transportAmount" type="number" required min="1" placeholder="e.g. 55" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Trip Date *</label>
              <input id="transportDate" type="date" value="${today}" required style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
            </div>
          </div>

          <div class="form-group" style="margin-bottom:12px;">
            <label style="font-size:12.5px;font-weight:700;">Trip Purpose / Task Details</label>
            <input id="transportPurpose" placeholder="e.g. Guest linen handover, key drop, property visit (Optional)" style="width:100%;padding:9px;border:1.5px solid #e2e8f0;border-radius:10px;" />
          </div>

          <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Paid Via *</label>
              <select id="transportPaySource" style="width:100%;padding:9px;border:1.5px solid #0d6efd;border-radius:10px;font-weight:700;">
                <option value="UHHS-OD">🏦 TUHH-OD (Overdraft / App)</option>
                <option value="COMPANY">🏢 COMPANY (Cash / Rent)</option>
              </select>
            </div>
            <div class="form-group">
              <label style="font-size:12.5px;font-weight:700;">Salary Deductible? *</label>
              <select id="transportDeductMode" onchange="window.updateTransportModeBanner()" style="width:100%;padding:9px;border:1.5px solid #CBD5E1;border-radius:10px;font-weight:700;">
                <option value="non_deductible">🛡️ No (Company / TUHH-OD Paid)</option>
                <option value="salary_deductible">⚠️ Yes (Deduct from Salary)</option>
              </select>
            </div>
          </div>

          <div style="display:flex;gap:10px;">
            <button type="button" class="secondary" onclick="document.getElementById('${modalId}').remove()" style="flex:1;">Cancel</button>
            <button type="submit" id="transportSubmitBtn" style="flex:2;background:#D97706;color:#fff;font-weight:800;border:none;border-radius:10px;padding:10px;">💾 Save Travel Record</button>
          </div>
          <div id="transportModalErr" style="margin-top:8px;"></div>
        </form>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.saveEmpTransport = async function(e) {
  e.preventDefault();
  const btn = document.getElementById('transportSubmitBtn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Saving...'; }

  try {
    const empSelect = document.getElementById('transportEmpId');
    const empId = empSelect.value;
    const empName = empSelect.options[empSelect.selectedIndex]?.getAttribute('data-name') || empId;
    const travelMode = document.getElementById('transportMode').value;
    const rides = parseInt(document.getElementById('transportRideCount').value, 10) || 1;
    const amount = parseFloat(document.getElementById('transportAmount').value) || 0;
    const dateVal = document.getElementById('transportDate').value;
    const purpose = document.getElementById('transportPurpose').value.trim();
    const paySource = document.getElementById('transportPaySource').value;
    const deductMode = document.getElementById('transportDeductMode')?.value || 'non_deductible';

    if (!empId || amount <= 0) {
      document.getElementById('transportModalErr').innerHTML = '<div class="error">Employee &amp; Amount required</div>';
      if (btn) { btn.disabled = false; btn.textContent = '💾 Save Travel Record'; }
      return;
    }

    if (deductMode === 'salary_deductible') {
      const reasonText = `[RAPIDO-DEDUCTIBLE] ${travelMode}${rides > 1 ? ` (${rides} rides)` : ''}${purpose ? ` — ${purpose}` : ''}`;
      const { error } = await sb.from('advance_tracker').insert({
        emp_id: empId,
        date_given: dateVal,
        advance_amount: amount,
        repaid_amount: 0,
        reason: reasonText,
        payment_mode: paySource === 'UHHS-OD' ? 'UPI / Online' : 'Cash',
        paid_by: paySource,
        is_deducted: false
      });
      if (error) throw error;
    } else {
      const currentUser = (typeof SESSION !== 'undefined' && SESSION?.displayName) ? SESSION.displayName : empName;
      const shortMode = travelMode.toLowerCase().includes('rapido') ? 'Rapido' : travelMode;
      const descText = `${shortMode} ${empName}${rides > 1 ? ` (${rides} rides)` : ''}${purpose ? ` — ${purpose}` : ''}`;
      const noteText = `[Staff Travel: ${empName} • empId:${empId} • ${rides} ${travelMode} Rides • Purpose: ${purpose || 'Operational Travel'} • ${paySource === 'UHHS-OD' ? 'TUHH-OD' : 'Company'} Paid - Non-Deductible]`;

      const { error } = await sb.from('reimbursements').insert({
        payment_source: paySource,
        expense_date: dateVal,
        category: '🚚 Delivery/Transport',
        description: descText,
        amount: amount,
        paid_by: currentUser,
        claim_from: paySource === 'UHHS-OD' ? 'TUHH-OD' : 'Owner',
        notes: noteText,
        status: 'Pending',
        created_by: (typeof SESSION !== 'undefined' && SESSION?.empId) ? SESSION.empId : null
      });
      if (error) throw error;
    }

    document.getElementById('empTransportModal')?.remove();
    const labelSuffix = deductMode === 'salary_deductible'
      ? 'Salary Deductible'
      : `${paySource === 'UHHS-OD' ? 'TUHH-OD' : 'Company'} Paid · Non-Deductible`;
    if (window.fsn?.success) fsn.success('Travel Logged', `✅ ${travelMode} (₹${amount.toLocaleString('en-IN')}) saved for ${empName} (${labelSuffix})`);
    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
    if (typeof renderExpenses === 'function') renderExpenses();
  } catch (err) {
    console.error('saveEmpTransport error:', err);
    document.getElementById('transportModalErr').innerHTML = `<div class="error">${err.message || 'Error saving'}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Travel Record'; }
  }
};

window.openSwitchRapidoDeductibleModal = function(uniqId) {
  const item = (window._masterExpensesList || []).find(x => x.uniqId === uniqId);
  if (!item) return;

  const modalId = 'switchDeductModal';
  document.getElementById(modalId)?.remove();

  const emps = window._allEmployeesList || [];
  const targetDefault = item.isSalaryDeductible ? 'non_deductible' : 'salary_deductible';
  const matchedEmpId = item.empId || (emps.find(e => (e.name || '').toLowerCase().trim() === String(item.staffName || '').toLowerCase().trim())?.emp_id || '');

  const html = `
    <div id="${modalId}" class="modal-backdrop active" style="display:flex;align-items:center;justify-content:center;z-index:99999;position:fixed;inset:0;background:rgba(15,23,42,0.6);backdrop-filter:blur(4px);padding:16px;">
      <div class="card" style="max-width:460px;width:100%;border-radius:16px;box-shadow:0 20px 40px rgba(0,0,0,0.25);background:#fff;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;border-bottom:1px solid #f1f5f9;padding-bottom:8px;">
          <h3 style="margin:0;font-size:16px;font-weight:800;color:#0F172A;">⇄ Switch Salary Deduction Mode</h3>
          <button type="button" onclick="document.getElementById('${modalId}').remove()" style="background:none;border:none;font-size:18px;cursor:pointer;color:#94a3b8;">✕</button>
        </div>
        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:12.5px;">
          <div><strong>Entry:</strong> ${escapeHtml(item.title)}</div>
          <div style="color:#475569;margin-top:3px;"><strong>Amount:</strong> ₹${Number(item.amount || 0).toLocaleString('en-IN')} · <strong>Source:</strong> ${item.paidBy === 'UHHS-OD' ? '🏦 TUHH-OD' : '🏢 Company'} · <strong>Date:</strong> ${item.date}</div>
        </div>
        <div class="form-group" style="margin-bottom:10px;">
          <label style="font-size:12px;font-weight:700;">Set Salary Deductible Status *</label>
          <select id="switchDeductModeSelect" style="width:100%;padding:9px;border:1.5px solid #CBD5E1;border-radius:10px;font-weight:700;">
            <option value="non_deductible" ${targetDefault === 'non_deductible' ? 'selected' : ''}>🛡️ No (${item.paidBy === 'UHHS-OD' ? 'TUHH-OD' : 'Company'} Paid · Non-Deductible)</option>
            <option value="salary_deductible" ${targetDefault === 'salary_deductible' ? 'selected' : ''}>⚠️ Yes (Deduct from Employee Salary)</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:14px;">
          <label style="font-size:12px;font-weight:700;">Employee *</label>
          <select id="switchDeductEmpId" style="width:100%;padding:9px;border:1.5px solid #CBD5E1;border-radius:10px;font-weight:600;">
            <option value="">Select Employee</option>
            ${emps.map(e => `<option value="${e.emp_id}" data-name="${escapeHtml(e.name)}" ${matchedEmpId === e.emp_id ? 'selected' : ''}>${escapeHtml(e.name)}</option>`).join('')}
          </select>
        </div>
        <div id="switchDeductErr" style="margin-bottom:8px;"></div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="secondary" onclick="document.getElementById('${modalId}').remove()" style="flex:1;">Cancel</button>
          <button type="button" id="switchDeductSaveBtn" onclick="window.applySwitchRapidoDeductible('${uniqId}')" style="flex:2;background:#3A071E;color:#fff;font-weight:800;border:none;border-radius:10px;padding:10px;">💾 Save Change</button>
        </div>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', html);
};

window.applySwitchRapidoDeductible = async function(uniqId) {
  const item = (window._masterExpensesList || []).find(x => x.uniqId === uniqId);
  if (!item) return;

  const btn = document.getElementById('switchDeductSaveBtn');
  const mode = document.getElementById('switchDeductModeSelect')?.value;
  const empSel = document.getElementById('switchDeductEmpId');
  const empId = empSel?.value;
  const empName = empSel?.options[empSel.selectedIndex]?.getAttribute('data-name') || item.staffName || 'Staff';
  const errEl = document.getElementById('switchDeductErr');

  if (!empId) {
    if (errEl) errEl.innerHTML = '<div class="error">Please select an Employee</div>';
    return;
  }

  const wantsDeductible = mode === 'salary_deductible';
  if (wantsDeductible === Boolean(item.isSalaryDeductible)) {
    document.getElementById('switchDeductModal')?.remove();
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = '⏳ Updating...'; }

  try {
    const cleanTitle = String(item.title || 'Rapido / Travel').replace(/^[^:]+:\s*/, '').replace(/^\[(?:RAPIDO|RAPIDO-DEDUCTIBLE|PETROL|ITEMS|NON-DEDUCTIBLE)[^\]]*\]\s*/i, '').trim() || 'Rapido Travel';
    const src = item.paidBy === 'UHHS-OD' ? 'UHHS-OD' : 'COMPANY';

    if (uniqId.startsWith('adv_')) {
      if (wantsDeductible) {
        const nextReason = `[RAPIDO-DEDUCTIBLE] ${cleanTitle}`;
        const { error } = await sb.from('advance_tracker').update({ emp_id: empId, reason: nextReason }).eq('id', item.id);
        if (error) throw error;
      } else {
        const currentUser = (typeof SESSION !== 'undefined' && SESSION?.displayName) ? SESSION.displayName : empName;
        const { error: insErr } = await sb.from('reimbursements').insert({
          payment_source: src,
          expense_date: item.date,
          category: '🚚 Delivery/Transport',
          description: cleanTitle,
          amount: item.amount,
          paid_by: currentUser,
          claim_from: src === 'UHHS-OD' ? 'TUHH-OD' : 'Owner',
          notes: `[Staff Travel: ${empName} • empId:${empId} • ${src === 'UHHS-OD' ? 'TUHH-OD' : 'Company'} Paid - Non-Deductible]`,
          status: 'Pending',
          created_by: (typeof SESSION !== 'undefined' && SESSION?.empId) ? SESSION.empId : null
        });
        if (insErr) throw insErr;
        const { error: delErr } = await sb.from('advance_tracker').delete().eq('id', item.id);
        if (delErr) throw delErr;
      }
    } else {
      if (wantsDeductible) {
        const { error: insErr } = await sb.from('advance_tracker').insert({
          emp_id: empId,
          date_given: item.date,
          advance_amount: item.amount,
          repaid_amount: 0,
          reason: `[RAPIDO-DEDUCTIBLE] ${cleanTitle}`,
          payment_mode: src === 'UHHS-OD' ? 'UPI / Online' : 'Cash',
          paid_by: src,
          is_deducted: false
        });
        if (insErr) throw insErr;
        const tbl = uniqId.startsWith('exp_') ? 'expenses' : 'reimbursements';
        const { error: delErr } = await sb.from(tbl).delete().eq('id', item.id);
        if (delErr) throw delErr;
      }
    }

    document.getElementById('switchDeductModal')?.remove();
    if (window.fsn?.success) fsn.success('Updated', wantsDeductible ? `✅ Marked as Salary Deductible for ${empName}` : `✅ Marked as Non-Deductible (${src === 'UHHS-OD' ? 'TUHH-OD' : 'Company'} Paid)`);
    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
    if (typeof renderExpenses === 'function') renderExpenses();
  } catch (err) {
    console.error('applySwitchRapidoDeductible error:', err);
    if (errEl) errEl.innerHTML = `<div class="error">${err.message || 'Update failed'}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Change'; }
  }
};

console.log('✅ Expenses Wi-Fi & Transport modules loaded');

// ═══════════════════════════════════════════════════════════
// ✏️ UNIFIED EXPENSE MODIFY / EDIT MODAL (All 5 Channels)
// ═══════════════════════════════════════════════════════════
window.openEditUnifiedExpense = async function(uniqId) {
  const item = (window._masterExpensesList || []).find(x => x.uniqId === uniqId) ||
               (window._allExpensesIncludingInvestor || []).find(x => x.uniqId === uniqId);
  if (!item) {
    window.fsn?.error?.('Not Found', 'Expense entry not found. Please refresh.');
    return;
  }

  document.getElementById('editUnifiedExpOverlay')?.remove();
  const rooms = window._expRooms || [];
  const cats = window._expCats || [];
  const emps = window._allEmployeesList || [];
  const raw = item.raw || {};
  const isReimb = uniqId.startsWith('reimb_');
  const isExp = uniqId.startsWith('exp_');
  const isMaint = uniqId.startsWith('maint_');
  const isLaundry = uniqId.startsWith('laundry_');
  const isAdv = uniqId.startsWith('adv_');

  const reimbCats = (Array.isArray(window.TUHH_REIMB_CATEGORIES) && window.TUHH_REIMB_CATEGORIES.length)
    ? window.TUHH_REIMB_CATEGORIES
    : [
        '🧹 Cleaning / General Supplies',
        '🔧 Maintenance',
        '⚡ Electricity',
        '📶 Internet & Wi-Fi Recharge',
        '⛽ Petrol / Travel',
        '👷 Staff / Salary',
        '🧺 Laundry',
        '🛒 Grocery / Kitchen',
        '🏠 Rent / Fixed Operations',
        '📦 Other'
      ];
  const curCat = isReimb ? (raw.category || item.category || '') : (isExp ? (raw.category_id || '') : (isMaint ? (raw.issue_type || 'Maintenance') : item.category));
  const curSource = isAdv
    ? (String(raw.paid_by || 'COMPANY').toUpperCase().includes('OD') ? 'UHHS-OD' : 'COMPANY')
    : (String(raw.payment_source || raw.paid_by || 'COMPANY').toUpperCase().includes('OD') ? 'UHHS-OD' : (String(raw.payment_source || '').toUpperCase() === 'FIROZ' ? 'FIROZ' : 'COMPANY'));

  const modal = document.createElement('div');
  modal.id = 'editUnifiedExpOverlay';
  modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.62);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;';

  modal.innerHTML = `
    <div class="card" style="max-width:560px;width:100%;max-height:92vh;overflow-y:auto;border-radius:18px;padding:22px;background:#fff;box-shadow:0 24px 60px rgba(0,0,0,0.32);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid #E2E8F0;">
        <div>
          <div style="font-size:11px;font-weight:800;color:#1D4ED8;text-transform:uppercase;letter-spacing:0.08em;">Modify Expense Entry</div>
          <h2 style="margin:2px 0 0;font-size:18px;font-weight:900;color:#0F172A;">✏️ Edit Expense / Channel</h2>
        </div>
        <button type="button" onclick="document.getElementById('editUnifiedExpOverlay')?.remove()" style="border:none !important;background:#F1F5F9 !important;color:#334155 !important;padding:0 !important;width:32px;height:32px;min-height:32px !important;border-radius:50%;font-size:17px;font-weight:800;cursor:pointer;box-shadow:none !important;">×</button>
      </div>

      <form id="editUnifiedExpForm">
        <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
          <div class="form-group">
            <label style="font-size:12px;font-weight:800;">Date *</label>
            <input id="ueDate" type="date" required value="${escapeHtml(item.date || new Date().toISOString().slice(0, 10))}" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:9px;font-weight:700;">
          </div>
          <div class="form-group">
            <label style="font-size:12px;font-weight:800;">Amount (₹) *</label>
            <input id="ueAmount" type="number" step="1" min="1" required value="${Number(item.amount || 0)}" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:9px;font-weight:800;font-size:15px;color:#DC2626;">
          </div>
        </div>

        ${isReimb ? `
          <div class="form-group" style="margin-bottom:12px;">
            <label style="font-size:12px;font-weight:800;color:#3A071E;">Channel / Category *</label>
            <select id="ueReimbCat" required style="width:100%;padding:9px 10px;border:1.5px solid #3A071E;border-radius:9px;font-weight:800;background:#FAF5EF;">
              ${!reimbCats.includes(curCat) && curCat ? `<option value="${escapeHtml(curCat)}" selected>${escapeHtml(curCat)}</option>` : ''}
              ${reimbCats.map(c => `<option value="${escapeHtml(c)}" ${c === curCat ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
            </select>
          </div>
        ` : isExp ? `
          <div class="form-group" style="margin-bottom:12px;">
            <label style="font-size:12px;font-weight:800;color:#3A071E;">Channel / Category *</label>
            <select id="ueExpCatId" required style="width:100%;padding:9px 10px;border:1.5px solid #3A071E;border-radius:9px;font-weight:800;background:#FAF5EF;">
              ${cats.map(c => `<option value="${escapeHtml(c.category_id)}" ${c.category_id === curCat ? 'selected' : ''}>${escapeHtml(c.category_name)}</option>`).join('')}
            </select>
          </div>
        ` : isMaint ? `
          <div class="form-group" style="margin-bottom:12px;">
            <label style="font-size:12px;font-weight:800;">Issue / Repair Type *</label>
            <input id="ueMaintType" value="${escapeHtml(raw.issue_type || 'Maintenance')}" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:9px;font-weight:700;">
          </div>
        ` : ''}

        <div class="form-group" style="margin-bottom:12px;">
          <label style="font-size:12px;font-weight:800;">Description / Purpose *</label>
          <textarea id="ueDesc" rows="2" required style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:9px;font-weight:600;">${escapeHtml(isReimb ? (raw.description || item.title) : (isExp ? (raw.notes || item.title) : (isMaint ? (raw.description || '') : (isAdv ? (raw.reason || '') : (raw.notes || '')))))}</textarea>
        </div>

        <div class="form-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
          ${!isAdv ? `
            <div class="form-group">
              <label style="font-size:12px;font-weight:800;">Property / Flat</label>
              <select id="ueProperty" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:9px;font-weight:700;">
                <option value="">General Operations</option>
                ${rooms.map(r => {
                  const pLbl = propLabel(r);
                  const selected = isReimb
                    ? (raw.from_property === pLbl || raw.from_property === r.room_id || raw.room_id === r.room_id)
                    : (raw.room_id === r.room_id);
                  return `<option value="${escapeHtml(isReimb ? pLbl : r.room_id)}" ${selected ? 'selected' : ''}>${escapeHtml(pLbl)}</option>`;
                }).join('')}
              </select>
            </div>
          ` : `
            <div class="form-group">
              <label style="font-size:12px;font-weight:800;">Employee *</label>
              <select id="ueEmpId" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:9px;font-weight:700;">
                ${emps.map(e => `<option value="${escapeHtml(e.emp_id)}" ${e.emp_id === raw.emp_id ? 'selected' : ''}>${escapeHtml(e.name)}</option>`).join('')}
              </select>
            </div>
          `}
          <div class="form-group">
            <label style="font-size:12px;font-weight:800;">Account (Source) *</label>
            <select id="ueSource" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:9px;font-weight:700;">
              <option value="COMPANY" ${curSource === 'COMPANY' ? 'selected' : ''}>🏢 COMPANY (Firoz / Cash)</option>
              <option value="UHHS-OD" ${curSource === 'UHHS-OD' ? 'selected' : ''}>🏦 TUHH-OD</option>
              ${isReimb ? `<option value="FIROZ" ${curSource === 'FIROZ' ? 'selected' : ''}>👤 FIROZ (Personal)</option>` : ''}
            </select>
          </div>
        </div>

        ${(isReimb || isMaint) ? `
          <div class="form-group" style="margin-bottom:14px;">
            <label style="font-size:12px;font-weight:800;">Notes (Optional)</label>
            <input id="ueNotes" value="${escapeHtml(raw.notes || '')}" placeholder="Additional remarks" style="width:100%;padding:8px 10px;border:1.5px solid #CBD5E1;border-radius:9px;">
          </div>
        ` : ''}

        <div id="ueModalErr" style="margin-bottom:8px;"></div>
        <div style="display:flex;gap:10px;">
          <button type="button" class="secondary" onclick="document.getElementById('editUnifiedExpOverlay')?.remove()" style="flex:1;">Cancel</button>
          <button type="submit" id="ueSaveBtn" style="flex:2;background:#1D4ED8;color:#fff;font-weight:800;border:none;border-radius:10px;padding:10px;">💾 Save Modifications</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);

  document.getElementById('editUnifiedExpForm')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const saveBtn = document.getElementById('ueSaveBtn');
    const errEl = document.getElementById('ueModalErr');
    const newDate = document.getElementById('ueDate').value;
    const newAmt = parseFloat(document.getElementById('ueAmount').value) || 0;
    const newDesc = document.getElementById('ueDesc').value.trim();
    const newSource = document.getElementById('ueSource').value;
    const newProp = document.getElementById('ueProperty')?.value || null;
    const newNotes = document.getElementById('ueNotes')?.value?.trim() ?? null;

    if (!newDate || newAmt <= 0 || !newDesc) {
      if (errEl) errEl.innerHTML = '<div class="error">Date, Description and positive Amount are required.</div>';
      return;
    }
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '⏳ Saving...'; }

    try {
      let upRes = null;
      if (isReimb) {
        const nextCat = document.getElementById('ueReimbCat').value;
        upRes = await sb.from('reimbursements').update({
          expense_date: newDate,
          category: nextCat,
          description: newDesc,
          amount: newAmt,
          payment_source: newSource,
          from_property: newProp || null,
          notes: newNotes
        }).eq('id', item.id);
      } else if (isExp) {
        const nextCid = document.getElementById('ueExpCatId').value;
        const mNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        const nextMo = `${mNames[parseInt(newDate.slice(5, 7), 10) - 1]}-${newDate.slice(0, 4)}`;
        upRes = await sb.from('expenses').update({
          category_id: nextCid,
          room_id: newProp || null,
          month: nextMo,
          entry_date: newDate,
          amount: newAmt,
          paid_by: newSource === 'UHHS-OD' ? 'UHHS-OD' : 'COMPANY',
          notes: newDesc
        }).eq('id', item.id);
      } else if (isMaint) {
        const nextType = document.getElementById('ueMaintType')?.value.trim() || 'Maintenance';
        upRes = await sb.from('maintenance_log').update({
          reported_date: newDate,
          issue_type: nextType,
          description: newDesc,
          cost: newAmt,
          room_id: newProp || null,
          payment_source: newSource,
          notes: newNotes
        }).eq('id', item.id);
      } else if (isLaundry) {
        upRes = await sb.from('laundry_payments').update({
          payment_date: newDate,
          amount: newAmt,
          payment_source: newSource,
          notes: newDesc
        }).eq('id', item.id);
      } else if (isAdv) {
        const nextEmpId = document.getElementById('ueEmpId').value;
        upRes = await sb.from('advance_tracker').update({
          emp_id: nextEmpId,
          date_given: newDate,
          advance_amount: newAmt,
          paid_by: newSource,
          reason: newDesc
        }).eq('id', item.id);
      }

      if (upRes && upRes.error) throw upRes.error;
      document.getElementById('editUnifiedExpOverlay')?.remove();
      window.fsn?.success?.('Expense Updated!', '✅ Entry channel, description & details updated.');
      if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
      renderExpenses();
    } catch (e) {
      if (errEl) errEl.innerHTML = `<div class="error">❌ ${escapeHtml(e.message || 'Save failed')}</div>`;
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 Save Modifications'; }
    }
  });
};
