/**
 * UHHS-OD & Payment Source Global Manager (v2 FIXED)
 * THE UNIQUE HAVEN HOMES PRIVATE LIMITED
 */

const UHHS_PAYMENT_SOURCES = {
    OD: 'UHHS-OD',
    FIROZ: 'FIROZ',
    COMPANY: 'COMPANY'
};

/**
 * Format laundry payment ledger description including vendor, original bill/record date, and notes.
 */
function formatLaundryLedgerDesc(l) {
    const rec = l?.laundry_records || {};
    const vName = rec.vendor_name || '';
    const rawBillDate = rec.record_date || '';
    let billDateLabel = '';
    if (rawBillDate) {
        const dt = new Date(rawBillDate + 'T00:00:00');
        billDateLabel = isNaN(dt.getTime())
            ? rawBillDate
            : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    const unitHint = (rec.room_id && rec.room_id !== 'All' && rec.room_id !== 'all') ? rec.room_id : '';
    const noteStr = String(l?.notes || rec.notes || '').trim();
    const meta = [billDateLabel ? `Bill Date: ${billDateLabel}` : '', unitHint].filter(Boolean).join(' · ');
    const base = vName ? `Laundry (${vName})` : 'Laundry';
    const withMeta = meta ? `${base} [${meta}]` : base;
    return noteStr ? `${withMeta}: ${noteStr}` : withMeta;
}

// =========================================================================
// 🏦 MULTI-CYCLE OD ACCOUNTS: 1-DEC-2026 NEW ACCOUNT & OPENING BALANCE ENGINE
// =========================================================================
const DEFAULT_DEC_OD_OPENING_BALANCE = 11217;
const DEFAULT_DEC_COMPANY_OPENING_BALANCE = 0;
const OD_DEC_LOCAL_KEY = 'tuhh_od_dec_config_v2';

window._tuhhOdCycle = window._tuhhOdCycle || (new Date() >= new Date('2026-12-01') ? 'dec2026' : 'sep2026');
(function initLocalDecOpeningDefaults() {
    let saved = null;
    try {
        const raw = localStorage.getItem(OD_DEC_LOCAL_KEY);
        if (raw) saved = JSON.parse(raw);
    } catch (e) {}
    window._tuhhDecOpeningBalance = (saved && typeof saved.openingBalance === 'number')
        ? saved.openingBalance
        : DEFAULT_DEC_OD_OPENING_BALANCE;
    window._tuhhCompanyDecOpeningBalance = (saved && typeof saved.companyOpeningBalance === 'number')
        ? saved.companyOpeningBalance
        : DEFAULT_DEC_COMPANY_OPENING_BALANCE;
    window._tuhhDecOpeningNote = (saved && saved.openingNote)
        ? saved.openingNote
        : 'Opening balance as of 1 Dec 2026';
})();

async function loadOdDecConfig(client) {
    try {
        const sbClient = client || window.sb;
        if (!sbClient) return;
        const { data, error } = await sbClient
            .from('app_settings')
            .select('value')
            .eq('key', 'tuhh_od_dec_config')
            .maybeSingle();
        if (!error && data?.value) {
            const parsed = typeof data.value === 'string' ? JSON.parse(data.value) : data.value;
            if (parsed && typeof parsed.openingBalance === 'number') {
                window._tuhhDecOpeningBalance = parsed.openingBalance;
                window._tuhhCompanyDecOpeningBalance = (typeof parsed.companyOpeningBalance === 'number')
                    ? parsed.companyOpeningBalance
                    : DEFAULT_DEC_COMPANY_OPENING_BALANCE;
                window._tuhhDecOpeningNote = parsed.openingNote || 'Opening balance as of 1 Dec 2026';
                try {
                    localStorage.setItem(OD_DEC_LOCAL_KEY, JSON.stringify({
                        openingDate: '2026-12-01',
                        openingBalance: window._tuhhDecOpeningBalance,
                        companyOpeningBalance: window._tuhhCompanyDecOpeningBalance,
                        openingNote: window._tuhhDecOpeningNote
                    }));
                } catch (e) {}
            }
        } else if (!error && !data) {
            // Seed default Cycle 2 (1-Dec-2026) Opening Balances: TUHH-OD ₹11,217 & Company ₹0
            window._tuhhDecOpeningBalance = DEFAULT_DEC_OD_OPENING_BALANCE;
            window._tuhhCompanyDecOpeningBalance = DEFAULT_DEC_COMPANY_OPENING_BALANCE;
            window._tuhhDecOpeningNote = 'Opening balance as of 1 Dec 2026';
            const seedPayload = {
                openingDate: '2026-12-01',
                openingBalance: DEFAULT_DEC_OD_OPENING_BALANCE,
                companyOpeningBalance: DEFAULT_DEC_COMPANY_OPENING_BALANCE,
                openingNote: window._tuhhDecOpeningNote,
                updated_at: new Date().toISOString()
            };
            try { localStorage.setItem(OD_DEC_LOCAL_KEY, JSON.stringify(seedPayload)); } catch (e) {}
            sbClient.from('app_settings').upsert({
                key: 'tuhh_od_dec_config',
                value: JSON.stringify(seedPayload)
            }, { onConflict: 'key' }).then().catch(() => {});
        }
        window._tuhhOdDecConfigLoaded = true;
    } catch (e) {
        console.warn('loadOdDecConfig error:', e);
    }
}

window.openOdDecOpeningBalanceModal = function() {
    const old = document.getElementById('odDecOpeningModalOverlay');
    if (old) old.remove();

    const curBal = Number(window._tuhhDecOpeningBalance ?? DEFAULT_DEC_OD_OPENING_BALANCE);
    const curCompBal = Number(window._tuhhCompanyDecOpeningBalance ?? DEFAULT_DEC_COMPANY_OPENING_BALANCE);
    const curNote = window._tuhhDecOpeningNote || 'Opening balance as of 1 Dec 2026';

    const modal = document.createElement('div');
    modal.id = 'odDecOpeningModalOverlay';
    modal.className = 'modal-overlay';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.75);display:flex;align-items:center;justify-content:center;z-index:9999999;padding:14px;box-sizing:border-box;backdrop-filter:blur(4px);';
    modal.onclick = e => { if (e.target === modal) modal.remove(); };

    modal.innerHTML = `
        <div class="modal-box" style="background:#fff;border-radius:16px;padding:24px;max-width:500px;width:100%;box-shadow:0 20px 40px rgba(0,0,0,0.3);box-sizing:border-box;border:1px solid #e2e8f0;" onclick="event.stopPropagation()">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid #e2e8f0;padding-bottom:12px;">
                <h3 style="margin:0;font-size:18px;color:#0F172A;font-weight:800;display:flex;align-items:center;gap:8px;">
                    <span>🏦</span> 1-Dec-2026 Opening Balances
                </h3>
                <button type="button" onclick="this.closest('.modal-overlay').remove()" style="background:#f1f5f9;border:none;border-radius:50%;width:32px;height:32px;font-size:18px;cursor:pointer;color:#64748b;display:flex;align-items:center;justify-content:center;font-weight:700;">✕</button>
            </div>

            <div style="background:#FFFBEB;border:1px solid #FDE68A;padding:12px;border-radius:10px;font-size:12.5px;color:#3A071E;margin-bottom:16px;line-height:1.45;">
                <strong>Cycle 2 Accounts:</strong> Effective from <strong>1 December 2026</strong>. Standard settings: TUHH-OD <strong>₹11,217</strong> and Company <strong>₹0</strong>.
            </div>

            <div style="margin-bottom:14px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#334155;">Effective Start Date</label>
                <input type="date" value="2026-12-01" readonly style="width:100%;padding:10px 12px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:14px;box-sizing:border-box;background:#F8FAFC;color:#64748B;font-weight:700;" />
            </div>

            <div style="margin-bottom:14px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#3A071E;">🏦 TUHH-OD Opening Balance (₹) *</label>
                <input id="odDecBalInput" type="number" step="any" value="${curBal}" placeholder="11217" style="width:100%;padding:10px 12px;border:1.5px solid #3A071E;border-radius:8px;font-size:16px;box-sizing:border-box;font-weight:800;" />
            </div>

            <div style="margin-bottom:14px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
                    <label style="font-weight:700;font-size:13px;color:#EA580C;margin:0;">🏢 Company Opening Balance (₹) *</label>
                    <button type="button" onclick="const inp=document.getElementById('companyDecBalInput');if(inp)inp.value='0';" style="padding:2px 8px;border-radius:6px;border:1px solid #FDBA74;background:#FFF7ED;color:#C2410C;font-size:11px;font-weight:800;cursor:pointer;">Reset to ₹0</button>
                </div>
                <input id="companyDecBalInput" type="number" step="any" value="${curCompBal}" placeholder="0" style="width:100%;padding:10px 12px;border:1.5px solid #EA580C;border-radius:8px;font-size:16px;box-sizing:border-box;font-weight:800;" />
            </div>

            <div style="margin-bottom:18px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#334155;">Opening Note / Settlement Details</label>
                <input id="odDecNoteInput" type="text" value="${curNote}" placeholder="e.g. Opening balance as of 1 Dec 2026" style="width:100%;padding:10px 12px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:13px;box-sizing:border-box;" />
            </div>

            <div style="display:flex;justify-content:flex-end;gap:10px;">
                <button type="button" onclick="this.closest('.modal-overlay').remove()" style="padding:9px 18px;background:#F1F5F9;color:#475569;border:1px solid #CBD5E1;border-radius:8px;font-weight:700;cursor:pointer;">Cancel</button>
                <button type="button" onclick="window.saveOdDecOpeningBalance()" style="padding:9px 22px;background:#059669;color:#fff;border:none;border-radius:8px;font-weight:800;cursor:pointer;box-shadow:0 2px 6px rgba(5,150,105,0.3);">💾 Save Opening Balance</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    document.getElementById('odDecBalInput')?.focus();
};

window.openCalibrateOdBalanceModal = async function(defaultTarget = 474) {
    document.getElementById('odCalibrateModalOverlay')?.remove();
    const client = window.sb || window.supabaseClient || window.supabase;
    let currentNet = Number(window._tuhhNetBalance || 0);
    let currentOpening = Number(window._tuhhDecOpeningBalance ?? DEFAULT_DEC_OD_OPENING_BALANCE);
    if (client && window.UHHSODManager?.getLedgerData) {
        try {
            const res = await getLedgerData(client, '2026-12-01', null, currentOpening);
            currentNet = Number(res.netBalance || 0);
            currentOpening = Number(res.openingBalance ?? currentOpening);
        } catch (e) {}
    }
    const presetVal = (defaultTarget !== undefined && defaultTarget !== null) ? Number(defaultTarget) : currentNet;
    const txDelta = currentNet - currentOpening; // rawInflow - rawOutflow since 1-Dec
    const computedNewOpening = Math.round((presetVal - txDelta) * 100) / 100;

    const modal = document.createElement('div');
    modal.id = 'odCalibrateModalOverlay';
    modal.className = 'modal-overlay';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.7);display:flex;align-items:center;justify-content:center;z-index:95000;padding:16px;backdrop-filter:blur(2px);';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    modal.innerHTML = `
      <div style="background:#fff;border-radius:14px;width:100%;max-width:460px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.3);" onclick="event.stopPropagation()">
        <div style="padding:14px 18px;background:#0F766E;color:#fff;display:flex;justify-content:space-between;align-items:center;">
          <h3 style="margin:0;font-size:15px;font-weight:800;">🎯 Sync / Verify TUHH-OD Bank Balance</h3>
          <button type="button" onclick="document.getElementById('odCalibrateModalOverlay')?.remove()" style="background:rgba(255,255,255,0.2);border:none;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-weight:800;">✕</button>
        </div>
        <div style="padding:16px 18px;font-size:13px;color:#1E293B;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:10px;">
              <div style="font-size:10.5px;color:#64748B;font-weight:700;">CRM LIVE BALANCE</div>
              <div style="font-size:18px;font-weight:900;color:${currentNet < 0 ? '#DC2626' : '#0F766E'};">${currentNet < 0 ? '-₹' : '₹'}${Math.abs(currentNet).toLocaleString('en-IN')}</div>
            </div>
            <div style="background:#F0FDF4;border:1px solid #86EFAC;border-radius:8px;padding:10px;">
              <div style="font-size:10.5px;color:#166534;font-weight:700;">DEC-1 OPENING BAL</div>
              <div style="font-size:18px;font-weight:900;color:#15803D;">₹${currentOpening.toLocaleString('en-IN')}</div>
            </div>
          </div>
          <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:4px;">Actual TUHH-OD Passbook / Bank Balance (₹)</label>
          <input type="number" step="0.01" id="odCalibrateTargetInput" value="${presetVal}"
            oninput="const t=parseFloat(this.value||0);const op=Math.round((t-(${txDelta}))*100)/100;const el=document.getElementById('odCalibratePreviewOp');if(el)el.textContent='₹'+op.toLocaleString('en-IN');"
            style="width:100%;padding:10px 12px;border:1.5px solid #0F766E;border-radius:8px;font-size:16px;font-weight:800;margin-bottom:10px;box-sizing:border-box;">
          <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;padding:10px;font-size:11.5px;color:#92400E;margin-bottom:12px;">
            Isse koi entry delete nahi hogi — sirf <strong>1-Dec Opening Balance</strong> auto-adjust hokar <strong id="odCalibratePreviewOp">₹${computedNewOpening.toLocaleString('en-IN')}</strong> par set ho jayega taaki live balance passbook ke barabar dikhe.
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" onclick="document.getElementById('odCalibrateModalOverlay')?.remove()" style="padding:8px 14px;background:#F1F5F9;border:1px solid #CBD5E1;border-radius:8px;font-weight:700;cursor:pointer;">Cancel</button>
            <button type="button" onclick="window.applyCalibrateOdBalance(${txDelta})" style="padding:8px 16px;background:#0F766E;color:#fff;border:none;border-radius:8px;font-weight:800;cursor:pointer;">✅ Save & Match Balance</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
};

