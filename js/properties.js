
// ═══════════════════════════════════════════════════════════
// 🧹 LOG CLEANER TURNOVER (Links Cleaning Page to Kanchan / Maid Salary)
// ═══════════════════════════════════════════════════════════
window.logCleanerTurnaround = function(roomId, cleanerEmpId, cleanerName, dateStr) {
  if (!cleanerEmpId && !cleanerName) return;
  const d = dateStr || new Date().toISOString().slice(0, 10);
  const monthStr = d.slice(0, 7);
  try {
    const logs = JSON.parse(localStorage.getItem('tuhh_cleaner_turnovers') || '[]');
    // Add turnover entry
    logs.push({
      room_id: roomId,
      cleaner_id: cleanerEmpId,
      cleaner_name: cleanerName,
      date: d,
      month: monthStr,
      created_at: new Date().toISOString()
    });
    localStorage.setItem('tuhh_cleaner_turnovers', JSON.stringify(logs));

    // Also increment monthly flat count for cleaner
    if (cleanerEmpId) {
      const cur = Number(localStorage.getItem('tuhh_cleaner_flats_' + cleanerEmpId + '_' + monthStr)) || 0;
      localStorage.setItem('tuhh_cleaner_flats_' + cleanerEmpId + '_' + monthStr, String(cur + 1));
    }
    console.log(`✅ Logged housekeeping turnaround for ${cleanerName} on ${roomId} (${d})`);
  } catch(e) {
    console.warn('Could not log cleaner turnover:', e);
  }
};

// ═══════════════════════════════════════════════════════════
// 📑 PROPERTY PDF & HOUSE MANUAL GUIDES (Cloud Sync & Direct Download)
// ═══════════════════════════════════════════════════════════
// 📑 PROPERTY PDF & HOUSE MANUAL GUIDES (Cloud Sync & Direct Download)
// ═══════════════════════════════════════════════════════════
// Master Google Drive Folder for all Property PDFs & Guides
window.DEFAULT_MASTER_PDF_FOLDER = 'https://drive.google.com/drive/folders/1DxckJITuNECeSN-SRSj4auwMsL_FOF_K?usp=sharing';
window.DEFAULT_MASTER_PDF_GUIDE = window.DEFAULT_MASTER_PDF_FOLDER;
window.DEFAULT_WHATSAPP_CATALOG_URL = 'https://wa.me/c/919194109911';

window.DEFAULT_PROPERTY_PDF_GUIDES = {
  // The Luxe Haven - 1 BHK 2 Beds (Near Lulu Mall, Golf City).pdf
  'LUL-101': 'https://drive.google.com/file/d/1FR3OwpARVxBoNuIGWudUt9OnI4viTjEX/view?usp=sharing',
  'the-luxe-haven': 'https://drive.google.com/file/d/1FR3OwpARVxBoNuIGWudUt9OnI4viTjEX/view?usp=sharing',
  // RedRose Palace - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
  'GOM-101': 'https://drive.google.com/file/d/18y80ocUvwYD4EjnjwT29hKCOdVRUXdQ7/view?usp=sharing',
  'redrose-palace': 'https://drive.google.com/file/d/18y80ocUvwYD4EjnjwT29hKCOdVRUXdQ7/view?usp=sharing',
  // Black Beauty - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
  'GOM-102': 'https://drive.google.com/file/d/1s9wL2jxWICKGUpvNEUW9R6KbCziWvB_X/view?usp=sharing',
  'black-beauty': 'https://drive.google.com/file/d/1s9wL2jxWICKGUpvNEUW9R6KbCziWvB_X/view?usp=sharing',
  // The Dark Blue - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
  'GOM-201': 'https://drive.google.com/file/d/10Cgf0uD0A1cVgysEueZps4zB5REia9Zy/view?usp=sharing',
  'the-dark-blue': 'https://drive.google.com/file/d/10Cgf0uD0A1cVgysEueZps4zB5REia9Zy/view?usp=sharing',
  // The Brown - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
  'GOM-202': 'https://drive.google.com/file/d/1xNsia66e0PXpOWf9FHsfcso6agP5INVB/view?usp=sharing',
  'the-brown': 'https://drive.google.com/file/d/1xNsia66e0PXpOWf9FHsfcso6agP5INVB/view?usp=sharing',
  // The Light Green - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
  'GOM-301': 'https://drive.google.com/file/d/1yWQkni7JrhqmoPcJXxpxBWUY_YYdJa0t/view?usp=sharing',
  'the-light-green': 'https://drive.google.com/file/d/1yWQkni7JrhqmoPcJXxpxBWUY_YYdJa0t/view?usp=sharing',
  // The Nawabi Stay - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
  'GOM-401': 'https://drive.google.com/file/d/1aWuGnc4E9mzJlWCy55QdzPO1mRZRyHG9/view?usp=sharing',
  'the-nawabi-stay': 'https://drive.google.com/file/d/1aWuGnc4E9mzJlWCy55QdzPO1mRZRyHG9/view?usp=sharing',
  // The Tehzeeb Nest - 3 BHK 4 Beds (Blossom Skyline, Vikalp Khand, Gomti Nagar).pdf
  'GOM-402': 'https://drive.google.com/file/d/1rPkAPifJOQy0FCFE1wrvi92AeYHIJksH/view?usp=sharing',
  'the-tehzeeb-nest': 'https://drive.google.com/file/d/1rPkAPifJOQy0FCFE1wrvi92AeYHIJksH/view?usp=sharing',
  // Sukoon Stay - 3 BHK 4 Beds (Blossom Skyline, Vikalp Khand, Gomti Nagar).pdf
  'GOM-502': 'https://drive.google.com/file/d/1qOyOphUHLqlhUOc9THclpT92RJHImVT3/view?usp=sharing',
  'sukoon-stay': 'https://drive.google.com/file/d/1qOyOphUHLqlhUOc9THclpT92RJHImVT3/view?usp=sharing',
  // Starlight Blue PentHouse - Luxury Penthouse 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
  'GOM-501': 'https://drive.google.com/file/d/1hudab7b7hzxyHbY8orrFQxMCHe1qeqyg/view?usp=sharing',
  'starlight-blue-penthouse': 'https://drive.google.com/file/d/1hudab7b7hzxyHbY8orrFQxMCHe1qeqyg/view?usp=sharing',
  // The Unique - 3 BHK 4 Beds (Vikalp Khand, Chinhat, Gomti Nagar).pdf
  'GOM-302': 'https://drive.google.com/file/d/1sECif9yvRQIJTF-ZiMyhstO3IpegN_NV/view?usp=sharing',
  'the-unique': 'https://drive.google.com/file/d/1sECif9yvRQIJTF-ZiMyhstO3IpegN_NV/view?usp=sharing',
  // The Green House - 3 BHK 4 Beds (Vishesh Khand 3, Gomti Nagar).pdf
  'VIL-104': 'https://drive.google.com/file/d/1wuUBKch1gqNyP3hRGaUg0liZNfSzaEwe/view?usp=sharing',
  'the-green-house': 'https://drive.google.com/file/d/1wuUBKch1gqNyP3hRGaUg0liZNfSzaEwe/view?usp=sharing',
  // The Pink House - 5 BHK 6 Beds (Vishesh Khand 3, Gomti Nagar).pdf
  'VIL-103': 'https://drive.google.com/file/d/1XypQRjfAcV4iPT1QrkF_KWVOpULGBNSr/view?usp=sharing',
  'the-pink-house': 'https://drive.google.com/file/d/1XypQRjfAcV4iPT1QrkF_KWVOpULGBNSr/view?usp=sharing',
  // The Yellow House - 3 BHK 4 Beds (Vishesh Khand 3, Gomti Nagar).pdf
  'VIL-105': 'https://drive.google.com/file/d/1l3YWpcQWxAk9Ic-HZtYdiMguzq8Jxlfl/view?usp=sharing',
  'the-yellow-house': 'https://drive.google.com/file/d/1l3YWpcQWxAk9Ic-HZtYdiMguzq8Jxlfl/view?usp=sharing',
  // Green Forest - 3 BHK 3 Beds Villa (Madhav Kunj, Near Lulu Mall).pdf
  'VIL-106': 'https://drive.google.com/file/d/19KjoiGE2_SuZWr2Mr9ZTzYJCZLB8ecOT/view?usp=sharing',
  'green-forest': 'https://drive.google.com/file/d/19KjoiGE2_SuZWr2Mr9ZTzYJCZLB8ecOT/view?usp=sharing',
  // Pink Paradise - 3 BHK 3 Beds Villa (Madhav Kunj, Near Lulu Mall).pdf
  'VIL-108': 'https://drive.google.com/file/d/17dtplPeWXq5CBqnDClWGGTVRBJWxXk4e/view?usp=sharing',
  'pink-paradise': 'https://drive.google.com/file/d/17dtplPeWXq5CBqnDClWGGTVRBJWxXk4e/view?usp=sharing',
  // Celebrity Garden - 4 BHK 5 Beds with Lawn (Near Lulu Mall, Shaheed Path).pdf
  'LUL-402': 'https://drive.google.com/file/d/1ejDjLoz11N5bJD2sp2cl-GOIJCpkijkI/view?usp=sharing',
  'celebrity-garden': 'https://drive.google.com/file/d/1ejDjLoz11N5bJD2sp2cl-GOIJCpkijkI/view?usp=sharing',
  // Gomti Grand Villa - 4 BHK 5 Beds Villa (Near Lulu & Palassio Mall).pdf
  'VIL-101': 'https://drive.google.com/file/d/110mWQGNVT1tmhF5MceUqJYIrRVkPPdS4/view?usp=sharing',
  'gomti-grand-villa': 'https://drive.google.com/file/d/110mWQGNVT1tmhF5MceUqJYIrRVkPPdS4/view?usp=sharing',
  // Royal White House - 6 BHK Royal Villa (Shaheed Path, Near Lulu Mall).pdf
  'VIL-102': 'https://drive.google.com/file/d/1uEKlW7vg6qpR9c9u57-QJqyBNwBewJWf/view?usp=sharing',
  'royal-white-house': 'https://drive.google.com/file/d/1uEKlW7vg6qpR9c9u57-QJqyBNwBewJWf/view?usp=sharing',
  // The Velvet House - 3 BHK 3 Beds Villa (Madhav Kunj, Near Lulu Mall).pdf
  'VIL-107': 'https://drive.google.com/file/d/1lnebAsuCu3eJ90oJHUQavOEAVqxk2_9C/view?usp=sharing',
  'the-velvet-house': 'https://drive.google.com/file/d/1lnebAsuCu3eJ90oJHUQavOEAVqxk2_9C/view?usp=sharing',
  // Aliases for Flat numbers
  'Flat 402': 'https://drive.google.com/file/d/1rPkAPifJOQy0FCFE1wrvi92AeYHIJksH/view?usp=sharing',
  'Flat 502': 'https://drive.google.com/file/d/1qOyOphUHLqlhUOc9THclpT92RJHImVT3/view?usp=sharing'
};

// Helper: extract [PDF_URL: ...] stored directly on a room record
window._extractRoomNotePdf = function(notes) {
  const m = String(notes || '').match(/\[PDF_URL:\s*([^\]]+)\]/i);
  return m && m[1] ? m[1].trim() : '';
};

// Gets the active PDF guide URL for any room (rooms.notes > custom localStorage > property default > master folder)
window.getPropertyPdfUrl = function(roomId) {
  let guides = {};
  try {
    guides = JSON.parse(localStorage.getItem('tuhh_property_pdf_guides') || '{}');
  } catch(err) {}

  const roomObj = Array.isArray(window._allRoomsCache)
    ? window._allRoomsCache.find(r => r.room_id === roomId)
    : null;
  const notePdf = window._extractRoomNotePdf(roomObj?.notes);

  const url = (notePdf && !notePdf.includes('/folders/') ? notePdf : '')
    || (guides && guides[roomId])
    || (window.DEFAULT_PROPERTY_PDF_GUIDES && window.DEFAULT_PROPERTY_PDF_GUIDES[roomId]);

  // If the stored URL is missing or points to a generic folder, prefer the exact property PDF from defaults
  if ((!url || url.includes('/folders/')) && window.DEFAULT_PROPERTY_PDF_GUIDES && window.DEFAULT_PROPERTY_PDF_GUIDES[roomId]) {
    return window.DEFAULT_PROPERTY_PDF_GUIDES[roomId];
  }

  return url || window.DEFAULT_MASTER_PDF_FOLDER || '';
};

// Converts Google Drive view link to high-speed DIRECT DOWNLOAD link
window.getDirectDownloadPdfUrl = function(rawUrl) {
  if (!rawUrl) return '';
  const str = String(rawUrl).trim();
  // Match standard Google Drive file patterns
  const m = str.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m && m[1]) {
    return `https://drive.google.com/uc?export=download&id=${m[1]}`;
  }
  return str;
};

// 1-Click Direct Download for any property PDF guide (opens Luxury PDF Creator when room has no individual PDF yet)
window.downloadPropertyPdf = function(roomId, e) {
  if (e) {
    if (typeof e.preventDefault === 'function') e.preventDefault();
    if (typeof e.stopPropagation === 'function') e.stopPropagation();
  }

  let guides = {};
  try { guides = JSON.parse(localStorage.getItem('tuhh_property_pdf_guides') || '{}'); } catch(_) {}
  const roomObj = Array.isArray(window._allRoomsCache)
    ? window._allRoomsCache.find(r => r.room_id === roomId)
    : null;
  const notePdf = window._extractRoomNotePdf(roomObj?.notes);
  const customUrl = (notePdf && !notePdf.includes('/drive/folders/'))
    ? notePdf
    : (guides && guides[roomId] && !String(guides[roomId]).includes('/drive/folders/') ? guides[roomId] : '');
  const defaultUrl = window.DEFAULT_PROPERTY_PDF_GUIDES && window.DEFAULT_PROPERTY_PDF_GUIDES[roomId] && !String(window.DEFAULT_PROPERTY_PDF_GUIDES[roomId]).includes('/drive/folders/')
    ? window.DEFAULT_PROPERTY_PDF_GUIDES[roomId]
    : '';
  const rawUrl = customUrl || defaultUrl;

  if (!rawUrl) {
    if (typeof window.openPropertyPdfCreatorModal === 'function') {
      window.openPropertyPdfCreatorModal(roomId);
      if (window.fsn) fsn.info('PDF Creator Ready', 'Is property ka PDF abhi upload nahi hai — 1 click me luxury PDF generate & download karein!');
    } else if (window.fsn) {
      fsn.warn('PDF Missing', 'Is property ka PDF link abhi add nahi kiya gaya hai.');
    }
    return;
  }

  const dlUrl = window.getDirectDownloadPdfUrl(rawUrl);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.target = '_blank';
  a.download = (roomId || 'property') + '-guide.pdf';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { try { a.remove(); } catch(_) {} }, 1500);
};

// 1-Click Copy Property PDF Link with visual feedback
window.copyPropertyPdfLink = function(roomId, btnEl, e) {
  if (e) {
    if (typeof e.preventDefault === 'function') e.preventDefault();
    if (typeof e.stopPropagation === 'function') e.stopPropagation();
  }

  const rawUrl = window.getPropertyPdfUrl(roomId);
  if (!rawUrl) {
    if (window.fsn) fsn.warn('No Link', 'Is property ka PDF link abhi add nahi kiya gaya hai.');
    return;
  }

  const copyToClipboard = (text) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch(_) {}
    ta.remove();
    return Promise.resolve();
  };

  copyToClipboard(rawUrl).then(() => {
    if (btnEl) {
      const origHtml = btnEl.innerHTML;
      btnEl.innerHTML = '✅ Copied!';
      btnEl.style.background = '#DCFCE7';
      btnEl.style.borderColor = '#86EFAC';
      btnEl.style.color = '#15803D';
      setTimeout(() => {
        btnEl.innerHTML = origHtml;
        btnEl.style.background = '#FFFBEB';
        btnEl.style.borderColor = '#FDE68A';
        btnEl.style.color = '#3A071E';
      }, 1800);
    }
    if (window.fsn) {
      fsn.success('Link Copied!', 'Property PDF link clipboard me copy ho gaya.');
    }
  }).catch(() => {
    if (window.fsn) fsn.error('Error', 'Clipboard access denied.');
  });
};