window.applyCalibrateOdBalance = async function(txDelta) {
    const targetVal = parseFloat(document.getElementById('odCalibrateTargetInput')?.value || 0);
    if (isNaN(targetVal)) return alert('Valid target amount daalein');
    const newOpening = Math.round((targetVal - Number(txDelta || 0)) * 100) / 100;
    const client = window.sb || window.supabaseClient || window.supabase;

    window._tuhhDecOpeningBalance = newOpening;
    window._tuhhDecOpeningNote = `Calibrated to match Passbook Bal ₹${targetVal.toLocaleString('en-IN')}`;
    const configPayload = {
        openingDate: '2026-12-01',
        openingBalance: window._tuhhDecOpeningBalance,
        companyOpeningBalance: Number(window._tuhhCompanyDecOpeningBalance ?? 0),
        openingNote: window._tuhhDecOpeningNote,
        updated_at: new Date().toISOString()
    };
    try { localStorage.setItem(OD_DEC_LOCAL_KEY, JSON.stringify(configPayload)); } catch (e) {}
    if (client) {
        try {
            await client.from('app_settings').upsert({
                key: 'tuhh_od_dec_config',
                value: JSON.stringify(configPayload)
            }, { onConflict: 'key' });
        } catch (e) { console.warn('Error saving calibrated OD balance:', e); }
    }
    document.getElementById('odCalibrateModalOverlay')?.remove();
    if (window.fsn?.success) fsn.success('Synced', `✅ TUHH-OD live balance synced to ₹${targetVal.toLocaleString('en-IN')}`);
    if (window.UHHSODManager?.calculateBalance) await window.UHHSODManager.calculateBalance(client);
    if (typeof window.renderClaims === 'function') window.renderClaims();
};

window.saveOdDecOpeningBalance = async function() {
    const balVal = parseFloat(document.getElementById('odDecBalInput')?.value || 0);
    const compBalVal = parseFloat(document.getElementById('companyDecBalInput')?.value || 0);
    const noteVal = (document.getElementById('odDecNoteInput')?.value || '').trim() || 'Opening balance as of 1 Dec 2026';
    const client = window.sb || window.supabase;

    window._tuhhDecOpeningBalance = isNaN(balVal) ? DEFAULT_DEC_OD_OPENING_BALANCE : balVal;
    window._tuhhCompanyDecOpeningBalance = isNaN(compBalVal) ? 0 : compBalVal;
    window._tuhhDecOpeningNote = noteVal;

    const configPayload = {
        openingDate: '2026-12-01',
        openingBalance: window._tuhhDecOpeningBalance,
        companyOpeningBalance: window._tuhhCompanyDecOpeningBalance,
        openingNote: window._tuhhDecOpeningNote,
        updated_at: new Date().toISOString()
    };
    try { localStorage.setItem(OD_DEC_LOCAL_KEY, JSON.stringify(configPayload)); } catch (e) {}

    if (client) {
        try {
            await client.from('app_settings').upsert({
                key: 'tuhh_od_dec_config',
                value: JSON.stringify(configPayload)
            }, { onConflict: 'key' });
        } catch (e) {
            console.warn('Error saving tuhh_od_dec_config:', e);
        }
    }

    document.getElementById('odDecOpeningModalOverlay')?.remove();
    if (window.fsn?.success) {
        fsn.success('Saved', `✅ Saved 1-Dec Opening: TUHH-OD ₹${window._tuhhDecOpeningBalance.toLocaleString('en-IN')} · Company ₹${window._tuhhCompanyDecOpeningBalance.toLocaleString('en-IN')}`);
    } else {
        alert('✅ 1-Dec Opening Balance saved successfully!');
    }

    // Refresh live calculations
    if (window.UHHSODManager && window.UHHSODManager.calculateBalance) {
        await window.UHHSODManager.calculateBalance(client);
    }
    if (window.UHHSODManager && window.UHHSODManager.calculateCompanyBalance) {
        await window.UHHSODManager.calculateCompanyBalance(client);
    }
    if (typeof window.renderClaims === 'function') {
        window.renderClaims();
    }
};

window.setOdCycle = function(cycle) {
    window._tuhhOdCycle = cycle;
    if (window._claimsState) {
        if (cycle === 'dec2026') {
            window._claimsState.fromDate = '2026-12-01';
            window._claimsState.cleanDecStart = true;
        } else {
            window._claimsState.fromDate = '2026-09-17';
            window._claimsState.cleanDecStart = false;
        }
    }
    const client = window.sb || window.supabase;
    if (window.UHHSODManager && window.UHHSODManager.calculateBalance) {
        window.UHHSODManager.calculateBalance(client);
    }
    if (typeof window.renderClaims === 'function') {
        window.renderClaims();
    }
};

window.resetCompanyOpeningBalanceZero = async function() {
    const client = window.sb || window.supabaseClient || window.supabase;
    window._tuhhCompanyDecOpeningBalance = 0;
    const odBal = Number(window._tuhhDecOpeningBalance ?? DEFAULT_DEC_OD_OPENING_BALANCE);
    const note = window._tuhhDecOpeningNote || 'Opening balance as of 1 Dec 2026';
    const configPayload = {
        openingDate: '2026-12-01',
        openingBalance: odBal,
        companyOpeningBalance: 0,
        openingNote: note,
        updated_at: new Date().toISOString()
    };
    try { localStorage.setItem(OD_DEC_LOCAL_KEY, JSON.stringify(configPayload)); } catch (e) {}
    if (client) {
        try {
            await client.from('app_settings').upsert({
                key: 'tuhh_od_dec_config',
                value: JSON.stringify(configPayload)
            }, { onConflict: 'key' });
        } catch (e) { console.warn('resetCompanyOpeningBalanceZero error:', e); }
    }
    if (window.UHHSODManager?.calculateCompanyBalance) {
        await window.UHHSODManager.calculateCompanyBalance(client);
    }
    if (window.UHHSODManager?.calculateBalance) {
        await window.UHHSODManager.calculateBalance(client);
    }
    if (window.fsn?.success) {
        fsn.success('Company Opening Reset', '✅ Company 1-Dec-2026 Opening Balance set to ₹0');
    }
};

// 1. Payment Source Dropdown HTML Generator
function getPaymentSourceDropdownHTML(selected = 'UHHS-OD', id = 'payment_source') {
    return `
        <div class="form-group mb-2">
            <label class="form-label fw-bold" style="font-size:13px; color:#333;">
                💳 Payment Account / Source
            </label>
            <select id="${id}" name="payment_source" class="form-select form-control" style="border: 1.5px solid #0d6efd; font-weight: 600; width: 100%; max-width: 100%; box-sizing: border-box;" required>
                <option value="UHHS-OD" ${selected === 'UHHS-OD' ? 'selected' : ''}>🏦 TUHH-OD (Overdraft Account)</option>
                <option value="COMPANY" ${selected === 'COMPANY' ? 'selected' : ''}>🏢 COMPANY (Guest Rent / Cash in Hand)</option>
                <option value="FIROZ" ${selected === 'FIROZ' ? 'selected' : ''}>👤 FIROZ (Direct Personal)</option>
            </select>
        </div>
    `;
}

// 2. Badge UI Helper for Table Display
function getPaymentSourceBadge(source) {
    const s = (source || 'COMPANY').toUpperCase();
    if (s === 'UHHS-OD' || s === 'TUHH-OD') {
        return `<span style="background-color:#dc3545; color:#ffffff; padding:3px 8px; border-radius:4px; font-size:11px; font-weight:700; display:inline-block;">🏦 TUHH-OD</span>`;
    } else if (s === 'FIROZ') {
        return `<span style="background-color:#0d6efd; color:#ffffff; padding:3px 8px; border-radius:4px; font-size:11px; font-weight:700; display:inline-block;">👤 FIROZ</span>`;
    } else if (s === 'COMPANY') {
        return `<span style="background-color:#198754; color:#ffffff; padding:3px 8px; border-radius:4px; font-size:11px; font-weight:700; display:inline-block;">🏢 COMPANY</span>`;
    } else {
        return `<span style="background-color:#F59E0B; color:#ffffff; padding:3px 8px; border-radius:4px; font-size:11px; font-weight:700; display:inline-block;">⚠️ OTHER</span>`;
    }
}

// Dual-layer LocalStorage deposit persistence helper
const OD_DEPOSITS_LOCAL_KEY = 'uhhs_od_deposits_v1';

function getLocalODDeposits() {
    try {
        const raw = localStorage.getItem(OD_DEPOSITS_LOCAL_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        return [];
    }
}

function setLocalODDeposits(list) {
    try {
        localStorage.setItem(OD_DEPOSITS_LOCAL_KEY, JSON.stringify(list || []));
    } catch (e) {}
}

function normalizePaymentSource(src) {
    if (!src) return '';
    const s = String(src).trim().toUpperCase();
    if (s.includes('OD') || s.includes('UHHS') || s.includes('TUHH')) return 'UHHS-OD';
    return src;
}

function extractSecurityDeposit(b) {
    if (!b) return null;
    if (typeof window !== 'undefined' && typeof window.getSecurityDeposit === 'function') {
        const sec = window.getSecurityDeposit(b);
        if (sec && (sec.amount > 0 || (sec.status && sec.status !== 'none'))) return sec;
    }
    if (b.security_deposit_amount != null || b.security_deposit_status) {
        const amt = parseFloat(b.security_deposit_amount) || 0;
        const st = b.security_deposit_status || (amt > 0 ? 'collected' : 'none');
        if (amt > 0 || (st && st !== 'none')) {
            return {
                amount: amt,
                status: st,
                mode: b.security_deposit_mode || 'UPI',
                receivedBy: b.security_deposit_received_by || '',
                receivedDate: b.security_deposit_received_date || '',
                refundDate: b.security_deposit_refund_date || '',
                refundAmount: parseFloat(b.security_deposit_refund_amount) || 0,
                refundMode: b.security_deposit_refund_mode || 'UPI',
                refundedBy: b.security_deposit_refunded_by || '',
                deductedAmount: parseFloat(b.security_deposit_deducted_amount) || 0,
                deductionReason: b.security_deposit_deduction_reason || '',
                notes: b.security_deposit_notes || ''
            };
        }
    }
    if (b.notes && b.notes.includes('[SECURITY_DEPOSIT:')) {
        try {
            const match = b.notes.match(/\[SECURITY_DEPOSIT:(.*?)\]/);
            if (match && match[1]) {
                const p = JSON.parse(match[1]);
                return {
                    amount: parseFloat(p.amount) || 0,
                    status: p.status || (parseFloat(p.amount) > 0 ? 'collected' : 'none'),
                    mode: p.mode || 'UPI',
                    receivedBy: p.receivedBy || '',
                    receivedDate: p.receivedDate || '',
                    refundDate: p.refundDate || '',
                    refundAmount: parseFloat(p.refundAmount) || 0,
                    refundMode: p.refundMode || 'UPI',
                    refundedBy: p.refundedBy || '',
                    deductedAmount: parseFloat(p.deductedAmount) || 0,
                    deductionReason: p.deductionReason || '',
                    notes: p.notes || ''
                };
            }
        } catch (e) {}
    }
    return null;
}

let _hasNativeSecDepCols = null;

async function fetchRawSecurityDepositBookings(client) {
    if (!client) return [];
    try {
        if (_hasNativeSecDepCols !== false) {
            try {
                const { data, error } = await client.from('guest_register')
                    .select('booking_id, guest_name, room_id, check_in, check_out, notes, security_deposit_amount, security_deposit_status, security_deposit_mode, security_deposit_received_by, security_deposit_received_date, security_deposit_refund_date, security_deposit_refund_amount, security_deposit_refund_mode, security_deposit_refunded_by, security_deposit_deducted_amount, rooms(nickname, unit_no)')
                    .or('security_deposit_received_by.ilike.%OD%,security_deposit_received_by.ilike.%UHHS%,security_deposit_received_by.ilike.%TUHH%,security_deposit_refunded_by.ilike.%OD%,security_deposit_refunded_by.ilike.%UHHS%,security_deposit_refunded_by.ilike.%TUHH%,notes.ilike.%[SECURITY_DEPOSIT:%');
                if (!error && Array.isArray(data)) {
                    _hasNativeSecDepCols = true;
                    return data;
                }
                _hasNativeSecDepCols = false;
            } catch (e) {
                _hasNativeSecDepCols = false;
            }
        }
        const { data: fbData, error: fbErr } = await client.from('guest_register')
            .select('booking_id, guest_name, room_id, check_in, check_out, notes, rooms(nickname, unit_no)')
            .ilike('notes', '%[SECURITY_DEPOSIT:%');
        if (!fbErr && Array.isArray(fbData)) {
            return fbData;
        }
    } catch (e) {
        console.warn('Error fetching security deposit bookings:', e);
    }
    return [];
}

async function getODSecurityRefunds(client, startDate, endDate) {
    if (!client) return [];
    try {
        const secBookings = await fetchRawSecurityDepositBookings(client);
        const refunds = [];
        secBookings.forEach(b => {
            const sec = extractSecurityDeposit(b);
            if (!sec) return;
            const refAmt = parseFloat(sec.refundAmount || 0);
            const isODRef = normalizePaymentSource(sec.refundedBy) === 'UHHS-OD' || 
                            (normalizePaymentSource(sec.receivedBy) === 'UHHS-OD' && (sec.refundMode || 'UPI') !== 'Cash');
            if (refAmt > 0 && isODRef) {
                const refDate = sec.refundDate || b.check_out || '';
                if (startDate && refDate && refDate < startDate) return;
                if (endDate && refDate && refDate > endDate) return;

                const guestName = b.guest_name || 'Guest';
                const r = b.rooms;
                const roomStr = r ? (r.nickname ? `${r.nickname} (${r.unit_no || ''})` : (r.unit_no || '')) : '';
                const desc = `🛡️ Security Deposit Refund: ${guestName}${roomStr ? ' - ' + roomStr : ''} [Booking #${b.booking_id}]`;

                refunds.push({
                    id: 'sec_ref_' + b.booking_id,
                    booking_id: b.booking_id,
                    date: refDate,
                    desc: desc,
                    amount: refAmt,
                    mode: sec.refundMode || 'UPI',
                    created_at: refDate
                });
            }
        });
        return refunds;
    } catch (e) {
        console.warn('UHHS-OD security refund read error:', e.message);
        return [];
    }
}

// Default baseline reconciliation & settlement entries
const BASELINE_OD_ENTRIES = [
    {
        id: 'settlement_2026_09_16_od',
        transaction_date: '2026-09-16',
        description: 'Reconciliation & Full Settlement: All UHHS-OD expenses & advances settled up to 16-Sep-2026',
        amount: 77962,
        transaction_type: 'INFLOW',
        payment_mode: 'BANK',
        received_from: 'FIROZ / COMPANY SETTLEMENT',
        reference_note: 'Account reconciled and balanced to ₹0 as of 16-Sep-2026 11:59 PM. New active tracking starts 17-Sep-2026.'
    }
];

async function getAllODDeposits(supabaseClient, startDate = '2026-09-17', endDate = null) {
    const client = supabaseClient || window.sb || window.supabaseClient || window.supabase;
    const itemsMap = new Map();

    // 1. Baseline entries (settlement on 2026-09-16)
    BASELINE_OD_ENTRIES.forEach(d => {
        if (startDate && d.transaction_date < startDate) return;
        if (endDate && d.transaction_date > endDate) return;
        itemsMap.set(d.id, d);
    });

    if (client) {
        // 2. Primary cloud persistence: company_advances
        try {
            let q = client.from('company_advances').select('*').or('payment_source.eq.UHHS-OD,given_to.eq.UHHS-OD');
            if (startDate) q = q.gte('advance_date', startDate);
            if (endDate) q = q.lte('advance_date', endDate);
            const { data: caData, error: caErr } = await q.order('advance_date', { ascending: false });
            if (!caErr && Array.isArray(caData)) {
                caData.forEach(ca => {
                    // Exclude returns/handovers (which are outflows)
                    if (ca.given_by === 'UHHS-OD' || ca.status === 'Returned' || ca.status === 'Handover') return;
                    const uniqueKey = 'ca_' + ca.id;
                    itemsMap.set(uniqueKey, {
                        id: uniqueKey,
                        db_id: ca.id,
                        source_table: 'company_advances',
                        transaction_date: ca.advance_date,
                        description: ca.purpose || `Funds added by ${ca.given_by || 'Firoz'} via UPI`,
                        amount: parseFloat(ca.amount_given || 0),
                        transaction_type: 'INFLOW',
                        payment_mode: 'UPI',
                        received_from: ca.given_by || 'Firoz',
                        reference_note: ca.notes || null,
                        created_at: ca.created_at
                    });
                });
            }
        } catch (e) {
            console.warn('Company advances OD read error:', e.message);
        }

        // 2b. Auto-synced Guest Payments directly received into UHHS-OD
        try {
            let qPay = client.from('payment_history')
                .select('id, amount, payment_date, payment_mode, received_by, notes, booking_id, guest_register(guest_name, rooms(nickname, unit_no))')
                .or('received_by.eq.UHHS-OD,received_by.ilike.%UHHS-OD%')
                .neq('verification_status', 'rejected');
            if (startDate) qPay = qPay.gte('payment_date', startDate);
            if (endDate) qPay = qPay.lte('payment_date', endDate);
            const { data: payData, error: payErr } = await qPay.order('payment_date', { ascending: false });
            if (!payErr && Array.isArray(payData)) {
                payData.forEach(p => {
                    const uniqueKey = 'pay_' + p.id;
                    const guestName = p.guest_register?.guest_name || 'Guest';
                    const r = p.guest_register?.rooms;
                    const roomStr = r ? (r.nickname ? `${r.nickname} (${r.unit_no || ''})` : (r.unit_no || '')) : '';
                    const desc = `Guest Payment: ${guestName}${roomStr ? ' - ' + roomStr : ''} [Booking #${p.booking_id || ''}]`;
                    itemsMap.set(uniqueKey, {
                        id: uniqueKey,
                        db_id: p.id,
                        booking_id: p.booking_id,
                        source_table: 'payment_history',
                        transaction_date: p.payment_date,
                        description: desc,
                        amount: parseFloat(p.amount || 0),
                        transaction_type: 'INFLOW',
                        payment_mode: p.payment_mode || 'UPI',
                        received_from: guestName,
                        reference_note: p.notes || `Booking #${p.booking_id}`,
                        created_at: p.payment_date
                    });
                });
            }
        } catch (e) {
            console.warn('UHHS-OD payment_history auto-sync read error:', e.message);
        }

        // 2c. Auto-synced Guest Security Deposits directly received into UHHS-OD
        try {
            const secBookings = await fetchRawSecurityDepositBookings(client);
            secBookings.forEach(b => {
                const sec = extractSecurityDeposit(b);
                if (!sec) return;
                const isCollected = sec.amount > 0 && ['collected', 'refunded', 'partially_refunded', 'retained'].includes(sec.status);
                const isODReceived = normalizePaymentSource(sec.receivedBy) === 'UHHS-OD';

                if (isCollected && isODReceived) {
                    const localTodayStr = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();
                    let txDate = sec.receivedDate || (b.created_at ? b.created_at.slice(0, 10) : '') || b.check_in || '';
                    // If security deposit is already collected, it entered bank on or before today (cannot be in future check-in date)
                    if (txDate > localTodayStr) {
                        txDate = (b.created_at ? b.created_at.slice(0, 10) : '') || localTodayStr;
                    }
                    if (startDate && txDate && txDate < startDate) return;
                    if (endDate && txDate && txDate > endDate) return;

                    const uniqueKey = 'sec_dep_' + b.booking_id;
                    const guestName = b.guest_name || 'Guest';
                    const r = b.rooms;
                    const roomStr = r ? (r.nickname ? `${r.nickname} (${r.unit_no || ''})` : (r.unit_no || '')) : '';
                    const desc = `🛡️ Security Deposit: ${guestName}${roomStr ? ' - ' + roomStr : ''} [Booking #${b.booking_id || ''}]`;

                    itemsMap.set(uniqueKey, {
                        id: uniqueKey,
                        db_id: b.booking_id,
                        booking_id: b.booking_id,
                        source_table: 'guest_register_security_deposit',
                        transaction_date: txDate,
                        description: desc,
                        amount: parseFloat(sec.amount || 0),
                        transaction_type: 'INFLOW',
                        payment_mode: sec.mode || 'UPI',
                        received_from: guestName,
                        reference_note: sec.notes || `Security Deposit Booking #${b.booking_id}`,
                        created_at: txDate,
                        isSecurityDeposit: true
                    });
                }
            });
        } catch (e) {
            console.warn('UHHS-OD security deposit auto-sync read error:', e.message);
        }

        // 3. Historical account_transactions prior to 2026-09-17
        try {
            if (!startDate || startDate <= '2026-09-16') {
                let q1 = client.from('account_transactions')
                    .select('*')
                    .eq('account_type', 'UHHS_OD')
                    .eq('transaction_type', 'INFLOW')
                    .lte('created_at', '2026-09-16');
                if (startDate) q1 = q1.gte('created_at', startDate);
                const { data: atData } = await q1.order('created_at', { ascending: false });
                if (Array.isArray(atData)) {
                    atData.forEach(at => {
                        const uniqueKey = 'at_' + at.id;
                        if (!itemsMap.has(uniqueKey)) {
                            itemsMap.set(uniqueKey, {
                                id: uniqueKey,
                                db_id: at.id,
                                source_table: 'account_transactions',
                                transaction_date: (at.created_at || '').slice(0, 10),
                                description: at.description || `Funds added by ${at.sender_name || 'Owner'} via ${at.payment_mode || 'UPI'}`,
                                amount: parseFloat(at.amount || 0),
                                transaction_type: 'INFLOW',
                                payment_mode: at.payment_mode || 'UPI',
                                received_from: at.sender_name || 'Owner',
                                reference_note: null,
                                created_at: at.created_at
                            });
                        }
                    });
                }
            }
        } catch (e) {}
    }

    return Array.from(itemsMap.values()).sort((a, b) => new Date(b.transaction_date) - new Date(a.transaction_date));
}

// 3. Live UHHS-OD Ledger Engine & Single Source of Truth
async function getLedgerData(supabaseClient, customStartDate, customEndDate, customOpeningBalance = null) {
    const client = supabaseClient || window.sb || window.supabaseClient || window.supabase;
    if (!client) return { txns: [], totalInflow: 0, totalOutflow: 0, netBalance: 0, openingBalance: 0 };

    const cycle = window._tuhhOdCycle || (new Date() >= new Date('2026-12-01') ? 'dec2026' : 'sep2026');
    const isDecCycle = customStartDate ? (customStartDate >= '2026-12-01') : (cycle === 'dec2026');
    const CHECKPOINT_START = isDecCycle ? "2026-12-01" : "2026-09-17";
    const startDate = customStartDate || CHECKPOINT_START;
    const endDate = customEndDate || (isDecCycle ? null : (cycle === 'dec2026' ? '2026-11-30' : null));

    // ─── 0. CALCULATE OPENING BALANCE B/F ───
    const cycleBaseOpening = isDecCycle
        ? (customOpeningBalance !== null ? Number(customOpeningBalance) : Number(window._tuhhDecOpeningBalance ?? DEFAULT_DEC_OD_OPENING_BALANCE))
        : 0;
    let openingBalance = cycleBaseOpening;
    let openingInflow = 0;
    let openingOutflow = 0;
    let dayBeforeStr = '';

    if (startDate > CHECKPOINT_START) {
        const [yy, mm, dd] = String(startDate).slice(0, 10).split('-').map(Number);
        const dayBefore = new Date(Date.UTC(yy, mm - 1, dd - 1)).toISOString().slice(0, 10);
        dayBeforeStr = dayBefore;

        const priorDeposits = await getAllODDeposits(client, CHECKPOINT_START, dayBefore);
        const [
            { data: pExps },
            { data: pMaints },
            { data: pLaunds },
            { data: pAdvs },
            { data: pReturns },
            pSecRefunds
        ] = await Promise.all([
            client.from('reimbursements').select('*').gte('expense_date', CHECKPOINT_START).lte('expense_date', dayBefore),
            client.from('maintenance_log').select('*').gte('reported_date', CHECKPOINT_START).lte('reported_date', dayBefore),
            client.from('laundry_payments').select('*').gte('payment_date', CHECKPOINT_START).lte('payment_date', dayBefore),
            client.from('advance_tracker').select('*').gte('date_given', CHECKPOINT_START).lte('date_given', dayBefore),
            client.from('company_advances').select('*').or('given_by.eq.UHHS-OD,status.eq.Returned,status.eq.Handover').gte('advance_date', CHECKPOINT_START).lte('advance_date', dayBefore),
            getODSecurityRefunds(client, CHECKPOINT_START, dayBefore)
        ]);

        const seenPrior = new Set();
        (priorDeposits || []).forEach(d => {
            const k = String(d.db_id || d.id);
            if (!seenPrior.has(k)) {
                seenPrior.add(k);
                openingInflow += parseFloat(d.amount || 0);
            }
        });

        (pExps || []).filter(e => normalizePaymentSource(e.payment_source || e.paid_by) === 'UHHS-OD').forEach(e => {
            openingOutflow += parseFloat(e.amount || 0);
        });
        (pMaints || []).filter(m => normalizePaymentSource(m.payment_source || m.paid_by) === 'UHHS-OD').forEach(m => {
            openingOutflow += parseFloat(m.cost || 0);
        });
        (pLaunds || []).filter(l => normalizePaymentSource(l.payment_source || l.payment_mode) === 'UHHS-OD').forEach(l => {
            openingOutflow += parseFloat(l.amount || 0);
        });
        (pAdvs || []).filter(a => normalizePaymentSource(a.paid_by) === 'UHHS-OD').forEach(a => {
            openingOutflow += parseFloat(a.advance_amount || 0);
        });
        (pReturns || []).forEach(r => {
            openingOutflow += parseFloat(r.amount_given || 0);
        });
        (pSecRefunds || []).forEach(sr => {
            openingOutflow += parseFloat(sr.amount || 0);
        });

        openingBalance = cycleBaseOpening + openingInflow - openingOutflow;
    }

    // 1. Deposits (Inflows in period)
    const deposits = await getAllODDeposits(client, startDate, endDate);

    // 2. Outflows (Parallel queries in period)
    let qReimb = client.from('reimbursements').select('*').gte('expense_date', startDate);
    if (endDate) qReimb = qReimb.lte('expense_date', endDate);

    let qMaint = client.from('maintenance_log').select('*').gte('reported_date', startDate);
    if (endDate) qMaint = qMaint.lte('reported_date', endDate);

    let qLaund = client.from('laundry_payments').select('*, laundry_records(record_date, vendor_name, room_id, notes)').gte('payment_date', startDate);
    if (endDate) qLaund = qLaund.lte('payment_date', endDate);

    let qAdv = client.from('advance_tracker').select('*, employees(name)');

    let qReturns = client.from('company_advances').select('*').or('given_by.eq.UHHS-OD,status.eq.Returned,status.eq.Handover').gte('advance_date', startDate);
    if (endDate) qReturns = qReturns.lte('advance_date', endDate);

    const [{ data: exps }, { data: maints }, { data: launds }, { data: allAdvs }, { data: returns }, secRefunds] = await Promise.all([
        qReimb, qMaint, qLaund, qAdv, qReturns, getODSecurityRefunds(client, startDate, endDate)
    ]);

    const txns = [];

    // Deduplicate Deposits
    const seenDepIds = new Set();
    (deposits || []).forEach(d => {
        const depKey = String(d.db_id || d.id);
        if (seenDepIds.has(depKey)) return;
        seenDepIds.add(depKey);

        txns.push({
            id: d.id,
            db_id: d.db_id,
            booking_id: d.booking_id,
            source_table: d.source_table || 'company_advances',
            date: d.transaction_date,
            type: 'DEPOSIT',
            desc: d.description || `Funds added by ${d.received_from || 'Firoz'} via ${d.payment_mode || 'UPI'}`,
            amount: parseFloat(d.amount || 0),
            isDep: true,
            isSecurityDeposit: !!d.isSecurityDeposit
        });
    });

    // Daily Expenses (-)
    (exps || []).filter(e => normalizePaymentSource(e.payment_source || e.paid_by) === 'UHHS-OD').forEach(e => {
        txns.push({
            id: e.id,
            source: 'reimbursements',
            date: e.expense_date,
            type: 'EXPENSE',
            desc: `Daily Expense: ${e.category || ''} - ${e.description || ''}`,
            amount: parseFloat(e.amount || 0),
            isDep: false
        });
    });

    // Maintenance (-)
    (maints || []).filter(m => normalizePaymentSource(m.payment_source || m.paid_by) === 'UHHS-OD').forEach(m => {
        txns.push({
            id: m.id,
            source: 'maintenance_log',
            date: m.reported_date,
            type: 'EXPENSE',
            desc: `Maintenance: ${m.issue_type || ''} - ${m.description || ''}`,
            amount: parseFloat(m.cost || 0),
            isDep: false
        });
    });

    // Laundry (-)
    (launds || []).filter(l => normalizePaymentSource(l.payment_source || l.payment_mode) === 'UHHS-OD').forEach(l => {
        txns.push({
            id: l.id,
            source: 'laundry_payments',
            date: l.payment_date,
            type: 'EXPENSE',
            desc: formatLaundryLedgerDesc(l),
            amount: parseFloat(l.amount || 0),
            isDep: false
        });
    });

    // Staff Advances (-)
    (allAdvs || []).filter(a => {
        const aDate = a.date_given || '';
        if (aDate < startDate) return false;
        if (endDate && aDate > endDate) return false;
        return normalizePaymentSource(a.paid_by) === 'UHHS-OD';
    }).forEach(a => {
        const realName = a.employees?.name || 'Staff';
        txns.push({
            id: a.id,
            source: 'advance_tracker',
            date: a.date_given,
            type: 'EXPENSE',
            desc: `Staff Advance (${realName}): ${a.reason || 'Advance'}`,
            amount: parseFloat(a.advance_amount || 0),
            isDep: false
        });
    });

    // Funds Returned to Company (-)
    (returns || []).forEach(r => {
        txns.push({
            id: 'ret_' + r.id,
            db_id: r.id,
            source: 'company_advances',
            date: r.advance_date,
            type: 'EXPENSE',
            desc: `💸 Return to Company: ${r.purpose || 'Funds returned to ' + (r.given_to || 'Company')}`,
            amount: parseFloat(r.amount_given || 0),
            isDep: false,
            isReturn: true
        });
    });

    // Security Deposit Refunds to Guests from UHHS-OD (-)
    (secRefunds || []).forEach(sr => {
        txns.push({
            id: sr.id,
            db_id: sr.booking_id,
            booking_id: sr.booking_id,
            source: 'guest_register_security_refund',
            date: sr.date,
            type: 'EXPENSE',
            desc: sr.desc,
            amount: parseFloat(sr.amount || 0),
            isDep: false,
            isSecurityRefund: true
        });
    });

    // Add Opening Balance row if openingBalance exists
    if (openingBalance !== 0) {
        txns.push({
            id: 'op_bal_' + startDate,
            db_id: null,
            date: startDate,
            type: 'OPENING_BAL',
            desc: (isDecCycle && startDate === CHECKPOINT_START)
                ? `💼 1-Dec-2026 OD Account Opening: ${window._tuhhDecOpeningNote || 'Opening Balance'}`
                : `💼 Opening Balance B/F (from ${CHECKPOINT_START} to ${dayBeforeStr || startDate})`,
            amount: Math.abs(openingBalance),
            isDep: openingBalance >= 0,
            isOpening: true
        });
    }

    txns.sort((a, b) => new Date(b.date) - new Date(a.date));

    // Bank-level raw inflows & outflows (includes security deposit inflows/refunds sitting in bank)
    const rawInflow = txns.filter(t => t.isDep && !t.isOpening).reduce((s, t) => s + t.amount, 0);
    const rawOutflow = txns.filter(t => !t.isDep && !t.isOpening).reduce((s, t) => s + t.amount, 0);
    const netBalance = openingBalance + rawInflow - rawOutflow;

    // Security deposits are NEUTRAL Custody Records (NOT Income and NOT Expense)
    const secCollected = txns.filter(t => t.isSecurityDeposit && !t.isOpening).reduce((s, t) => s + t.amount, 0);
    const secRefunded = txns.filter(t => t.isSecurityRefund && !t.isOpening).reduce((s, t) => s + t.amount, 0);
    const secHeldNet = secCollected - secRefunded;

    // Operational Inflow (Paisa Mila) & Outflow (Expenses / Returns) strictly EXCLUDE Security Deposits & Refunds
    const operationalInflow = txns.filter(t => t.isDep && !t.isOpening && !t.isSecurityDeposit).reduce((s, t) => s + t.amount, 0);
    const operationalOutflow = txns.filter(t => !t.isDep && !t.isOpening && !t.isSecurityRefund).reduce((s, t) => s + t.amount, 0);

    return {
        txns,
        totalInflow: operationalInflow,
        totalOutflow: operationalOutflow,
        operationalInflow,
        operationalOutflow,
        rawInflow,
        rawOutflow,
        secCollected,
        secRefunded,
        secHeldNet,
        netBalance,
        openingBalance
    };
}

// 3.5. Smart Daily / Period Closing Statement Renderer (Supports TUHH-OD & Company)
window._proofStatementAccount = window._proofStatementAccount || 'od';

window.computeAccountPeriodSummary = function(accountKey, startD, endD) {
    const isCompany = (accountKey === 'company');
    const txns = (isCompany ? window._tuhhCompanyTxns : window._tuhhAllTxns) || [];
    const baseOpeningBal = txns
        .filter(t => t.isOpening)
        .reduce((s, t) => s + (t.isDep ? Number(t.amount || 0) : -Number(t.amount || 0)), 0);

    const priorTxns = txns.filter(t => !t.isOpening && t.date && String(t.date).slice(0, 10) < startD);
    const priorIn = priorTxns.filter(t => t.isDep).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const priorOut = priorTxns.filter(t => !t.isDep).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const openingBalance = baseOpeningBal + priorIn - priorOut;

    const periodTxns = txns.filter(t => !t.isOpening && t.date && String(t.date).slice(0, 10) >= startD && String(t.date).slice(0, 10) <= endD);
    const rawPeriodInflows = periodTxns.filter(t => t.isDep);
    const rawPeriodOutflows = periodTxns.filter(t => !t.isDep);

    const periodInflows = rawPeriodInflows.filter(t => !t.isSecurityDeposit);
    const periodOutflows = rawPeriodOutflows.filter(t => !t.isSecurityRefund);
    const secCollected = periodTxns.filter(t => t.isSecurityDeposit).reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const secRefunded = periodTxns.filter(t => t.isSecurityRefund).reduce((s, t) => s + (Number(t.amount) || 0), 0);

    const rawCreditAmt = rawPeriodInflows.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const rawDebitAmt = rawPeriodOutflows.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const creditAmt = periodInflows.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const debitAmt = periodOutflows.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const closingBalance = openingBalance + rawCreditAmt - rawDebitAmt;

    return {
        account: isCompany ? 'company' : 'od',
        isCompany,
        openingBalance,
        creditAmt,
        creditCount: periodInflows.length,
        debitAmt,
        debitCount: periodOutflows.length,
        rawCreditAmt,
        rawDebitAmt,
        secCollected,
        secRefunded,
        secHeldNet: secCollected - secRefunded,
        netDelta: creditAmt - debitAmt,
        closingBalance,
        periodTxns
    };
};

window.setProofStatementAccount = async function(account) {
    window._proofStatementAccount = (account === 'company') ? 'company' : 'od';
    if (!window._tuhhCompanyLoaded && window.UHHSODManager?.calculateCompanyBalance) {
        await window.UHHSODManager.calculateCompanyBalance(window.sb || window.supabaseClient || window.supabase);
    }
    if (typeof window.renderClosingStatementForDate === 'function') {
        const st = window._tuhhOdBalanceState || {};
        if (st.isRange) window.renderClosingStatementForDate(st.startDate, st.endDate);
        else if (st.isToday) window.renderClosingStatementForDate('today');
        else if (st.startDate) window.renderClosingStatementForDate(st.startDate, st.startDate);
        else window.renderClosingStatementForDate();
    }
};

window.renderClosingStatementForDate = function(startDate, endDate) {
    const account = window._proofStatementAccount === 'company' ? 'company' : 'od';
    const isCompany = (account === 'company');
    const odTxns = window._tuhhAllTxns || [];
    const compTxns = window._tuhhCompanyTxns || [];
    const txns = isCompany ? compTxns : odTxns;
    const nowD = new Date();
    const localToday = `${nowD.getFullYear()}-${String(nowD.getMonth() + 1).padStart(2, '0')}-${String(nowD.getDate()).padStart(2, '0')}`;

    // Collect all valid dates across active view (fallback to both accounts for default today selection)
    const activeDates = Array.from(new Set(
        txns.filter(t => !t.isOpening && t.date).map(t => String(t.date).slice(0, 10))
    )).sort().reverse();
    const allDatesCombined = Array.from(new Set(
        [...odTxns, ...compTxns].filter(t => !t.isOpening && t.date).map(t => String(t.date).slice(0, 10))
    )).sort().reverse();

    const latestActiveDate = activeDates[0] || allDatesCombined[0] || localToday;

    // Determine target dates
    let startD = startDate || null;
    let endD = endDate || null;

    if (startD === 'today') {
        startD = endD = localToday;
    } else if (startD === 'latest') {
        startD = endD = latestActiveDate;
    } else if (startD === 'range') {
        startD = document.getElementById('cfFromDate')?.value || window._claimsState?.fromDate || '2026-12-01';
        endD = document.getElementById('cfToDate')?.value || window._claimsState?.toDate || localToday;
    } else if (startD && !endD) {
        endD = startD;
    } else if (!startD && endD) {
        startD = endD;
    }

    if (!startD && !endD) {
        // Default initial view: Today if any OD or Company txn exists today, otherwise latest active day
        const todayCount = [...odTxns, ...compTxns].filter(t => !t.isOpening && t.date && String(t.date).slice(0, 10) === localToday).length;
        startD = endD = (todayCount > 0) ? localToday : latestActiveDate;
    }

    // Ensure start <= end
    if (startD > endD) {
        const tmp = startD; startD = endD; endD = tmp;
    }

    const isRange = (startD !== endD);
    const isToday = (!isRange && startD === localToday);

    const fmtPretty = isoStr => {
        if (!isoStr) return '';
        const parts = String(isoStr).slice(0, 10).split('-');
        if (parts.length !== 3) return isoStr;
        const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        return dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    };

    const fmtShort = isoStr => {
        if (!isoStr) return '';
        const parts = String(isoStr).slice(0, 10).split('-');
        if (parts.length !== 3) return isoStr;
        const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    };

    const startFmt = fmtPretty(startD);
    const endFmt = fmtPretty(endD);
    const rangeFmt = isRange ? `${fmtShort(startD)} → ${fmtShort(endD)}` : startFmt;
    const nowTimeFmt = nowD.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

    // Compute exact period numbers for BOTH TUHH-OD and Company cleanly (Opening + Credit - Debit === Closing)
    const odSummary = window.computeAccountPeriodSummary('od', startD, endD);
    const companySummary = window.computeAccountPeriodSummary('company', startD, endD);
    const activeSum = isCompany ? companySummary : odSummary;

    const periodOpeningBal = activeSum.openingBalance;
    const periodInflowAmt = activeSum.creditAmt;
    const periodOutflowAmt = activeSum.debitAmt;
    const periodNetAmt = activeSum.netDelta;
    const periodClosingBal = activeSum.closingBalance;
    const periodTxns = activeSum.periodTxns;

    // Update Account Switcher Pills & Card Header
    const btnOd = document.getElementById('proofAccBtnOd');
    const btnComp = document.getElementById('proofAccBtnCompany');
    if (btnOd && btnComp) {
        btnOd.style.background = !isCompany ? '#3A071E' : '#F1F5F9';
        btnOd.style.color = !isCompany ? '#FFFFFF' : '#475569';
        btnOd.style.borderColor = !isCompany ? '#3A071E' : '#CBD5E1';
        btnComp.style.background = isCompany ? '#EA580C' : '#F1F5F9';
        btnComp.style.color = isCompany ? '#FFFFFF' : '#475569';
        btnComp.style.borderColor = isCompany ? '#EA580C' : '#CBD5E1';
    }
    const cardTitleEl = document.getElementById('today-proof-card-title');
    if (cardTitleEl) {
        cardTitleEl.innerText = isCompany ? 'Company Account · Daily Statement' : 'TUHH-OD · Daily Statement';
    }
    const cardWrap = document.getElementById('todayBalanceProofCard');
    if (cardWrap) {
        cardWrap.style.borderColor = isCompany ? '#EA580C' : '#3A071E';
    }

    // Update DOM - Opening Balance
    const tOpenEl = document.getElementById('today-proof-opening-bal');
    if (tOpenEl) {
        const isOpenNeg = periodOpeningBal < 0;
        tOpenEl.innerText = `${isOpenNeg ? '-₹' : '₹'}${Math.abs(periodOpeningBal).toLocaleString('en-IN')}`;
        tOpenEl.style.color = isOpenNeg ? '#DC2626' : '#1E293B';
    }
    const tOpenSub = document.getElementById('today-proof-opening-sub');
    if (tOpenSub) {
        tOpenSub.innerText = `Start of ${fmtShort(startD)}`;
    }

    // Update DOM - Credit (Inflow)
    const tInEl = document.getElementById('today-proof-inflow');
    if (tInEl) tInEl.innerText = `₹${periodInflowAmt.toLocaleString('en-IN')}`;
    const tInCnt = document.getElementById('today-proof-inflow-count');
    if (tInCnt) {
        const crNoun = isCompany ? 'credit' : 'deposit';
        tInCnt.innerText = isRange
            ? `${activeSum.creditCount} ${crNoun}${activeSum.creditCount === 1 ? '' : 's'} in period`
            : `${activeSum.creditCount} ${crNoun}${activeSum.creditCount === 1 ? '' : 's'} on ${fmtShort(startD)}`;
    }
    const tInTitle = document.getElementById('today-proof-inflow-title');
    if (tInTitle) tInTitle.innerText = isRange ? '📥 Period Credit (In)' : "📥 Today's Credit (In)";

    // Update DOM - Debit (Outflow)
    const tOutEl = document.getElementById('today-proof-outflow');
    if (tOutEl) tOutEl.innerText = `₹${periodOutflowAmt.toLocaleString('en-IN')}`;
    const tOutCnt = document.getElementById('today-proof-outflow-count');
    if (tOutCnt) {
        tOutCnt.innerText = isRange
            ? `${activeSum.debitCount} debit${activeSum.debitCount === 1 ? '' : 's'} in period`
            : `${activeSum.debitCount} debit${activeSum.debitCount === 1 ? '' : 's'} on ${fmtShort(startD)}`;
    }
    const tOutTitle = document.getElementById('today-proof-outflow-title');
    if (tOutTitle) tOutTitle.innerText = isRange ? '📤 Period Debit (Out)' : "📤 Today's Debit (Out)";

    // Update DOM - Available / Closing Balance
    const tCloseEl = document.getElementById('today-proof-closing-bal');
    if (tCloseEl) {
        const isCloseNeg = periodClosingBal < 0;
        const prefix = isCloseNeg ? '-₹' : '₹';
        tCloseEl.innerText = `${prefix}${Math.abs(periodClosingBal).toLocaleString('en-IN')}`;
        tCloseEl.style.color = isCloseNeg ? '#F87171' : '#4ADE80';

        const tCloseCol = tCloseEl.closest('.today-proof-closing-col');
        if (tCloseCol) {
            tCloseCol.style.background = isCloseNeg ? 'linear-gradient(135deg,#1f1315,#2d1518)' : 'linear-gradient(135deg,#0F172A,#1E293B)';
            tCloseCol.style.borderColor = isCloseNeg ? '#EF4444' : '#334155';
            tCloseCol.style.boxShadow = isCloseNeg ? '0 4px 14px rgba(239,68,68,0.25)' : 'none';
        }

        const tStatusEl = document.getElementById('today-proof-status-label');
        if (tStatusEl) {
            tStatusEl.innerHTML = isCloseNeg
                ? (isCompany ? '⚠️ Deficit' : '⚠️ Overdraft (Due)')
                : 'Available Closing Bal';
            tStatusEl.style.color = isCloseNeg ? '#FCA5A5' : '#CBD5E1';
        }
    }
    const tCloseTitle = document.getElementById('today-proof-closing-title');
    if (tCloseTitle) {
        tCloseTitle.innerText = isRange
            ? `💰 Closing Bal (${fmtShort(endD)})`
            : '💰 Closing Balance';
    }

    // Update Timestamp
    const tTimeEl = document.getElementById('today-proof-timestamp');
    if (tTimeEl) {
        tTimeEl.innerText = isRange
            ? `${isCompany ? 'Company' : 'TUHH-OD'} Statement · ${fmtShort(startD)} → ${fmtShort(endD)} · Refreshed ${nowTimeFmt}`
            : `${isCompany ? 'Company' : 'TUHH-OD'} Closing Statement · ${startFmt} (${isToday ? 'Today' : 'Closed Day'}) · Refreshed ${nowTimeFmt}`;
    }

    // Update Note / Narrative (Opening + Credit - Debit = Closing)
    const tNoteEl = document.getElementById('today-proof-note');
    if (tNoteEl) {
        tNoteEl.style.display = 'block';
        const isBalNeg = periodClosingBal < 0;
        const openFmt = `${periodOpeningBal < 0 ? '-₹' : '₹'}${Math.abs(periodOpeningBal).toLocaleString('en-IN')}`;
        const balFmt = `${isBalNeg ? '-₹' : '₹'}${Math.abs(periodClosingBal).toLocaleString('en-IN')}`;
        tNoteEl.style.background = isBalNeg ? '#FEF2F2' : '#ECFDF5';
        tNoteEl.style.color = isBalNeg ? '#991B1B' : '#065F46';
        tNoteEl.style.borderColor = isBalNeg ? '#FECACA' : '#A7F3D0';
        tNoteEl.innerHTML = `✅ <strong>${rangeFmt}:</strong> Opening <strong>${openFmt}</strong> + Credit <strong style="color:#15803D">₹${periodInflowAmt.toLocaleString('en-IN')}</strong> - Debit <strong style="color:#DC2626">₹${periodOutflowAmt.toLocaleString('en-IN')}</strong> = Closing <strong style="color:${isBalNeg ? '#DC2626' : '#15803D'}">${balFmt}</strong>`;
    }

    // Update Same-Day / Period Transactions preview inside Card 3
    const txnWrap = document.getElementById('today-proof-txns-list');
    if (txnWrap) {
        if (periodTxns.length === 0) {
            txnWrap.innerHTML = `<div style="text-align:center;padding:12px;color:#64748B;font-size:12px;background:#F8FAFC;border:1px dashed #CBD5E1;border-radius:8px;">No ${isCompany ? 'Company' : 'TUHH-OD'} transactions recorded for ${rangeFmt}.</div>`;
        } else {
            const escFn = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            txnWrap.innerHTML = `
                <div style="border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;background:#FFFFFF;">
                    <div style="background:#F8FAFC;padding:7px 12px;border-bottom:1px solid #E2E8F0;display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;color:#334155;">
                        <span>📋 ${isRange ? 'PERIOD TRANSACTIONS' : 'SAME-DAY TRANSACTIONS'} (${periodTxns.length})</span>
                        <span style="color:${isCompany ? '#EA580C' : '#3A071E'};font-weight:700;">${isCompany ? '🏢 Company Account Only (1-Dec Opening: ₹' + Number(window._tuhhCompanyDecOpeningBalance ?? 0).toLocaleString('en-IN') + ')' : '🏦 TUHH-OD Account Only'}</span>
                    </div>
                    <div style="max-height:220px;overflow-y:auto;">
                        ${periodTxns.map(t => `
                            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid #F1F5F9;font-size:12px;">
                                <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                                    <span style="padding:2px 6px;border-radius:4px;font-size:10px;font-weight:800;flex-shrink:0;background:${t.isDep ? '#DCFCE7' : '#FEE2E2'};color:${t.isDep ? '#15803D' : '#B91C1C'};">
                                        ${t.isDep ? 'CR +' : 'DR -'}
                                    </span>
                                    <div style="min-width:0;">
                                        <div style="color:#0F172A;font-weight:600;word-break:break-word;">${escFn(t.desc)}</div>
                                        ${isRange ? `<div style="font-size:10px;color:#64748B;">${escFn(t.date)}</div>` : ''}
                                    </div>
                                </div>
                                <div style="font-weight:800;white-space:nowrap;color:${t.isDep ? '#15803D' : '#DC2626'};">
                                    ${t.isDep ? '+' : '-'}₹${Number(t.amount || 0).toLocaleString('en-IN')}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
    }

    // Save global state for unified screenshot & WhatsApp
    window._tuhhOdBalanceState = {
        account,
        isCompany,
        isRange,
        startDate: startD,
        endDate: endD,
        startDateFmt: startFmt,
        endDateFmt: endFmt,
        rangeFmt: isRange ? `${fmtShort(startD)} → ${fmtShort(endD)}` : startFmt,
        selectedDate: endD,
        selectedDateFmt: isRange ? `${fmtShort(startD)} → ${fmtShort(endD)}` : startFmt,
        openingBalance: periodOpeningBal,
        closingBalance: periodClosingBal,
        totalInflow: periodInflowAmt,
        totalOutflow: periodOutflowAmt,
        netBalance: periodClosingBal,
        todayInflowAmt: periodInflowAmt,
        todayOutflowAmt: periodOutflowAmt,
        todayNetAmt: periodNetAmt,
        todayInflowsCount: activeSum.creditCount,
        todayOutflowsCount: activeSum.debitCount,
        periodInflowAmt,
        periodOutflowAmt,
        periodNetAmt,
        periodInflowsCount: activeSum.creditCount,
        periodOutflowsCount: activeSum.debitCount,
        periodTxns: periodTxns.slice(),
        odSummary,
        companySummary,
        isToday,
        dateFmt: isRange ? `${fmtShort(startD)} → ${fmtShort(endD)}` : startFmt,
        timeFmt: nowTimeFmt,
        latestActiveDate,
        localToday
    };

    // Update active pill button UI
    const bRange = document.getElementById('proofBtnRange');
    const bLatest = document.getElementById('proofBtnLatest');
    const bToday = document.getElementById('proofBtnToday');
    const cInput = document.getElementById('proofCustomDate');

    const activeAccent = isCompany ? '#EA580C' : '#3A071E';
    if (bRange) {
        bRange.style.background = isRange ? activeAccent : '#F1F5F9';
        bRange.style.color = isRange ? '#FFFFFF' : '#475569';
        bRange.style.border = isRange ? `1px solid ${activeAccent}` : '1px solid #CBD5E1';
        bRange.innerText = `📅 Range: ${fmtShort(startD)} → ${fmtShort(endD)}`;
    }
    if (bLatest) {
        const isLatest = (!isRange && startD === latestActiveDate);
        bLatest.style.background = isLatest ? activeAccent : '#F1F5F9';
        bLatest.style.color = isLatest ? '#FFFFFF' : '#475569';
        bLatest.style.border = isLatest ? `1px solid ${activeAccent}` : '1px solid #CBD5E1';
        bLatest.innerText = `⚡ ${fmtShort(latestActiveDate)} (Last Active)`;
    }
    if (bToday) {
        const isCurToday = (!isRange && startD === localToday);
        bToday.style.background = isCurToday ? activeAccent : '#F1F5F9';
        bToday.style.color = isCurToday ? '#FFFFFF' : '#475569';
        bToday.style.border = isCurToday ? `1px solid ${activeAccent}` : '1px solid #CBD5E1';
        bToday.innerText = `📅 Today (${fmtShort(localToday)})`;
    }
    if (cInput && !isRange && cInput.value !== startD) {
        cInput.value = startD;
    }
};

// 3.8. Company Account Ledger Data Engine (Guest Credits + OD Returns - Company Debits - OD Deposits)
async function getCompanyLedgerData(supabaseClient, customStartDate, customEndDate) {
    const client = supabaseClient || window.sb || window.supabaseClient || window.supabase;
    if (!client) return { txns: [], totalInflow: 0, totalOutflow: 0, netBalance: 0, openingBalance: 0 };

    const cycle = window._tuhhOdCycle || (new Date() >= new Date('2026-12-01') ? 'dec2026' : 'sep2026');
    const isDecCycle = customStartDate ? (customStartDate >= '2026-12-01') : (cycle === 'dec2026');
    const CHECKPOINT_START = isDecCycle ? "2026-12-01" : "2026-09-17";
    const startDate = customStartDate || CHECKPOINT_START;
    const endDate = customEndDate || (isDecCycle ? null : (cycle === 'dec2026' ? '2026-11-30' : null));

    let compQPay = client.from('payment_history')
        .select('id, amount, payment_date, payment_mode, received_by, notes, booking_id, verification_status, guest_register(guest_name, rooms(nickname, unit_no))')
        .neq('verification_status', 'rejected')
        .gte('payment_date', CHECKPOINT_START);
    if (endDate) compQPay = compQPay.lte('payment_date', endDate);

    let compQCa = client.from('company_advances').select('*').gte('advance_date', CHECKPOINT_START);
    if (endDate) compQCa = compQCa.lte('advance_date', endDate);

    let compQReimb = client.from('reimbursements').select('*').gte('expense_date', CHECKPOINT_START);
    if (endDate) compQReimb = compQReimb.lte('expense_date', endDate);

    let compQMaint = client.from('maintenance_log').select('*').gt('cost', 0).gte('reported_date', CHECKPOINT_START);
    if (endDate) compQMaint = compQMaint.lte('reported_date', endDate);

    let compQLaund = client.from('laundry_payments').select('*, laundry_records(record_date, vendor_name, room_id, notes)').gte('payment_date', CHECKPOINT_START);
    if (endDate) compQLaund = compQLaund.lte('payment_date', endDate);

    let compQAdv = client.from('advance_tracker').select('*, employees(name)').gte('date_given', CHECKPOINT_START);
    if (endDate) compQAdv = compQAdv.lte('date_given', endDate);

    const [
        { data: pays },
        { data: caList },
        { data: exps },
        { data: maints },
        { data: launds },
        { data: advs }
    ] = await Promise.all([compQPay, compQCa, compQReimb, compQMaint, compQLaund, compQAdv]);

    const allCycleTxns = [];
    const isOdSrc = s => {
        const u = String(s || '').trim().toUpperCase();
        return u.includes('OD') || u.includes('UHHS') || u.includes('TUHH');
    };
    const isCompExpSrc = s => {
        const u = String(s || '').trim().toUpperCase();
        return u === 'COMPANY' || u === 'FIROZ';
    };

    // Credits: Guest payments received into Company / Firoz / Owners / Airbnb (excluding UHHS-OD)
    (pays || []).forEach(p => {
        if (isOdSrc(p.received_by)) return;
        const guest = p.guest_register?.guest_name || 'Guest';
        const r = p.guest_register?.rooms;
        const roomStr = r ? (r.nickname ? `${r.nickname}${r.unit_no ? ' (' + r.unit_no + ')' : ''}` : (r.unit_no || '')) : '';
        const mode = p.payment_mode || 'UPI';
        const rec = p.received_by ? ` · ${p.received_by}` : '';
        allCycleTxns.push({
            id: 'cpay_' + p.id,
            db_id: p.id,
            booking_id: p.booking_id,
            source: 'payment_history',
            date: p.payment_date,
            type: 'CREDIT',
            desc: `Guest Payment: ${guest}${roomStr ? ' - ' + roomStr : ''} [${mode}${rec}]`,
            amount: parseFloat(p.amount || 0),
            isDep: true
        });
    });

    // Company Advances: Returns from TUHH-OD are Credits; Deposits to TUHH-OD are Debits
    (caList || []).forEach(ca => {
        const isReturn = ca.given_by === 'UHHS-OD' || ca.status === 'Returned' || ca.status === 'Handover';
        const isDepositToOd = !isReturn && (ca.payment_source === 'UHHS-OD' || ca.given_to === 'UHHS-OD');
        if (isReturn) {
            allCycleTxns.push({
                id: 'cret_' + ca.id,
                db_id: ca.id,
                source: 'company_advances',
                date: ca.advance_date,
                type: 'CREDIT',
                desc: `Return from TUHH-OD: ${ca.purpose || ca.given_to || 'Returned to Company'}`,
                amount: parseFloat(ca.amount_given || 0),
                isDep: true
            });
        } else if (isDepositToOd) {
            allCycleTxns.push({
                id: 'cdep_' + ca.id,
                db_id: ca.id,
                source: 'company_advances',
                date: ca.advance_date,
                type: 'DEBIT',
                desc: `Transfer to TUHH-OD: ${ca.purpose || ('Deposited by ' + (ca.given_by || 'Firoz'))}`,
                amount: parseFloat(ca.amount_given || 0),
                isDep: false
            });
        }
    });

    // Debits: Company-paid expenses, maintenance, laundry, staff advances
    (exps || []).filter(e => isCompExpSrc(e.payment_source || e.paid_by)).forEach(e => {
        allCycleTxns.push({
            id: 'cexp_' + e.id,
            source: 'reimbursements',
            date: e.expense_date,
            type: 'DEBIT',
            desc: `Expense: ${e.category || ''}${e.description ? ' - ' + e.description : ''}`,
            amount: parseFloat(e.amount || 0),
            isDep: false
        });
    });

    (maints || []).filter(m => isCompExpSrc(m.payment_source || m.paid_by)).forEach(m => {
        allCycleTxns.push({
            id: 'cmnt_' + m.id,
            source: 'maintenance_log',
            date: m.reported_date,
            type: 'DEBIT',
            desc: `Maintenance: ${m.issue_type || 'Repair'}${m.description ? ' - ' + m.description : ''}`,
            amount: parseFloat(m.cost || 0),
            isDep: false
        });
    });

    (launds || []).filter(l => isCompExpSrc(l.payment_source || l.paid_by)).forEach(l => {
        allCycleTxns.push({
            id: 'clnd_' + l.id,
            source: 'laundry_payments',
            date: l.payment_date,
            type: 'DEBIT',
            desc: formatLaundryLedgerDesc(l),
            amount: parseFloat(l.amount || 0),
            isDep: false
        });
    });

    (advs || []).filter(a => isCompExpSrc(a.paid_by)).forEach(a => {
        const staffName = a.employees?.name || 'Staff';
        allCycleTxns.push({
            id: 'cadv_' + a.id,
            source: 'advance_tracker',
            date: a.date_given,
            type: 'DEBIT',
            desc: `Staff Advance (${staffName}): ${a.reason || 'Advance'}`,
            amount: parseFloat(a.advance_amount || 0),
            isDep: false
        });
    });

    const baseCompanyOpening = isDecCycle ? Number(window._tuhhCompanyDecOpeningBalance ?? DEFAULT_DEC_COMPANY_OPENING_BALANCE) : 0;
    const priorTxns = allCycleTxns.filter(t => t.date && String(t.date).slice(0, 10) < startDate);
    const openingBalance = baseCompanyOpening + priorTxns.reduce((s, t) => s + (t.isDep ? t.amount : -t.amount), 0);
    const txns = allCycleTxns.filter(t => !t.date || String(t.date).slice(0, 10) >= startDate);

    if (baseCompanyOpening !== 0 && startDate <= CHECKPOINT_START) {
        txns.push({
            id: 'comp_op_bal_' + CHECKPOINT_START,
            date: CHECKPOINT_START,
            type: 'OPENING_BAL',
            desc: `🏢 1-Dec-2026 Company Opening Balance`,
            amount: Math.abs(baseCompanyOpening),
            isDep: baseCompanyOpening >= 0,
            isOpening: true
        });
    }

    txns.sort((a, b) => new Date(b.date) - new Date(a.date));

    const totalInflow = txns.filter(t => t.isDep && !t.isOpening).reduce((s, t) => s + t.amount, 0);
    const totalOutflow = txns.filter(t => !t.isDep && !t.isOpening).reduce((s, t) => s + t.amount, 0);
    const netBalance = openingBalance + totalInflow - totalOutflow;

    return { txns, totalInflow, totalOutflow, netBalance, openingBalance };
}

async function calculateLiveCompanyBalance(supabaseClient) {
    const client = supabaseClient || window.sb || window.supabaseClient || window.supabase;
    if (!client) return { inflow: 0, outflow: 0, balance: 0, txns: [] };
    try {
        if (!window._tuhhOdDecConfigLoaded) {
            await loadOdDecConfig(client);
        }
        const { txns, totalInflow, totalOutflow, netBalance } = await getCompanyLedgerData(client);
        window._tuhhCompanyTxns = txns;
        window._tuhhCompanyInflow = totalInflow;
        window._tuhhCompanyOutflow = totalOutflow;
        window._tuhhCompanyNetBalance = netBalance;
        window._tuhhCompanyLoaded = true;
        return { inflow: totalInflow, outflow: totalOutflow, balance: netBalance, txns };
    } catch (e) {
        console.warn('Error calculating Company balance:', e);
        return { inflow: 0, outflow: 0, balance: 0, txns: [] };
    }
}

// 4. Live UHHS-OD Balance Calculator & DOM Synchronizer
async function calculateLiveODBalance(supabaseClient) {
    const client = supabaseClient || window.sb || window.supabaseClient || window.supabase;
    if (!client) return { inflow: 0, outflow: 0, balance: 0 };

    try {
        await loadOdDecConfig(client);

        const cycle = window._tuhhOdCycle || (new Date() >= new Date('2026-12-01') ? 'dec2026' : 'sep2026');
        const isDecCycle = (cycle === 'dec2026');
        const startDate = isDecCycle ? "2026-12-01" : "2026-09-17";
        const endDate = isDecCycle ? null : (new Date() >= new Date('2026-12-01') ? "2026-11-30" : null);

        // 🏦 CRITICAL RULE: Calculates based on selected active cycle (or defaults to 1-Dec when reached)
        const ledgerRes = await getLedgerData(
            client, 
            startDate, 
            endDate, 
            isDecCycle ? Number(window._tuhhDecOpeningBalance ?? DEFAULT_DEC_OD_OPENING_BALANCE) : null
        );
        const { txns, totalInflow, totalOutflow, netBalance, openingBalance = 0, secCollected = 0, secRefunded = 0 } = ledgerRes;
        const totalAvailable = Number(openingBalance || 0) + Number(totalInflow || 0);

        // Update Claims Manager Inflow / Outflow Sub-elements if present (Operational Only — Security Deposit is Record Only)
        const opEl = document.getElementById('claims-od-opening');
        if (opEl) opEl.innerText = `₹${Number(openingBalance || 0).toLocaleString('en-IN')}`;
        const inEl = document.getElementById('claims-od-inflow');
        if (inEl) inEl.innerText = `₹${totalInflow.toLocaleString('en-IN')}`;
        const availEl = document.getElementById('claims-od-total-avail');
        if (availEl) availEl.innerText = `₹${totalAvailable.toLocaleString('en-IN')}`;
        const outEl = document.getElementById('claims-od-outflow');
        if (outEl) outEl.innerText = `₹${totalOutflow.toLocaleString('en-IN')}`;
        const formEl = document.getElementById('claims-od-formula-pill');
        if (formEl) {
            const bStr = (netBalance < 0 ? '-₹' : '₹') + Math.abs(netBalance).toLocaleString('en-IN');
            formEl.innerHTML = `💡 Clear Hisab: Opening ₹${Number(openingBalance || 0).toLocaleString('en-IN')} + Paisa Mila ₹${totalInflow.toLocaleString('en-IN')} = Total ₹${totalAvailable.toLocaleString('en-IN')} − Expenses ₹${totalOutflow.toLocaleString('en-IN')} = <span style="color:${netBalance < 0 ? '#DC2626' : '#0F766E'};">Bacha Balance ${bStr}</span>`;
        }
        const secEl = document.getElementById('claims-od-sec-note');
        if (secEl) {
            if (secCollected > 0 || secRefunded > 0) {
                const secNet = secCollected - secRefunded;
                secEl.style.display = 'block';
                secEl.innerHTML = `🛡️ <strong>Security Deposit Custody (Record Only — Not Income / Not Expense):</strong> Collected ₹${secCollected.toLocaleString('en-IN')} · Refunded ₹${secRefunded.toLocaleString('en-IN')} · Held in OD: ₹${secNet.toLocaleString('en-IN')}`;
            } else {
                secEl.style.display = 'none';
            }
        }

        // Update banner titles & subtitles if present
        const titleEl = document.getElementById('claims-od-banner-title');
        if (titleEl) {
            titleEl.innerText = isDecCycle ? 'TUHH-OD Account (Cycle 2: 1-Dec-2026 Onwards)' : 'TUHH-OD Account (Cycle 1: Sep–Nov 2026)';
        }
        const subEl = document.getElementById('claims-od-banner-subtitle');
        if (subEl) {
            subEl.innerText = isDecCycle
                ? `Active New Account · Fresh ledger starting 1-Dec-2026 · OD Opening: ₹${Number(window._tuhhDecOpeningBalance ?? DEFAULT_DEC_OD_OPENING_BALANCE).toLocaleString('en-IN')} · Company Opening: ₹${Number(window._tuhhCompanyDecOpeningBalance ?? 0).toLocaleString('en-IN')}`
                : 'Settled historical cycle: 17-Sep to 30-Nov 2026 (Opening Balance: ₹0)';
        }

        const bannerCard = document.querySelector('.claims-od-banner');
        if (bannerCard) {
            if (netBalance < 0) {
                bannerCard.style.background = '#FFF5F5';
                bannerCard.style.borderColor = '#FECACA';
            } else {
                bannerCard.style.background = '#F0FDF4';
                bannerCard.style.borderColor = '#86EFAC';
            }
        }

        // Store ledger state globally for daily statement & export
        window._tuhhAllTxns = txns;
        window._tuhhTotalInflow = totalInflow;
        window._tuhhTotalOutflow = totalOutflow;
        window._tuhhNetBalance = netBalance;

        // Also keep Company ledger fresh in background (and await if Company tab is active)
        if (window._proofStatementAccount === 'company') {
            await calculateLiveCompanyBalance(client);
        } else {
            calculateLiveCompanyBalance(client).catch(() => {});
        }

        // Render closing statement with smart date fallback
        if (typeof window.renderClosingStatementForDate === 'function') {
            window.renderClosingStatementForDate();
        }

        const bannerElements = [
            document.getElementById('uhhs-od-balance-display'),
            document.getElementById('claims-od-banner-bal'),
            document.querySelector('.claims-od-bal-value')
        ];

        bannerElements.forEach(el => {
            if (el) {
                if (el.id === 'claims-od-banner-bal' || el.classList?.contains('claims-od-bal-value')) {
                    const prefix = netBalance < 0 ? '-₹' : '₹';
                    const absVal = Math.abs(netBalance).toLocaleString('en-IN');
                    el.innerText = `${prefix}${absVal}`;
                    el.style.color = netBalance >= 0 ? '#15803D' : '#DC2626';
                } else {
                    const isNegative = netBalance < 0;
                    el.innerHTML = `
                        <div style="padding:14px; border-radius:10px; background:${isNegative ? '#fff5f5' : '#f0fff4'}; border:1.5px solid ${isNegative ? '#dc3545' : '#198754'}; margin-bottom:12px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                                <div>
                                    <div style="font-size:12px; font-weight:700; color:#555; text-transform:uppercase;">🏦 TUHH-OD ACCOUNT BALANCE</div>
                                    <div style="font-size:24px; font-weight:800; color:${isNegative ? '#dc3545' : '#198754'}; margin-top:2px;">
                                        ${netBalance < 0 ? '-₹' : '₹'}${Math.abs(netBalance).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                                    </div>
                                </div>
                                <div style="display:flex; gap:8px; align-items:center;">
                                    <button onclick="window.cbDepositToODModal()" style="padding:8px 12px; background:#10B981; color:#fff; border:none; border-radius:6px; font-weight:700; font-size:12px; cursor:pointer;">
                                        📥 + Deposit Funds
                                    </button>
                                    <button onclick="window.cbReturnFromODModal()" style="padding:8px 12px; background:#EF4444; color:#fff; border:none; border-radius:6px; font-weight:700; font-size:12px; cursor:pointer;">
                                        💸 Return to Company
                                    </button>
                                </div>
                            </div>
                            <div style="font-size:11px; color:#666; margin-top:6px; border-top:1px solid ${isNegative ? '#fecdd3' : '#bbf7d0'}; padding-top:6px;">
                                Inflow: <b>₹${totalInflow.toLocaleString('en-IN')}</b> | Outflow: <b>₹${totalOutflow.toLocaleString('en-IN')}</b>
                                ${isNegative ? ' — <b style="color:#dc3545;">(OD Running in Deficit)</b>' : ' — <b style="color:#198754;">(In Surplus)</b>'}
                            </div>
                        </div>
                    `;
                }
            }
        });

        return { inflow: totalInflow, outflow: totalOutflow, balance: netBalance, count: txns.length, txns };
    } catch (error) {
        console.error("Error calculating OD balance:", error);
        return { inflow: 0, outflow: 0, balance: 0, txns: [] };
    }
}

// Global Manager Export
window.UHHSODManager = {
    getDropdownHTML: getPaymentSourceDropdownHTML,
    getBadge: getPaymentSourceBadge,
    calculateBalance: calculateLiveODBalance,
    calculateCompanyBalance: calculateLiveCompanyBalance,
    getDeposits: getAllODDeposits,
    getLedgerData: getLedgerData,
    getCompanyLedgerData: getCompanyLedgerData
};

// =========================================================================
// 📡 Cross-module "data changed" broadcaster — lets Claims Manager (and
// Cash Book) auto-refresh whenever an expense/maintenance/laundry/advance/
// deposit is saved, edited or deleted anywhere in the app.
// =========================================================================
window.notifyDataChanged = function() {
    try {
        window.dispatchEvent(new CustomEvent('uhhs:dataChanged'));
    } catch (e) { /* no-op */ }
};

// =========================================================================
// 📥 GLOBAL MODAL: Deposit Funds into UHHS-OD Account
// =========================================================================
// =========================================================================
window.cbDepositToODModal = function(defaultSender = 'Aniket', defaultAmount = '') {
    const oldModal = document.querySelector('.od-deposit-modal-overlay');
    if (oldModal) oldModal.remove();

    const localToday = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();

    const modal = document.createElement('div');
    modal.className = 'modal-overlay od-deposit-modal-overlay';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.75);display:flex;align-items:center;justify-content:center;z-index:9999999;padding:14px;overflow-y:auto;-webkit-overflow-scrolling:touch;backdrop-filter:blur(4px);box-sizing:border-box;';
    modal.onclick = e => { if (e.target === modal) modal.remove(); };
    
    modal.innerHTML = `
        <div class="modal-box" style="background:#fff;border-radius:16px;padding:22px;max-width:480px;width:100%;max-height:92vh;overflow-y:auto;-webkit-overflow-scrolling:touch;box-shadow:0 20px 40px rgba(0,0,0,0.3);margin:auto;box-sizing:border-box;border:1px solid #e2e8f0;" onclick="event.stopPropagation()">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;border-bottom:1px solid #e2e8f0;padding-bottom:12px;">
                <h3 style="margin:0;font-size:18px;color:#059669;font-weight:800;display:flex;align-items:center;gap:6px;">
                    <span>🏦</span> Deposit to TUHH-OD
                </h3>
                <button type="button" onclick="this.closest('.modal-overlay').remove()" style="background:#f1f5f9;border:none;border-radius:50%;width:32px;height:32px;font-size:18px;cursor:pointer;color:#64748b;display:flex;align-items:center;justify-content:center;font-weight:700;">✕</button>
            </div>
            
            <div style="background:#ecfdf5;padding:10px 12px;border-radius:10px;font-size:12.5px;color:#065f46;margin-bottom:14px;border:1px solid #a7f3d0;line-height:1.4;">
                Deposit cash or UPI funds (e.g. from Aniket, Firoz, or Owner) into Overdraft Account to settle balance.
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#1e293b;">Deposit Date *</label>
                <input id="odDepDate" type="date" value="${localToday}" style="width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:16px;box-sizing:border-box;">
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#1e293b;">Amount (₹) *</label>
                <input id="odDepAmt" type="number" min="1" step="any" placeholder="e.g. 1500" value="${defaultAmount || ''}" style="width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:18px;font-weight:800;color:#059669;box-sizing:border-box;">
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
                    <button type="button" onclick="document.getElementById('odDepAmt').value='1500'" style="padding:4px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;font-size:11.5px;font-weight:700;cursor:pointer;color:#334155;">₹1,500</button>
                    <button type="button" onclick="document.getElementById('odDepAmt').value='2000'" style="padding:4px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;font-size:11.5px;font-weight:700;cursor:pointer;color:#334155;">₹2,000</button>
                    <button type="button" onclick="document.getElementById('odDepAmt').value='5000'" style="padding:4px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;font-size:11.5px;font-weight:700;cursor:pointer;color:#334155;">₹5,000</button>
                    <button type="button" onclick="document.getElementById('odDepAmt').value='10000'" style="padding:4px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;font-size:11.5px;font-weight:700;cursor:pointer;color:#334155;">₹10,000</button>
                </div>
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#1e293b;">Payment Mode *</label>
                <select id="odDepMode" style="width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:16px;box-sizing:border-box;background:#fff;">
                    <option value="UPI">UPI Transfer</option>
                    <option value="CASH">Cash Deposit</option>
                    <option value="BANK">Direct Net Banking / NEFT</option>
                </select>
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#1e293b;">Sender / Deposited By *</label>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:7px;">
                    <button type="button" onclick="document.getElementById('odDepFrom').value='Aniket'" style="padding:4px 10px;background:#FFFBEB;border:1px solid #B5892D;border-radius:14px;font-size:12px;font-weight:700;cursor:pointer;color:#3A071E;">👤 Aniket</button>
                    <button type="button" onclick="document.getElementById('odDepFrom').value='Firoz'" style="padding:4px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;font-size:12px;font-weight:600;cursor:pointer;color:#334155;">👤 Firoz</button>
                    <button type="button" onclick="document.getElementById('odDepFrom').value='Shahenshah'" style="padding:4px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;font-size:12px;font-weight:600;cursor:pointer;color:#334155;">👤 Shahenshah</button>
                    <button type="button" onclick="document.getElementById('odDepFrom').value='Yash'" style="padding:4px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;font-size:12px;font-weight:600;cursor:pointer;color:#334155;">👤 Yash</button>
                    <button type="button" onclick="document.getElementById('odDepFrom').value='Owner'" style="padding:4px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;font-size:12px;font-weight:600;cursor:pointer;color:#334155;">👤 Owner</button>
                </div>
                <input id="odDepFrom" type="text" value="${defaultSender || 'Aniket'}" placeholder="Sender name" style="width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:16px;box-sizing:border-box;">
            </div>

            <div class="form-group" style="margin-bottom:16px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#1e293b;">Reference Note / Remarks</label>
                <input id="odDepNote" placeholder="e.g. Balance deposit / cash settlement" style="width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:16px;box-sizing:border-box;">
            </div>

            <div style="display:flex;gap:10px;">
                <button type="button" onclick="this.closest('.modal-overlay').remove()" style="flex:1;padding:12px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:8px;font-weight:700;font-size:15px;cursor:pointer;">
                    Cancel
                </button>
                <button type="button" onclick="window.cbSaveODDeposit()" style="flex:2;padding:12px;background:#059669;color:#fff;border:none;border-radius:8px;font-weight:800;font-size:15px;cursor:pointer;box-shadow:0 4px 12px rgba(5,150,105,0.3);">
                    💾 Save Deposit
                </button>
            </div>
            <div id="odDepErr" style="margin-top:10px;color:#dc3545;font-size:13px;font-weight:700;text-align:center;"></div>
        </div>
    `;
    document.body.appendChild(modal);
};

// Save OD Deposit Controller (Dual-Layer: LocalStorage + Supabase)
window.cbSaveODDeposit = async function() {
    if (window._isSavingODDeposit) return;
    window._isSavingODDeposit = true;

    const btn = document.querySelector('button[onclick*="cbSaveODDeposit"]');
    if (btn) {
        btn.disabled = true;
        btn.innerText = "⏳ Saving Deposit...";
    }

    const client = window.sb || window.supabaseClient || window.supabase;
    const date = document.getElementById('odDepDate').value;
    const amount = parseFloat(document.getElementById('odDepAmt').value) || 0;
    const mode = document.getElementById('odDepMode').value;
    const sender = document.getElementById('odDepFrom').value.trim();
    const note = document.getElementById('odDepNote').value.trim();
    const errDiv = document.getElementById('odDepErr');

    if (amount <= 0 || isNaN(amount)) {
        if (errDiv) errDiv.innerText = "⚠️ Please enter a valid positive amount!";
        if (btn) { btn.disabled = false; btn.innerText = "💾 Save Deposit"; }
        window._isSavingODDeposit = false;
        return;
    }
    if (!sender) {
        if (errDiv) errDiv.innerText = "⚠️ Sender name is required!";
        if (btn) { btn.disabled = false; btn.innerText = "💾 Save Deposit"; }
        window._isSavingODDeposit = false;
        return;
    }

    try {
        if (client) {
            // Save directly to Supabase company_advances (primary cloud store)
            const { data: caSaved, error: dbErr } = await client.from('company_advances').insert([{
                advance_date: date,
                amount_given: amount,
                given_by: sender,
                given_to: 'UHHS-OD',
                purpose: `Funds added by ${sender} via ${mode}${note ? ' - ' + note : ''}`,
                payment_source: 'UHHS-OD',
                status: 'Active',
                notes: note || 'UHHS-OD Deposit'
            }]).select();

            if (dbErr) {
                console.error('Company advances deposit insert error:', dbErr);
                throw dbErr;
            }
        }

        // Purge old local storage cache so it never collides with DB
        setLocalODDeposits([]);

        // Close deposit modal & notify
        document.querySelector('.od-deposit-modal-overlay')?.remove();
        if (window.fsn?.success) {
            fsn.success('Success', `🏦 ₹${amount.toLocaleString('en-IN')} deposited to TUHH-OD!`);
        } else {
            alert(`✅ ₹${amount.toLocaleString('en-IN')} deposited to TUHH-OD!`);
        }

        // Refresh UI & Balance
        if (window.UHHSODManager) window.UHHSODManager.calculateBalance(client);
        if (typeof window.loadClaimsData === 'function') window.loadClaimsData();
        if (typeof window.renderCashBook === 'function') window.renderCashBook();
        if (typeof window.showUhhsStatementModal === 'function') {
            const modal = document.querySelector('#uhhsLedgerModalOverlay');
            if (modal) { modal.remove(); window.showUhhsStatementModal(); }
        }
        if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
    } catch (saveErr) {
        alert('❌ Error saving deposit: ' + (saveErr.message || saveErr));
    } finally {
        window._isSavingODDeposit = false;
    }
};

// =========================================================================
// 💸 GLOBAL MODAL: Return / Handover Funds to Company (from UHHS-OD)
// =========================================================================
window.cbReturnFromODModal = function() {
    const oldModal = document.querySelector('.od-return-modal-overlay');
    if (oldModal) oldModal.remove();

    const localToday = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();

    const modal = document.createElement('div');
    modal.className = 'modal-overlay od-return-modal-overlay';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.75);display:flex;align-items:center;justify-content:center;z-index:9999999;padding:14px;overflow-y:auto;-webkit-overflow-scrolling:touch;backdrop-filter:blur(4px);box-sizing:border-box;';
    modal.onclick = e => { if (e.target === modal) modal.remove(); };

    modal.innerHTML = `
        <div class="modal-box" style="background:#fff;border-radius:16px;padding:22px;max-width:480px;width:100%;max-height:92vh;overflow-y:auto;-webkit-overflow-scrolling:touch;box-shadow:0 20px 40px rgba(0,0,0,0.3);margin:auto;box-sizing:border-box;border:1px solid #e2e8f0;" onclick="event.stopPropagation()">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;border-bottom:1px solid #e2e8f0;padding-bottom:12px;">
                <h3 style="margin:0;font-size:18px;color:#dc2626;font-weight:800;display:flex;align-items:center;gap:6px;">
                    <span>💸</span> Return Funds to Company
                </h3>
                <button type="button" onclick="this.closest('.modal-overlay').remove()" style="background:#f1f5f9;border:none;border-radius:50%;width:32px;height:32px;font-size:18px;cursor:pointer;color:#64748b;display:flex;align-items:center;justify-content:center;font-weight:700;">✕</button>
            </div>

            <div style="background:#fef2f2;padding:10px 12px;border-radius:10px;font-size:12.5px;color:#991b1b;margin-bottom:14px;border:1px solid #fecaca;line-height:1.4;">
                Record funds returned from TUHH-OD back to Company or Firoz. This reduces your TUHH-OD balance.
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#1e293b;">Date *</label>
                <input id="odRetDate" type="date" value="${localToday}" style="width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:16px;box-sizing:border-box;">
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#1e293b;">Amount (₹) *</label>
                <input id="odRetAmt" type="number" min="1" step="any" placeholder="e.g. 10000" style="width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:18px;font-weight:800;color:#dc2626;box-sizing:border-box;">
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#1e293b;">Transfer Mode *</label>
                <select id="odRetMode" style="width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:16px;box-sizing:border-box;background:#fff;">
                    <option value="UPI">UPI Transfer</option>
                    <option value="BANK">Bank Transfer / NEFT</option>
                    <option value="CASH">Cash Handover</option>
                </select>
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#1e293b;">Returned To *</label>
                <select id="odRetTo" style="width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:16px;box-sizing:border-box;background:#fff;">
                    <option value="FIROZ">👤 Firoz Ahmad</option>
                    <option value="COMPANY">🏢 Company Bank Account</option>
                </select>
            </div>

            <div class="form-group" style="margin-bottom:16px;">
                <label style="font-weight:700;font-size:13px;display:block;margin-bottom:5px;color:#1e293b;">Reference Note / Remarks</label>
                <input id="odRetNote" placeholder="e.g. Returned guest excess / rent funds" style="width:100%;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:16px;box-sizing:border-box;">
            </div>

            <div style="display:flex;gap:10px;">
                <button type="button" onclick="this.closest('.modal-overlay').remove()" style="flex:1;padding:12px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;border-radius:8px;font-weight:700;font-size:15px;cursor:pointer;">
                    Cancel
                </button>
                <button type="button" onclick="window.cbSaveODReturn()" style="flex:2;padding:12px;background:#dc2626;color:#fff;border:none;border-radius:8px;font-weight:800;font-size:15px;cursor:pointer;box-shadow:0 4px 12px rgba(220,38,38,0.3);">
                    💾 Save Return
                </button>
            </div>
            <div id="odRetErr" style="margin-top:10px;color:#dc3545;font-size:13px;font-weight:700;text-align:center;"></div>
        </div>
    `;
    document.body.appendChild(modal);
};