window.getPropertyPdfGuides = async function() {
  const defaults = window.DEFAULT_PROPERTY_PDF_GUIDES || {};
  try {
    let cached = {};
    try {
      const c = localStorage.getItem('tuhh_property_pdf_guides');
      if (c) cached = JSON.parse(c) || {};
    } catch(e) {}

    let remoteGuides = {};
    let fetchedRemote = false;
    if (window.sb) {
      try {
        const { data, error } = await sb.from('app_settings').select('value').eq('key', 'property_pdf_guides').maybeSingle();
        if (!error && data && data.value) {
          remoteGuides = typeof data.value === 'string' ? JSON.parse(data.value) : data.value;
          fetchedRemote = true;
        }
      } catch(e) {}
    }

    let noteGuides = {};
    if (Array.isArray(window._allRoomsCache)) {
      window._allRoomsCache.forEach(r => {
        const nu = window._extractRoomNotePdf(r?.notes);
        if (nu) noteGuides[r.room_id] = nu;
      });
    }

    // Priority: remoteGuides + defaults + localStorage custom overrides + rooms.notes [PDF_URL]
    const merged = { ...defaults, ...(remoteGuides || {}), ...cached, ...noteGuides };
    Object.keys(merged).forEach(k => {
      // If any cached/remote entry points to the folder, prefer the specific property default
      if (defaults[k] && merged[k] && merged[k].includes('/folders/')) {
        merged[k] = defaults[k];
      }
      if (!merged[k] || !merged[k].trim()) delete merged[k];
    });

    localStorage.setItem('tuhh_property_pdf_guides', JSON.stringify(merged));

    // Push any local/default/room keys missing in remoteGuides up to app_settings
    const needsRemoteSync = !fetchedRemote || Object.keys(merged).some(k => merged[k] !== (remoteGuides || {})[k]);
    if (window.sb && needsRemoteSync) {
      sb.from('app_settings').upsert({
        key: 'property_pdf_guides',
        value: JSON.stringify(merged),
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' }).then().catch(() => {});
    }

    // Auto-backfill any locally-saved custom link (e.g. VIL-110 saved in browser) into rooms.notes
    if (window.sb && Array.isArray(window._allRoomsCache)) {
      for (const r of window._allRoomsCache) {
        const localUrl = cached[r.room_id];
        if (localUrl && !String(localUrl).includes('/folders/') && !noteGuides[r.room_id]) {
          window.syncRoomNotePdf(r.room_id, localUrl).catch(() => {});
        }
      }
    }

    return merged;
  } catch(err) {
    console.warn('Could not load property_pdf_guides:', err);
    try {
      const local = JSON.parse(localStorage.getItem('tuhh_property_pdf_guides') || '{}');
      return { ...defaults, ...local };
    } catch(e) {
      return { ...defaults };
    }
  }
};

window.syncRoomNotePdf = async function(roomId, pdfUrl) {
  if (!window.sb || !roomId) return false;
  try {
    const { data: rm, error: selErr } = await sb.from('rooms').select('notes').eq('room_id', roomId).maybeSingle();
    if (selErr || !rm) return false;
    const stripped = String(rm.notes || '').replace(/\s*\[PDF_URL:\s*[^\]]*\]/gi, '').trim();
    const cleanUrl = String(pdfUrl || '').trim();
    const nextNotes = cleanUrl ? [stripped, `[PDF_URL: ${cleanUrl}]`].filter(Boolean).join(' ') : (stripped || null);
    const { error: updErr } = await sb.from('rooms').update({ notes: nextNotes }).eq('room_id', roomId);
    if (!updErr && Array.isArray(window._allRoomsCache)) {
      const cachedR = window._allRoomsCache.find(r => r.room_id === roomId);
      if (cachedR) cachedR.notes = nextNotes;
    }
    return !updErr;
  } catch (e) {
    return false;
  }
};

window.savePropertyPdfGuides = async function(guidesMap, changedRoomIds = []) {
  try {
    const valStr = JSON.stringify(guidesMap || {});
    localStorage.setItem('tuhh_property_pdf_guides', valStr);
    let syncedCloud = false;
    if (window.sb) {
      if (Array.isArray(changedRoomIds) && changedRoomIds.length > 0) {
        for (const rid of changedRoomIds) {
          const okRm = await window.syncRoomNotePdf(rid, (guidesMap || {})[rid] || '');
          if (okRm) syncedCloud = true;
        }
      }
      const { error } = await sb.from('app_settings').upsert({
        key: 'property_pdf_guides',
        value: valStr,
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });
      if (!error) syncedCloud = true;
    }
    return syncedCloud || true;
  } catch(err) {
    console.error('Error saving property_pdf_guides:', err);
    return false;
  }
};

/**
 * Properties & Flats Module
 * THE UNIQUE HAVEN HOMES PRIVATE LIMITED
 */

// ============ PROPERTIES (ROOMS) ============
// Global state for Units & Pricing filter
window._unitsActiveFilter = window._unitsActiveFilter || 'all';
window._unitsSearchQuery = window._unitsSearchQuery || '';

window.setUnitsFilter = function(filter) {
  window._unitsActiveFilter = filter;
  document.querySelectorAll('.units-filter-btn').forEach(btn => {
    const isAct = btn.getAttribute('data-filter') === filter;
    btn.style.background = isAct ? '#0F172A' : '#F8FAFC';
    btn.style.color = isAct ? '#fff' : '#475569';
  });
  window.filterUnitsList(window._unitsSearchQuery);
};

window.filterUnitsList = function(query) {
  window._unitsSearchQuery = (query || '').toLowerCase().trim();
  const q = window._unitsSearchQuery;
  const cards = document.querySelectorAll('.unit-prop-card');
  let visibleCount = 0;

  cards.forEach(card => {
    const searchTxt = card.getAttribute('data-search') || '';
    const status = card.getAttribute('data-status') || '';

    let matchesFilter = true;
    if (window._unitsActiveFilter === 'active' && status !== 'active') matchesFilter = false;
    if (window._unitsActiveFilter === 'off' && status !== 'off') matchesFilter = false;

    let matchesSearch = true;
    if (q && !searchTxt.includes(q)) matchesSearch = false;

    if (matchesFilter && matchesSearch) {
      card.style.display = 'flex';
      visibleCount++;
    } else {
      card.style.display = 'none';
    }
  });

  const emptyEl = document.getElementById('unitsEmptyState');
  if (emptyEl) {
    emptyEl.style.display = visibleCount === 0 ? 'block' : 'none';
  }
};

async function renderManageRooms() {
  if (window.showLoadingSkeleton) window.showLoadingSkeleton('list');

  renderShell(`<div class="loading">Loading...</div>`, 'rooms');
  const [{ data: rooms, error }, { data: emps }, pdfGuides] = await Promise.all([
    sb.from("rooms").select("*").order("room_id"),
    sb.from("employees").select("emp_id,name,phone,property_role,role,status").eq("status", "Active").order("name"),
    window.getPropertyPdfGuides()
  ]);
  if (error) { renderShell(`<div class="card"><div class="error">${error.message}</div></div>`, 'rooms'); return; }

  const empMap = {};
  (emps || []).forEach(e => { empMap[e.emp_id] = e; });
  const isO = ['owner','admin','moderator','developer'].includes(SESSION.role);

  const activeCount = (rooms || []).filter(r => r.bookable !== false && r.mode !== 'Off').length;
  const offCount = (rooms || []).length - activeCount;

  renderShell(`
    <style>
      .units-header-card {
        background: #fff;
        border: 1px solid #E2E8F0;
        border-radius: 14px;
        padding: 16px;
        margin-bottom: 16px;
        box-shadow: 0 2px 8px rgba(15,23,42,0.04);
      }
      .units-action-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
        gap: 6px;
        width: 100%;
        max-width: 820px;
      }
      .units-action-grid button,
      .units-action-grid a {
        width: 100% !important;
        min-width: 0 !important;
        white-space: normal !important;
        line-height: 1.25 !important;
        text-align: center !important;
        overflow: hidden !important;
        height: auto !important;
        min-height: 38px !important;
        box-sizing: border-box !important;
      }
      .units-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
        gap: 14px;
        margin-bottom: 30px;
      }
      .unit-prop-card {
        background: #fff;
        border: 1px solid #E2E8F0;
        border-radius: 14px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
        box-shadow: 0 2px 6px rgba(15,23,42,0.04);
      }
      .unit-prop-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 18px rgba(15,23,42,0.08);
      }
      .unit-media-row {
        display: flex;
        gap: 12px;
        padding: 12px;
        background: #FAFAFA;
        border-bottom: 1px solid #F1F5F9;
      }
      .unit-thumb-wrapper {
        position: relative;
        width: 88px;
        height: 88px;
        flex-shrink: 0;
        border-radius: 10px;
        overflow: hidden;
        background: #E2E8F0;
      }
      .unit-thumb-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .unit-badge-unit {
        position: absolute;
        top: 4px;
        left: 4px;
        background: rgba(15,23,42,0.85);
        backdrop-filter: blur(4px);
        color: #fff;
        font-size: 10px;
        font-weight: 800;
        padding: 2px 6px;
        border-radius: 4px;
        letter-spacing: 0.5px;
      }
      .unit-info-body {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .unit-details-grid {
        padding: 12px;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        font-size: 12px;
        background: #fff;
        flex: 1;
      }
      .unit-meta-item {
        background: #F8FAFC;
        border: 1px solid #F1F5F9;
        border-radius: 8px;
        padding: 8px;
      }
      .unit-actions-row {
        display: flex;
        gap: 6px;
        padding: 10px 12px;
        border-top: 1px solid #F1F5F9;
        background: #FAFBFD;
        align-items: center;
      }
      @media (max-width: 640px) {
        .units-grid {
          grid-template-columns: 1fr !important;
          gap: 12px;
        }
        .units-action-grid {
          display: grid !important;
          grid-template-columns: 1fr 1fr !important;
          gap: 6px;
          width: 100% !important;
        }
        .unit-details-grid {
          grid-template-columns: 1fr !important;
          gap: 6px;
        }
        .unit-details-grid > div:last-child {
          grid-column: 1 / -1 !important;
        }
      }
    </style>

    <div class="units-header-card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;">
            <h1 style="margin:0;font-size:clamp(19px, 4.5vw, 24px);font-weight:800;color:#0F172A;letter-spacing:-0.5px;">🏢 Units &amp; Pricing</h1>
            <span style="background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;padding:2px 8px;border-radius:12px;font-size:12px;font-weight:700;">
              ${(rooms || []).length} Total Units
            </span>
          </div>
          <p style="margin:4px 0 0 0;font-size:12.5px;color:#64748B;">
            Master inventory, live nightly rates, caretaker contacts, key codes &amp; map pins
          </p>
        </div>

        ${isO ? `
          <div class="units-action-grid">
            <button onclick="window.openBulkDynamicPricingModal()" style="background:linear-gradient(135deg, #3A071E 0%, #6B1237 100%);color:#FFF8F2;border:1px solid rgba(227,180,90,0.45);border-radius:8px;padding:8px 10px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 8px rgba(58,7,30,0.28);" title="Select date range for % rate increase/decrease and extra guest pricing">
              <span>📊</span><span>Date &amp; Guest Rates</span>
            </button>
            <button onclick="window.openPropertyAutoSyncModal()" style="background:linear-gradient(135deg, #10B981 0%, #059669 100%);color:#fff;border:none;border-radius:8px;padding:9px 12px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 8px rgba(16,185,129,0.35);" title="Website ya Airbnb par nayi property list hote hi 1-Click me auto-fill karein">
              <span>⚡</span> Fetch Properties
            </button>
            <button onclick="renderAddRoom()" style="background:#3A071E;color:#fff;border:none;border-radius:8px;padding:9px 12px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 6px rgba(37,99,235,0.3);">
              <span>➕</span> Add Unit
            </button>
            <button onclick="window.AIRBNB_IMPORTER.openModal()" style="background:#FF385C;color:#fff;border:none;border-radius:8px;padding:9px 12px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 6px rgba(255,56,92,0.3);">
              <span>📥</span> Airbnb Import
            </button>
            <button onclick="renderQuickMapManager()" style="background:#0F172A;color:#fff;border:none;border-radius:8px;padding:9px 12px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;">
              <span>🧭</span> Map Pins
            </button>
            <button onclick="renderQuickPdfManager()" style="background:#0F172A;color:#fff;border:none;border-radius:8px;padding:9px 12px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 6px rgba(15,23,42,0.25);" title="Manage & Attach Google Drive PDFs for all homestays">
              <span>⚙️</span> Manage PDFs
            </button>
            <button onclick="window.openPropertyPdfCreatorModal()" style="background:linear-gradient(135deg,#B45309 0%,#D97706 100%);color:#fff;border:none;border-radius:8px;padding:9px 12px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 8px rgba(180,83,9,0.3);" title="Create branded Property Brochure PDF from Logo, Contact & Airbnb URL">
              <span>📄</span> PDF Creator
            </button>
            <a href="https://drive.google.com/drive/folders/1DxckJITuNECeSN-SRSj4auwMsL_FOF_K?usp=sharing" target="_blank" rel="noopener" style="background:#166534;color:#fff;border:none;border-radius:8px;padding:9px 12px;font-size:12px;font-weight:700;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 6px rgba(22,101,52,0.25);" title="Open Master Google Drive Folder with all 20 property PDFs">
              <span>📂</span> Drive PDFs
            </a>
            <a href="https://wa.me/c/919194109911" target="_blank" rel="noopener" style="background:#059669;color:#fff;border:none;border-radius:8px;padding:9px 12px;font-size:12px;font-weight:700;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;box-shadow:0 2px 6px rgba(5,150,105,0.25);" title="Open Official WhatsApp Business Catalog">
              <span>🛍️</span> WhatsApp Catalog
            </a>
            <button onclick="navigate('showcase-admin')" style="background:#0F766E;color:#fff;border:none;border-radius:8px;padding:9px 12px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;">
              <span>🌐</span> Website CMS
            </button>
          </div>
        ` : ''}
      </div>

      <!-- Real-time Filter & Search -->
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid #F1F5F9;padding-top:12px;">
        <div style="flex:1;min-width:200px;position:relative;">
          <input type="text" id="unitsSearchInput" placeholder="🔍 Search unit (e.g. 101, Tehzeeb, Arman, Gomti)..." oninput="filterUnitsList(this.value)" style="width:100%;padding:8px 12px 8px 12px;border:1px solid #CBD5E1;border-radius:8px;font-size:12.5px;outline:none;" />
        </div>
        <div style="display:flex;gap:4px;">
          <button onclick="setUnitsFilter('all')" class="units-filter-btn" data-filter="all" style="padding:6px 12px;border-radius:6px;font-size:11.5px;font-weight:700;cursor:pointer;border:1px solid #CBD5E1;background:#0F172A;color:#fff;">
            All (${(rooms || []).length})
          </button>
          <button onclick="setUnitsFilter('active')" class="units-filter-btn" data-filter="active" style="padding:6px 12px;border-radius:6px;font-size:11.5px;font-weight:700;cursor:pointer;border:1px solid #CBD5E1;background:#F8FAFC;color:#475569;">
            🟢 Active (${activeCount})
          </button>
          <button onclick="setUnitsFilter('off')" class="units-filter-btn" data-filter="off" style="padding:6px 12px;border-radius:6px;font-size:11.5px;font-weight:700;cursor:pointer;border:1px solid #CBD5E1;background:#F8FAFC;color:#475569;">
            🔴 Off (${offCount})
          </button>
        </div>
      </div>
    </div>

    <!-- Units Cards Grid -->
    <div id="unitsGridContainer" class="units-grid">
      ${(rooms || []).map(r => {
        const mgr = empMap[r.checkin_manager_emp_id];
        const care = empMap[r.caretaker_emp_id];
        const mgrName = mgr?.name || r.checkin_manager || '-';
        const mgrPhone = mgr?.phone || '';
        const careName = care?.name || r.caretaker_name || '-';
        const carePhone = care?.phone || r.caretaker_phone || '';

        const noteCover = ((r.notes || '').match(/\[COVER_IMG:\s*([^\]]+)\]/)?.[1]?.trim() || '').replace(/&amp;/g, '&');
        const scProp = (window.ShowcaseData && window.ShowcaseData.getProperty ? window.ShowcaseData.getProperty(r.room_id) : null) ||
                       (window.ShowcaseData && window.ShowcaseData.BASELINE ? window.ShowcaseData.BASELINE[r.room_id] : null);
        const coverImg = String(noteCover || scProp?.cover_image || r.cover_image || 'assets/logo-emblem.png').replace(/&amp;/g, '&');
        const displayName = r.nickname || scProp?.name || r.property_name || r.room_id;
        const areaName = scProp?.area_name || r.building_name || r.address || '';
        const isBookable = r.bookable !== false && r.mode !== 'Off';
        const statusType = isBookable ? 'active' : 'off';

        const searchKeywords = [
          r.room_id, r.unit_no, r.nickname, r.property_name, displayName, areaName,
          careName, carePhone, mgrName, mgrPhone, r.building_name, r.address
        ].filter(Boolean).join(' ').toLowerCase();

        return `
          <div class="unit-prop-card" data-search="${escapeHtml(searchKeywords)}" data-status="${statusType}">
            <div class="unit-media-row">
              <div class="unit-thumb-wrapper">
                <img src="${coverImg}" alt="${escapeHtml(displayName)}" class="unit-thumb-img" onerror="this.onerror=null;this.src='assets/logo-emblem.png';" />
                <span class="unit-badge-unit">${r.unit_no || r.room_id}</span>
              </div>
              <div class="unit-info-body">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                    <div style="font-size:14.5px;font-weight:800;color:#0F172A;line-height:1.25;">
                      ${escapeHtml(displayName)}
                    </div>
                    <span style="background:${isBookable ? '#ECFDF5' : '#FEF2F2'};color:${isBookable ? '#065F46' : '#991B1B'};border:1px solid ${isBookable ? '#A7F3D0' : '#FECACA'};font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:5px;white-space:nowrap;">
                      ${isBookable ? '🟢 Active' : '🔴 Off'}
                    </span>
                  </div>
                  <div style="font-size:11.5px;color:#64748B;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                    ${escapeHtml(areaName || r.unit_type || 'Luxury Unit')}
                  </div>
                </div>

                <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:6px;">
                  <div>
                    <span style="font-size:17px;font-weight:800;color:#059669;">₹${Number(r.rent_per_night || 0).toLocaleString('en-IN')}</span>
                    <span style="font-size:11px;font-weight:600;color:#64748B;">/ night</span>
                  </div>
                  <span style="font-size:11px;color:#475569;background:#F1F5F9;padding:2px 6px;border-radius:4px;font-weight:600;">
                    ${r.lock_type === 'Smart' ? '🔐 Smart' : (r.key_number ? '🔑 ' + r.key_number : 'Physical')}
                  </span>
                </div>
              </div>
            </div>

            <!-- Details micro grid -->
            <div class="unit-details-grid">
              <div class="unit-meta-item">
                <div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;">🧑‍🔧 Caretaker</div>
                <div style="font-weight:700;color:#1E293B;font-size:12px;margin-top:1px;">${escapeHtml(careName)}</div>
                ${carePhone ? `<a href="tel:${carePhone}" style="color:#3A071E;font-weight:700;text-decoration:none;font-size:11px;display:inline-block;margin-top:2px;">📞 ${carePhone}</a>` : '<div style="color:#94A3B8;font-size:10.5px;">No phone</div>'}
              </div>

              <div class="unit-meta-item">
                <div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;">👔 Manager</div>
                <div style="font-weight:700;color:#1E293B;font-size:12px;margin-top:1px;">${escapeHtml(mgrName)}</div>
                ${mgrPhone ? `<a href="tel:${mgrPhone}" style="color:#3A071E;font-weight:700;text-decoration:none;font-size:11px;display:inline-block;margin-top:2px;">📞 ${mgrPhone}</a>` : '<div style="color:#94A3B8;font-size:10.5px;">No phone</div>'}
              </div>

              <div class="unit-meta-item" style="grid-column: span 2; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                <div style="font-size:11.5px;color:#334155;">
                  <strong>Floor:</strong> ${r.floor || '-'} &bull; <strong>Max:</strong> ${r.max_guests ? r.max_guests + ' Guests' : '-'}
                </div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  ${r.map_link ? `
                    <a href="${r.map_link}" target="_blank" style="text-decoration:none;font-weight:700;color:#3A071E;font-size:11.5px;display:inline-flex;align-items:center;gap:3px;" title="Open Google Maps Location">
                      📍 Map Pin ↗
                    </a>
                  ` : `
                    <span style="color:#DC2626;font-size:10.5px;font-weight:700;cursor:pointer;background:#FEE2E2;padding:2px 6px;border-radius:4px;" onclick="renderQuickMapManager()">
                      ⚠️ Missing Pin
                    </span>
                  `}
                  ${(window.getPropertyPdfUrl(r.room_id)) ? `
                    <button type="button" onclick="downloadPropertyPdf('${r.room_id}', event)" style="background:#059669;color:#fff;border:none;padding:3px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px;box-shadow:0 1px 3px rgba(5,150,105,0.25);" title="Direct Download Property PDF Guide">
                      📥 Download PDF
                    </button>
                    <button type="button" onclick="copyPropertyPdfLink('${r.room_id}', this, event)" style="background:#FFFBEB;border:1px solid #FDE68A;color:#3A071E;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:3px;box-shadow:0 1px 2px rgba(29,78,216,0.15);" title="Copy PDF Link to share on WhatsApp or with guests">
                      📋 Copy PDF Link
                    </button>
                    ${isO ? `
                      <button type="button" onclick="renderQuickPdfManager('${r.room_id}')" style="background:#F1F5F9;border:1px solid #CBD5E1;color:#475569;border-radius:5px;padding:2px 6px;font-size:10px;cursor:pointer;" title="Change / Edit PDF link">
                        ✏️
                      </button>
                    ` : ''}
                  ` : `
                    <span style="color:#94A3B8;font-size:10.5px;font-weight:600;background:#F1F5F9;padding:2px 7px;border-radius:6px;border:1px solid #E2E8F0;" title="No PDF Attached Yet">
                      📄 No PDF
                    </span>
                    ${isO ? `
                      <button type="button" onclick="renderQuickPdfManager('${r.room_id}')" style="background:#FFFBEB;border:1px solid #FDE68A;color:#3A071E;border-radius:5px;padding:2px 7px;font-size:10.5px;font-weight:700;cursor:pointer;" title="Attach Google Drive PDF Link">
                        ➕ Attach PDF
                      </button>
                    ` : ''}
                  `}
                </div>
              </div>
            </div>

            <!-- Action buttons -->
            ${isO ? `
              <div class="unit-actions-row">
                <button class="btn-sm" onclick="editRoom('${r.room_id}')" style="flex:1;background:#F8FAFC;border:1px solid #CBD5E1;color:#1E293B;font-weight:700;font-size:11.5px;padding:6px 10px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;">
                  ✏️ Edit Unit &amp; Rates
                </button>
                ${scProp?.slug ? `
                  <a href="property.html?id=${scProp.slug}" target="_blank" class="btn-sm" style="background:#F0FDF4;border:1px solid #BBF7D0;color:#166534;font-weight:700;font-size:11.5px;padding:6px 10px;border-radius:6px;text-decoration:none;display:inline-flex;align-items:center;gap:4px;">
                    👁️ Preview
                  </a>
                ` : ''}
                <a href="tv.html?room=${encodeURIComponent(r.room_id)}" target="_blank" class="btn-sm" style="background:#1F0A10;border:1px solid #3A071E;color:#E3B45A;font-weight:800;font-size:11.5px;padding:6px 10px;border-radius:6px;text-decoration:none;display:inline-flex;align-items:center;gap:4px;" title="Open Smart TV Welcome Screen for ${escapeHtml(r.nickname || r.room_id)}">
                  📺 TV
                </a>
                ${window.canDelete && window.canDelete() ? `
                  <button class="btn-sm danger" onclick="deleteRoom('${r.room_id}','${r.unit_no}')" style="padding:6px 8px;border-radius:6px;font-size:11px;cursor:pointer;">
                    🗑️
                  </button>
                ` : ''}
              </div>
            ` : ''}
          </div>
        `;
      }).join('')}
    </div>

    <div id="unitsEmptyState" style="display:none;text-align:center;padding:40px 20px;background:#fff;border-radius:14px;border:1px dashed #CBD5E1;margin-bottom:30px;">
      <div style="font-size:32px;margin-bottom:8px;">🔍</div>
      <div style="font-size:15px;font-weight:700;color:#0F172A;">No matching property found</div>
      <div style="font-size:12.5px;color:#64748B;margin-top:4px;">Try searching with a different unit number, caretaker or location.</div>
    </div>
  `, 'rooms');
}

function roomContactOptions(emps, selectedId, allowedRoles = ['Caretaker', 'Check-in Manager']) {
  const matchRole = (e, roleName) => {
    const txt = `${e.property_role || ''} ${e.role || ''}`.toLowerCase();
    if (roleName === 'Caretaker') return txt.includes('caretaker') || txt.includes('care taker');
    if (roleName === 'Check-in Manager') return txt.includes('check-in manager') || txt.includes('checkin manager');
    return false;
  };

  let list = (emps || []).filter(e => allowedRoles.some(r => matchRole(e, r)));
  const cur = (emps || []).find(e => e.emp_id === selectedId);
  if (cur && !list.find(e => e.emp_id === selectedId)) list = [cur, ...list];

  return `<option value="">-- Select --</option>` + list.map(e => {
    const labelRole = e.property_role || e.role || 'Staff';
    return `<option value="${e.emp_id}" ${e.emp_id === selectedId ? 'selected' : ''}>${e.name} (${labelRole})</option>`;
  }).join('');
}

function roomFormFields(r = {}, emps = []) {
  return `
    <div class="form-grid">
      <div class="form-group"><label>Room ID *</label><input id="roomId" value="${r.room_id || ''}" ${r.room_id ? 'readonly' : ''} placeholder="e.g. GOM-101" /></div>
      <div class="form-group"><label>Airbnb Listing Name</label><input id="propertyName" value="${r.property_name || ''}" placeholder="Full listing name" /></div>
    </div>
    <div class="form-grid">
      <div class="form-group"><label>Unit No</label><input id="unitNo" value="${r.unit_no || ''}" placeholder="e.g. FLAT101" /></div>
      <div class="form-group"><label>Nickname *</label><input id="nickname" value="${r.nickname || ''}" placeholder="Short name" /></div>
    </div>
    <div class="form-grid">
      <div class="form-group"><label>Unit Type</label>
        <select id="unitType">
          <option value="Flat" ${r.unit_type === 'Flat' ? 'selected' : ''}>Flat</option>
          <option value="Villa" ${r.unit_type === 'Villa' ? 'selected' : ''}>Villa</option>
        </select>
      </div>
      <div class="form-group"><label>Floor</label><input id="floor" value="${r.floor || ''}" placeholder="1st, 2nd, ALL" /></div>
    </div>
    <div class="form-grid">
      <div class="form-group">
        <label>💰 Rent per Night (₹) *</label>
        <input id="rentPerNight" type="number" step="100" min="500" value="${r.rent_per_night || ''}" placeholder="e.g. 4500" style="font-weight:700;color:#059669;" />
        <small style="color:#666;font-size:11px;">Official rate for website &amp; CRM bookings</small>
      </div>
      <div class="form-group"><label>Max Guests</label><input id="maxGuests" type="number" value="${r.max_guests || ''}" /></div>
    </div>
    <div class="form-grid">
      <div class="form-group"><label>Building Name</label><input id="buildingName" value="${r.building_name || ''}" placeholder="e.g. Mehadi Park" /></div>
    </div>

    <div class="section-title" style="margin-top:12px;">👨‍💼 Property Contacts</div>
    <div class="form-grid">
      <div class="form-group"><label>Caretaker</label>
        <select id="caretakerEmp">
          ${roomContactOptions(emps, r.caretaker_emp_id || '', ['Caretaker', 'Check-in Manager'])}
        </select>
      </div>
      <div class="form-group"><label>Check-in Manager</label>
        <select id="checkinMgrEmp">
          ${roomContactOptions(emps, r.checkin_manager_emp_id || '', ['Caretaker', 'Check-in Manager'])}
        </select>
      </div>
    </div>

    <div class="section-title" style="margin-top:12px;">🖼️ Property Cover Photo (CRM &amp; Website)</div>
    <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;margin-bottom:12px;">
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
        <img id="roomCoverPreviewImg" src="${(() => {
          const nc = (r.notes || '').match(/\[COVER_IMG:\s*([^\]]+)\]/)?.[1]?.trim() || '';
          const sc = (window.ShowcaseData && window.ShowcaseData.getProperty) ? window.ShowcaseData.getProperty(r.room_id) : null;
          return nc || sc?.cover_image || 'assets/logo-emblem.png';
        })()}" style="width:72px;height:56px;object-fit:cover;border-radius:8px;border:1px solid #CBD5E1;background:#fff;" onerror="this.src='assets/logo-emblem.png'" />
        <div style="flex:1;min-width:210px;">
          <input id="roomCoverImageUrl" value="${(() => {
            const nc = (r.notes || '').match(/\[COVER_IMG:\s*([^\]]+)\]/)?.[1]?.trim() || '';
            const sc = (window.ShowcaseData && window.ShowcaseData.getProperty) ? window.ShowcaseData.getProperty(r.room_id) : null;
            return nc || sc?.cover_image || '';
          })()}" placeholder="Paste Airbnb/Web Cover Image URL (https://...)" oninput="const p=document.getElementById('roomCoverPreviewImg'); if(p && this.value) p.src=this.value;" style="width:100%;box-sizing:border-box;font-size:12px;margin-bottom:6px;" />
          <input type="file" accept="image/*" style="font-size:11.5px;" onchange="window.handleRoomCoverUpload?.(this)" />
        </div>
      </div>
    </div>

    <div class="section-title" style="margin-top:12px;">📍 Location</div>
    <div class="form-group"><label>Address</label><input id="address" value="${r.address || ''}" placeholder="Full address" /></div>
    <div class="form-group"><label>Google Map Link</label><input id="mapLink" value="${r.map_link || ''}" placeholder="https://maps.app.goo.gl/..." /></div>
    <div class="form-group"><label>Directions</label><textarea id="directions" placeholder="Chaurahe se kaise aana hai, kahan mudna hai...">${r.directions || ''}</textarea></div>
    <div class="form-group"><label>Nearby Landmarks</label><input id="landmarks" value="${r.landmarks || ''}" placeholder="Lulu Mall 10 min, Max Hospital 5 min" /></div>
    <div class="form-group"><label>Floor Info (for guest)</label><input id="floorInfo" value="${r.floor_info || ''}" placeholder="e.g. Property located on 2nd floor" /></div>
    <div class="form-group"><label>📶 WiFi Name (SSID)</label><input id="wifiSsid" value="${r.wifi_ssid || ''}" placeholder="e.g. UniqueHaven_WiFi" /></div>
    <div class="form-group"><label>🔑 WiFi Password</label><input id="wifiPassword" value="${r.wifi_password || 'Airbnb.in1'}" placeholder="Airbnb.in1" /></div>

    <div class="section-title" style="margin-top:12px;">🔐 Lock & Key</div>
    <div class="form-grid">
      <div class="form-group"><label>Lock Type</label>
        <select id="lockType">
          <option value="Physical" ${r.lock_type !== 'Smart' ? 'selected' : ''}>Physical Key</option>
          <option value="Smart" ${r.lock_type === 'Smart' ? 'selected' : ''}>Smart Lock</option>
        </select>
      </div>
      <div class="form-group"><label>Key Number / Code</label><input id="keyNumber" value="${r.key_number || ''}" placeholder="Key no or lock code" /></div>
    </div>

    <div class="section-title" style="margin-top:12px;">⚙️ Settings</div>
    <div class="form-grid">
      <div class="form-group"><label>Mode</label>
        <select id="mode">
          <option value="On" ${r.mode !== 'Off' ? 'selected' : ''}>On (Listed)</option>
          <option value="Off" ${r.mode === 'Off' ? 'selected' : ''}>Off (Unlisted)</option>
        </select>
      </div>
      <div class="form-group" style="justify-content:center;">
        <label style="display:flex;align-items:center;gap:8px;margin-top:8px;">
          <input type="checkbox" id="bookable" ${r.bookable !== false ? 'checked' : ''} />
          Bookable
        </label>
      </div>
    </div>
    <div class="section-title" style="margin-top:12px;">📱 WhatsApp Group (Investors)</div>
    <div class="form-group">
      <label>Group Invite Link</label>
      <input id="whatsappGroupLink" value="${r.whatsapp_group_link || ''}" placeholder="https://chat.whatsapp.com/XXXXX" />
      <small style="color:#666;font-size:11px;">WhatsApp group open karke Invite Link copy karo</small>
    </div>
    <div class="form-group">
      <label>Group Name (Optional)</label>
      <input id="whatsappGroupName" value="${r.whatsapp_group_name || ''}" placeholder="e.g. Royal White House Investors" />
    </div>

    <div class="section-title" style="margin-top:16px;display:flex;align-items:center;gap:8px;">
      <span>🌐 Multi-OTA 2-Way Calendar Sync (Airbnb, Booking.com, Agoda, MakeMyTrip)</span>
    </div>
    <div style="background:#F8FAFC;border:1.5px solid #E2E8F0;padding:14px;border-radius:12px;margin-bottom:14px;">
      <div style="font-size:12px;color:#64748B;margin-bottom:12px;line-height:1.5;">
        Paste external calendar export iCal (.ics) links below for each channel. TUHH auto-imports bookings and blocks dates across all channels to prevent double bookings.
      </div>

      <!-- Airbnb -->
      <div class="form-group" style="margin-bottom:12px;">
        <label style="font-weight:700;color:#FF385C;display:flex;align-items:center;gap:6px;">
          <span>🔴</span> Airbnb Calendar iCal URL
        </label>
        <input id="airbnbIcalUrl" value="${r.airbnb_ical_url || ''}" placeholder="https://www.airbnb.co.in/calendar/ical/...ics?s=..." style="font-size:12px;font-family:monospace;" />
        <small style="color:#64748B;font-size:11px;">Airbnb Listing &gt; Availability &gt; Calendar Sync &gt; Export Calendar</small>
      </div>

      <!-- Booking.com -->
      <div class="form-group" style="margin-bottom:12px;">
        <label style="font-weight:700;color:#003580;display:flex;align-items:center;gap:6px;">
          <span>🔵</span> Booking.com Calendar iCal URL
        </label>
        <input id="bookingComIcalUrl" value="${(() => {
          const m = (r.notes || '').match(/\[BOOKING_ICAL:\s*([^\]]+)\]/);
          return m ? m[1].trim() : (localStorage.getItem('tuhh_booking_com_ical_' + (r.room_id || '')) || '');
        })()}" placeholder="https://admin.booking.com/hotel/hoteladmin/ical.html?t=..." style="font-size:12px;font-family:monospace;" />
        <small style="color:#64748B;font-size:11px;">Booking.com Extranet &gt; Rates &amp; Availability &gt; Sync Calendars &gt; Export</small>
      </div>

      <!-- Agoda -->
      <div class="form-group" style="margin-bottom:12px;">
        <label style="font-weight:700;color:#7C3AED;display:flex;align-items:center;gap:6px;">
          <span>🟣</span> Agoda Calendar iCal URL
        </label>
        <input id="agodaIcalUrl" value="${(() => {
          const m = (r.notes || '').match(/\[AGODA_ICAL:\s*([^\]]+)\]/);
          return m ? m[1].trim() : (localStorage.getItem('tuhh_agoda_ical_' + (r.room_id || '')) || '');
        })()}" placeholder="https://ycs.agoda.com/en-us/calendar/export/...ics" style="font-size:12px;font-family:monospace;" />
        <small style="color:#64748B;font-size:11px;">Agoda YCS Portal &gt; Calendar &gt; Sync Calendar &gt; Export link</small>
      </div>

      <!-- MakeMyTrip / Goibibo -->
      <div class="form-group" style="margin-bottom:12px;">
        <label style="font-weight:700;color:#EA580C;display:flex;align-items:center;gap:6px;">
          <span>🟠</span> MakeMyTrip / Goibibo (InGo-MMT) Calendar iCal URL
        </label>
        <input id="mmtIcalUrl" value="${(() => {
          const m = (r.notes || '').match(/\[MMT_ICAL:\s*([^\]]+)\]/);
          return m ? m[1].trim() : (localStorage.getItem('tuhh_mmt_ical_' + (r.room_id || '')) || '');
        })()}" placeholder="https://ingo-mmt.com/calendar/ical/...ics" style="font-size:12px;font-family:monospace;" />
        <small style="color:#64748B;font-size:11px;">InGo-MMT &gt; Inventory &gt; Channel Calendar Export</small>
      </div>

      <!-- Other Custom OTA -->
      <div class="form-group" style="margin-bottom:6px;">
        <label style="font-weight:700;color:#475569;display:flex;align-items:center;gap:6px;">
          <span>🌐</span> Other OTA / Custom iCal Feed
        </label>
        <input id="customIcalUrl" value="${(() => {
          const m = (r.notes || '').match(/\[CUSTOM_ICAL:\s*([^\]]+)\]/);
          return m ? m[1].trim() : (localStorage.getItem('tuhh_custom_ical_' + (r.room_id || '')) || '');
        })()}" placeholder="https://example.com/calendar.ics" style="font-size:12px;font-family:monospace;" />
      </div>
    </div>

    ${r.room_id ? `
    <div class="form-group" style="background:#F0FDF4;padding:14px;border-radius:12px;border:1.5px solid #BBF7D0;margin-bottom:14px;">
      <label style="font-weight:800;color:#166534;font-size:13px;display:flex;align-items:center;gap:6px;">
        <span>🟢</span> TUHH 2-Way Master Calendar Export Feed (Copy &amp; Paste to OTAs)
      </label>
      <div style="display:flex;gap:8px;margin-top:6px;">
        <input readonly value="https://airbnbmanager.github.io/calendar.html?export_ical=${r.room_id}" style="background:#fff;font-size:12px;font-family:monospace;flex:1;font-weight:700;color:#166534;" />
        <button type="button" onclick="navigator.clipboard.writeText('https://airbnbmanager.github.io/calendar.html?export_ical=${r.room_id}');if(window.fsn)fsn.success('Copied','Master export feed copied!');else alert('Link copied!');" style="padding:8px 16px;background:#166534;color:#fff;border:none;border-radius:8px;font-weight:700;font-size:12.5px;cursor:pointer;white-space:nowrap;box-shadow:0 2px 6px rgba(22,101,52,0.25);">📋 Copy Master Feed</button>
      </div>
      <div style="color:#166534;font-size:11.5px;margin-top:6px;line-height:1.4;">
        💡 <strong>Zero Double-Booking Guarantee:</strong> Copy this Master link and paste it into Airbnb, Booking.com, Agoda, and MakeMyTrip &quot;Import Calendar&quot; settings. Kisi bhi channel par booking aane se baki sabhi OTAs par dates automatically instant block ho jayengi!
      </div>
    </div>
    ` : ''}
    <div class="form-group"><label>Notes</label><textarea id="notes">${r.notes || ''}</textarea></div>
  `;
}

function collectRoomForm() {
  const emps = window._roomEmpCache || [];
  const caretakerEmpId = document.getElementById('caretakerEmp')?.value || null;
  const checkinMgrEmpId = document.getElementById('checkinMgrEmp')?.value || null;

  const caretaker = emps.find(e => e.emp_id === caretakerEmpId) || null;
  const manager = emps.find(e => e.emp_id === checkinMgrEmpId) || null;
  const roomId = document.getElementById('roomId').value.trim();

  // Booking.com iCal URL handling
  const bcomUrl = document.getElementById('bookingComIcalUrl')?.value.trim() || '';
  if (roomId && bcomUrl) {
    localStorage.setItem('tuhh_booking_com_ical_' + roomId, bcomUrl);
  } else if (roomId) {
    localStorage.removeItem('tuhh_booking_com_ical_' + roomId);
  }

  let notesVal = document.getElementById('notes').value.trim() || '';
  if (bcomUrl) {
    if (notesVal.includes('[BOOKING_ICAL:')) {
      notesVal = notesVal.replace(/\[BOOKING_ICAL:\s*[^\]]+\]/, `[BOOKING_ICAL: ${bcomUrl}]`).trim();
    } else {
      notesVal = (notesVal ? notesVal + '\n' : '') + `[BOOKING_ICAL: ${bcomUrl}]`;
    }
  } else if (notesVal.includes('[BOOKING_ICAL:')) {
    notesVal = notesVal.replace(/\[BOOKING_ICAL:\s*[^\]]+\]/, '').trim();
  }

  return {
    room_id: roomId,
    property_name: document.getElementById('propertyName').value.trim() || null,
    address: document.getElementById('address').value.trim() || null,
    unit_type: document.getElementById('unitType').value,
    unit_no: document.getElementById('unitNo').value.trim(),
    rent_per_night: parseFloat(document.getElementById('rentPerNight')?.value) || null,
    floor: document.getElementById('floor').value.trim() || null,
    nickname: document.getElementById('nickname').value.trim() || null,
    max_guests: parseInt(document.getElementById('maxGuests').value) || null,
    building_name: document.getElementById('buildingName').value.trim() || null,
    checkin_manager_emp_id: checkinMgrEmpId,
    caretaker_emp_id: caretakerEmpId,
    checkin_manager: manager?.name || null,
    caretaker_name: caretaker?.name || null,
    caretaker_phone: caretaker?.phone?.trim() || null,
    map_link: document.getElementById('mapLink').value.trim() || null,
    directions: document.getElementById('directions').value.trim() || null,
    landmarks: document.getElementById('landmarks').value.trim() || null,
    floor_info: document.getElementById('floorInfo').value.trim() || null,
    wifi_ssid: document.getElementById('wifiSsid')?.value.trim() || null,
    wifi_password: document.getElementById('wifiPassword')?.value.trim() || 'Airbnb.in1',
    lock_type: document.getElementById('lockType').value,
    key_number: document.getElementById('keyNumber').value.trim() || null,
    mode: document.getElementById('mode').value,
    bookable: document.getElementById('bookable').checked,
    notes: (() => {
      let n = notesVal || '';
      // Strip old tags
      n = n.replace(/\[BOOKING_ICAL:\s*([^\]]+)\]/g, '')
           .replace(/\[AGODA_ICAL:\s*([^\]]+)\]/g, '')
           .replace(/\[MMT_ICAL:\s*([^\]]+)\]/g, '')
           .replace(/\[CUSTOM_ICAL:\s*([^\]]+)\]/g, '')
           .replace(/\[COVER_IMG:\s*([^\]]+)\]/g, '').trim();

      const bcom = document.getElementById('bookingComIcalUrl')?.value.trim() || '';
      const agoda = document.getElementById('agodaIcalUrl')?.value.trim() || '';
      const mmt = document.getElementById('mmtIcalUrl')?.value.trim() || '';
      const custom = document.getElementById('customIcalUrl')?.value.trim() || '';
      const coverUrl = document.getElementById('roomCoverImageUrl')?.value.trim() || '';

      const roomId = document.getElementById('roomId')?.value?.trim();
      if (roomId) {
        if (bcom) localStorage.setItem('tuhh_booking_com_ical_' + roomId, bcom);
        else localStorage.removeItem('tuhh_booking_com_ical_' + roomId);

        if (agoda) localStorage.setItem('tuhh_agoda_ical_' + roomId, agoda);
        else localStorage.removeItem('tuhh_agoda_ical_' + roomId);

        if (mmt) localStorage.setItem('tuhh_mmt_ical_' + roomId, mmt);
        else localStorage.removeItem('tuhh_mmt_ical_' + roomId);

        if (custom) localStorage.setItem('tuhh_custom_ical_' + roomId, custom);
        else localStorage.removeItem('tuhh_custom_ical_' + roomId);
      }

      if (bcom) n = (n ? n + ' ' : '') + `[BOOKING_ICAL: ${bcom}]`;
      if (agoda) n = (n ? n + ' ' : '') + `[AGODA_ICAL: ${agoda}]`;
      if (mmt) n = (n ? n + ' ' : '') + `[MMT_ICAL: ${mmt}]`;
      if (custom) n = (n ? n + ' ' : '') + `[CUSTOM_ICAL: ${custom}]`;
      if (coverUrl) n = (n ? n + ' ' : '') + `[COVER_IMG: ${coverUrl}]`;

      return n || null;
    })(),
    whatsapp_group_link: document.getElementById('whatsappGroupLink')?.value.trim() || null,
    whatsapp_group_name: document.getElementById('whatsappGroupName')?.value.trim() || null,
    airbnb_ical_url: document.getElementById('airbnbIcalUrl')?.value.trim() || null
  };
}