window.cbSaveODReturn = async function() {
    if (window._isSavingODReturn) return;
    window._isSavingODReturn = true;

    const btn = document.querySelector('button[onclick*="cbSaveODReturn"]');
    if (btn) {
        btn.disabled = true;
        btn.innerText = "⏳ Saving Return...";
    }

    const client = window.sb || window.supabaseClient || window.supabase;
    const date = document.getElementById('odRetDate').value;
    const amount = parseFloat(document.getElementById('odRetAmt').value) || 0;
    const mode = document.getElementById('odRetMode').value;
    const target = document.getElementById('odRetTo').value.trim();
    const note = document.getElementById('odRetNote').value.trim();
    const errDiv = document.getElementById('odRetErr');

    if (amount <= 0 || isNaN(amount)) {
        if (errDiv) errDiv.innerText = "⚠️ Please enter a valid positive amount!";
        if (btn) { btn.disabled = false; btn.innerText = "💾 Save Return & Update Balance"; }
        window._isSavingODReturn = false;
        return;
    }

    try {
        if (client) {
            // 1. Insert into company_advances as a Return
            const { error: dbErr } = await client.from('company_advances').insert([{
                advance_date: date,
                amount_given: amount,
                given_by: 'UHHS-OD',
                given_to: target || 'Company',
                purpose: `Funds returned to ${target || 'Company'} via ${mode}${note ? ' - ' + note : ''}`,
                payment_source: 'UHHS-OD',
                status: 'Returned',
                notes: note || 'Funds returned to company'
            }]);

            if (dbErr) throw dbErr;

            // 2. If mode is CASH, also log in cash_handovers for Cash Book transparency
            if (mode === 'CASH') {
                try {
                    await client.from('cash_handovers').insert([{
                        from_person: 'UHHS-OD',
                        to_person: target === 'FIROZ' ? 'Firoz' : 'Company',
                        amount: amount,
                        handover_date: date,
                        notes: `Cash return from UHHS-OD | ${note || ''}`,
                        created_by: window.SESSION?.userId || null
                    }]);
                } catch (e) {
                    console.warn('cash_handovers sync note:', e.message);
                }
            }
        }

        document.querySelector('.od-return-modal-overlay')?.remove();
        if (window.fsn?.success) {
            fsn.success('Success', `💸 ₹${amount.toLocaleString('en-IN')} returned to ${target}!`);
        } else {
            alert(`✅ ₹${amount.toLocaleString('en-IN')} returned to ${target}!`);
        }

        // Refresh UI & Balance
        if (window.UHHSODManager) window.UHHSODManager.calculateBalance(client);
        if (typeof window.loadClaimsData === 'function') window.loadClaimsData();
        if (typeof window.renderCashBook === 'function') window.renderCashBook();
        if (typeof window.showUhhsStatementModal === 'function') {
            const modal = document.querySelector('#uhhsLedgerModalOverlay');
            if (modal) { modal.remove(); window.showUhhsStatementModal(); }
        }
        if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
    } catch (saveErr) {
        console.error('Error saving return:', saveErr);
        if (errDiv) errDiv.innerText = "❌ Save failed: " + (saveErr.message || saveErr);
        if (btn) { btn.disabled = false; btn.innerText = "💾 Save Return & Update Balance"; }
    } finally {
        window._isSavingODReturn = false;
    }
};

// =========================================================================
// ✏️ GLOBAL MODAL: Edit / Delete an existing UHHS-OD Deposit Entry
// =========================================================================
window.cbEditODDeposit = async function(id) {
    const client = window.sb || window.supabaseClient || window.supabase;
    let d = null;

    if (String(id).startsWith('sec_dep_') || String(id).startsWith('sec_ref_')) {
        const bkId = String(id).replace('sec_dep_', '').replace('sec_ref_', '');
        if (typeof window.showSecurityDepositModal === 'function') {
            window.showSecurityDepositModal(bkId);
        } else {
            alert('ℹ️ This is an auto-synced Guest Security Deposit. You can manage or refund this deposit directly in the Bookings manager.');
        }
        return;
    }

    if (String(id).startsWith('pay_')) {
        const payId = parseInt(id.replace('pay_', ''));
        const { data: p } = await client.from('payment_history')
            .select('*, guest_register(guest_name, phone, room_id, rooms(nickname, unit_no))')
            .eq('id', payId)
            .single();
        if (p) {
            const timeStr = window.formatDateTimeStamp ? window.formatDateTimeStamp(p.paid_at || p.created_at || p.payment_date, { withSeconds: true }) : (p.payment_date || '');
            const loggedBy = window._userNameCache?.[p.created_by] || (p.created_by ? 'Staff' : 'System');
            const guestName = p.guest_register?.guest_name || 'Guest';
            const roomName = p.guest_register?.rooms?.nickname || p.guest_register?.room_id || '';
            
            const actionModal = document.createElement('div');
            actionModal.className = 'modal-overlay';
            actionModal.style.zIndex = '99999';
            actionModal.onclick = (e) => { if (e.target === actionModal) actionModal.remove(); };
            actionModal.innerHTML = `
              <div class="modal-box" style="max-width:480px;padding:22px;border-radius:14px;box-shadow:0 20px 25px -5px rgba(0,0,0,0.2);">
                <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
                <div style="font-size:18px;font-weight:800;color:var(--dark);margin-bottom:12px;display:flex;align-items:center;gap:8px;">
                  <span>💳</span> Guest Payment Audit &amp; Actions
                </div>
                <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;font-size:13px;line-height:1.7;margin-bottom:14px;">
                  <div><strong>Booking ID:</strong> <span style="font-family:monospace;font-weight:700;">${p.booking_id}</span></div>
                  <div><strong>Guest:</strong> <strong>${guestName}</strong> ${p.guest_register?.phone ? `(${p.guest_register.phone})` : ''}</div>
                  <div><strong>Property:</strong> ${roomName}</div>
                  <div><strong>Amount:</strong> <span style="font-weight:800;color:#059669;font-size:15px;">₹${(p.amount || 0).toLocaleString('en-IN')}</span> via <strong>${p.payment_mode || 'UPI'}</strong></div>
                  <div><strong>Current Receiver:</strong> <span style="background:#FFFBEB;color:#3A071E;padding:2px 8px;border-radius:4px;font-weight:700;border:1px solid #FDE68A;">🏦 ${p.received_by || ''}</span></div>
                  <div style="border-top:1px dashed #CBD5E1;margin-top:6px;padding-top:6px;">
                    <div>🕒 <strong>Entry Timestamp:</strong> <span style="font-weight:700;color:#0F172A;">${timeStr}</span></div>
                    <div>✍️ <strong>Logged By:</strong> <span style="background:#FEF3C7;color:#92400E;padding:2px 6px;border-radius:4px;font-weight:700;">👤 ${loggedBy}</span></div>
                  </div>
                  ${p.notes ? `<div style="margin-top:4px;font-size:11.5px;color:#64748B;font-style:italic;background:#fff;padding:4px 8px;border-radius:4px;border-left:2px solid #CBD5E1;">"${p.notes}"</div>` : ''}
                </div>
                <div style="display:flex;flex-direction:column;gap:8px;">
                  <button type="button" onclick="this.closest('.modal-overlay').remove(); if(window.openBookingDrawer) window.openBookingDrawer('${p.booking_id}');" style="padding:11px;background:#3A071E;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-size:13px;">
                    📂 Open Booking Drawer
                  </button>
                  <button type="button" onclick="this.closest('.modal-overlay').remove(); if(window.editPayment) window.editPayment(${p.id}, '${p.booking_id}');" style="padding:11px;background:#F59E0B;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-size:13px;">
                    ✏️ Edit Payment / Reassign Receiver
                  </button>
                  <button type="button" onclick="this.closest('.modal-overlay').remove(); if(window.delPayment) window.delPayment(${p.id}, '${p.booking_id}');" style="padding:11px;background:#EF4444;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;font-size:13px;">
                    🗑️ Delete Invalid Payment
                  </button>
                </div>
              </div>
            `;
            document.body.appendChild(actionModal);
            return;
        }
        alert('ℹ️ This is an auto-synced Guest Booking Payment. Any changes to this payment in Bookings manager will automatically sync with UHHS-OD.');
        return;
    }

    if (String(id).startsWith('ret_')) {
        const retId = id.replace('ret_', '');
        if (confirm('Delete this Return to Company record? The amount will be added back to your TUHH-OD balance.')) {
            await client.from('company_advances').delete().eq('id', retId);
            if (window.fsn?.success) fsn.success('Deleted', 'Return record deleted');
            if (window.UHHSODManager) window.UHHSODManager.calculateBalance(client);
            if (typeof window.showUhhsStatementModal === 'function') {
                const m = document.querySelector('#uhhsLedgerModalOverlay');
                if (m) { m.remove(); window.showUhhsStatementModal(); }
            }
            if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
        }
        return;
    }

    // Check LocalStorage first
    const localList = getLocalODDeposits();
    d = localList.find(x => String(x.id) === String(id));

    if (!d && client) {
        if (String(id).startsWith('ca_')) {
            const realId = id.replace('ca_', '');
            try {
                const { data } = await client.from('company_advances').select('*').eq('id', realId).single();
                if (data) {
                    d = {
                        id: 'ca_' + data.id,
                        transaction_date: data.advance_date,
                        amount: data.amount_given,
                        payment_mode: 'UPI',
                        received_from: data.given_by || 'Firoz',
                        reference_note: data.notes || '',
                        description: data.purpose
                    };
                }
            } catch (e) {}
        } else {
            try {
                const { data } = await client.from('uhhs_od_account').select('*').eq('id', id).single();
                if (data) d = data;
            } catch (e) {}
        }
    }

    if (!d) {
        alert('❌ Deposit entry not found.');
        return;
    }

    const oldModal = document.querySelector('.od-edit-modal-overlay');
    if (oldModal) oldModal.remove();

    const modal = document.createElement('div');
    modal.className = 'modal-overlay od-edit-modal-overlay';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;z-index:9999999;padding:20px;backdrop-filter:blur(2px);';
    modal.onclick = e => { if (e.target === modal) modal.remove(); };

    modal.innerHTML = `
        <div class="modal-box" style="background:#fff;border-radius:12px;padding:22px;max-width:450px;width:100%;box-shadow:0 10px 25px rgba(0,0,0,0.2);" onclick="event.stopPropagation()">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid #eee;padding-bottom:10px;">
                <h3 style="margin:0;font-size:18px;color:#B5892D;font-weight:800;">✏️ Edit TUHH-OD Deposit</h3>
                <button onclick="this.closest('.modal-overlay').remove()" style="background:none;border:none;font-size:22px;cursor:pointer;color:#888;">✕</button>
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:600;font-size:13px;display:block;margin-bottom:4px;">Deposit Date *</label>
                <input id="odEditDate" type="date" value="${d.transaction_date}" style="width:100%;padding:9px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box;">
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:600;font-size:13px;display:block;margin-bottom:4px;">Amount (₹) *</label>
                <input id="odEditAmt" type="number" min="1" value="${d.amount}" style="width:100%;padding:9px;border:1px solid #ccc;border-radius:6px;font-size:16px;font-weight:700;box-sizing:border-box;">
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:600;font-size:13px;display:block;margin-bottom:4px;">Payment Mode</label>
                <select id="odEditMode" style="width:100%;padding:9px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box;">
                    <option value="UPI" ${d.payment_mode === 'UPI' ? 'selected' : ''}>UPI Transfer</option>
                    <option value="CASH" ${d.payment_mode === 'CASH' ? 'selected' : ''}>Cash Deposit</option>
                    <option value="BANK" ${d.payment_mode === 'BANK' ? 'selected' : ''}>Direct Net Banking / NEFT</option>
                </select>
            </div>

            <div class="form-group" style="margin-bottom:12px;">
                <label style="font-weight:600;font-size:13px;display:block;margin-bottom:4px;">Sender / Received From *</label>
                <input id="odEditFrom" type="text" value="${(d.received_from || '').replace(/"/g, '&quot;')}" style="width:100%;padding:9px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box;">
            </div>

            <div class="form-group" style="margin-bottom:16px;">
                <label style="font-weight:600;font-size:13px;display:block;margin-bottom:4px;">Reference Note / Remarks</label>
                <input id="odEditNote" value="${(d.reference_note || '').replace(/"/g, '&quot;')}" style="width:100%;padding:9px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box;">
            </div>

            <div style="display:flex;gap:8px;">
                <button onclick="window.cbSaveODEditDeposit('${id}')" style="flex:1;padding:12px;background:#B5892D;color:#fff;border:none;border-radius:8px;font-weight:700;font-size:15px;cursor:pointer;">💾 Save Changes</button>
                <button onclick="window.cbDeleteODDeposit('${id}')" style="flex:1;padding:12px;background:#DC2626;color:#fff;border:none;border-radius:8px;font-weight:700;font-size:15px;cursor:pointer;">🗑️ Delete</button>
            </div>
            <div id="odEditErr" style="margin-top:10px;color:#dc3545;font-size:12px;font-weight:600;text-align:center;"></div>
        </div>
    `;
    document.body.appendChild(modal);
};