async function renderAddRoom() {
  const { data: emps } = await sb.from('employees')
    .select('emp_id,name,phone,property_role,role,status')
    .eq('status', 'Active').order('name');
  window._roomEmpCache = emps || [];
  renderShell(`
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <h1 style="margin:0;">➕ Add Property</h1>
        <div style="display:flex;gap:8px;">
          <button onclick="window.AIRBNB_IMPORTER.openModal()" class="secondary" style="background:#FF385C;color:#fff;border-color:#FF385C;font-weight:700;">
            📥 Auto-Fill from Airbnb Link
          </button>
          <button class="secondary btn-sm" onclick="renderManageRooms()">← Back</button>
        </div>
      </div>
    </div>
    <div class="card">
      ${roomFormFields({}, window._roomEmpCache)}
      <button onclick="saveNewRoom()" style="width:100%;margin-top:12px;">💾 Save Property</button>
      <div id="addErr"></div>
    </div>`, 'rooms');
}

window.handleRoomCoverUpload = async function(input) {
  const file = input?.files?.[0];
  if (!file) return;
  try {
    const blob = typeof compressImage === 'function' ? await compressImage(file, 1200, 0.8) : file;
    const roomId = (document.getElementById('roomId')?.value || ('prop_' + Date.now())).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    const filePath = `property-covers/${roomId}_${Date.now()}.jpg`;
    const { error: upErr } = await sb.storage.from('id-proofs').upload(filePath, blob, { contentType: blob.type || 'image/jpeg', upsert: true });
    let finalUrl = '';
    if (!upErr) {
      const { data: pub } = sb.storage.from('id-proofs').getPublicUrl(filePath);
      if (pub?.publicUrl) finalUrl = pub.publicUrl;
    }
    if (!finalUrl) {
      finalUrl = await new Promise(res => {
        const fr = new FileReader();
        fr.onload = e => res(e.target.result);
        fr.readAsDataURL(blob);
      });
    }
    const urlInp = document.getElementById('roomCoverImageUrl');
    const prev = document.getElementById('roomCoverPreviewImg');
    if (urlInp) urlInp.value = finalUrl;
    if (prev) prev.src = finalUrl;
    if (window.fsn?.success) fsn.success('Photo Ready', 'Cover photo uploaded — click Save/Update Property to publish!');
  } catch (e) {
    alert('Cover upload error: ' + e.message);
  }
};

async function syncRoomToWebsiteShowcase(roomObj, roomId) {
  try {
    const coverUrl = document.getElementById('roomCoverImageUrl')?.value?.trim() || '';
    const { data: scRow } = await sb.from('app_settings').select('value').eq('key', 'tuhh_showcase_data').maybeSingle();
    let scObj = {};
    try { scObj = scRow?.value ? JSON.parse(scRow.value) : {}; } catch (e) {}
    const existing = scObj[roomId] || {};
    const name = roomObj.nickname || existing.name || roomObj.property_name || roomId;
    const addr = roomObj.address || existing.area_name || 'Gomti Nagar, Lucknow';
    const rate = Number(roomObj.rent_per_night || existing.base_price || 5500);
    const isVilla = /villa|house/i.test((roomObj.unit_type || '') + ' ' + name);
    scObj[roomId] = {
      ...existing,
      id: roomId,
      slug: existing.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || roomId.toLowerCase(),
      name,
      property_name: roomObj.property_name || existing.property_name || name,
      type: roomObj.unit_type || existing.type || (isVilla ? 'Luxury Villa' : 'Luxury Stay'),
      category: isVilla ? 'villa' : 'flat',
      area: /lulu|medanta|golf|madhav/i.test(addr) ? 'lulu' : 'gomti',
      area_name: addr,
      address: addr,
      max_guests: Number(roomObj.max_guests || existing.max_guests || 8),
      base_price: rate,
      airbnb_price: Math.round(rate * 1.18),
      map_link: roomObj.map_link || existing.map_link || '',
      ...(coverUrl ? { cover_image: coverUrl } : {})
    };
    await sb.from('app_settings').upsert({
      key: 'tuhh_showcase_data',
      value: JSON.stringify(scObj),
      updated_at: new Date().toISOString()
    }, { onConflict: 'key' });
  } catch (e) {
    console.warn('Website showcase sync notice:', e.message);
  }
}

async function saveNewRoom() {
  const o = collectRoomForm();
  if (!o.room_id || !o.unit_no) {
    document.getElementById('addErr').innerHTML = '<div class="error">Room ID & Unit No required</div>';
    return;
  }
  const { error } = await sb.from('rooms').insert(o);
  if (error) { document.getElementById('addErr').innerHTML = `<div class="error">${error.message}</div>`; return; }
  await sb.from('flats_status').insert({ room_id: o.room_id, status: 'Free', cleaning_status: 'Clean' });
  await syncRoomToWebsiteShowcase(o, o.room_id);
  window._calDataCache = null;
  renderManageRooms();
}

async function editRoom(id) {
  const [{ data: r }, { data: emps }] = await Promise.all([
    sb.from('rooms').select('*').eq('room_id', id).single(),
    sb.from('employees').select('emp_id,name,phone,property_role,role,status').eq('status', 'Active').order('name')
  ]);
  if (!r) { fsn.error('Error', 'Not found'); return; }
  window._roomEmpCache = emps || [];
  renderShell(`
    <div class="card">
      <h1>✏️ Edit Property</h1>
      <button class="secondary btn-sm" onclick="renderManageRooms()">← Back</button>
    </div>
    <div class="card">
      ${roomFormFields(r, window._roomEmpCache)}
      <button onclick="updateRoom('${id}')" style="width:100%;margin-top:12px;">💾 Update Property</button>
      <div id="editErr"></div>
    </div>`, 'rooms');
}

async function updateRoom(id) {
  const o = collectRoomForm();
  delete o.room_id;
  if (!o.unit_no) { document.getElementById('editErr').innerHTML = '<div class="error">Unit No required</div>'; return; }
  const { data: updatedRows, error } = await sb.from('rooms').update(o).eq('room_id', id).select('room_id');
  if (error) { document.getElementById('editErr').innerHTML = `<div class="error">${error.message}</div>`; return; }
  if (!updatedRows || updatedRows.length === 0) {
    document.getElementById('editErr').innerHTML = '<div class="error">Permission denied (RLS): Your role could not update rooms in database.</div>';
    return;
  }
  await syncRoomToWebsiteShowcase(o, id);
  window._calDataCache = null;
  renderManageRooms();
}

async function deleteRoom(id, name) {
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
  await sb.from('flats_status').delete().eq('room_id', id);
  await sb.from('rooms').delete().eq('room_id', id);
  renderManageRooms();
}

// ============ FLATS STATUS & HOUSEKEEPING ============
window._flatsActiveFilter = window._flatsActiveFilter || 'all';
window._flatsSearchQuery = window._flatsSearchQuery || '';
window._flatsViewMode = window._flatsViewMode || (localStorage.getItem('flats_view_mode') || 'cards');