window.cbSaveODEditDeposit = async function(id) {
    const client = window.sb || window.supabaseClient || window.supabase;
    const date = document.getElementById('odEditDate').value;
    const amount = parseFloat(document.getElementById('odEditAmt').value) || 0;
    const mode = document.getElementById('odEditMode').value;
    const sender = document.getElementById('odEditFrom').value.trim();
    const note = document.getElementById('odEditNote').value.trim();
    const errDiv = document.getElementById('odEditErr');

    if (amount <= 0 || isNaN(amount)) {
        errDiv.innerText = "⚠️ Please enter a valid positive amount!";
        return;
    }
    if (!sender) {
        errDiv.innerText = "⚠️ Sender name is required!";
        return;
    }

    // Update Supabase by exact ID
    if (client) {
        const dbId = String(id).startsWith('ca_') ? parseInt(id.replace('ca_', ''), 10) : parseInt(id, 10);
        if (!isNaN(dbId)) {
            try {
                await client.from('company_advances').update({
                    advance_date: date,
                    amount_given: amount,
                    given_by: sender,
                    purpose: `Funds added by ${sender} via ${mode}${note ? ' - ' + note : ''}`,
                    notes: note || 'UHHS-OD Deposit'
                }).eq('id', dbId);
            } catch (e) {
                console.error('Failed to update company_advances:', e);
            }
        }
    }

    setLocalODDeposits([]);

    document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
    if (window.fsn?.success) {
        fsn.success('Updated', '✅ Deposit updated!');
    } else {
        alert('✅ Deposit updated!');
    }

    if (window.UHHSODManager) window.UHHSODManager.calculateBalance(client);
    if (typeof window.loadClaimsData === 'function') window.loadClaimsData();
    if (typeof window.showUhhsStatementModal === 'function') window.showUhhsStatementModal();
    if (typeof window.renderCashBook === 'function') window.renderCashBook();
    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
};