async function renderFlatsStatus() {
  // 🎯 Dashboard filter support
  const dashFilter = SESSION._filterFlatsStatus || '';
  if (dashFilter) {
    window._flatsActiveFilter = dashFilter.toLowerCase();
    SESSION._filterFlatsStatus = null; // Clear after read
  }

  renderShell(`<div class="loading">Loading flat statuses...</div>`, 'flats');

  const today = new Date().toISOString().slice(0, 10);

  // Concurrently fetch flats, active bookings, and today's arrivals
  const [
    { data: flats, error: flatErr },
    { data: currentBks },
    { data: openBks },
    { data: todayArrivals }
  ] = await Promise.all([
    sb.from('flats_status').select('*, rooms(room_id, unit_no, nickname, property_name, checkin_manager, caretaker_phone, map_link)').order('room_id'),
    sb.from('guest_register')
      .select('booking_id, room_id, guest_name, phone, check_in, check_out, check_in_time, check_out_time, checkout_confirmed, is_cancelled')
      .neq('is_cancelled', true)
      .gte('check_out', today)
      .lte('check_in', today),
    sb.from('guest_register')
      .select('booking_id, room_id, guest_name, phone, check_in, check_out, check_in_time, check_out_time, checkout_confirmed, is_cancelled')
      .neq('is_cancelled', true)
      .eq('checkout_confirmed', false)
      .lte('check_in', today),
    sb.from('guest_register')
      .select('booking_id, room_id, guest_name, phone, check_in, check_in_time, is_cancelled')
      .neq('is_cancelled', true)
      .eq('check_in', today)
  ]);

  if (flatErr) {
    renderShell(`<div class="card"><div class="error">${flatErr.message}</div></div>`, 'flats');
    return;
  }

  // Map active stays & arrivals by room_id
  const activeBks = [...(currentBks || []), ...(openBks || [])];
  const activeBkMap = {};
  activeBks.forEach(b => { if (!activeBkMap[b.room_id]) activeBkMap[b.room_id] = b; });

  const arrivalMap = {};
  (todayArrivals || []).forEach(b => { if (!arrivalMap[b.room_id]) arrivalMap[b.room_id] = b; });

  // Attach enriched properties to each flat
  const globalProp = (typeof window.getGlobalSelectedProperty === 'function') ? window.getGlobalSelectedProperty() : '';
  const targetFlats = (flats || []).filter(f => !globalProp || f.room_id === globalProp);
  const enrichedFlats = targetFlats.map(f => {
    const activeStay = activeBkMap[f.room_id] || null;
    const todayArrival = arrivalMap[f.room_id] || null;
    const isSameDayStay = !!(activeStay && activeStay.check_in === activeStay.check_out);
    const isCheckoutToday = !!(activeStay && activeStay.check_out === today && activeStay.checkout_confirmed !== false);
    const isOpenStay = !!(activeStay && activeStay.checkout_confirmed === false);
    const isDirty = f.cleaning_status === 'Dirty';
    const isTurnaround = (isCheckoutToday || isDirty) && !!todayArrival;
    return {
      ...f,
      activeStay,
      todayArrival,
      isSameDayStay,
      isCheckoutToday,
      isOpenStay,
      isTurnaround
    };
  });

  // Calculate metrics
  const totalCount = enrichedFlats.length;
  const dirtyCount = enrichedFlats.filter(f => f.cleaning_status === 'Dirty').length;
  const inProgressCount = enrichedFlats.filter(f => f.cleaning_status === 'In Progress').length;
  const cleanCount = enrichedFlats.filter(f => f.cleaning_status === 'Clean').length;
  const freeCount = enrichedFlats.filter(f => f.status === 'Free').length;
  const bookedCount = enrichedFlats.filter(f => f.status === 'Booked').length;
  const blockedCount = enrichedFlats.filter(f => f.status === 'Blocked-Maintenance').length;
  const turnaroundCount = enrichedFlats.filter(f => f.isTurnaround || (f.todayArrival && f.cleaning_status !== 'Clean')).length;

  // Filter application
  let filtered = [...enrichedFlats];
  const activeFilter = window._flatsActiveFilter || 'all';

  if (activeFilter === 'dirty') {
    filtered = filtered.filter(f => f.cleaning_status === 'Dirty');
  } else if (activeFilter === 'progress') {
    filtered = filtered.filter(f => f.cleaning_status === 'In Progress');
  } else if (activeFilter === 'clean') {
    filtered = filtered.filter(f => f.cleaning_status === 'Clean');
  } else if (activeFilter === 'free') {
    filtered = filtered.filter(f => f.status === 'Free');
  } else if (activeFilter === 'occupied' || activeFilter === 'booked') {
    filtered = filtered.filter(f => f.status === 'Booked');
  } else if (activeFilter === 'blocked') {
    filtered = filtered.filter(f => f.status === 'Blocked-Maintenance');
  } else if (activeFilter === 'turnaround') {
    filtered = filtered.filter(f => f.isTurnaround || (f.todayArrival && f.cleaning_status !== 'Clean'));
  }

  // Caretaker room scoping
  if (window._myAssignedRooms && window._myAssignedRooms.length) {
    filtered = filtered.filter(f => window._myAssignedRooms.includes(f.room_id));
  }

  // Search query filter
  const sq = (window._flatsSearchQuery || '').toLowerCase().trim();
  if (sq) {
    filtered = filtered.filter(f => {
      const pName = (propLabel(f.rooms) || f.room_id || '').toLowerCase();
      const unit = (f.rooms?.unit_no || '').toLowerCase();
      const staff = (f.rooms?.checkin_manager || '').toLowerCase();
      const guest = (f.activeStay?.guest_name || '').toLowerCase();
      const guestPhone = (f.activeStay?.phone || '').toLowerCase();
      const nextGuest = (f.todayArrival?.guest_name || '').toLowerCase();
      const issue = (f.issue || '').toLowerCase();
      const phoneMatched = (window.matchPhoneSearch && (window.matchPhoneSearch(sq, f.activeStay?.phone) || window.matchPhoneSearch(sq, f.todayArrival?.phone))) || guestPhone.includes(sq);
      return pName.includes(sq) || unit.includes(sq) || staff.includes(sq) ||
             guest.includes(sq) || phoneMatched || nextGuest.includes(sq) || issue.includes(sq);
    });
  }

  const can = ['owner','admin','manager','moderator','developer','checkin_manager'].includes(SESSION.role);
  const viewMode = window._flatsViewMode || 'cards';

  // Helper for last cleaned date string
  const formatLastCleaned = (dStr) => {
    if (!dStr) return 'Not recorded';
    if (dStr === today) return 'Today';
    try {
      const d = new Date(dStr);
      const diffDays = Math.round((new Date(today) - d) / 86400000);
      if (diffDays === 1) return 'Yesterday';
      if (diffDays > 1) return `${diffDays}d ago`;
      return dStr;
    } catch(e) { return dStr; }
  };

  renderShell(`
    ${updateNoticeHTML()}


    <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
      <div>
        <h1 style="margin:0;font-size:22px;">🛏️ Flats Status & Housekeeping</h1>
        <div class="sub" style="margin:4px 0 0;">
          Real-time occupancy, turnaround scheduling & cleaning management · <strong>${totalCount} properties</strong>
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${can ? `
          <button class="btn-sm" onclick="cleanAllFlats(this)" style="background:#10B981;color:#fff;border:none;font-weight:700;display:inline-flex;align-items:center;gap:6px;box-shadow:0 1px 2px rgba(16,185,129,0.25);" title="Mark all dirty and in-progress flats as Clean">
            <span>🧹</span> <span>Clean All ${dirtyCount + inProgressCount > 0 ? `(${dirtyCount + inProgressCount})` : ''}</span>
          </button>
        ` : ''}
        <button class="btn-sm" onclick="runAutoCheckoutSync(this)" title="Auto-detect clean/dirty status from booking checkout times">
          🔄 Auto-Sync
        </button>
        <button class="btn-sm outline" onclick="renderFlatsStatus()">
          🔁 Refresh
        </button>
        <div style="display:inline-flex;background:var(--border);padding:2px;border-radius:8px;">
          <button type="button" class="btn-sm" onclick="setFlatsViewMode('cards')"
            style="min-height:28px;padding:4px 10px;font-size:12px;border-radius:6px;${viewMode === 'cards' ? 'background:#fff;color:var(--dark);box-shadow:0 1px 3px rgba(0,0,0,0.1);font-weight:700;' : 'background:transparent;color:var(--muted);border:none;'}">
            📱 Cards
          </button>
          <button type="button" class="btn-sm" onclick="setFlatsViewMode('kanban')"
            style="min-height:28px;padding:4px 10px;font-size:12px;border-radius:6px;${viewMode === 'kanban' ? 'background:#fff;color:var(--dark);box-shadow:0 1px 3px rgba(0,0,0,0.1);font-weight:700;' : 'background:transparent;color:var(--muted);border:none;'}">
            📊 Kanban
          </button>
          <button type="button" class="btn-sm" onclick="setFlatsViewMode('table')"
            style="min-height:28px;padding:4px 10px;font-size:12px;border-radius:6px;${viewMode === 'table' ? 'background:#fff;color:var(--dark);box-shadow:0 1px 3px rgba(0,0,0,0.1);font-weight:700;' : 'background:transparent;color:var(--muted);border:none;'}">
            📋 Table
          </button>
        </div>
      </div>
    </div>

    <style>
      .flats-kpi-grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 6px;
        margin-bottom: 12px;
      }
      .flats-kpi-card {
        background: #fff;
        border: 1px solid #E2E8F0;
        border-radius: 10px;
        padding: 8px 6px;
        text-align: center;
        cursor: pointer;
        transition: all 0.15s ease;
        user-select: none;
      }
      .flats-kpi-card:hover {
        transform: translateY(-1px);
        box-shadow: 0 4px 10px rgba(0,0,0,0.05);
      }
      .flats-kpi-num {
        font-size: clamp(16px, 3.6vw, 20px);
        font-weight: 800;
        line-height: 1.1;
      }
      .flats-kpi-lbl {
        font-size: 10px;
        font-weight: 700;
        margin-top: 3px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      @media (max-width: 1024px) {
        .flats-kpi-grid {
          grid-template-columns: repeat(4, 1fr) !important;
          gap: 6px !important;
        }
        .flats-kpi-grid > div:last-child {
          grid-column: span 2 !important;
        }
      }
      @media (max-width: 640px) {
        .flats-kpi-grid {
          grid-template-columns: repeat(4, 1fr) !important;
          gap: 4px !important;
        }
        .flats-kpi-grid > div:last-child {
          grid-column: span 2 !important;
        }
        .flats-kpi-card {
          padding: 6px 4px !important;
        }
        .flats-kpi-num {
          font-size: 15px !important;
        }
        .flats-kpi-lbl {
          font-size: 9.5px !important;
        }
      }
    </style>

    <!-- Interactive KPI Ribbon / Filters -->
    <div class="flats-kpi-grid">
      <div class="flats-kpi-card" onclick="setFlatsFilter('all')" style="${activeFilter === 'all' ? 'background:#0F172A;color:#fff;border-color:#0F172A;box-shadow:0 2px 8px rgba(15,23,42,0.25);' : ''}">
        <div class="flats-kpi-num" style="${activeFilter === 'all' ? 'color:#fff;' : 'color:#0F172A;'}">${totalCount}</div>
        <div class="flats-kpi-lbl" style="${activeFilter === 'all' ? 'color:#94A3B8;' : 'color:#64748B;'}">All Properties</div>
      </div>
      <div class="flats-kpi-card" onclick="setFlatsFilter('dirty')" style="border-top:3px solid #EF4444;${activeFilter === 'dirty' ? 'background:#FEF2F2;border-color:#EF4444;box-shadow:0 0 0 2px #EF4444;' : ''}">
        <div class="flats-kpi-num" style="color:#EF4444;">${dirtyCount}</div>
        <div class="flats-kpi-lbl" style="color:#991B1B;">🧹 Dirty</div>
      </div>
      <div class="flats-kpi-card" onclick="setFlatsFilter('progress')" style="border-top:3px solid #F59E0B;${activeFilter === 'progress' ? 'background:#FFFBEB;border-color:#F59E0B;box-shadow:0 0 0 2px #F59E0B;' : ''}">
        <div class="flats-kpi-num" style="color:#D97706;">${inProgressCount}</div>
        <div class="flats-kpi-lbl" style="color:#92400E;">🔄 In Progress</div>
      </div>
      <div class="flats-kpi-card" onclick="setFlatsFilter('turnaround')" style="border-top:3px solid #8B5CF6;${activeFilter === 'turnaround' ? 'background:#F5F3FF;border-color:#8B5CF6;box-shadow:0 0 0 2px #8B5CF6;' : ''}">
        <div class="flats-kpi-num" style="color:#8B5CF6;">${turnaroundCount}</div>
        <div class="flats-kpi-lbl" style="color:#6D28D9;">⚡ Turnaround</div>
      </div>
      <div class="flats-kpi-card" onclick="setFlatsFilter('clean')" style="border-top:3px solid #10B981;${activeFilter === 'clean' ? 'background:#ECFDF5;border-color:#10B981;box-shadow:0 0 0 2px #10B981;' : ''}">
        <div class="flats-kpi-num" style="color:#10B981;">${cleanCount}</div>
        <div class="flats-kpi-lbl" style="color:#065F46;">✅ Clean Ready</div>
      </div>
      <div class="flats-kpi-card" onclick="setFlatsFilter('occupied')" style="border-top:3px solid #B5892D;${activeFilter === 'occupied' || activeFilter === 'booked' ? 'background:#FFFBEB;border-color:#B5892D;box-shadow:0 0 0 2px #B5892D;' : ''}">
        <div class="flats-kpi-num" style="color:#B5892D;">${bookedCount}</div>
        <div class="flats-kpi-lbl" style="color:#3A071E;">🔵 Occupied</div>
      </div>
      <div class="flats-kpi-card" onclick="setFlatsFilter('free')" style="border-top:3px solid #059669;${activeFilter === 'free' ? 'background:#F0FDF4;border-color:#059669;box-shadow:0 0 0 2px #059669;' : ''}">
        <div class="flats-kpi-num" style="color:#059669;">${freeCount}</div>
        <div class="flats-kpi-lbl" style="color:#047857;">🟢 Vacant</div>
      </div>
    </div>

    <!-- Search Bar with active filter indicator -->
    <div class="card" style="padding:10px 14px;margin-bottom:12px;border-radius:10px;">
      <div style="display:flex;gap:8px;align-items:center;">
        <div style="flex:1;position:relative;">
          <input type="text" id="flatsSearchInput" placeholder="🔍 Search unit (e.g. 101, Tehzeeb), guest, phone, or caretaker..."
            value="${window._flatsSearchQuery || ''}"
            oninput="window._flatsSearchQuery=this.value;renderFlatsStatus();"
            style="width:100%;padding:8px 12px;border:1px solid #CBD5E1;border-radius:8px;font-size:12.5px;outline:none;" />
        </div>
        ${window._flatsSearchQuery ? `<button class="btn-sm" onclick="window._flatsSearchQuery='';renderFlatsStatus();" style="padding:6px 10px;background:#F1F5F9;border:1px solid #CBD5E1;color:#475569;border-radius:6px;font-size:11px;">✕ Clear</button>` : ''}
        ${blockedCount > 0 ? `
          <button type="button" class="btn-sm" onclick="setFlatsFilter('blocked')"
            style="padding:6px 10px;font-size:11.5px;border-radius:6px;border:1px solid #CBD5E1;background:${activeFilter==='blocked'?'#64748B':'#F8FAFC'};color:${activeFilter==='blocked'?'#fff':'#475569'};">
            ⛔ Blocked (${blockedCount})
          </button>
        ` : ''}
      </div>
    </div>

    <div id="flatActionMsg"></div>

    <!-- Main Content: Cards or Table -->
    ${viewMode === 'cards' ? `
      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(295px, 1fr));gap:14px;">
        ${filtered.length === 0 ? `<div class="card" style="grid-column:1/-1;text-align:center;padding:32px;color:var(--muted);">No properties match the selected filter.</div>` : ''}
        ${filtered.map(f => {
          const isDirty = f.cleaning_status === 'Dirty';
          const isClean = f.cleaning_status === 'Clean';
          const isProgress = f.cleaning_status === 'In Progress';

          const cardBorder = isDirty ? '#FCA5A5' : isProgress ? '#FCD34D' : '#A7F3D0';
          const statusColor = f.status === 'Free' ? 'green' : f.status === 'Booked' ? 'blue' : 'red';
          const statusIcon = f.status === 'Free' ? '🟢' : f.status === 'Booked' ? '🔵' : '⛔';

          const cleanBadgeBg = isDirty ? '#FEF2F2' : isProgress ? '#FFFBEB' : '#ECFDF5';
          const cleanBadgeBorder = isDirty ? '#FCA5A5' : isProgress ? '#FCD34D' : '#86EFAC';
          const cleanBadgeText = isDirty ? '#991B1B' : isProgress ? '#92400E' : '#065F46';
          const cleanBadgeIcon = isDirty ? '🧹' : isProgress ? '🔄' : '✅';
          const cleanBadgeLabel = isDirty ? 'DIRTY — NEEDS CLEANING' : isProgress ? 'CLEANING IN PROGRESS' : 'CLEAN & READY';

          const scProp = (window.ShowcaseData && window.ShowcaseData.getProperty ? window.ShowcaseData.getProperty(f.room_id) : null) ||
                         (window.ShowcaseData && window.ShowcaseData.BASELINE ? window.ShowcaseData.BASELINE[f.room_id] : null);
          const coverImg = scProp?.cover_image || f.rooms?.cover_image || 'assets/logo-emblem.png';

          // Caretaker contact & whatsapp
          const ctName = f.rooms?.checkin_manager || 'Staff';
          const ctPhone = (f.rooms?.caretaker_phone || '').replace(/[^0-9]/g, '');
          const propTitle = propLabel(f.rooms) || f.room_id;
          const waMsg = encodeURIComponent(`*TUHH Housekeeping Update*\nFlat: ${propTitle} (Unit ${f.rooms?.unit_no || f.room_id})\nCleaning Status: ${f.cleaning_status || 'Dirty'}\nPlease inspect and prepare.`);
          const waLink = ctPhone ? `https://wa.me/91${ctPhone.slice(-10)}?text=${waMsg}` : `https://wa.me/?text=${waMsg}`;

          return `
            <div class="card" style="margin-bottom:0;padding:15px;border-radius:12px;border:1.5px solid ${cardBorder};background:#fff;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 2px 8px rgba(0,0,0,0.03);">
              <div>
                <!-- Property Title, Thumbnail & Occupancy Badge -->
                <div style="display:flex;gap:10px;align-items:flex-start;margin-bottom:8px;">
                  <img src="${coverImg}" alt="${escapeHtml(propTitle)}" style="width:48px;height:48px;border-radius:8px;object-fit:cover;flex-shrink:0;background:#E2E8F0;" onerror="this.onerror=null;this.src='assets/logo-emblem.png';" />
                  <div style="flex:1;min-width:0;">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                      <div style="font-size:15px;font-weight:800;color:var(--dark);line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                        ${propTitle}
                      </div>
                      <span class="badge ${statusColor}" style="font-weight:700;font-size:10.5px;white-space:nowrap;">
                        ${statusIcon} ${f.status || 'Free'}
                      </span>
                    </div>
                    <div style="font-size:11.5px;color:var(--muted);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                      Unit <strong>${f.rooms?.unit_no || f.room_id}</strong> &bull; ${escapeHtml(scProp?.area_name || f.rooms?.property_name || '')}
                    </div>
                  </div>
                </div>

                <!-- Cleaning Status Banner -->
                <div style="padding:8px 10px;border-radius:8px;background:${cleanBadgeBg};border:1px solid ${cleanBadgeBorder};color:${cleanBadgeText};margin:6px 0 10px;display:flex;justify-content:space-between;align-items:center;">
                  <div style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:12px;">
                    <span>${cleanBadgeIcon}</span>
                    <span>${cleanBadgeLabel}</span>
                  </div>
                  <div style="font-size:11px;font-weight:600;opacity:0.85;">
                    ${formatLastCleaned(f.last_cleaned)}
                  </div>
                </div>

                <!-- Operational Alerts: Incoming or Active Stays -->
                ${f.isTurnaround ? `
                  <div style="padding:6px 10px;border-radius:8px;background:#FEE2E2;border:1.5px solid #EF4444;color:#991B1B;font-size:11.5px;font-weight:800;margin-bottom:8px;display:flex;align-items:center;gap:6px;">
                    <span>🚨</span>
                    <span>PRIORITY TURNAROUND: Guest arriving today!</span>
                  </div>
                ` : ''}

                ${f.todayArrival ? `
                  <div style="padding:6px 10px;border-radius:8px;background:#FFFBEB;border:1px solid #FDE68A;color:#3A071E;font-size:12px;margin-bottom:8px;">
                    ⚡ <strong>Incoming Guest Today:</strong> ${f.todayArrival.guest_name}
                    <div style="font-size:11px;color:#B5892D;margin-top:2px;">
                      ${(f.todayArrival.check_in_time && f.todayArrival.check_in_time < '12:00') ? `🌅 <strong>EARLY CHECK-IN: ${f.todayArrival.check_in_time}</strong> (Priority turnaround!)` : `Check-in: ${f.todayArrival.check_in_time || '14:00'}`}
                    </div>
                  </div>
                ` : ''}

                ${f.activeStay ? `
                  <div style="padding:8px 10px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;margin-bottom:8px;font-size:12px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <div>
                        <span>👤 Guest: </span><strong style="color:var(--dark);">${f.activeStay.guest_name}</strong>
                      </div>
                      ${f.activeStay.phone ? `<a href="tel:${f.activeStay.phone}" style="color:var(--primary);text-decoration:none;font-weight:600;font-size:11px;">📞 Call</a>` : ''}
                    </div>
                    ${f.isSameDayStay ? `
                      <div style="color:#7C3AED;font-weight:800;font-size:11.5px;margin-top:4px;background:#F5F3FF;padding:4px 6px;border-radius:4px;border:1px solid #DDD6FE;">
                        ⚡ Day-Use Stay: ${f.activeStay.check_in_time || '09:30 AM'} → Departure Today at ${f.activeStay.check_out_time || '04:30 PM'}
                      </div>
                    ` : f.isCheckoutToday ? `
                      ${f.activeStay.check_out_time && f.activeStay.check_out_time > '12:00' ? `
                        <div style="color:#D97706;font-weight:800;font-size:11px;margin-top:4px;background:#FFFBEB;padding:4px 6px;border-radius:4px;border:1px solid #FDE68A;">
                          🌇 LATE CHECK-OUT Today (${f.activeStay.check_out_time}) &bull; Do not disturb guest at 11 AM; cleaning after ${f.activeStay.check_out_time}
                        </div>
                      ` : `
                        <div style="color:#D97706;font-weight:800;font-size:11px;margin-top:4px;">
                          📤 Check-out Today (${f.activeStay.check_out_time || '11:00 AM'})
                        </div>
                      `}
                    ` : f.isOpenStay ? `
                      <div style="color:#3A071E;font-weight:700;font-size:11px;margin-top:4px;">
                        🔄 Continuous Open Stay
                      </div>
                    ` : `
                      <div style="color:var(--muted);font-size:11px;margin-top:4px;">
                        Departing: ${f.activeStay.check_out} (${f.activeStay.check_out_time || '11:00 AM'})
                      </div>
                    `}
                  </div>
                ` : ''}

                ${f.issue ? `
                  <div style="padding:6px 10px;border-radius:8px;background:#FEF3C7;border:1px solid #F59E0B;color:#92400E;font-size:11.5px;margin-bottom:8px;">
                    <strong>⚠️ Issue:</strong> ${f.issue}
                  </div>
                ` : ''}

                ${f.cleaning_refused_reason ? `
                  <div style="padding:6px 10px;border-radius:8px;background:#FFF1F2;border:1px solid #FDA4AF;color:#9F1239;font-size:11.5px;margin-bottom:8px;">
                    <strong>🚫 Cleaning Refused:</strong> ${f.cleaning_refused_reason}
                  </div>
                ` : ''}

                <!-- Staff & Direct WhatsApp Row -->
                <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;margin-bottom:8px;border-top:1px dashed var(--border);font-size:11.5px;color:var(--muted);">
                  <div>
                    <span>Staff: </span><strong style="color:var(--dark);">${ctName}</strong>
                  </div>
                  <a href="${waLink}" target="_blank" class="btn-sm"
                    style="background:#25D366;color:#fff;padding:2px 8px;font-size:11px;border-radius:6px;display:inline-flex;align-items:center;gap:4px;text-decoration:none;min-height:22px;"
                    title="Send cleaning update via WhatsApp">
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="#fff"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.79.47 3.55 1.36 5.09L2 22l5.25-1.38c1.48.8 3.13 1.23 4.79 1.23h.01c5.46 0 9.9-4.45 9.9-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.2 8.2 0 0 1-1.26-4.37c.01-4.54 3.7-8.23 8.25-8.23M8.53 6.98c-.16 0-.43.06-.65.31s-.85.83-.85 2.02.87 2.35.99 2.51c.12.17 1.71 2.75 4.28 3.72 2.12.8 2.55.64 3.01.6.46-.05 1.5-.61 1.71-1.2.21-.59.21-1.09.15-1.19s-.23-.16-.48-.28-1.5-.74-1.73-.82c-.23-.08-.4-.12-.57.13s-.65.82-.8.99c-.15.17-.29.19-.55.06-.26-.13-1.09-.4-2.08-1.29-.77-.68-1.29-1.53-1.44-1.79-.15-.26-.02-.4.11-.53.12-.12.26-.31.4-.47.13-.16.17-.27.26-.45.09-.18.04-.34-.02-.47-.06-.13-.57-1.37-.78-1.87s-.42-.42-.57-.43z"/></svg>
                    <span>Alert</span>
                  </a>
                </div>
              </div>

              <!-- Quick Action Strip -->
              <div style="display:flex;gap:6px;align-items:center;margin-top:10px;">
                ${can ? `
                  ${isDirty ? `
                    <button class="btn-sm green-btn" onclick="quickClean('${f.room_id}','Clean',this)" style="flex:2;font-weight:700;font-size:12px;min-height:34px;">
                      ✅ Clean
                    </button>
                    <button class="btn-sm secondary" onclick="quickClean('${f.room_id}','In Progress',this)" style="flex:1;font-size:11.5px;min-height:34px;" title="Start Cleaning">
                      🔄 Start
                    </button>
                    <button class="btn-sm" style="background:#F59E0B;color:#fff;font-size:11.5px;min-height:34px;" onclick="showRefuseCleaningModal('${f.room_id}','${(propTitle).replace(/'/g, "\\'")}')" title="Refuse cleaning">
                      ❌ Refuse
                    </button>
                  ` : ''}

                  ${isProgress ? `
                    <button class="btn-sm green-btn" onclick="quickClean('${f.room_id}','Clean',this)" style="flex:3;font-weight:800;font-size:12.5px;min-height:34px;">
                      ✅ Done (Mark Clean)
                    </button>
                    <button class="btn-sm" style="background:#F59E0B;color:#fff;font-size:11.5px;min-height:34px;" onclick="showRefuseCleaningModal('${f.room_id}','${(propTitle).replace(/'/g, "\\'")}')" title="Refuse cleaning">
                      ❌ Refuse
                    </button>
                  ` : ''}

                  ${isClean ? `
                    <button class="btn-sm danger" onclick="quickClean('${f.room_id}','Dirty',this)" style="flex:3;font-size:12px;min-height:34px;">
                      🧹 Mark Dirty
                    </button>
                  ` : ''}
                ` : ''}
                <button class="btn-sm outline" onclick="showEditFlatStatusModal('${f.room_id}')" title="Edit status, maintenance note & date" style="min-height:34px;padding:4px 10px;">
                  ✏️
                </button>
              </div>
            </div>`;
        }).join('')}
      </div>
    ` : viewMode === 'kanban' ? `
      <!-- 📊 Real-Time Housekeeping Kanban Turnaround Board -->
      <div class="kanban-board">
        <!-- 🔴 Dirty Column -->
        <div class="kanban-col col-dirty">
          <div class="kanban-col-header">
            <div style="display:flex;align-items:center;gap:6px;">
              <span>🧹</span> <span>Needs Cleaning</span>
            </div>
            <span class="kanban-col-count">${filtered.filter(f => f.cleaning_status === 'Dirty').length}</span>
          </div>
          <div class="kanban-cards-wrap">
            ${filtered.filter(f => f.cleaning_status === 'Dirty').map(f => renderKanbanCard(f, can, today)).join('') || '<div style="text-align:center;padding:24px;color:var(--muted);font-size:12px;">🎉 All clean or in progress!</div>'}
          </div>
        </div>

        <!-- 🟡 In Progress Column -->
        <div class="kanban-col col-progress">
          <div class="kanban-col-header">
            <div style="display:flex;align-items:center;gap:6px;">
              <span>🔄</span> <span>Cleaning In Progress</span>
            </div>
            <span class="kanban-col-count">${filtered.filter(f => f.cleaning_status === 'In Progress').length}</span>
          </div>
          <div class="kanban-cards-wrap">
            ${filtered.filter(f => f.cleaning_status === 'In Progress').map(f => renderKanbanCard(f, can, today)).join('') || '<div style="text-align:center;padding:24px;color:var(--muted);font-size:12px;">No active cleaning in progress.</div>'}
          </div>
        </div>

        <!-- 🟢 Clean Column -->
        <div class="kanban-col col-clean">
          <div class="kanban-col-header">
            <div style="display:flex;align-items:center;gap:6px;">
              <span>✅</span> <span>Clean & Ready for Guest</span>
            </div>
            <span class="kanban-col-count">${filtered.filter(f => f.cleaning_status === 'Clean').length}</span>
          </div>
          <div class="kanban-cards-wrap">
            ${filtered.filter(f => f.cleaning_status === 'Clean').map(f => renderKanbanCard(f, can, today)).join('') || '<div style="text-align:center;padding:24px;color:var(--muted);font-size:12px;">No clean rooms recorded.</div>'}
          </div>
        </div>
      </div>
    ` : `
      <!-- Table View -->
      <div class="card" style="padding:0;overflow:hidden;">
        <div class="table-wrap"><table>
          <thead><tr>
            <th>Property</th><th>Unit</th><th>Occupancy</th><th>Current Guest</th><th>Turnaround</th>
            <th>Cleaning Status</th><th>Last Cleaned</th><th>Quick Actions</th>${can ? '<th>Edit</th>' : ''}
          </tr></thead>
          <tbody>${filtered.map(f => {
            const isDirty = f.cleaning_status === 'Dirty';
            const isClean = f.cleaning_status === 'Clean';
            const isProgress = f.cleaning_status === 'In Progress';
            const propTitle = propLabel(f.rooms) || f.room_id;

            return `<tr>
              <td><strong>${propTitle}</strong></td>
              <td>${f.rooms?.unit_no || ''}</td>
              <td><span class="badge ${f.status === 'Free' ? 'green' : f.status === 'Booked' ? 'blue' : 'red'}">${f.status || 'Free'}</span></td>
              <td>
                ${f.activeStay ? `<strong>${f.activeStay.guest_name}</strong><br><small style="color:var(--muted);">${f.isCheckoutToday ? '📤 Checkout Today' : 'Out: ' + f.activeStay.check_out}</small>` : '<span style="color:var(--muted);">Vacant</span>'}
              </td>
              <td>
                ${f.isTurnaround ? `<span class="badge red" style="font-size:10px;">🚨 Priority</span><br><small>${f.todayArrival?.guest_name || ''}</small>` : f.todayArrival ? `<span class="badge blue" style="font-size:10px;">⚡ Incoming</span><br><small>${f.todayArrival.guest_name}</small>` : '-'}
              </td>
              <td>
                <span class="badge ${isClean ? 'green' : isProgress ? 'yellow' : 'red'}">${f.cleaning_status || 'Clean'}</span>
                ${f.cleaning_refused_reason ? `<br><small style="color:#F59E0B;font-size:10px;">🚫 ${f.cleaning_refused_reason}</small>` : ''}
                ${f.issue ? `<br><small style="color:#D97706;font-size:10px;">⚠️ ${f.issue}</small>` : ''}
              </td>
              <td><small>${formatLastCleaned(f.last_cleaned)}</small></td>
              <td style="white-space:nowrap;">
                <div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:nowrap;">
                  ${can ? `
                    ${isDirty ? `<button type="button" class="btn-sm" onclick="quickClean('${f.room_id}','Clean',this)" style="background:#10B981;color:#fff;border:none;padding:4px 8px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;height:28px;display:inline-flex;align-items:center;gap:3px;" title="Mark Clean"><span>✅</span> Clean</button>` : ''}
                    ${isDirty ? `<button type="button" class="btn-sm" onclick="quickClean('${f.room_id}','In Progress',this)" style="background:#334155;color:#fff;border:none;padding:4px 7px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;height:28px;display:inline-flex;align-items:center;justify-content:center;" title="Mark In Progress">🔄</button>` : ''}
                    ${isDirty ? `<button type="button" class="btn-sm" onclick="showRefuseCleaningModal('${f.room_id}','${(propTitle).replace(/'/g, "\\'")}')" style="background:#F59E0B;color:#fff;border:none;padding:4px 8px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;height:28px;display:inline-flex;align-items:center;gap:3px;" title="Refuse / Skip Cleaning"><span>❌</span> Refuse</button>` : ''}
                    ${isProgress ? `<button type="button" class="btn-sm" onclick="quickClean('${f.room_id}','Clean',this)" style="background:#10B981;color:#fff;border:none;padding:4px 10px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;height:28px;display:inline-flex;align-items:center;gap:3px;" title="Mark Clean"><span>✅</span> Done</button>` : ''}
                    ${isClean ? `<button type="button" class="btn-sm" onclick="quickClean('${f.room_id}','Dirty',this)" style="background:#EF4444;color:#fff;border:none;padding:4px 10px;font-size:11px;font-weight:700;border-radius:6px;cursor:pointer;height:28px;display:inline-flex;align-items:center;gap:3px;" title="Mark Dirty"><span>🧹</span> Mark Dirty</button>` : ''}
                  ` : '-'}
                </div>
              </td>
              ${can ? `<td style="text-align:center;"><button type="button" class="btn-sm outline" onclick="showEditFlatStatusModal('${f.room_id}')" style="padding:4px 8px;border-radius:6px;height:28px;font-size:11px;cursor:pointer;" title="Edit Flat Details">✏️</button></td>` : ''}
            </tr>`;
          }).join('')}</tbody>
        </table></div>
      </div>
    `}
  `, 'flats');
}

// ═══ KANBAN CARD RENDERER ═══
function renderKanbanCard(f, can, today) {
  const isDirty = f.cleaning_status === 'Dirty';
  const isProgress = f.cleaning_status === 'In Progress';
  const isClean = f.cleaning_status === 'Clean';
  const propTitle = propLabel(f.rooms) || f.room_id;
  const unit = f.rooms?.unit_no ? `Unit ${f.rooms.unit_no}` : '';
  const ctName = f.rooms?.checkin_manager || 'Unassigned';
  const ctPhone = f.rooms?.caretaker_phone || '9450055554';
  const waMsg = encodeURIComponent(`🧹 Housekeeping alert for ${propTitle} (${unit}): Status is ${f.cleaning_status || 'Dirty'}. Please check room.`);
  const waLink = `https://wa.me/91${ctPhone.replace(/[^0-9]/g, '').slice(-10)}?text=${waMsg}`;

  return `
    <div class="kanban-card" id="kanbanCard_${f.room_id}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <div>
          <div style="font-weight:800;font-size:14px;color:var(--dark);line-height:1.2;">${propTitle}</div>
          <div style="font-size:11.5px;color:var(--primary);font-weight:600;margin-top:2px;">${unit}</div>
        </div>
        <span class="badge ${f.status === 'Free' ? 'green' : f.status === 'Booked' ? 'blue' : 'red'}" style="font-size:10px;padding:2px 6px;">
          ${f.status || 'Free'}
        </span>
      </div>

      ${f.isTurnaround || (f.todayArrival && f.cleaning_status !== 'Clean') ? `
        <div class="kanban-turnaround-badge">
          <span>⚡ Turnaround: Arriving Today</span>
        </div>
      ` : ''}

      <!-- Current / Next Stays -->
      <div style="background:#F8FAFC;border-radius:8px;padding:8px 10px;font-size:11.5px;display:flex;flex-direction:column;gap:4px;">
        ${f.activeStay ? `
          <div style="display:flex;align-items:center;gap:4px;color:#1E293B;">
            <span>👤</span>
            <span style="font-weight:700;">${f.activeStay.guest_name}</span>
            <span style="color:var(--muted);font-size:10.5px;">(${f.isCheckoutToday ? 'Departing Today' : 'until ' + f.activeStay.check_out})</span>
          </div>
        ` : `
          <div style="color:#059669;font-weight:600;">🟢 Currently Vacant</div>
        `}
        ${f.todayArrival ? `
          <div style="display:flex;align-items:center;gap:4px;color:#3A071E;font-weight:700;">
            <span>📥</span>
            <span>Next: ${f.todayArrival.guest_name}</span>
          </div>
        ` : ''}
      </div>

      ${f.issue ? `
        <div style="padding:4px 8px;border-radius:6px;background:#FEF3C7;border:1px solid #F59E0B;color:#92400E;font-size:11px;">
          ⚠️ <strong>Issue:</strong> ${f.issue}
        </div>
      ` : ''}

      <!-- Staff & Alert -->
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--muted);padding-top:4px;border-top:1px dashed var(--border);">
        <div>Staff: <strong style="color:var(--dark);">${ctName}</strong></div>
        <a href="${waLink}" target="_blank" style="color:#25D366;text-decoration:none;font-weight:700;display:inline-flex;align-items:center;gap:3px;" title="WhatsApp Staff">
          💬 Ping
        </a>
      </div>

      <!-- Action Buttons -->
      ${can ? `
        <div style="display:flex;gap:6px;align-items:center;margin-top:4px;">
          ${isDirty ? `
            <button class="btn-sm secondary" onclick="quickClean('${f.room_id}','In Progress',this)" style="flex:1;font-weight:700;font-size:11.5px;min-height:30px;" title="Start Cleaning">
              🔄 Start
            </button>
            <button class="btn-sm green-btn" onclick="quickClean('${f.room_id}','Clean',this)" style="flex:2;font-weight:800;font-size:11.5px;min-height:30px;">
              ✅ Mark Clean
            </button>
          ` : ''}
          ${isProgress ? `
            <button class="btn-sm green-btn" onclick="quickClean('${f.room_id}','Clean',this)" style="width:100%;font-weight:800;font-size:12px;min-height:32px;">
              ✅ Ready for Guest (Clean)
            </button>
          ` : ''}
          ${isClean ? `
            <button class="btn-sm danger" onclick="quickClean('${f.room_id}','Dirty',this)" style="flex:1;font-size:11px;min-height:28px;">
              🧹 Mark Dirty
            </button>
            <button class="btn-sm outline" onclick="showEditFlatStatusModal('${f.room_id}')" style="padding:2px 8px;min-height:28px;">
              ✏️
            </button>
          ` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

// ═══ FILTER & VIEW HELPERS ═══
window.setFlatsFilter = function(filter) {
  window._flatsActiveFilter = filter;
  renderFlatsStatus();
};

window.setFlatsViewMode = function(mode) {
  window._flatsViewMode = mode;
  localStorage.setItem('flats_view_mode', mode);
  renderFlatsStatus();
};

window.cleanAllFlats = async function(btn) {
  try {
    let query = sb.from('flats_status')
      .select('room_id, cleaning_status')
      .or('cleaning_status.eq.Dirty,cleaning_status.eq.In Progress');

    if (window._myAssignedRooms && window._myAssignedRooms.length) {
      query = query.in('room_id', window._myAssignedRooms);
    }

    const { data: dirtyList, error: qErr } = await query;

    if (qErr) {
      if (window.fsn) fsn.error('Error', qErr.message);
      else alert('Error: ' + qErr.message);
      return;
    }

    if (!dirtyList || dirtyList.length === 0) {
      if (window.fsn) fsn.info('All Clean', '✅ All flats are already marked Clean!');
      else alert('✅ All flats are already marked Clean!');
      return;
    }

    const count = dirtyList.length;
    const ok = confirm(`Mark all ${count} flat(s) as Clean?\n\nThis will update status to "Clean" and record today as last cleaned.`);
    if (!ok) return;

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span>⏳</span> <span>Cleaning...</span>';
    }

    const today = new Date().toISOString().slice(0, 10);
    const roomIds = dirtyList.map(d => d.room_id);

    const { error: upErr } = await sb.from('flats_status').update({
      cleaning_status: 'Clean',
      last_cleaned: today,
      cleaning_refused_reason: null,
      cleaning_refused_by: null,
      cleaning_refused_at: null
    }).in('room_id', roomIds);

    if (upErr) throw upErr;

    if (window.fsn) fsn.success('All Cleaned', `✅ All ${count} flats marked Clean!`);
    else alert(`✅ All ${count} flats marked Clean!`);

    await renderFlatsStatus();
  } catch (err) {
    if (window.fsn) fsn.error('Error', err.message);
    else alert('Failed: ' + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span>🧹</span> <span>Clean All</span>';
    }
  }
};

window.runAutoCheckoutSync = async function(btn) {
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Syncing...'; }
  try {
    if (typeof window.autoCheckout === 'function') {
      await window.autoCheckout();
      if (window.fsn) fsn.success('Synced', 'Auto room status and checkout synchronization completed!');
    }
    await renderFlatsStatus();
  } catch (err) {
    if (window.fsn) fsn.error('Error', err.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '🔄 Auto-Sync'; }
  }
};

// ═══ QUICK CLEAN ACTION ═══
async function quickClean(roomId, newStatus, btnEl = null) {
  // Clear refuse reason if marking clean
  if (newStatus === 'Clean') {
    await sb.from('flats_status').update({
      cleaning_refused_reason: null,
      cleaning_refused_by: null,
      cleaning_refused_at: null
    }).eq('room_id', roomId);
  }

  // 🧹 When marking Clean: show "Cleaned By Staff" picker modal
  if (newStatus === 'Clean') {
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = '⏳'; }
    // Fetch per-flat cleaning staff from employees (or use defaults)
    let cleaners = [];
    try {
      const { data: emps } = await sb.from('employees').select('emp_id,name,role,property_role,salary_type').eq('status','active');
      if (emps && emps.length) {
        cleaners = emps.filter(e => {
          const n = (e.name || '').toLowerCase();
          const r = ((e.role || '') + (e.property_role || '')).toLowerCase();
          return e.salary_type === 'per_flat' || n.includes('kanchan') || n.includes('shalu') || n.includes('laxmi') || r.includes('maid') || r.includes('clean') || r.includes('housekeep');
        });
      }
    } catch(_) {}
    // Fallback defaults if no DB cleaners found
    if (!cleaners.length) cleaners = [{ emp_id: 'kanchan_default', name: 'Kanchan' }];

    const opts = cleaners.map((c, i) =>
      `<option value="${c.emp_id}" data-name="${c.name}" ${i === 0 ? 'selected' : ''}>${c.name}</option>`
    ).join('');

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:99999;display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
      <div style="background:#fff;border-radius:16px;padding:22px 24px;max-width:340px;width:90%;box-shadow:0 20px 60px rgba(0,0,0,0.25);position:relative;">
        <div style="font-size:18px;font-weight:900;color:#0F172A;margin-bottom:4px;">🧹 Mark as Clean</div>
        <div style="font-size:12.5px;color:#64748B;margin-bottom:16px;">Room <strong>${roomId}</strong> · Select who cleaned it</div>
        <label style="font-size:12px;font-weight:700;color:#334155;display:block;margin-bottom:6px;">Cleaned By Staff <span style="color:#3A071E;font-size:10px;">(Links to Salary @ ₹133/flat)</span></label>
        <select id="quickCleanerSelect" style="width:100%;padding:9px 12px;border:1.5px solid #CBD5E1;border-radius:9px;font-size:14px;font-weight:600;color:#0F172A;background:#F8FAFC;margin-bottom:16px;">
          ${opts}
        </select>
        <div style="display:flex;gap:8px;">
          <button id="quickCleanConfirmBtn" style="flex:2;background:#059669;color:#fff;font-weight:800;font-size:13px;padding:10px;border:none;border-radius:9px;cursor:pointer;">✅ Confirm Clean</button>
          <button onclick="this.closest('.modal-overlay').remove();if(document.getElementById('qcBtnRef'))document.getElementById('qcBtnRef').disabled=false;" style="flex:1;background:#F1F5F9;color:#334155;font-weight:700;font-size:13px;padding:10px;border:none;border-radius:9px;cursor:pointer;">Cancel</button>
        </div>
      </div>`;
    // Store btn ref to re-enable on cancel
    if (btnEl) { btnEl.id = 'qcBtnRef'; }
    document.body.appendChild(overlay);

    document.getElementById('quickCleanConfirmBtn').onclick = async () => {
      const sel = document.getElementById('quickCleanerSelect');
      const cleanerEmpId = sel.value;
      const cleanerName = sel.options[sel.selectedIndex].dataset.name || sel.options[sel.selectedIndex].text;
      overlay.remove();
      // Log cleaner turnaround → links to salary
      const today = new Date().toISOString().slice(0, 10);
      if (window.logCleanerTurnaround) window.logCleanerTurnaround(roomId, cleanerEmpId, cleanerName, today);
      // Save to DB
      const msgEl = document.getElementById('flatActionMsg');
      try {
        const updates = { cleaning_status: 'Clean', last_cleaned: today };
        const { error } = await sb.from('flats_status').update(updates).eq('room_id', roomId);
        if (error) throw error;
        if (window.fsn) fsn.success('✅ Cleaned!', `${roomId} marked Clean · Logged to ${cleanerName}'s salary`);
        renderFlatsStatus();
      } catch (err) {
        if (msgEl) msgEl.innerHTML = `<div class="error">❌ Failed: ${err.message}</div>`;
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = 'Retry'; }
      }
    };
    return; // Don't proceed — handled in modal
  }

  // For non-Clean statuses (Dirty, In Progress), update directly
  const msgEl = document.getElementById('flatActionMsg');
  try {
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = '⏳'; }
    const { error } = await sb.from('flats_status').update({ cleaning_status: newStatus }).eq('room_id', roomId);
    if (error) throw error;
    if (window.fsn) fsn.success('Updated', `Room ${roomId} marked ${newStatus}`);
    if (btnEl) { btnEl.disabled = false; }
    renderFlatsStatus();
  } catch (err) {
    if (msgEl) msgEl.innerHTML = `<div class="error">❌ Failed: ${err.message}</div>`;
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = 'Retry'; }
  }
}

// ═══ IN-PLACE EDIT FLAT STATUS MODAL ═══
window.showEditFlatStatusModal = async function(id) {
  const { data: f } = await sb.from('flats_status')
    .select('*, rooms(unit_no, nickname, property_name)')
    .eq('room_id', id).single();
  if (!f) { fsn.error('Error', 'Not found'); return; }

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.innerHTML = `
    <div class="modal-box" style="max-width:480px;">
      <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">✕</button>
      <div style="font-size:18px;font-weight:800;color:var(--dark);margin-bottom:2px;">✏️ Flat Status</div>
      <div class="sub" style="margin-bottom:14px;">${propLabel(f.rooms) || id} · Unit ${f.rooms?.unit_no || id}</div>

      <div class="form-grid">
        <div class="form-group"><label>Occupancy Status</label>
          <select id="modalFlatStatus">
            <option value="Free" ${f.status === 'Free' ? 'selected' : ''}>🟢 Free</option>
            <option value="Booked" ${f.status === 'Booked' ? 'selected' : ''}>🔵 Booked</option>
            <option value="Blocked-Maintenance" ${f.status === 'Blocked-Maintenance' ? 'selected' : ''}>⛔ Blocked-Maintenance</option>
          </select>
        </div>
        <div class="form-group"><label>Cleaning Status</label>
          <select id="modalCleanSt">
            <option value="Clean" ${f.cleaning_status === 'Clean' ? 'selected' : ''}>✅ Clean</option>
            <option value="Dirty" ${f.cleaning_status === 'Dirty' ? 'selected' : ''}>🧹 Dirty</option>
            <option value="In Progress" ${f.cleaning_status === 'In Progress' ? 'selected' : ''}>🔄 In Progress</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label>Maintenance Issue / Note</label>
        <input id="modalFlatIssue" value="${(f.issue || '').replace(/"/g, '&quot;')}" placeholder="e.g. Geyser switch replaced, AC service required" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:8px;" />
      </div>

      <div class="form-group">
        <label>Last Cleaned Date</label>
        <input id="modalLastCleaned" type="date" value="${f.last_cleaned || ''}" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:8px;" />
      </div>

      <div class="form-group">
        <label>Cleaning Refusal Reason (if any)</label>
        <input id="modalRefusalReason" value="${(f.cleaning_refused_reason || '').replace(/"/g, '&quot;')}" placeholder="Leave blank to clear refusal" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:8px;" />
      </div>

      <button id="btnSaveModalFlat" onclick="saveFlatStatusModal('${id}')" style="width:100%;padding:12px;font-size:14px;font-weight:700;margin-top:12px;">
        💾 Save Changes
      </button>
      <div id="modalFlatErr" style="margin-top:8px;"></div>
    </div>`;
  document.body.appendChild(modal);
};