window.cbDeleteODDeposit = async function(id) {
    if (String(id).startsWith('sec_dep_') || String(id).startsWith('sec_ref_')) {
        alert('ℹ️ This is an auto-synced Guest Security Deposit. To edit, refund or remove this deposit, update the booking in the Bookings manager.');
        return;
    }
    if (String(id).startsWith('pay_')) {
        alert('ℹ️ This is an auto-synced Guest Booking Payment. To delete or edit this payment, update the booking in the Bookings manager.');
        return;
    }
    if (!confirm('🗑️ Delete this deposit entry? This cannot be undone.')) return;
    const client = window.sb || window.supabaseClient || window.supabase;

    // Delete strictly by exact record ID
    if (client) {
        const dbId = String(id).startsWith('ca_') ? parseInt(id.replace('ca_', ''), 10) : parseInt(id, 10);
        if (!isNaN(dbId)) {
            try {
                await client.from('company_advances').delete().eq('id', dbId);
            } catch (e) {
                console.error('Failed to delete company_advances:', e);
            }
        } else if (id && !String(id).startsWith('dep_')) {
            try { await client.from('account_transactions').delete().eq('id', id); } catch (e) {}
        }
    }

    setLocalODDeposits([]);

    document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
    if (window.fsn?.success) {
        fsn.success('Deleted', '✅ Deposit deleted!');
    } else {
        alert('✅ Deposit deleted!');
    }
    if (window.UHHSODManager) window.UHHSODManager.calculateBalance(client);
    if (typeof window.loadClaimsData === 'function') window.loadClaimsData();
    if (typeof window.showUhhsStatementModal === 'function') window.showUhhsStatementModal();
    if (typeof window.renderCashBook === 'function') window.renderCashBook();
    if (typeof window.notifyDataChanged === 'function') window.notifyDataChanged();
};

// Global Handover All Cash Modal Handler (Fallback Fix)
window.cbBulkHandoverAllModal = window.cbBulkHandoverAllModal || function() {
    if (typeof window.cbHandover === 'function') {
        window.cbHandover('Company Cash', 0);
    } else {
        alert('🤝 Cash Handover action initialized.');
    }
};

// Auto-refresh OD balance on cross-module data changes
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('uhhs:dataChanged', () => {
        const client = window.sb || window.supabaseClient || window.supabase;
        if (client && window.UHHSODManager && typeof window.UHHSODManager.calculateBalance === 'function') {
            window.UHHSODManager.calculateBalance(client);
        }
    });
}

console.log("✅ UHHS-OD Global Manager loaded & Global Modals Attached!");