window.saveFlatStatusModal = async function(id) {
  const btn = document.getElementById('btnSaveModalFlat');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Saving...'; }
  const updates = {
    status: document.getElementById('modalFlatStatus')?.value,
    cleaning_status: document.getElementById('modalCleanSt')?.value,
    issue: document.getElementById('modalFlatIssue')?.value?.trim() || null,
    last_cleaned: document.getElementById('modalLastCleaned')?.value || null,
    cleaning_refused_reason: document.getElementById('modalRefusalReason')?.value?.trim() || null
  };
  if (updates.cleaning_status === 'Clean') {
    updates.cleaning_refused_reason = null;
    updates.cleaning_refused_by = null;
    updates.cleaning_refused_at = null;
    if (!updates.last_cleaned) updates.last_cleaned = new Date().toISOString().slice(0, 10);
  }
  const { error } = await sb.from('flats_status').update(updates).eq('room_id', id);
  if (error) {
    const errEl = document.getElementById('modalFlatErr');
    if (errEl) errEl.innerHTML = `<div class="error">${error.message}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Changes'; }
    return;
  }
  if (window.fsn) fsn.success('Updated', `Flat ${id} updated successfully!`);
  document.querySelector('.modal-overlay')?.remove();
  renderFlatsStatus();
};

window.editFlatStatus = function(id) {
  showEditFlatStatusModal(id);
};

// ═══ CLEANING REFUSE MODAL ═══
function showRefuseCleaningModal(roomId, roomLabel) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
  modal.innerHTML = '<div class="modal-box" style="max-width:450px;">' +
    '<button class="modal-close" onclick="this.closest(\'.modal-overlay\').remove()">✕</button>' +
    '<h2>❌ Refuse Cleaning</h2>' +
    '<p style="color:var(--muted);margin:0 0 12px;">Room: <strong>' + roomLabel + '</strong></p>' +
    '<div class="form-group">' +
    '<label>Reason *</label>' +
    '<select id="refuseReason">' +
    '<option value="">— Select Reason —</option>' +
    '<option value="Not enough time today">Not enough time today</option>' +
    '<option value="Cleaning supplies unavailable">Cleaning supplies unavailable</option>' +
    '<option value="Guest still in flat">Guest still in flat</option>' +
    '<option value="Staff unavailable">Staff unavailable</option>' +
    '<option value="Water/electricity issue">Water/electricity issue</option>' +
    '<option value="Other">Other (specify below)</option>' +
    '</select></div>' +
    '<div class="form-group">' +
    '<label>Additional Notes</label>' +
    '<textarea id="refuseNotes" rows="3" placeholder="Optional details..." style="width:100%;padding:8px;border:1px solid var(--border);border-radius:6px;"></textarea>' +
    '</div>' +
    '<button onclick="saveRefuseCleaning(\'' + roomId + '\')" style="width:100%;background:#F59E0B;color:#fff;margin-top:10px;">💾 Save Refusal</button>' +
    '<div id="refuseErr"></div>' +
    '</div>';
  document.body.appendChild(modal);
}

async function saveRefuseCleaning(roomId) {
  const reason = document.getElementById('refuseReason')?.value;
  const notes = document.getElementById('refuseNotes')?.value?.trim() || '';
  if (!reason) {
    document.getElementById('refuseErr').innerHTML = '<div class="error">Please select a reason</div>';
    return;
  }

  const fullReason = notes ? (reason + ' — ' + notes) : reason;

  const { error } = await sb.from('flats_status').update({
    cleaning_refused_reason: fullReason,
    cleaning_refused_by: SESSION.userId,
    cleaning_refused_at: new Date().toISOString()
  }).eq('room_id', roomId);

  if (error) {
    document.getElementById('refuseErr').innerHTML = '<div class="error">' + error.message + '</div>';
    return;
  }

  if (window.fsn) fsn.warning('Cleaning Refused', 'Reason logged: ' + reason);
  document.querySelector('.modal-overlay')?.remove();
  renderFlatsStatus();
  if (window.renderPropertyList) renderPropertyList();
  if (window.renderDashboard) renderDashboard();
}

// ═══ DAILY 11 AM CLEANING REMINDER ═══
async function checkDailyCleaningReminder() {
  const now = new Date();
  const currentHour = now.getHours();
  const today = now.toISOString().slice(0, 10);
  const lastReminderDate = localStorage.getItem('uh_cleaning_reminder_date');

  if (currentHour < 11 || currentHour >= 18) return;
  if (lastReminderDate === today) return;

  const { data: dirtyFlats } = await sb.from('flats_status')
    .select('room_id, cleaning_status, cleaning_refused_reason')
    .eq('cleaning_status', 'Dirty');

  const pendingCount = (dirtyFlats || []).filter(f => !f.cleaning_refused_reason).length;

  if (pendingCount > 0 && window.fsn) {
    window.fsn.warning(
      '🧹 Daily Cleaning Reminder',
      pendingCount + ' flat(s) pending cleaning today. Check Properties page.'
    );
    localStorage.setItem('uh_cleaning_reminder_date', today);
  }
}

// Auto-check on load + every 30 min
setTimeout(function(){ if(window.sb && window.SESSION?.userId) checkDailyCleaningReminder(); }, 5000);
setInterval(function(){ if(window.sb && window.SESSION?.userId) checkDailyCleaningReminder(); }, 30 * 60 * 1000);

// Expose globally
window.showRefuseCleaningModal = showRefuseCleaningModal;
window.saveRefuseCleaning = saveRefuseCleaning;
window.quickClean = quickClean;
// ============ PROPERTY SHIFTS MANAGEMENT ============
async function renderPropertyShifts(roomId) {
  renderShell(`<div class="loading">Loading...</div>`, 'shifts');

  const [{ data: rooms }, { data: emps }, { data: allShifts, error: shiftErr }] = await Promise.all([
    sb.from('rooms').select('room_id, nickname, unit_no').order('room_id'),
    sb.from('employees')
      .select('emp_id, name, phone, property_role, role, assigned_rooms')
      .eq('status', 'Active')
      .order('name'),
    sb.from('property_shifts')
      .select('*')
      .eq('is_active', true)
      .order('room_id')
  ]);

  if (shiftErr) {
    renderShell(`<div class="card"><div class="error">Shifts load failed: ${shiftErr.message}</div></div>`, 'shifts');
    return;
  }

  const selRoom = roomId || '';
  window._shiftEmps = emps || [];

  const empMap = {};
  (emps || []).forEach(e => { empMap[e.emp_id] = e; });

  const roomMap = {};
  (rooms || []).forEach(r => { roomMap[r.room_id] = r; });

  const shiftsHydrated = (allShifts || []).map(sh => ({
    ...sh,
    employees: empMap[sh.emp_id] || null,
    rooms: roomMap[sh.room_id] || null
  }));

  const filteredShifts = selRoom
    ? shiftsHydrated.filter(s => s.room_id === selRoom)
    : [];

  const room = (rooms || []).find(r => r.room_id === selRoom);

  const byRoom = {};
  shiftsHydrated.forEach(sh => {
    if (!byRoom[sh.room_id]) byRoom[sh.room_id] = { room: sh.rooms, shifts: [] };
    byRoom[sh.room_id].shifts.push(sh);
  });

  const noShiftRooms = (rooms || []).filter(r => !byRoom[r.room_id]);

  renderShell(`
    <div class="card">
      <h1>🕐 Property Shifts</h1>
      <div class="sub">Manage day/night shift contacts for each property</div>
    </div>

    <div class="card">
      <div class="form-grid">
        <div class="form-group">
          <label>Select Property to Edit</label>
          <select id="shiftPropSel" onchange="renderPropertyShifts(this.value)">
            <option value="">-- All Properties Overview --</option>
            ${(rooms || []).map(r =>
              `<option value="${r.room_id}" ${r.room_id === selRoom ? 'selected' : ''}>
                ${propLabel(r)}
              </option>`
            ).join('')}
          </select>
        </div>
        ${selRoom ? `
        <div class="form-group" style="justify-content:flex-end;">
          <button onclick="renderAddShift('${selRoom}')" style="margin-top:20px;">
            ➕ Add Shift
          </button>
        </div>` : ''}
      </div>
    </div>

    ${selRoom ? `
    <div class="card">
      <div class="section-title">
        🏠 ${room?.nickname || selRoom} — Shift Contacts
      </div>
      ${filteredShifts.length === 0
        ? '<div class="sub">No shifts configured for this property.</div>'
        : `<div class="table-wrap"><table>
            <thead><tr>
              <th>Employee</th>
              <th>Shift</th>
              <th>Time</th>
              <th>Role</th>
              <th>Actions</th>
            </tr></thead>
            <tbody>
              ${filteredShifts.map(sh => `
                <tr>
                  <td>
                    <strong>${sh.employees?.name || sh.emp_id}</strong>
                    ${sh.employees?.phone
                      ? `<br><small style="color:var(--muted);">📞 ${sh.employees.phone}</small>`
                      : ''}
                  </td>
                  <td>
                    <span class="badge ${sh.shift_type === 'Day' ? 'yellow' : sh.shift_type === 'Night' ? 'blue' : 'green'}">
                      ${sh.shift_type === 'Day' ? '☀️ Day' : sh.shift_type === 'Night' ? '🌙 Night' : '🔄 All Day'}
                    </span>
                  </td>
                  <td style="font-size:12px;">
                    ${sh.shift_start || '-'} → ${sh.shift_end || '-'}
                  </td>
                  <td>
                    <span class="badge green">${sh.contact_role || 'Caretaker'}</span>
                  </td>
                  <td class="table-actions">
                    <button class="btn-sm" onclick="editShift(${sh.id},'${selRoom}')">✏️</button>
                    ${window.canDelete && window.canDelete() ? `<button class="btn-sm danger" onclick="deleteShift(${sh.id},'${selRoom}')">🗑️</button>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table></div>`}
    </div>
    ` : ''}

    <div class="card">
      <div class="section-title">📋 All Properties — Shift Overview</div>
      ${Object.keys(byRoom).length === 0
        ? '<div class="sub">No shifts configured for any property.</div>'
        : Object.entries(byRoom).map(([rid, g]) => {
          const dayS = g.shifts.filter(s => s.shift_type === 'Day');
          const nightS = g.shifts.filter(s => s.shift_type === 'Night');
          const allDayS = g.shifts.filter(s => s.shift_type === 'All Day');
          return `
            <div style="margin-bottom:16px;padding:12px;background:var(--bg);border-radius:10px;border:1px solid var(--border);">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:14px;">🏠 ${propLabel(g.room) || rid}</strong>
                <button class="btn-sm outline" onclick="renderPropertyShifts('${rid}')">✏️ Edit</button>
              </div>
              ${dayS.length ? `
                <div style="margin:4px 0;">
                  <span style="font-size:12px;font-weight:600;color:var(--yellow);">☀️ Day (${dayS[0]?.shift_start || '08:00'} - ${dayS[0]?.shift_end || '20:00'})</span>
                  ${dayS.map(s => `
                    <div style="font-size:12px;margin:2px 0 2px 16px;">
                      📞 <strong>${s.employees?.name || '-'}</strong>
                      ${s.employees?.phone ? `— ${s.employees.phone}` : ''}
                      <span class="badge green" style="font-size:10px;padding:1px 6px;">${s.contact_role || '-'}</span>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
              ${nightS.length ? `
                <div style="margin:4px 0;">
                  <span style="font-size:12px;font-weight:600;color:var(--blue);">🌙 Night (${nightS[0]?.shift_start || '20:00'} - ${nightS[0]?.shift_end || '08:00'})</span>
                  ${nightS.map(s => `
                    <div style="font-size:12px;margin:2px 0 2px 16px;">
                      📞 <strong>${s.employees?.name || '-'}</strong>
                      ${s.employees?.phone ? `— ${s.employees.phone}` : ''}
                      <span class="badge green" style="font-size:10px;padding:1px 6px;">${s.contact_role || '-'}</span>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
              ${allDayS.length ? `
                <div style="margin:4px 0;">
                  <span style="font-size:12px;font-weight:600;color:var(--green);">🔄 All Day</span>
                  ${allDayS.map(s => `
                    <div style="font-size:12px;margin:2px 0 2px 16px;">
                      📞 <strong>${s.employees?.name || '-'}</strong>
                      ${s.employees?.phone ? `— ${s.employees.phone}` : ''}
                      <span class="badge green" style="font-size:10px;padding:1px 6px;">${s.contact_role || '-'}</span>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
    </div>

    ${noShiftRooms.length ? `
    <div class="card">
      <div class="section-title" style="color:var(--red);">⚠️ Properties Without Shifts (${noShiftRooms.length})</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        ${noShiftRooms.map(r => `
          <button class="btn-sm outline" onclick="renderPropertyShifts('${r.room_id}')">
            ${propLabel(r)} ➕
          </button>
        `).join('')}
      </div>
    </div>
    ` : ''}
  `, 'shifts');
}

async function renderAddShift(roomId) {
  const emps = (window._shiftEmps || []).filter(e =>
    ((e.assigned_rooms || '').split(',').map(x => x.trim()).filter(Boolean)).includes(roomId)
  );

  renderShell(`
    <div class="card">
      <h1>➕ Add Shift Contact</h1>
      <button class="secondary btn-sm" onclick="renderPropertyShifts('${roomId}')">← Back</button>
    </div>
    <div class="card">
      <div class="form-group">
        <label>Employee *</label>
        <select id="shEmp">
          <option value="">Select Employee</option>
          ${emps.map(e => {
            const role = e.property_role || e.role || 'Staff';
            return `<option value="${e.emp_id}">${e.name} (${role})</option>`;
          }).join('')}
        </select>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Shift Type</label>
          <select id="shType">
            <option value="Day">☀️ Day Shift</option>
            <option value="Night">🌙 Night Shift</option>
            <option value="All Day">🔄 All Day</option>
          </select>
        </div>
        <div class="form-group">
          <label>Contact Role</label>
          <select id="shRole">
            <option value="Caretaker">Caretaker</option>
            <option value="Check-in Manager">Check-in Manager</option>
            <option value="Manager">Manager</option>
            <option value="Manager & Check-in">Manager & Check-in</option>
            <option value="Supervisor">Supervisor</option>
          </select>
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Shift Start</label>
          <input id="shStart" type="time" value="08:00" />
        </div>
        <div class="form-group">
          <label>Shift End</label>
          <input id="shEnd" type="time" value="20:00" />
        </div>
      </div>
      <div class="form-group">
        <label>Notes</label>
        <input id="shNotes" placeholder="Optional" />
      </div>
      <button onclick="saveShift('${roomId}')" style="width:100%;margin-top:10px;">
        💾 Save Shift
      </button>
      <div id="shErr"></div>
    </div>
  `, 'rooms');
}

async function saveShift(roomId) {
  const btn = document.querySelector('button[onclick^="saveShift"]');
  if (btn) { if (btn.disabled) return; btn.disabled = true; btn.textContent = '⏳ Saving...'; }

  const empId = document.getElementById('shEmp').value;
  if (!empId) {
    document.getElementById('shErr').innerHTML = '<div class="error">Employee required</div>';
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Shift'; }
    return;
  }

  const { error } = await sb.from('property_shifts').insert({
    room_id: roomId,
    emp_id: empId,
    shift_type: document.getElementById('shType').value,
    contact_role: document.getElementById('shRole').value,
    shift_start: document.getElementById('shStart').value,
    shift_end: document.getElementById('shEnd').value,
    notes: document.getElementById('shNotes').value.trim() || null,
    is_active: true
  });

  if (error) {
    document.getElementById('shErr').innerHTML = `<div class="error">${error.message}</div>`;
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Shift'; }
    return;
  }

  fsn.success('Success', '✅ Shift saved!');
  renderPropertyShifts(roomId);
}

async function editShift(id, roomId) {
  const [{ data: sh }, allEmps] = await Promise.all([
    sb.from('property_shifts').select('*').eq('id', id).single(),
    Promise.resolve(window._shiftEmps || [])
  ]);

  const emps = (allEmps || []).filter(e => {
    const assigned = ((e.assigned_rooms || '').split(',').map(x => x.trim()).filter(Boolean));
    return assigned.includes(roomId) || e.emp_id === sh?.emp_id;
  });

  if (!sh) { fsn.error('Error', 'Not found'); return; }

  renderShell(`
    <div class="card">
      <h1>✏️ Edit Shift</h1>
      <button class="secondary btn-sm" onclick="renderPropertyShifts('${roomId}')">← Back</button>
    </div>
    <div class="card">
      <div class="form-group">
        <label>Employee *</label>
        <select id="shEmp">
          ${emps.map(e => {
            const role = e.property_role || e.role || 'Staff';
            return `<option value="${e.emp_id}" ${e.emp_id === sh.emp_id ? 'selected' : ''}>
              ${e.name} (${role})
            </option>`;
          }).join('')}
        </select>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Shift Type</label>
          <select id="shType">
            <option value="Day" ${sh.shift_type === 'Day' ? 'selected' : ''}>☀️ Day Shift</option>
            <option value="Night" ${sh.shift_type === 'Night' ? 'selected' : ''}>🌙 Night Shift</option>
            <option value="All Day" ${sh.shift_type === 'All Day' ? 'selected' : ''}>🔄 All Day</option>
          </select>
        </div>
        <div class="form-group">
          <label>Contact Role</label>
          <select id="shRole">
            ${['Caretaker','Check-in Manager','Manager','Manager & Check-in','Supervisor'].map(r =>
              `<option value="${r}" ${r === sh.contact_role ? 'selected' : ''}>${r}</option>`
            ).join('')}
          </select>
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>Shift Start</label>
          <input id="shStart" type="time" value="${sh.shift_start || '08:00'}" />
        </div>
        <div class="form-group">
          <label>Shift End</label>
          <input id="shEnd" type="time" value="${sh.shift_end || '20:00'}" />
        </div>
      </div>
      <div class="form-group">
        <label>Notes</label>
        <input id="shNotes" value="${sh.notes || ''}" />
      </div>
      <button onclick="updateShift(${id},'${roomId}')" style="width:100%;margin-top:10px;">
        💾 Update Shift
      </button>
      <div id="shErr"></div>
    </div>
  `, 'rooms');
}

async function updateShift(id, roomId) {
  const { error } = await sb.from('property_shifts').update({
    emp_id: document.getElementById('shEmp').value,
    shift_type: document.getElementById('shType').value,
    contact_role: document.getElementById('shRole').value,
    shift_start: document.getElementById('shStart').value,
    shift_end: document.getElementById('shEnd').value,
    notes: document.getElementById('shNotes').value.trim() || null
  }).eq('id', id);

  if (error) {
    document.getElementById('shErr').innerHTML = `<div class="error">${error.message}</div>`;
    return;
  }

  fsn.success('Success', '✅ Updated!');
  renderPropertyShifts(roomId);
}

async function deleteShift(id, roomId) {
  if (!confirm('Remove this shift contact?')) return;
  const { error } = await sb.from('property_shifts').delete().eq('id', id);
  if (error) { fsn.error('Error', '❌ ' + error.message); return; }
  fsn.success('Success', '✅ Shift removed');
  renderPropertyShifts(roomId);
}

// ═══════════════════════════════════════════════════════════
// 🧭 QUICK GOOGLE MAP LINKS MANAGER
// ═══════════════════════════════════════════════════════════
window.renderQuickMapManager = async function() {
  const { data: rooms, error } = await sb.from('rooms').select('room_id, property_name, nickname, unit_no, map_link').order('room_id');
  if (error) { fsn.error('Error', error.message); return; }

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'quickMapModal';
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:850px;width:95vw;max-height:90vh;overflow-y:auto;padding:24px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;border-bottom:1px solid #E2E8F0;padding-bottom:12px;">
        <div>
          <h2 style="margin:0;font-size:18px;color:#0F172A;display:flex;align-items:center;gap:8px;">
            🧭 Google Maps Location Pins
          </h2>
          <div style="font-size:12px;color:#64748B;margin-top:4px;">
            Accurate Google Maps links are automatically sent to guests in WhatsApp Check-in passes & Arrival details.
          </div>
        </div>
        <button class="modal-close" onclick="document.getElementById('quickMapModal').remove()" style="background:none;border:none;font-size:20px;cursor:pointer;">✕</button>
      </div>

      <div style="display:grid;gap:12px;">
        ${(rooms || []).map(r => {
          const hasMap = !!r.map_link;
          const label = r.nickname || r.unit_no || r.room_id;
          return `
            <div style="display:flex;align-items:center;gap:10px;background:#F8FAFC;border:1px solid ${hasMap ? '#CBD5E1' : '#FCA5A5'};padding:10px 14px;border-radius:8px;">
              <div style="width:140px;flex-shrink:0;">
                <div style="font-weight:700;font-size:13px;color:#0F172A;">${label}</div>
                <div style="font-size:11px;color:#64748B;">${r.room_id} (${r.unit_no || '-'})</div>
              </div>
              <div style="flex:1;">
                <input
                  id="map_input_${r.room_id}"
                  value="${r.map_link || ''}"
                  placeholder="Paste Google Maps link (e.g. https://maps.app.goo.gl/...)"
                  style="width:100%;padding:8px 10px;font-size:12px;border:1px solid #CBD5E1;border-radius:6px;box-sizing:border-box;"
                />
              </div>
              <div style="display:flex;gap:6px;flex-shrink:0;">
                <button
                  class="btn-sm"
                  onclick="testRoomMap('${r.room_id}')"
                  title="Test link in Google Maps"
                  style="background:#0F172A;color:#fff;font-size:11px;padding:6px 10px;border-radius:6px;border:none;cursor:pointer;"
                >
                  🧭 Test
                </button>
                <button
                  class="btn-sm"
                  onclick="saveSingleRoomMap('${r.room_id}')"
                  title="Save this link"
                  style="background:#16A34A;color:#fff;font-size:11px;padding:6px 10px;border-radius:6px;border:none;cursor:pointer;"
                >
                  💾 Save
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div style="margin-top:20px;display:flex;justify-content:flex-end;gap:10px;border-top:1px solid #E2E8F0;padding-top:16px;">
        <button class="secondary" onclick="document.getElementById('quickMapModal').remove()" style="padding:8px 18px;">Close</button>
        <button class="green-btn" onclick="saveAllRoomMaps()" style="padding:8px 20px;font-weight:700;">💾 Save All Changes</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
};

window.testRoomMap = function(roomId) {
  const input = document.getElementById('map_input_' + roomId);
  const url = input?.value?.trim();
  if (!url) {
    if (window.fsn) fsn.warn('No Link', 'Please enter a Google Maps URL first.');
    return;
  }
  window.open(url, '_blank');
};

window.saveSingleRoomMap = async function(roomId) {
  const input = document.getElementById('map_input_' + roomId);
  const url = input?.value?.trim() || null;
  const { error } = await sb.from('rooms').update({ map_link: url }).eq('room_id', roomId);
  if (error) {
    if (window.fsn) fsn.error('Error', error.message);
  } else {
    if (window.fsn) fsn.success('Saved', `Google Map link updated for ${roomId}!`);
    renderProperties();
  }
};

window.saveAllRoomMaps = async function() {
  const inputs = document.querySelectorAll('input[id^="map_input_"]');
  let count = 0;
  for (const inp of inputs) {
    const roomId = inp.id.replace('map_input_', '');
    const url = inp.value.trim() || null;
    await sb.from('rooms').update({ map_link: url }).eq('room_id', roomId);
    count++;
  }
  if (window.fsn) fsn.success('Updated', `Successfully updated map links for all ${count} properties!`);
  const modal = document.getElementById('quickMapModal');
  if (modal) modal.remove();
  if (typeof window.renderManageRooms === 'function') window.renderManageRooms();
};

// ============ QUICK PROPERTY PDF / GOOGLE DRIVE MANAGER ============
window.renderQuickPdfManager = async function(focusRoomId) {
  const [{ data: rooms, error }, pdfGuides] = await Promise.all([
    sb.from('rooms').select('room_id, property_name, nickname, unit_no').order('room_id'),
    window.getPropertyPdfGuides ? window.getPropertyPdfGuides() : Promise.resolve({})
  ]);
  if (error) { if (window.fsn) fsn.error('Error', error.message); return; }

  const existingModal = document.getElementById('quickPdfModal');
  if (existingModal) existingModal.remove();

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'quickPdfModal';
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

  modal.innerHTML = `
    <div class="modal-box" style="max-width:880px;width:95vw;max-height:90vh;overflow-y:auto;padding:22px;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,0.18);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid #E2E8F0;padding-bottom:12px;">
        <div>
          <h2 style="margin:0;font-size:18px;font-weight:800;color:#0F172A;display:flex;align-items:center;gap:8px;">
            📑 Property PDFs &amp; House Manuals (Google Drive Portal)
          </h2>
          <div style="font-size:12px;color:#64748B;margin-top:4px;">
            Attach &amp; manage Google Drive PDF links for guest guides, brochures &amp; rules for each homestay.
          </div>
        </div>
        <button class="modal-close" onclick="document.getElementById('quickPdfModal').remove()" style="background:none;border:none;font-size:22px;cursor:pointer;color:#64748B;">✕</button>
      </div>

      <!-- Master Drive Folder Bar -->
      <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:12px 14px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:22px;">📂</span>
          <div>
            <div style="font-size:13px;font-weight:800;color:#166534;">Master Google Drive Folder (All 20 Properties)</div>
            <div style="font-size:11px;color:#15803D;">Contains all official high-res branded property PDFs and photos.</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;">
          <a href="https://drive.google.com/drive/folders/1DxckJITuNECeSN-SRSj4auwMsL_FOF_K?usp=sharing" target="_blank" rel="noopener" style="background:#166534;color:#fff;font-size:11.5px;font-weight:700;padding:7px 13px;border-radius:6px;text-decoration:none;display:inline-flex;align-items:center;gap:4px;">
            Open in Drive ↗
          </a>
          <button type="button" onclick="navigator.clipboard.writeText('https://drive.google.com/drive/folders/1DxckJITuNECeSN-SRSj4auwMsL_FOF_K?usp=sharing'); if(window.fsn) fsn.success('Copied!', 'Master Drive folder link copied to clipboard!');" style="background:#DCFCE7;border:1px solid #86EFAC;color:#166534;font-size:11.5px;font-weight:700;padding:6px 10px;border-radius:6px;cursor:pointer;">
            📋 Copy Link
          </button>
        </div>
      </div>

      <!-- Instructions & Tip Box -->
      <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:10px;padding:12px 14px;margin-bottom:14px;display:flex;align-items:flex-start;gap:10px;">
        <span style="font-size:20px;line-height:1;">💡</span>
        <div style="font-size:12px;color:#92400E;line-height:1.45;">
          <strong>How to attach a Google Drive PDF:</strong>
          Upload your PDF to Google Drive &bull; Right click &rarr; <strong>Share</strong> &bull; Set General Access to <strong>"Anyone with the link can view"</strong> &bull; Click <strong>Copy link</strong> &bull; Paste in the property row below and click <strong>Save</strong>.
        </div>
      </div>

      <!-- Quick Search Inside Modal -->
      <div style="margin-bottom:14px;">
        <input type="text" id="pdfModalSearchInput" placeholder="🔍 Search property (e.g. 101, Awadh, Blossom, Gomti)..." 
               oninput="window.filterPdfModalList(this.value)"
               style="width:100%;padding:9px 12px;font-size:13px;border:1px solid #CBD5E1;border-radius:8px;box-sizing:border-box;outline:none;" />
      </div>

      <div id="pdfModalListContainer" style="display:grid;gap:10px;">
        ${(rooms || []).map(r => {
          const label = r.nickname || r.unit_no || r.property_name || r.room_id;
          const currentUrl = (pdfGuides && pdfGuides[r.room_id]) || '';
          const hasPdf = !!currentUrl;
          const isFocused = focusRoomId && focusRoomId === r.room_id;

          return `
            <div class="pdf-room-item" data-search="${(r.room_id + ' ' + label + ' ' + (r.unit_no || '')).toLowerCase()}" style="display:flex;align-items:center;gap:10px;background:${isFocused ? '#FEF9C3' : '#F8FAFC'};border:1px solid ${hasPdf ? '#86EFAC' : '#CBD5E1'};padding:10px 14px;border-radius:10px;flex-wrap:wrap;">
              <div style="width:170px;flex-shrink:0;">
                <div style="font-weight:800;font-size:13px;color:#0F172A;line-height:1.2;">${label}</div>
                <div style="font-size:11px;color:#64748B;margin-top:2px;">${r.room_id} &bull; Unit ${r.unit_no || '-'}</div>
              </div>
              <div style="flex:1;min-width:220px;">
                <input
                  id="pdf_input_${r.room_id}"
                  value="${currentUrl}"
                  placeholder="Paste Google Drive or PDF link (https://drive.google.com/...)"
                  style="width:100%;padding:8px 10px;font-size:12px;border:1px solid ${hasPdf ? '#86EFAC' : '#CBD5E1'};border-radius:6px;box-sizing:border-box;background:#fff;outline:none;"
                />
              </div>
              <div style="display:flex;gap:6px;flex-shrink:0;">
                <button
                  type="button"
                  class="btn-sm"
                  onclick="window.testRoomPdf('${r.room_id}')"
                  title="Direct Download PDF"
                  style="background:#059669;color:#fff;font-size:11.5px;padding:7px 11px;border-radius:6px;border:none;cursor:pointer;font-weight:700;display:inline-flex;align-items:center;gap:4px;"
                >
                  📥 Download
                </button>
                <button
                  type="button"
                  class="btn-sm"
                  onclick="window.copyRoomPdfFromInput('${r.room_id}', this)"
                  title="Copy PDF Link"
                  style="background:#FFFBEB;color:#3A071E;border:1px solid #FDE68A;font-size:11.5px;padding:7px 11px;border-radius:6px;cursor:pointer;font-weight:700;display:inline-flex;align-items:center;gap:4px;"
                >
                  📋 Copy PDF Link
                </button>
                <button
                  type="button"
                  class="btn-sm"
                  onclick="window.saveSingleRoomPdf('${r.room_id}')"
                  title="Save PDF link for this property"
                  style="background:#16A34A;color:#fff;font-size:11.5px;padding:7px 14px;border-radius:6px;border:none;cursor:pointer;font-weight:700;display:inline-flex;align-items:center;gap:4px;"
                >
                  💾 Save
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div style="margin-top:20px;display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid #E2E8F0;padding-top:16px;flex-wrap:wrap;">
        <div style="font-size:12px;color:#64748B;">
          Links are automatically saved to Supabase cloud and accessible across all devices.
        </div>
        <div style="display:flex;gap:8px;">
          <button class="secondary" onclick="document.getElementById('quickPdfModal').remove()" style="padding:8px 18px;border-radius:6px;border:1px solid #CBD5E1;background:#fff;cursor:pointer;font-weight:600;">Close</button>
          <button class="green-btn" onclick="window.saveAllRoomPdfs()" style="background:#059669;color:#fff;border:none;padding:8px 20px;border-radius:6px;cursor:pointer;font-weight:800;">💾 Save All Changes</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  if (focusRoomId) {
    setTimeout(() => {
      const inp = document.getElementById('pdf_input_' + focusRoomId);
      if (inp) {
        inp.focus();
        inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  }
};

window.filterPdfModalList = function(q) {
  const query = (q || '').toLowerCase().trim();
  const items = document.querySelectorAll('.pdf-room-item');
  items.forEach(el => {
    const s = el.getAttribute('data-search') || '';
    el.style.display = (!query || s.includes(query)) ? 'flex' : 'none';
  });
};

window.testRoomPdf = function(roomId) {
  const input = document.getElementById('pdf_input_' + roomId);
  const url = input?.value?.trim();
  if (!url) {
    if (window.fsn) fsn.warn('No Link', 'Please enter a Google Drive or PDF URL first.');
    return;
  }
  const dlUrl = window.getDirectDownloadPdfUrl(url);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.target = '_blank';
  a.download = (roomId || 'property') + '-guide.pdf';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { try { a.remove(); } catch(_) {} }, 1500);
};

window.copyRoomPdfFromInput = function(roomId, btnEl) {
  const input = document.getElementById('pdf_input_' + roomId);
  const url = input?.value?.trim();
  if (!url) {
    if (window.fsn) fsn.warn('No Link', 'Pehle Google Drive ya PDF link enter karein.');
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url);
  } else {
    const ta = document.createElement('textarea');
    ta.value = url;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch(_) {}
    ta.remove();
  }
  if (btnEl) {
    const origHtml = btnEl.innerHTML;
    btnEl.innerHTML = '✅ Copied!';
    setTimeout(() => { btnEl.innerHTML = origHtml; }, 1800);
  }
  if (window.fsn) fsn.success('Copied!', 'PDF link clipboard me copy ho gaya.');
};

window.saveSingleRoomPdf = async function(roomId) {
  const input = document.getElementById('pdf_input_' + roomId);
  const url = input?.value?.trim() || '';
  const current = await window.getPropertyPdfGuides();
  if (url) {
    current[roomId] = url;
  } else {
    delete current[roomId];
  }
  const ok = await window.savePropertyPdfGuides(current, [roomId]);
  if (ok) {
    if (window.fsn) fsn.success('Saved', `Property PDF link saved for ${roomId}!`);
    if (typeof window.renderManageRooms === 'function') window.renderManageRooms();
  } else {
    if (window.fsn) fsn.error('Error', 'Could not save PDF link to cloud.');
  }
};

window.saveAllRoomPdfs = async function() {
  const inputs = document.querySelectorAll('input[id^="pdf_input_"]');
  const current = await window.getPropertyPdfGuides();
  const changedIds = [];
  let count = 0;
  for (const inp of inputs) {
    const roomId = inp.id.replace('pdf_input_', '');
    const url = inp.value.trim();
    if (url !== (current[roomId] || '')) changedIds.push(roomId);
    if (url) {
      current[roomId] = url;
      count++;
    } else {
      delete current[roomId];
    }
  }
  const ok = await window.savePropertyPdfGuides(current, changedIds);
  if (ok) {
    if (window.fsn) fsn.success('Saved', `Successfully saved PDF links for ${count} properties!`);
    const modal = document.getElementById('quickPdfModal');
    if (modal) modal.remove();
    if (typeof window.renderManageRooms === 'function') window.renderManageRooms();
  } else {
    if (window.fsn) fsn.error('Error', 'Could not save PDF links.');
  }
};

window.renderManageRooms = renderManageRooms;

// ═══════════════════════════════════════════════════════════════════════
// 📄 BRANDED PROPERTY PDF CREATOR MODULE (Exact TUHH 300-DPI Signature Format)
// Matches Sukoon Stay / 20-Property Portfolio PDFs + Direct .PDF Download
// ═══════════════════════════════════════════════════════════════════════
window.openPropertyPdfCreatorModal = function(prefillRoomId = null) {
  document.getElementById('pdfCreatorModalOverlay')?.remove();
  window._pdfCreatorLogoDataUrl = 'assets/logo-crest.png';
  window._pdfCreatorPhotos = [];

  const roomObj = prefillRoomId && Array.isArray(window._allRoomsCache)
    ? window._allRoomsCache.find(r => r.room_id === prefillRoomId)
    : null;
  const escAttr = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

  let preTitle = '';
  let preSubtitle = '3 BHK Luxury Homestay · 4 Beds · Fully Air-Conditioned';
  let preArea = 'Gomti Nagar, Lucknow';
  let preSpecs = '🛏️ 4 Beds (3 King + Living Bed)    🚿 3 Attached Baths    👥 Up to 8 Guests    📶 Wi-Fi    ❄️ 100% AC';
  let prePrice = '₹5,500 / night';
  let preMap = '';
  let preAirbnbUrl = '';

  if (roomObj) {
    preTitle = String(roomObj.nickname || roomObj.property_name || roomObj.room_id || '').toUpperCase();
    const isVilla = /villa|house|vil-/i.test((roomObj.unit_type || '') + ' ' + roomObj.room_id);
    preSubtitle = isVilla
      ? `${roomObj.unit_type || 'Luxury Homestay Villa'} · Independent Stay · Fully Air-Conditioned`
      : `${roomObj.unit_type || '3 BHK Luxury Homestay'} · Fully Air-Conditioned`;
    preArea = roomObj.address || 'Gomti Nagar, Lucknow';
    const maxG = Number(roomObj.max_guests || 8);
    preSpecs = `🛏️ ${roomObj.unit_type || '3BHK Stay'}    🚿 Attached Baths    👥 Up to ${maxG} Guests    📶 Wi-Fi (${roomObj.wifi_ssid || 'High-Speed'})    ❄️ 100% AC`;
    prePrice = roomObj.rent_per_night ? `₹${Number(roomObj.rent_per_night).toLocaleString('en-IN')} / night` : prePrice;
    preMap = roomObj.map_link || '';
    const notesStr = String(roomObj.notes || '');
    const abId = notesStr.match(/\[AIRBNB_ID:\s*([0-9]+)\]/)?.[1] || '';
    if (abId) preAirbnbUrl = `https://www.airbnb.co.in/rooms/${abId}`;
    const coverImg = (notesStr.match(/\[COVER_IMG:\s*([^\]]+)\]/)?.[1] || '').trim().replace(/&amp;/g, '&');
    if (coverImg && !coverImg.includes('logo')) window._pdfCreatorPhotos = [coverImg];
  }

  const overlay = document.createElement('div');
  overlay.id = 'pdfCreatorModalOverlay';
  overlay.className = 'modal-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.75);backdrop-filter:blur(5px);z-index:100100;display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box;';
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

  overlay.innerHTML = `
    <div style="background:#fff;width:100%;max-width:880px;max-height:92vh;border-radius:18px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,0.35);" onclick="event.stopPropagation()">
      <div style="padding:16px 20px;background:#0F172A;border-bottom:3px solid #D4AF37;color:#FFFFFF;display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <img src="assets/logo-crest.png" style="width:40px;height:40px;border-radius:8px;object-fit:contain;background:#fff;padding:2px;" />
          <div>
            <div style="font-size:16px;font-weight:900;letter-spacing:0.3px;">📄 TUHH Luxury Property PDF Creator</div>
            <div style="font-size:11.5px;color:#D4AF37;font-weight:600;">Exact Signature Cover + 1-Photo-Per-Page Ultra-HD Format (Navy &amp; Gold Edition)</div>
          </div>
        </div>
        <button type="button" onclick="document.getElementById('pdfCreatorModalOverlay')?.remove()" style="background:rgba(255,255,255,0.16);color:#fff;border:none;border-radius:50%;width:32px;height:32px;font-size:16px;font-weight:800;cursor:pointer;">✕</button>
      </div>

      <div style="padding:16px 20px;overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1;background:#F8FAFC;">
        ${roomObj ? `
          <div style="background:#EFF6FF;border:1px solid #93C5FD;color:#1E3A8A;padding:10px 14px;border-radius:10px;font-size:12px;margin-bottom:12px;font-weight:700;">
            ✨ Pre-filled for <b>${escAttr(roomObj.nickname || roomObj.room_id)}</b> (${escAttr(roomObj.room_id)}). ${preAirbnbUrl ? 'Click "🚀 Fetch All Photos from Airbnb" below to pull the full room gallery automatically!' : 'Paste the Airbnb /rooms/ URL or upload local photos to build the complete multi-page PDF.'}
          </div>
        ` : ''}

        <!-- 1. Airbnb Auto-Fill Bar -->
        <div style="background:#fff;border:1.5px solid #FECDD3;border-radius:12px;padding:14px;margin-bottom:14px;">
          <label style="font-size:12px;font-weight:800;color:#9F1239;display:block;margin-bottom:6px;">
            1. Airbnb Listing URL (Auto-fills Title, Specs &amp; All Room Photos)
          </label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input type="text" id="pdfCreatorAirbnbUrl" value="${escAttr(preAirbnbUrl)}" placeholder="https://www.airbnb.co.in/rooms/123456789..." style="flex:1;min-width:220px;padding:9px 12px;border:1.5px solid #CBD5E1;border-radius:8px;font-size:13px;" />
            <button type="button" id="btnPdfCreatorFetch" onclick="window._pdfCreatorFetchAirbnb()" style="background:#FF385C;color:#fff;border:none;border-radius:8px;padding:9px 16px;font-weight:800;font-size:12.5px;cursor:pointer;">
              🚀 Fetch Photos from Airbnb
            </button>
          </div>
          <div id="pdfCreatorFetchStatus" style="font-size:11.5px;color:#64748B;margin-top:6px;">Paste any public Airbnb /rooms/ link or upload local photos below.</div>
        </div>

        <!-- 2. Brand Header & Contacts -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:12px;margin-bottom:14px;">
          <div style="background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:14px;">
            <div style="font-size:13px;font-weight:800;color:#0F172A;margin-bottom:8px;">2. Header Logo &amp; Brand Identity</div>
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
              <img id="pdfCreatorLogoPreview" src="assets/logo-crest.png" style="width:54px;height:54px;object-fit:contain;border-radius:10px;border:1px solid #CBD5E1;background:#0F172A;padding:4px;" />
              <div style="flex:1;">
                <label style="font-size:11px;font-weight:700;color:#475569;display:block;margin-bottom:4px;">Upload Custom Logo (Optional)</label>
                <input type="file" id="pdfCreatorLogoFile" accept="image/*" style="font-size:11.5px;width:100%;" onchange="window._pdfCreatorHandleLogo(this)" />
              </div>
            </div>
            <label style="font-size:11px;font-weight:700;color:#334155;">Brand Heading</label>
            <input type="text" id="pdfCreatorBrandName" value="THE UNIQUE HAVEN HOMES" style="width:100%;padding:7px 10px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;margin-top:2px;box-sizing:border-box;" />
            <label style="font-size:11px;font-weight:700;color:#334155;display:block;margin-top:6px;">Subtitle</label>
            <input type="text" id="pdfCreatorBrandSub" value="LUXURY HOMESTAYS &amp; SERVICED VILLAS · LUCKNOW" style="width:100%;padding:7px 10px;border:1px solid #CBD5E1;border-radius:7px;font-size:11.5px;margin-top:2px;box-sizing:border-box;" />
          </div>

          <div style="background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:14px;">
            <div style="font-size:13px;font-weight:800;color:#0F172A;margin-bottom:8px;">3. Footer Contact Cards (Two Host Cards)</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div>
                <label style="font-size:11px;font-weight:700;color:#334155;">Host 1 Name &amp; Role</label>
                <input type="text" id="pdfCreatorHost1Name" value="Mr. Shahanshah (Founder &amp; Host)" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:11.5px;margin-top:2px;box-sizing:border-box;" />
              </div>
              <div>
                <label style="font-size:11px;font-weight:700;color:#334155;">Host 1 Phone / WhatsApp</label>
                <input type="text" id="pdfCreatorHost1Phone" value="+91 9450055554" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:11.5px;margin-top:2px;box-sizing:border-box;" />
              </div>
              <div>
                <label style="font-size:11px;font-weight:700;color:#334155;">Host 2 Name &amp; Role</label>
                <input type="text" id="pdfCreatorHost2Name" value="Mr. Firoz Khan (Co-Founder &amp; Host)" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:11.5px;margin-top:2px;box-sizing:border-box;" />
              </div>
              <div>
                <label style="font-size:11px;font-weight:700;color:#334155;">Host 2 Phone / WhatsApp</label>
                <input type="text" id="pdfCreatorHost2Phone" value="+91 8299600709" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:11.5px;margin-top:2px;box-sizing:border-box;" />
              </div>
            </div>
            <label style="font-size:11px;font-weight:700;color:#334155;display:block;margin-top:6px;">Assurance Legal Line</label>
            <input type="text" id="pdfCreatorAssurance" value="Verified Luxury Homestay by The Unique Haven Homes Private Limited" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:11.5px;margin-top:2px;box-sizing:border-box;" />
          </div>
        </div>

        <!-- 4. Cover Page Property Specs & Gallery -->
        <div style="background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:14px;margin-bottom:14px;">
          <div style="font-size:13px;font-weight:800;color:#0F172A;margin-bottom:8px;">4. Property Cover Details &amp; Photo Gallery</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-bottom:8px;">
            <div>
              <label style="font-size:11px;font-weight:700;color:#334155;">Property Display Title *</label>
              <input type="text" id="pdfCreatorTitle" value="${escAttr(preTitle)}" placeholder="e.g. THE SPACIOUS ROYAL VILLA" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;margin-top:2px;box-sizing:border-box;" />
            </div>
            <div>
              <label style="font-size:11px;font-weight:700;color:#334155;">Type &amp; Beds Subtitle (Amber Line)</label>
              <input type="text" id="pdfCreatorSubtitle" value="${escAttr(preSubtitle)}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;margin-top:2px;box-sizing:border-box;" />
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
            <div>
              <label style="font-size:11px;font-weight:700;color:#334155;">📍 Location Address Pill</label>
              <input type="text" id="pdfCreatorArea" value="${escAttr(preArea)}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;margin-top:2px;box-sizing:border-box;" />
            </div>
            <div>
              <label style="font-size:11px;font-weight:700;color:#334155;">Upload Property Photos (Hero + Gallery Pages)</label>
              <input type="file" id="pdfCreatorLocalPhotos" accept="image/*" multiple style="font-size:11.5px;margin-top:4px;width:100%;" onchange="window._pdfCreatorAddLocalPhotos(this)" />
            </div>
          </div>
          <div style="margin-bottom:8px;">
            <label style="font-size:11px;font-weight:700;color:#334155;">Dark Navy Spec Bar (Shown Under Hero Photo)</label>
            <input type="text" id="pdfCreatorSpecs" value="${escAttr(preSpecs)}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:12px;margin-top:2px;box-sizing:border-box;" />
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:8px;">
            <div id="pdfCreatorPhotosCount" style="font-size:11.5px;color:#059669;font-weight:700;">
              ${window._pdfCreatorPhotos.length ? `📸 ${window._pdfCreatorPhotos.length} cover photo ready (add more via Airbnb URL or upload above).` : '📸 No photos loaded yet — fetch Airbnb URL or select files.'}
            </div>
            <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:#334155;cursor:pointer;">
              <input type="checkbox" id="pdfCreatorIncludeSummary" /> Include Tariff &amp; House Rules Final Page
            </label>
          </div>
          <div id="pdfCreatorExtraBox" style="display:none;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
            <input type="hidden" id="pdfCreatorPrice" value="${escAttr(prePrice)}" />
            <input type="hidden" id="pdfCreatorMapUrl" value="${escAttr(preMap)}" />
            <div>
              <label style="font-size:11px;font-weight:700;color:#334155;">Amenities &amp; Description</label>
              <textarea id="pdfCreatorDesc" rows="2" placeholder="AC bedrooms, High-speed WiFi, Kitchen, Parking..." style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:11.5px;box-sizing:border-box;"></textarea>
            </div>
            <div>
              <label style="font-size:11px;font-weight:700;color:#334155;">House Rules</label>
              <textarea id="pdfCreatorRules" rows="2" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:7px;font-size:11.5px;box-sizing:border-box;">• Check-in: 2:00 PM | Check-out: 11:00 AM
• Valid Govt ID mandatory for all guests | Quiet hours after 11 PM</textarea>
            </div>
          </div>
        </div>
      </div>

      <div style="padding:12px 20px;background:#fff;border-top:1px solid #E2E8F0;display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;">
        <button type="button" onclick="document.getElementById('pdfCreatorModalOverlay')?.remove()" style="background:#F1F5F9;color:#334155;border:1px solid #CBD5E1;border-radius:9px;padding:9px 14px;font-size:12.5px;font-weight:700;cursor:pointer;">Cancel</button>
        <button type="button" onclick="window._pdfCreatorGeneratePdf(false)" style="background:#F8FAFC;color:#0F172A;border:1.5px solid #0F172A;border-radius:9px;padding:9px 16px;font-size:12.5px;font-weight:800;cursor:pointer;">
          🖨️ Print / Save PDF
        </button>
        <button type="button" id="btnDownloadDirectPdf" onclick="window._pdfCreatorGeneratePdf(true)" style="background:#0F172A;color:#D4AF37;border:1.5px solid #D4AF37;border-radius:9px;padding:9px 20px;font-size:13px;font-weight:900;cursor:pointer;">
          ⬇️ Download Direct .PDF
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  const incCb = document.getElementById('pdfCreatorIncludeSummary');
  if (incCb) {
    incCb.onchange = () => {
      const box = document.getElementById('pdfCreatorExtraBox');
      if (box) box.style.display = incCb.checked ? 'grid' : 'none';
    };
  }
};

window._pdfCreatorHandleLogo = function(inp) {
  const file = inp?.files?.[0];
  if (!file) return;
  const r = new FileReader();
  r.onload = (e) => {
    window._pdfCreatorLogoDataUrl = e.target.result;
    const img = document.getElementById('pdfCreatorLogoPreview');
    if (img) img.src = e.target.result;
  };
  r.readAsDataURL(file);
};

window._pdfCreatorAddLocalPhotos = function(inp) {
  const files = Array.from(inp?.files || []).slice(0, 45);
  files.forEach(file => {
    const r = new FileReader();
    r.onload = (e) => {
      window._pdfCreatorPhotos = window._pdfCreatorPhotos || [];
      window._pdfCreatorPhotos.push(e.target.result);
      const cnt = document.getElementById('pdfCreatorPhotosCount');
      if (cnt) cnt.textContent = `📸 ${window._pdfCreatorPhotos.length} photo(s) ready for PDF (${window._pdfCreatorPhotos.length + 1} pages).`;
    };
    r.readAsDataURL(file);
  });
};

window._pdfCreatorFetchAirbnb = async function() {
  const url = document.getElementById('pdfCreatorAirbnbUrl')?.value?.trim();
  const statusEl = document.getElementById('pdfCreatorFetchStatus');
  const btn = document.getElementById('btnPdfCreatorFetch');
  if (!url) { alert('Airbnb listing URL enter karein!'); return; }
  if (!window.AIRBNB_IMPORTER) { alert('Airbnb Importer module not loaded.'); return; }
  const listingId = window.AIRBNB_IMPORTER.extractListingId(url);
  if (!listingId) {
    if (statusEl) statusEl.innerHTML = '<span style="color:#DC2626;">⚠️ Valid Airbnb /rooms/ID URL paste karein (iCal .ics me photos nahi hoti).</span>';
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Fetching...'; }
  if (statusEl) statusEl.textContent = 'Connecting to Airbnb & extracting all high-res room photos...';
  try {
    const html = await window.AIRBNB_IMPORTER.fetchListingHtml(listingId);
    const data = window.AIRBNB_IMPORTER.parseListing(html, listingId);
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
    setVal('pdfCreatorTitle', String(data.title || '').toUpperCase());
    setVal('pdfCreatorSubtitle', `${data.bedrooms || 3} BHK Luxury Homestay · ${data.beds || data.bedrooms || 3} Beds · Fully Air-Conditioned`);
    setVal('pdfCreatorArea', data.locality || 'Lucknow');
    setVal('pdfCreatorSpecs', `🛏️ ${data.beds || data.bedrooms || 3} Beds (${data.bedrooms || 3} Bedrooms)    🚿 ${data.bathrooms || 2} Baths    👥 Up to ${data.maxGuests || 8} Guests    📶 Wi-Fi    ❄️ 100% AC`);
    const amenText = (data.amenities || []).map(a => `${a.icon} ${a.name}`).join(' · ');
    setVal('pdfCreatorDesc', `${data.description || ''}\n\nAmenities: ${amenText}`.trim());
    const allPhotos = [data.mainCover, ...(data.photos || [])]
      .filter(Boolean)
      .map(u => String(u).replace(/&amp;/g, '&'));
    window._pdfCreatorPhotos = [...new Set(allPhotos)].slice(0, 45);
    const cnt = document.getElementById('pdfCreatorPhotosCount');
    if (cnt) cnt.textContent = `✅ ${window._pdfCreatorPhotos.length} high-res Airbnb photos ready (${window._pdfCreatorPhotos.length + 1} PDF pages)!`;
    if (statusEl) statusEl.innerHTML = `<span style="color:#15803D;font-weight:700;">✅ Imported "${escapeHtml(data.title)}" (${window._pdfCreatorPhotos.length} photos)</span>`;
  } catch (err) {
    if (statusEl) statusEl.innerHTML = `<span style="color:#DC2626;">❌ Fetch failed: ${escapeHtml(err.message)}</span>`;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '🚀 Fetch Photos from Airbnb'; }
  }
};

window._loadImgForPdf = function(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const trySrcs = String(src).startsWith('data:') || String(src).startsWith('assets/')
      ? [src]
      : [src, `https://corsproxy.io/?${encodeURIComponent(src)}`];
    let idx = 0;
    const next = () => {
      if (idx >= trySrcs.length) return resolve(null);
      const u = trySrcs[idx++];
      const img = new Image();
      if (!u.startsWith('data:')) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = next;
      img.src = u;
    };
    next();
  });
};

window._pdfCreatorGeneratePdf = async function(directDownload = true) {
  const esc = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const brand = document.getElementById('pdfCreatorBrandName')?.value?.trim() || 'THE UNIQUE HAVEN HOMES';
  const brandSub = document.getElementById('pdfCreatorBrandSub')?.value?.trim() || 'LUXURY HOMESTAYS & SERVICED VILLAS · LUCKNOW';
  const host1Name = document.getElementById('pdfCreatorHost1Name')?.value?.trim() || 'Mr. Shahanshah (Founder & Host)';
  const host1Phone = document.getElementById('pdfCreatorHost1Phone')?.value?.trim() || '+91 9450055554';
  const host2Name = document.getElementById('pdfCreatorHost2Name')?.value?.trim() || 'Mr. Firoz Khan (Co-Founder & Host)';
  const host2Phone = document.getElementById('pdfCreatorHost2Phone')?.value?.trim() || '+91 8299600709';
  const assurance = document.getElementById('pdfCreatorAssurance')?.value?.trim() || 'Verified Luxury Homestay by The Unique Haven Homes Private Limited';
  const title = (document.getElementById('pdfCreatorTitle')?.value?.trim() || 'LUXURY HOMESTAY').toUpperCase();
  const subtitle = document.getElementById('pdfCreatorSubtitle')?.value?.trim() || '3 BHK Luxury Homestay · Fully Air-Conditioned';
  const area = document.getElementById('pdfCreatorArea')?.value?.trim() || 'Gomti Nagar, Lucknow';
  const specs = document.getElementById('pdfCreatorSpecs')?.value?.trim() || '🛏️ 3 King Beds    🚿 Attached Baths    👥 Up to 8 Guests    📶 Wi-Fi    ❄️ 100% AC';
  const includeSummary = !!document.getElementById('pdfCreatorIncludeSummary')?.checked;
  const desc = document.getElementById('pdfCreatorDesc')?.value?.trim() || '';
  const rules = document.getElementById('pdfCreatorRules')?.value?.trim() || '';
  const logoSrc = window._pdfCreatorLogoDataUrl || 'assets/logo-crest.png';
  const photos = (window._pdfCreatorPhotos || []).filter(Boolean).slice(0, 45);
  const heroPhoto = photos[0] || '';

  if (directDownload) {
    const btn = document.getElementById('btnDownloadDirectPdf');
    const origText = btn ? btn.innerHTML : '';
    try {
      if (btn) { btn.disabled = true; btn.textContent = '⏳ Rendering Ultra-HD PDF...'; }
      if (!window.jspdf || !window.jspdf.jsPDF) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js';
          s.onload = resolve;
          s.onerror = () => reject(new Error('Could not load jsPDF library.'));
          document.head.appendChild(s);
        });
      }

      const [logoImg, ...loadedImgs] = await Promise.all([
        window._loadImgForPdf(logoSrc),
        ...photos.map(p => window._loadImgForPdf(p))
      ]);
      const validPhotos = loadedImgs.filter(Boolean);

      // Render Page 1 on 1240 x 1754 high-res canvas (150 DPI A4 exact match to upgrade_tuhh_property_pdfs.py)
      const W = 1240, H = 1754;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      const roundRect = (x, y, w, h, r, fill, stroke, lw = 2) => {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
      };

      // 1. Navy Header + Logo + Gold Line
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, 150);
      if (logoImg) {
        const ls = Math.min(114 / logoImg.width, 114 / logoImg.height);
        ctx.drawImage(logoImg, 60, 18, logoImg.width * ls, logoImg.height * ls);
      }
      ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 28px Arial, sans-serif';
      ctx.fillText(brand, 195, 55);
      ctx.fillStyle = '#94A3B8'; ctx.font = '15px Arial, sans-serif';
      ctx.fillText(brandSub, 195, 86);
      ctx.fillStyle = '#D4AF37'; ctx.font = 'italic 14px Arial, sans-serif';
      ctx.fillText('“Experience Unmatched Nawabi Hospitality & Modern Luxury”', 195, 114);
      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(0, 150, W, 8);

      // 2. Title & Type
      ctx.fillStyle = '#0F172A'; ctx.font = 'bold 42px Arial, sans-serif';
      ctx.fillText(title.slice(0, 42), 60, 218);
      ctx.fillStyle = '#D97706'; ctx.font = 'bold 21px Arial, sans-serif';
      ctx.fillText(subtitle.slice(0, 72), 60, 256);

      // 3. Location Callout Pill
      roundRect(60, 280, W - 120, 60, 10, '#F8FAFC', '#CBD5E1', 2);
      ctx.fillStyle = '#0F172A'; ctx.font = 'bold 18px Arial, sans-serif';
      ctx.fillText(`📍 Location: ${area}`.slice(0, 88), 80, 316);

      // 4. Hero Photo (Cover Image)
      const hImg = validPhotos[0] || null;
      const hx = 60, hy = 360, hw = W - 120, hh = 990;
      if (hImg) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(hx, hy, hw, hh, 14);
        ctx.clip();
        const scale = Math.max(hw / hImg.width, hh / hImg.height);
        const dw = hImg.width * scale, dh = hImg.height * scale;
        ctx.drawImage(hImg, hx + (hw - dw) / 2, hy + (hh - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        roundRect(hx, hy, hw, hh, 14, '#F1F5F9', null);
        ctx.fillStyle = '#64748B'; ctx.font = 'bold 24px Arial, sans-serif';
        ctx.fillText('Property Showcase Image', hx + 400, hy + hh / 2);
      }
      roundRect(hx, hy, hw, hh, 14, null, '#0F172A', 3);

      // 5. Dark Navy Spec Strip
      const sy = 1375;
      roundRect(60, sy, W - 120, 78, 10, '#0F172A', null);
      ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 17px Arial, sans-serif';
      ctx.fillText(specs.slice(0, 96), 82, sy + 45);

      // 6. Verified Footer & Two Contact Cards
      const fy = H - 270;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, fy, W, 270);
      ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(60, fy); ctx.lineTo(W - 60, fy); ctx.stroke();

      ctx.fillStyle = '#0F172A'; ctx.font = 'bold 17px Arial, sans-serif';
      ctx.fillText(`🛡️ ${assurance}`.slice(0, 92), 60, fy + 36);
      ctx.fillStyle = '#64748B'; ctx.font = '15px Arial, sans-serif';
      ctx.fillText('Professional Daily Housekeeping · 100% Sanitized Linens · Dedicated Ground Caretaker', 60, fy + 64);

      const cy = fy + 86, cw = (W - 120 - 26) / 2, ch = 106;
      const drawHostCard = (x, name, ph) => {
        roundRect(x, cy, cw, ch, 10, '#FFFFFF', '#0284C7', 2);
        ctx.fillStyle = '#0F172A'; ctx.font = 'bold 17px Arial, sans-serif';
        ctx.fillText(`👤 ${name}`.slice(0, 42), x + 20, cy + 32);
        ctx.fillStyle = '#64748B'; ctx.font = '13px Arial, sans-serif';
        ctx.fillText('📞 Direct Call & WhatsApp:', x + 20, cy + 60);
        ctx.fillStyle = '#0284C7'; ctx.font = 'bold 18px Arial, sans-serif';
        ctx.fillText(ph, x + 20, cy + 88);
      };
      drawHostCard(60, host1Name, host1Phone);
      drawHostCard(60 + cw + 26, host2Name, host2Phone);

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
      doc.addImage(cv.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 210, 297);

      // Pages 2..N: Full-bleed crisp photo per page (exact auto portrait/landscape orientation)
      for (const pImg of validPhotos) {
        const isLand = pImg.width > pImg.height;
        doc.addPage('a4', isLand ? 'landscape' : 'portrait');
        const pw = isLand ? 297 : 210;
        const ph = isLand ? 210 : 297;
        const sc = Math.min(pw / pImg.width, ph / pImg.height);
        const dw = pImg.width * sc, dh = pImg.height * sc;
        const pCv = document.createElement('canvas');
        pCv.width = Math.min(pImg.width, 1800);
        pCv.height = Math.round(pImg.height * (pCv.width / pImg.width));
        pCv.getContext('2d').drawImage(pImg, 0, 0, pCv.width, pCv.height);
        doc.addImage(pCv.toDataURL('image/jpeg', 0.92), 'JPEG', (pw - dw) / 2, (ph - dh) / 2, dw, dh);
      }

      const safeFile = `${title.replace(/[^A-Za-z0-9 _-]+/g, '').trim() || 'Property'} - Signature Brochure.pdf`;
      doc.save(safeFile);
      if (window.fsn) fsn.success('PDF Downloaded!', `Saved "${safeFile}" (${validPhotos.length + 1} pages).`);
      return;
    } catch (err) {
      console.warn('Direct PDF canvas fallback to Print View:', err);
      if (window.fsn) fsn.info('Opening Print View', 'Browser blocked direct image export — use Save as PDF in Print window.');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = origText || '⬇️ Download Direct .PDF'; }
    }
  }

  // High-Res Print / Save PDF HTML matching Sukoon Stay signature template
  const html = `
    <style>
      @page { size: A4 portrait; margin: 0; }
      body { font-family: Arial, sans-serif; color: #0F172A; margin: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .tuhh-cover { width: 210mm; min-height: 296mm; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; break-after: page; background: #fff; }
      .tuhh-hdr { background: #0F172A; padding: 14px 24px; display: flex; align-items: center; gap: 16px; border-bottom: 4px solid #D4AF37; }
      .tuhh-photo-page { width: 100%; height: 296mm; display: flex; align-items: center; justify-content: center; page-break-after: always; break-after: page; background: #fff; }
      .tuhh-photo-page:last-child { page-break-after: auto; break-after: auto; }
      .tuhh-photo-page img { max-width: 100%; max-height: 294mm; object-fit: contain; }
    </style>
    <div class="tuhh-cover">
      <div>
        <div class="tuhh-hdr">
          <img src="${logoSrc}" style="height:56px;width:auto;max-width:85px;object-fit:contain;" />
          <div>
            <div style="font-size:20px;font-weight:900;color:#FFFFFF;letter-spacing:0.4px;">${esc(brand)}</div>
            <div style="font-size:10.5px;color:#94A3B8;font-weight:700;margin-top:2px;">${esc(brandSub)}</div>
            <div style="font-size:10.5px;color:#D4AF37;font-style:italic;margin-top:3px;">“Experience Unmatched Nawabi Hospitality &amp; Modern Luxury”</div>
          </div>
        </div>
        <div style="padding:18px 24px 0;">
          <div style="font-size:26px;font-weight:900;color:#0F172A;letter-spacing:0.2px;">${esc(title)}</div>
          <div style="font-size:14px;font-weight:800;color:#D97706;margin-top:4px;">${esc(subtitle)}</div>
          <div style="margin-top:10px;background:#F8FAFC;border:1.5px solid #CBD5E1;border-radius:9px;padding:10px 14px;font-size:12.5px;font-weight:800;color:#0F172A;">
            📍 Location: ${esc(area)}
          </div>
          ${heroPhoto ? `<img src="${heroPhoto}" style="width:100%;height:500px;object-fit:cover;border-radius:12px;border:2.5px solid #0F172A;margin-top:12px;display:block;" />` : ''}
          <div style="margin-top:12px;background:#0F172A;color:#F8FAFC;border-radius:9px;padding:12px 16px;font-size:12px;font-weight:800;text-align:center;">
            ${esc(specs)}
          </div>
        </div>
      </div>

      <div style="background:#F8FAFC;border-top:1.5px solid #E2E8F0;padding:14px 24px 18px;">
        <div style="font-size:12.5px;font-weight:900;color:#0F172A;">🛡️ ${esc(assurance)}</div>
        <div style="font-size:10.5px;color:#64748B;margin-top:3px;">Professional Daily Housekeeping · 100% Sanitized Linens · Dedicated Ground Caretaker</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px;">
          <div style="background:#fff;border:1.5px solid #0284C7;border-radius:10px;padding:10px 14px;">
            <div style="font-size:12px;font-weight:900;color:#0F172A;">👤 ${esc(host1Name)}</div>
            <div style="font-size:10px;color:#64748B;margin-top:3px;">📞 Direct Call &amp; WhatsApp:</div>
            <div style="font-size:14px;font-weight:900;color:#0284C7;margin-top:2px;">${esc(host1Phone)}</div>
          </div>
          <div style="background:#fff;border:1.5px solid #0284C7;border-radius:10px;padding:10px 14px;">
            <div style="font-size:12px;font-weight:900;color:#0F172A;">👤 ${esc(host2Name)}</div>
            <div style="font-size:10px;color:#64748B;margin-top:3px;">📞 Direct Call &amp; WhatsApp:</div>
            <div style="font-size:14px;font-weight:900;color:#0284C7;margin-top:2px;">${esc(host2Phone)}</div>
          </div>
        </div>
      </div>
    </div>

    ${photos.map(u => `<div class="tuhh-photo-page"><img src="${u}" /></div>`).join('')}

    ${includeSummary ? `
      <div style="padding:24px;page-break-before:always;break-before:page;">
        <h2 style="margin:0 0 10px;color:#0F172A;">${esc(title)} — Amenities &amp; House Rules</h2>
        <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:10px;padding:14px;font-size:12.5px;line-height:1.6;white-space:pre-line;margin-bottom:12px;">${esc(desc || specs)}</div>
        <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:10px;padding:14px;font-size:12.5px;line-height:1.6;white-space:pre-line;">${esc(rules)}</div>
      </div>
    ` : ''}
  `;

  if (typeof window.printDocumentHTML === 'function') {
    window.printDocumentHTML(html, `${title} - Brochure`, { orientation: 'portrait', compactPage: false });
  } else {
    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head><title>${esc(title)}</title></head><body>${html}<script>window.print();<\/script></body></html>`);
    w.document.close();
  }
};

// ═══════════════════════════════════════════════════════════
// 📊 DYNAMIC DATE-RANGE % PRICING & EXTRA GUEST STUDIO MODAL
// ═══════════════════════════════════════════════════════════
window.openBulkDynamicPricingModal = async function () {
  if (!['owner', 'admin', 'developer', 'manager'].includes(window.SESSION?.role)) {
    window.fsn?.error?.('Access Denied', 'Only admin/manager can modify pricing rules.');
    return;
  }

  document.getElementById('tuhhPricingRulesOverlay')?.remove();
  const gwUrl = (window.TUHH_WA_GATEWAY || 'https://tuhh-gw.103-169-176-42.sslip.io').replace(/\/+$/, '');
  let cfg = (window.UHH_SEASONAL && typeof window.UHH_SEASONAL.getConfig === 'function')
    ? window.UHH_SEASONAL.getConfig()
    : { extraGuestDefaultRate: 700, oneBhkIncludedGuests: 2, multiBhkIncludedGuests: 6, staySecurityDeposit: 2000, partySecurityDeposit: 5000, rules: [] };

  let roomsList = [];
  try {
    const [prRes, rmRes] = await Promise.all([
      fetch(`${gwUrl}/api/public/pricing-rules`, { mode: 'cors', cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null),
      sb.from('rooms').select('room_id,nickname,unit_no,unit_type,rent_per_night,max_guests').order('unit_no')
    ]);
    if (prRes && prRes.ok) {
      cfg = { ...cfg, ...prRes, rules: Array.isArray(prRes.rules) ? prRes.rules : [] };
      if (window.UHH_SEASONAL?.setRulesConfig) window.UHH_SEASONAL.setRulesConfig(cfg);
    }
    roomsList = Array.isArray(rmRes?.data) ? rmRes.data : [];
  } catch (e) {}

  let workingCfg = JSON.parse(JSON.stringify(cfg));
  const esc = s => (typeof window.escapeHtml === 'function')
    ? window.escapeHtml(s)
    : String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const overlay = document.createElement('div');
  overlay.id = 'tuhhPricingRulesOverlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.62);display:flex;align-items:center;justify-content:center;padding:16px;';
  document.body.appendChild(overlay);

  const monthOptions = (() => {
    const out = ['<option value="">-- Optional: Fill Full Month --</option>'];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const lastDay = new Date(y, d.getMonth() + 1, 0).getDate();
      const label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      out.push(`<option value="${y}-${m}-01|${y}-${m}-${String(lastDay).padStart(2, '0')}|${esc(label)}">${esc(label)}</option>`);
    }
    return out.join('');
  })();

  const scopeOptions = [
    `<option value="ALL">All ${roomsList.length || 21} TUHH Properties (Everyone)</option>`,
    `<option value="CLUSTER:vikalp">Vikalp Khand (Blossom Skyline Flats)</option>`,
    `<option value="CLUSTER:vishesh">Vishesh Khand 3 (Pink / Green / Yellow House)</option>`,
    `<option value="CLUSTER:lulu">Madhav Kunj &amp; Golf City (Lulu Mall Area)</option>`,
    `<option value="CLUSTER:villas">Estate Villas (Gomti Grand, Royal White, Indira Nagar)</option>`,
    ...roomsList.map(r => `<option value="${esc(r.room_id)}">${esc(r.nickname || r.room_id)} (${esc(r.room_id)} · ₹${Number(r.rent_per_night || 0).toLocaleString('en-IN')})</option>`)
  ].join('');

  async function persistPricingRules() {
    const { data: { session } } = await sb.auth.getSession();
    const token = session?.access_token || '';
    const res = await fetch(`${gwUrl}/api/public/pricing-rules`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify(workingCfg)
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok || !d.ok) throw new Error(d.error || `HTTP ${res.status}`);
    if (d.persisted !== 'vps_and_supabase' && window.sb) {
      try {
        await sb.from('app_settings').upsert({
          key: 'tuhh_pricing_rules',
          value: JSON.stringify(workingCfg),
          updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
      } catch (_) {}
    }
    if (window.UHH_SEASONAL?.setRulesConfig) window.UHH_SEASONAL.setRulesConfig(workingCfg);
    try {
      sessionStorage.removeItem('uhh_price_cache');
      localStorage.setItem('uhh_price_sync_trigger', Date.now().toString());
    } catch (_) {}
  }

  function renderModal() {
    const rules = Array.isArray(workingCfg.rules) ? workingCfg.rules : [];
    const todayIso = new Date().toISOString().slice(0, 10);
    overlay.innerHTML = `
      <div style="background:#fff;border-radius:18px;max-width:860px;width:100%;max-height:92vh;overflow-y:auto;padding:22px;box-shadow:0 24px 60px rgba(0,0,0,0.34);border:1px solid #E2E8F0;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid #E2E8F0;">
          <div>
            <div style="font-size:11px;font-weight:800;color:#B45309;text-transform:uppercase;letter-spacing:0.1em;">Website, CRM &amp; WhatsApp Live Pricing Engine</div>
            <h2 style="margin:2px 0 4px;font-size:20px;font-weight:900;color:#0F172A;">📊 Date-Range % Rates, Extra Guests &amp; Deposit Policy</h2>
            <div style="font-size:12px;color:#64748B;">Changes apply live across Website Booking, Property Pages, CRM Bookings, and WhatsApp AI quotes.</div>
          </div>
          <button type="button" onclick="document.getElementById('tuhhPricingRulesOverlay')?.remove()" style="border:none !important;background:#F1F5F9 !important;color:#334155 !important;padding:0 !important;min-height:34px !important;width:34px;height:34px;border-radius:50%;font-size:18px;font-weight:800;cursor:pointer;box-shadow:none !important;">×</button>
        </div>

        <!-- 1. Global Extra Guest & Deposit Defaults -->
        <div style="background:#FAF5EF;border:1.5px solid #EAE0D2;border-radius:14px;padding:14px;margin-bottom:16px;">
          <div style="font-size:13.5px;font-weight:900;color:#3A071E;margin-bottom:10px;">👥 Default Extra Guest Surcharge &amp; Refundable Security Deposit</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;">
            <div>
              <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">1 BHK Base Guests</label>
              <input id="prOneBhkIncl" type="number" min="1" max="10" value="${Number(workingCfg.oneBhkIncludedGuests ?? 2)}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-weight:800;">
              <small style="font-size:10px;color:#64748B;">The Luxe Haven (2 default)</small>
            </div>
            <div>
              <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">2/3/4/5 BHK Base Guests</label>
              <input id="prMultiBhkIncl" type="number" min="1" max="20" value="${Number(workingCfg.multiBhkIncludedGuests ?? 6)}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-weight:800;">
              <small style="font-size:10px;color:#64748B;">Same rate up to 6 guests</small>
            </div>
            <div>
              <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Extra Guest ₹ / Night</label>
              <input id="prExtraRate" type="number" min="0" step="50" value="${Number(workingCfg.extraGuestDefaultRate ?? 700)}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-weight:800;color:#059669;">
              <small style="font-size:10px;color:#64748B;">₹700 default per added guest</small>
            </div>
            <div>
              <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Stay Security (₹)</label>
              <input id="prStayDep" type="number" min="0" step="500" value="${Number(workingCfg.staySecurityDeposit ?? 2000)}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-weight:800;">
            </div>
            <div>
              <label style="font-size:11px;font-weight:800;color:#475569;display:block;margin-bottom:3px;">Party / Event Security (₹)</label>
              <input id="prPartyDep" type="number" min="0" step="500" value="${Number(workingCfg.partySecurityDeposit ?? 5000)}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-weight:800;">
            </div>
          </div>
          <div style="margin-top:10px;display:flex;justify-content:flex-end;">
            <button type="button" id="prSaveDefaultsBtn" style="background:#3A071E;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;">💾 Save Defaults</button>
          </div>
        </div>

        <!-- 2. Add New Date Range Rule (% Increase / Decrease + Date Extra Guest Rate) -->
        <div style="background:#F0FDF4;border:1.5px solid #BBF7D0;border-radius:14px;padding:14px;margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <div style="font-size:13.5px;font-weight:900;color:#065F46;">📅 Add Date-Range or Festival Rate Rule (% Increase / Decrease)</div>
            <select id="prMonthPreset" style="padding:5px 9px;border:1px solid #86EFAC;border-radius:7px;font-size:11.5px;font-weight:700;background:#fff;">${monthOptions}</select>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:10px;">
            <div>
              <label style="font-size:11px;font-weight:800;color:#334155;display:block;margin-bottom:3px;">Rule Label *</label>
              <input id="prRuleLabel" placeholder="e.g. New Year / Holi / Off-Peak" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-size:12.5px;font-weight:700;">
            </div>
            <div>
              <label style="font-size:11px;font-weight:800;color:#334155;display:block;margin-bottom:3px;">From Date *</label>
              <input id="prFromDate" type="date" value="${todayIso}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-size:12.5px;font-weight:700;">
            </div>
            <div>
              <label style="font-size:11px;font-weight:800;color:#334155;display:block;margin-bottom:3px;">To Date *</label>
              <input id="prToDate" type="date" value="${todayIso}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-size:12.5px;font-weight:700;">
            </div>
            <div>
              <label style="font-size:11px;font-weight:800;color:#334155;display:block;margin-bottom:3px;">Room Rate Change (%)</label>
              <input id="prPctChange" type="number" step="5" min="-80" max="300" value="20" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-size:13px;font-weight:800;">
              <small style="font-size:10px;color:#475569;">e.g. 20 = +20%, -15 = -15%</small>
            </div>
            <div>
              <label style="font-size:11px;font-weight:800;color:#334155;display:block;margin-bottom:3px;">Extra Guest ₹ on Dates</label>
              <input id="prRuleExtraRate" type="number" step="50" min="0" placeholder="Default ₹${Number(workingCfg.extraGuestDefaultRate ?? 700)}" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-size:12.5px;font-weight:800;">
            </div>
            <div>
              <label style="font-size:11px;font-weight:800;color:#334155;display:block;margin-bottom:3px;">Apply Scope</label>
              <select id="prScope" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-size:12px;font-weight:700;background:#fff;">${scopeOptions}</select>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${[-15, -10, 10, 15, 25, 40].map(p => `<button type="button" onclick="document.getElementById('prPctChange').value=${p}" style="background:#fff;border:1px solid #CBD5E1;color:#0F172A;padding:4px 9px;border-radius:6px;font-size:11px;font-weight:800;cursor:pointer;box-shadow:none !important;min-height:28px !important;">${p > 0 ? '+' : ''}${p}%</button>`).join('')}
            </div>
            <button type="button" id="prAddRuleBtn" style="background:#059669;color:#fff;border:none;padding:9px 18px;border-radius:9px;font-size:12.5px;font-weight:800;cursor:pointer;">➕ Add Date Rule &amp; Publish Live</button>
          </div>
        </div>

        <!-- 3. Active Date Rules List -->
        <div style="border:1px solid #E2E8F0;border-radius:14px;padding:14px;margin-bottom:16px;">
          <div style="font-size:13.5px;font-weight:900;color:#0F172A;margin-bottom:10px;">📋 Active Date-Range &amp; Seasonal Rules (${rules.length})</div>
          ${rules.length === 0 ? `
            <div style="padding:18px;text-align:center;color:#64748B;font-size:12.5px;background:#F8FAFC;border-radius:10px;border:1px dashed #CBD5E1;">
              Abhi koi custom date-range rule active nahi hai. Upar date range select karke % rate rule add karein.
            </div>
          ` : `
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${rules.map((r, idx) => `
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 12px;border:1px solid ${r.active !== false ? '#CBD5E1' : '#E2E8F0'};background:${r.active !== false ? '#fff' : '#F8FAFC'};border-radius:10px;opacity:${r.active !== false ? '1' : '0.65'};">
                  <div>
                    <div style="font-weight:800;font-size:13px;color:#0F172A;">
                      ${esc(r.label || 'Date Rule')}
                      <span style="margin-left:6px;font-size:11px;padding:2px 7px;border-radius:99px;background:${Number(r.pctChange) >= 0 ? '#FEF3C7' : '#DBEAFE'};color:${Number(r.pctChange) >= 0 ? '#92400E' : '#1E40AF'};font-weight:800;">
                        ${Number(r.pctChange) >= 0 ? '+' : ''}${Number(r.pctChange || 0)}%
                      </span>
                    </div>
                    <div style="font-size:11.5px;color:#475569;margin-top:2px;">
                      📅 <strong>${esc(r.startDate)}</strong> → <strong>${esc(r.endDate)}</strong> ·
                      👥 Extra Guest: <strong>${r.extraGuestRate !== '' && r.extraGuestRate != null ? '₹' + Number(r.extraGuestRate).toLocaleString('en-IN') : 'Default ₹' + Number(workingCfg.extraGuestDefaultRate || 700)}</strong> ·
                      🏠 Scope: <strong>${esc((r.roomIds || ['ALL']).join(', '))}</strong>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;">
                    <button type="button" data-pr-toggle="${idx}" style="background:${r.active !== false ? '#ECFDF5' : '#F1F5F9'};color:${r.active !== false ? '#065F46' : '#475569'};border:1px solid #CBD5E1;padding:5px 10px;border-radius:7px;font-size:11px;font-weight:800;cursor:pointer;box-shadow:none !important;">${r.active !== false ? 'ON' : 'OFF'}</button>
                    <button type="button" data-pr-del="${idx}" style="background:#FEF2F2;color:#DC2626;border:1px solid #FECACA;padding:5px 10px;border-radius:7px;font-size:11px;font-weight:800;cursor:pointer;box-shadow:none !important;">Delete</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <!-- 4. One-Click Permanent Base Rate Adjuster (rooms.rent_per_night) -->
        <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:14px;padding:14px;">
          <div style="font-size:13px;font-weight:900;color:#0F172A;margin-bottom:4px;">⚡ Permanent Bulk Base Rate Adjustment (All / Cluster Rooms)</div>
          <div style="font-size:11.5px;color:#64748B;margin-bottom:10px;">Agar aap permanently <code>rooms.rent_per_night</code> ko sabhi units par % badhana ya ghatana chaahte hain (non-date-range), toh yahan se 1-click me update karein.</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <select id="prBulkBaseScope" style="flex:1;min-width:190px;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-size:12px;font-weight:700;background:#fff;">${scopeOptions}</select>
            <input id="prBulkBasePct" type="number" step="5" min="-50" max="150" value="10" style="width:95px;padding:7px 9px;border:1px solid #CBD5E1;border-radius:8px;font-weight:800;">
            <span style="font-size:12px;font-weight:700;color:#334155;">%</span>
            <button type="button" id="prBulkBaseBtn" style="background:#0F172A;color:#fff;border:none;padding:8px 14px;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;">Update Base Room Rates</button>
          </div>
        </div>
      </div>
    `;

    // Bind events cleanly
    document.getElementById('prMonthPreset')?.addEventListener('change', function () {
      if (!this.value) return;
      const parts = this.value.split('|');
      if (parts[0]) document.getElementById('prFromDate').value = parts[0];
      if (parts[1]) document.getElementById('prToDate').value = parts[1];
      if (parts[2] && !document.getElementById('prRuleLabel').value.trim()) {
        document.getElementById('prRuleLabel').value = parts[2] + ' Rate';
      }
    });

    document.getElementById('prSaveDefaultsBtn')?.addEventListener('click', async () => {
      try {
        workingCfg.oneBhkIncludedGuests = Math.max(1, parseInt(document.getElementById('prOneBhkIncl').value, 10) || 2);
        workingCfg.multiBhkIncludedGuests = Math.max(1, parseInt(document.getElementById('prMultiBhkIncl').value, 10) || 6);
        workingCfg.extraGuestDefaultRate = Math.max(0, Number(document.getElementById('prExtraRate').value || 700));
        workingCfg.staySecurityDeposit = Math.max(0, Number(document.getElementById('prStayDep').value || 2000));
        workingCfg.partySecurityDeposit = Math.max(0, Number(document.getElementById('prPartyDep').value || 5000));
        await persistPricingRules();
        window.fsn?.success?.('Saved!', '✅ Extra guest & deposit defaults synced live.');
        renderModal();
      } catch (e) {
        window.fsn?.error?.('Save Failed', e.message || String(e));
      }
    });

    document.getElementById('prAddRuleBtn')?.addEventListener('click', async () => {
      const label = document.getElementById('prRuleLabel').value.trim() || 'Seasonal Rate';
      const startDate = document.getElementById('prFromDate').value;
      const endDate = document.getElementById('prToDate').value;
      const pctChange = Number(document.getElementById('prPctChange').value || 0);
      const exRaw = document.getElementById('prRuleExtraRate').value.trim();
      const extraGuestRate = exRaw === '' ? null : Math.max(0, Number(exRaw));
      const scope = document.getElementById('prScope').value || 'ALL';
      if (!startDate || !endDate || endDate < startDate) {
        window.fsn?.error?.('Invalid Dates', 'Please choose a valid From Date and To Date.');
        return;
      }
      workingCfg.rules = Array.isArray(workingCfg.rules) ? workingCfg.rules : [];
      workingCfg.rules.push({
        id: 'rule_' + Date.now(),
        label,
        startDate,
        endDate,
        pctChange,
        extraGuestRate,
        roomIds: [scope],
        active: true
      });
      try {
        await persistPricingRules();
        window.fsn?.success?.('Date Rule Added!', `✅ "${label}" (${pctChange >= 0 ? '+' : ''}${pctChange}%) is now live.`);
        renderModal();
      } catch (e) {
        window.fsn?.error?.('Save Failed', e.message || String(e));
      }
    });

    overlay.querySelectorAll('[data-pr-toggle]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.getAttribute('data-pr-toggle'));
        if (workingCfg.rules[idx]) {
          workingCfg.rules[idx].active = workingCfg.rules[idx].active === false;
          try {
            await persistPricingRules();
            renderModal();
          } catch (e) { window.fsn?.error?.('Update Failed', e.message); }
        }
      });
    });

    overlay.querySelectorAll('[data-pr-del]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.getAttribute('data-pr-del'));
        workingCfg.rules.splice(idx, 1);
        try {
          await persistPricingRules();
          window.fsn?.info?.('Deleted', 'Pricing rule removed.');
          renderModal();
        } catch (e) { window.fsn?.error?.('Delete Failed', e.message); }
      });
    });

    document.getElementById('prBulkBaseBtn')?.addEventListener('click', async () => {
      const pct = Number(document.getElementById('prBulkBasePct').value || 0);
      const scope = document.getElementById('prBulkBaseScope').value || 'ALL';
      if (!pct || isNaN(pct)) {
        window.fsn?.error?.('Enter %', 'Please enter non-zero % adjustment.');
        return;
      }
      const normK = s => String(s || '').replace(/[\s\-_]/g, '').toUpperCase();
      const clusterOf = rid => {
        const k = normK(rid);
        if (k.startsWith('GOM') || k === 'FLAT402' || k === 'FLAT502') return 'vikalp';
        if (['VIL103', 'VIL104', 'VIL105'].includes(k)) return 'vishesh';
        if (['VIL106', 'VIL107', 'VIL108', 'LUL101', 'LUL402'].includes(k)) return 'lulu';
        return 'villas';
      };
      const matchedRooms = roomsList.filter(r => {
        if (scope === 'ALL') return true;
        if (scope.startsWith('CLUSTER:')) return clusterOf(r.room_id) === scope.slice(8);
        return r.room_id === scope;
      });
      if (!confirm(`Update permanent base nightly tariff by ${pct > 0 ? '+' : ''}${pct}% for ${matchedRooms.length} properties?`)) return;
      try {
        let updatedCount = 0;
        for (const r of matchedRooms) {
          const oldRate = Number(r.rent_per_night || 4500);
          const nextRate = Math.max(500, Math.round((oldRate * (1 + pct / 100)) / 50) * 50);
          const { data: upData, error: upErr } = await sb.from('rooms')
            .update({ rent_per_night: nextRate })
            .eq('room_id', r.room_id)
            .select('room_id, rent_per_night');
          if (upErr) throw upErr;
          if (!upData || upData.length === 0) {
            throw new Error(`Supabase RLS blocked updating ${r.room_id}. Run sql/crm_schema_and_rls_fix.sql in Supabase SQL Editor.`);
          }
          r.rent_per_night = nextRate;
          updatedCount++;
        }
        try {
          sessionStorage.removeItem('uhh_price_cache');
          localStorage.setItem('uhh_price_sync_trigger', Date.now().toString());
        } catch (_) {}
        window.fsn?.success?.('Base Rates Updated!', `✅ Updated ${updatedCount} rooms by ${pct > 0 ? '+' : ''}${pct}%.`);
        renderModal();
        if (typeof window.renderProperties === 'function') window.renderProperties();
      } catch (e) {
        window.fsn?.error?.('Bulk Update Failed', e.message || String(e));
      }
    });
  }

  renderModal();
};