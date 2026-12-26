/**
 * ═══════════════════════════════════════════════════════════════════════════
 * THE UNIQUE HAVEN HOMES — OFFICIAL BRAND KIT STUDIO
 * Official Logo Pack (PNG + Vector SVG), Printable A4 Company Letterhead &
 * Executive Visiting Card (Front & Back Print / PNG Export)
 * ═══════════════════════════════════════════════════════════════════════════
 */
(function (window) {
  'use strict';

  const OFFICIAL_VECTOR_MARK = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="100%" height="100%" style="display:block;max-width:100%;max-height:100%;">
      <defs>
        <linearGradient id="tuhhGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#D4AF37"/>
          <stop offset="50%" stop-color="#B5892D"/>
          <stop offset="100%" stop-color="#8C6218"/>
        </linearGradient>
      </defs>
      <!-- Outer House Roof & Gables -->
      <path d="M24 114 L120 34 L216 114" fill="none" stroke="url(#tuhhGoldGrad)" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M48 106 V202 H92 M148 202 H192 V106" fill="none" stroke="url(#tuhhGoldGrad)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M164 68 V42 H184 V86" fill="none" stroke="url(#tuhhGoldGrad)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Monogram U & H Core -->
      <path d="M88 102 V154 C88 176 102 192 120 192 C138 192 152 176 152 154 V102" fill="none" stroke="url(#tuhhGoldGrad)" stroke-width="11" stroke-linecap="round"/>
      <line x1="88" y1="144" x2="152" y2="144" stroke="url(#tuhhGoldGrad)" stroke-width="10" stroke-linecap="round"/>
      <line x1="120" y1="100" x2="120" y2="144" stroke="url(#tuhhGoldGrad)" stroke-width="8" stroke-linecap="round"/>
      <circle cx="120" cy="78" r="6" fill="url(#tuhhGoldGrad)"/>
    </svg>
  `.trim();

  const CARD_HOLDERS = {
    praveen: {
      name: 'Praveen Singh',
      role: 'Developer & Operations Manager',
      phone: '+91 91941 09911',
      email: 'hello@uniquehavenhomes.com',
      tag: 'Operations · Systems · Hospitality'
    },
    shahanshah: {
      name: 'Mr. Shahanshah',
      role: 'Co-Founder & Director',
      phone: '+91 94500 55554',
      email: 'hello@uniquehavenhomes.com',
      tag: 'THE UNIQUE HAVEN HOMES PRIVATE LIMITED'
    },
    firoz: {
      name: 'Mr. Firoz Khan',
      role: 'Co-Founder & Director',
      phone: '+91 82996 00709',
      email: 'hello@uniquehavenhomes.com',
      tag: 'THE UNIQUE HAVEN HOMES PRIVATE LIMITED'
    }
  };

  function downloadBlobFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  function downloadAssetUrl(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function buildHorizontalLockupSvg() {
    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 220" width="920" height="220">
        <rect width="920" height="220" fill="#FFFFFF" rx="18"/>
        <g transform="translate(26, 22) scale(0.74)">
          ${OFFICIAL_VECTOR_MARK.replace(/<\/?svg[^>]*>/g, '')}
        </g>
        <text x="232" y="98" font-family="Georgia, 'Times New Roman', serif" font-size="38" font-weight="700" fill="#140B04" letter-spacing="1.5">THE UNIQUE HAVEN HOMES</text>
        <text x="234" y="132" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#B5892D" letter-spacing="4">PRIVATE LIMITED · LUXURY STAYS LUCKNOW</text>
        <line x1="234" y1="150" x2="875" y2="150" stroke="#E5D7C3" stroke-width="2"/>
        <text x="234" y="176" font-family="Arial, sans-serif" font-size="13.5" fill="#5C4D42">CIN: U55101UP2026PTC244637  |  GSTIN: 09AAMCT8448C1ZX  |  uniquehavenhomesstay.com</text>
      </svg>
    `.trim();
  }

  function exportElementAsPng(elId, filename) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (typeof window.html2canvas !== 'function') {
      if (window.fsn) window.fsn.info('Use Print / PDF', 'Printing view ready for high-resolution PDF export.');
      return;
    }
    window.html2canvas(el, { scale: 3, useCORS: true, backgroundColor: null }).then(canvas => {
      canvas.toBlob(blob => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        if (window.fsn) window.fsn.success('Downloaded', `${filename} saved ready for print!`);
      }, 'image/png');
    }).catch(() => {
      if (window.fsn) window.fsn.warning('Export Tip', 'Use the Print button to save as high-resolution PDF.');
    });
  }

  function printBrandDocument(innerHtml, title, pageCss) {
    const win = window.open('', '_blank', 'width=900,height=780');
    if (!win) {
      if (window.fsn) window.fsn.warning('Popup Blocked', 'Allow popups to open the print preview sheet.');
      return;
    }
    win.document.write(`<!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>${title}</title>
        <link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>
        <style>
          * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body { margin: 0; padding: 16px; background: #fff; font-family: 'Plus Jakarta Sans', sans-serif; }
          ${pageCss || '@page { size: A4; margin: 10mm; }'}
        </style>
      </head>
      <body>${innerHtml}<script>setTimeout(() => { window.print(); }, 450);</script></body>
      </html>`);
    win.document.close();
  }

  window.openTUHHBrandKitModal = function openTUHHBrandKitModal(initialTab) {
    document.getElementById('tuhhBrandKitOverlay')?.remove();

    let activeTab = initialTab || 'logos';
    let cardHolderKey = 'praveen';
    let letterheadMode = 'blank'; // 'blank' (press/emergency blank A4) | 'digital' (002+ editable)

    const overlay = document.createElement('div');
    overlay.id = 'tuhhBrandKitOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.72);backdrop-filter:blur(6px);z-index:99998;display:flex;align-items:center;justify-content:center;padding:12px;';
    overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

    const modal = document.createElement('div');
    modal.style.cssText = 'width:100%;max-width:960px;max-height:92vh;overflow-y:auto;background:#FFF8F2;border-radius:22px;box-shadow:0 28px 70px rgba(0,0,0,0.35);border:1px solid #EAE2D7;font-family:"Plus Jakarta Sans",-apple-system,sans-serif;';
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    function renderModal() {
      const holder = CARD_HOLDERS[cardHolderKey] || CARD_HOLDERS.praveen;
      const todayStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

      modal.innerHTML = `
        <div style="background:linear-gradient(155deg,#3A071E 0%,#5E1438 62%,#7D1B4A 100%);color:#fff;padding:18px 22px;border-radius:22px 22px 0 0;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div style="display:flex;align-items:center;gap:12px;">
              <img src="assets/logo-emblem.png?v=623" alt="TUHH" style="width:40px;height:40px;border-radius:10px;border:1.5px solid rgba(212,175,55,0.45);object-fit:cover;" />
              <div>
                <h2 style="margin:0;font-size:18px;font-weight:800;color:#fff;">Official Brand Kit &amp; Print Studio</h2>
                <div style="font-size:12px;color:rgba(255,248,242,0.8);">Download Official Logos, A4 Letterhead &amp; Executive Visiting Cards</div>
              </div>
            </div>
            <button type="button" id="bkCloseBtn" style="width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.24);color:#fff;font-size:16px;font-weight:700;cursor:pointer;">✕</button>
          </div>

          <div style="display:flex;gap:6px;margin-top:14px;background:rgba(0,0,0,0.22);padding:4px;border-radius:12px;flex-wrap:wrap;">
            <button type="button" data-bktab="logos" style="flex:1;min-height:40px;border:none;border-radius:9px;font-weight:700;font-size:12.5px;cursor:pointer;${activeTab === 'logos' ? 'background:#fff;color:#3A071E;' : 'background:transparent;color:rgba(255,255,255,0.85);'}">Official Logos</button>
            <button type="button" data-bktab="letterhead" style="flex:1;min-height:40px;border:none;border-radius:9px;font-weight:700;font-size:12.5px;cursor:pointer;${activeTab === 'letterhead' ? 'background:#fff;color:#3A071E;' : 'background:transparent;color:rgba(255,255,255,0.85);'}">A4 Letterhead Sample</button>
            <button type="button" data-bktab="visiting" style="flex:1;min-height:40px;border:none;border-radius:9px;font-weight:700;font-size:12.5px;cursor:pointer;${activeTab === 'visiting' ? 'background:#fff;color:#3A071E;' : 'background:transparent;color:rgba(255,255,255,0.85);'}">Visiting Card Sample</button>
            <button type="button" data-bktab="gmb" style="flex:1;min-height:40px;border:none;border-radius:9px;font-weight:700;font-size:12.5px;cursor:pointer;${activeTab === 'gmb' ? 'background:#FDE68A;color:#140B04;' : 'background:transparent;color:#FDE68A;'}">📍 GMB &amp; Review QR Kit</button>
          </div>
        </div>

        <div style="padding:20px;">
          ${activeTab === 'logos' ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;">
              <!-- 1. Transparent Gold Emblem PNG -->
              <div style="background:#fff;border:1px solid #EAE2D7;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px;">
                <div style="height:120px;border-radius:12px;background:repeating-conic-gradient(#FAF5EF 0% 25%,#F0E7DB 0% 50%) 50% / 16px 16px;display:flex;align-items:center;justify-content:center;padding:10px;">
                  <img src="assets/logo-transparent.png" alt="Gold Transparent Emblem" style="max-height:96px;max-width:100%;object-fit:contain;" />
                </div>
                <div>
                  <div style="font-weight:800;font-size:13.5px;color:#140B04;">Gold Emblem (Transparent)</div>
                  <div style="font-size:11.5px;color:#6B5C50;">Best for Letterhead, Visiting Card &amp; Seals</div>
                </div>
                <button type="button" class="bk-dl-btn" data-url="assets/logo-transparent.png" data-name="TUHH-Logo-Gold-Transparent.png" style="min-height:40px;border:none;border-radius:10px;background:#3A071E;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">Download PNG</button>
              </div>

              <!-- 2. Gold Crest on White -->
              <div style="background:#fff;border:1px solid #EAE2D7;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px;">
                <div style="height:120px;border-radius:12px;background:#FFFFFF;border:1px solid #EAE2D7;display:flex;align-items:center;justify-content:center;padding:10px;">
                  <img src="assets/logo-gold-white.png" alt="Gold White Crest" style="max-height:96px;max-width:100%;object-fit:contain;" />
                </div>
                <div>
                  <div style="font-weight:800;font-size:13.5px;color:#140B04;">Gold Crest (White BG)</div>
                  <div style="font-size:11.5px;color:#6B5C50;">Ready for Official Documents &amp; Portals</div>
                </div>
                <button type="button" class="bk-dl-btn" data-url="assets/logo-gold-white.png" data-name="TUHH-Crest-White-BG.png" style="min-height:40px;border:none;border-radius:10px;background:#3A071E;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">Download PNG</button>
              </div>

              <!-- 3. White Emblem (For Dark Visiting Card / Signboards) -->
              <div style="background:#fff;border:1px solid #EAE2D7;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px;">
                <div style="height:120px;border-radius:12px;background:#140B04;display:flex;align-items:center;justify-content:center;padding:10px;">
                  <img src="assets/logo-white.png" alt="White Emblem" style="max-height:96px;max-width:100%;object-fit:contain;" />
                </div>
                <div>
                  <div style="font-weight:800;font-size:13.5px;color:#140B04;">White Emblem (Dark Print)</div>
                  <div style="font-size:11.5px;color:#6B5C50;">For Dark Signboards, Foil Stamp &amp; Uniforms</div>
                </div>
                <button type="button" class="bk-dl-btn" data-url="assets/logo-white.png" data-name="TUHH-Logo-White.png" style="min-height:40px;border:none;border-radius:10px;background:#3A071E;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">Download PNG</button>
              </div>

              <!-- 4. Brand App Square Icon & WhatsApp Group DP -->
              <div style="background:#fff;border:1px solid #EAE2D7;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px;">
                <div style="height:120px;border-radius:12px;background:#FAF5EF;display:flex;align-items:center;justify-content:center;gap:12px;padding:10px;">
                  <img src="assets/logo-emblem.png?v=623" alt="Square App Icon" style="max-height:88px;border-radius:16px;object-fit:cover;" />
                  <img src="assets/whatsapp-group-dp.png?v=623" alt="WhatsApp DP" style="max-height:88px;border-radius:50%;object-fit:cover;border:2px solid #B5892D;" />
                </div>
                <div>
                  <div style="font-weight:800;font-size:13.5px;color:#140B04;">App Icon &amp; WhatsApp DP</div>
                  <div style="font-size:11.5px;color:#6B5C50;">Espresso-Gold Emblem &amp; Group Circle DP</div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <button type="button" class="bk-dl-btn" data-url="assets/logo-emblem.png?v=623" data-name="TUHH-Square-Icon.png" style="min-height:40px;border:none;border-radius:10px;background:#3A071E;color:#FDE68A;font-weight:700;font-size:12px;cursor:pointer;">App Icon</button>
                  <button type="button" class="bk-dl-btn" data-url="assets/whatsapp-group-dp.png?v=623" data-name="TUHH-WhatsApp-DP.png" style="min-height:40px;border:1px solid #B5892D;border-radius:10px;background:#140B04;color:#FDE68A;font-weight:700;font-size:12px;cursor:pointer;">Group DP</button>
                </div>
              </div>

              <!-- 5. Pure Vector SVG (For Printers / Corel / Flex) -->
              <div style="background:#fff;border:1px solid #EAE2D7;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px;">
                <div style="height:120px;border-radius:12px;background:#FAF5EF;display:flex;align-items:center;justify-content:center;padding:10px;overflow:hidden;">
                  <div style="width:92px;height:92px;flex-shrink:0;overflow:hidden;">${OFFICIAL_VECTOR_MARK}</div>
                </div>
                <div>
                  <div style="font-weight:800;font-size:13.5px;color:#140B04;">Print Vector File (SVG)</div>
                  <div style="font-size:11.5px;color:#6B5C50;">Zero Pixel Loss for Visiting Cards &amp; Flex</div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                  <button type="button" id="bkDlMarkSvgBtn" style="min-height:40px;border:none;border-radius:10px;background:#E05A34;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">Emblem SVG</button>
                  <button type="button" id="bkDlLockupSvgBtn" style="min-height:40px;border:1px solid #D9CCBD;border-radius:10px;background:#fff;color:#140B04;font-weight:700;font-size:12px;cursor:pointer;">Header SVG</button>
                </div>
              </div>

              <!-- 6. Official Seal & Director Stamp -->
              <div style="background:#fff;border:1px solid #EAE2D7;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px;">
                <div style="height:120px;border-radius:12px;background:#FFFFFF;border:1px solid #EAE2D7;display:flex;align-items:center;justify-content:center;padding:10px;">
                  <img src="assets/signature-stamp.svg" alt="Company Seal" style="max-height:92px;max-width:100%;object-fit:contain;" />
                </div>
                <div>
                  <div style="font-weight:800;font-size:13.5px;color:#140B04;">Company Seal &amp; Stamp</div>
                  <div style="font-size:11.5px;color:#6B5C50;">ROC Authenticated Stamp Vector (SVG)</div>
                </div>
                <button type="button" class="bk-dl-btn" data-url="assets/signature-stamp.svg" data-name="TUHH-Company-Seal-Stamp.svg" style="min-height:40px;border:none;border-radius:10px;background:#3A071E;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">Download SVG</button>
              </div>
            </div>
          ` : ''}

          ${activeTab === 'letterhead' ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="bk-lhmode-btn" data-lhmode="blank" style="min-height:38px;padding:6px 14px;border-radius:999px;font-weight:700;font-size:12px;cursor:pointer;${letterheadMode === 'blank' ? 'background:#3A071E;color:#FDE68A;border:1px solid #B5892D;' : 'background:#fff;color:#140B04;border:1px solid #D9CCBD;'}">Blank A4 (Press / Print)</button>
                <button type="button" class="bk-lhmode-btn" data-lhmode="digital" style="min-height:38px;padding:6px 14px;border-radius:999px;font-weight:700;font-size:12px;cursor:pointer;${letterheadMode === 'digital' ? 'background:#3A071E;color:#FDE68A;border:1px solid #B5892D;' : 'background:#fff;color:#140B04;border:1px solid #D9CCBD;'}">Digital Letter (Ref 002+)</button>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="bk-dl-btn" data-url="assets/TUHH-Blank-Letterhead-A4-Print.pdf?v=626" data-name="TUHH-Blank-Letterhead-A4-Print.pdf" style="min-height:42px;padding:8px 16px;border:none;border-radius:10px;background:#140B04;color:#FDE68A;border:1px solid #B5892D;font-weight:700;font-size:12.5px;cursor:pointer;">Download Press PDF</button>
                <button type="button" id="bkPrintLetterheadBtn" style="min-height:42px;padding:8px 16px;border:none;border-radius:10px;background:#3A071E;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">Print / Save A4 PDF</button>
                <button type="button" id="bkPngLetterheadBtn" style="min-height:42px;padding:8px 16px;border:1px solid #D9CCBD;border-radius:10px;background:#fff;color:#140B04;font-weight:700;font-size:12.5px;cursor:pointer;">Download PNG</button>
              </div>
            </div>

            <div id="bkLetterheadSheet" style="background:#FFFFFF;border:1px solid #DFD5C8;border-radius:10px;padding:34px 36px 26px;color:#140B04;position:relative;overflow:hidden;box-shadow:0 8px 28px rgba(20,11,4,0.08);min-height:760px;display:flex;flex-direction:column;justify-content:space-between;">
              <div>
                <!-- Header Band (Matches lettehead_corrected.pdf + Espresso-Gold Crest) -->
                <div style="display:flex;align-items:center;gap:16px;">
                  <img src="assets/logo-emblem.png?v=626" alt="TUHH Logo" style="width:72px;height:72px;border-radius:14px;object-fit:cover;border:1px solid #B5892D;flex-shrink:0;" />
                  <div>
                    <div style="font-family:'Fraunces',Georgia,serif;font-size:21px;font-weight:700;color:#140B04;letter-spacing:0.4px;line-height:1.15;">THE UNIQUE HAVEN HOMES</div>
                    <div style="font-size:11px;font-weight:800;color:#8C6218;letter-spacing:1.6px;text-transform:uppercase;margin-top:2px;">PRIVATE LIMITED &middot; LUXURY VILLAS &amp; HOMESTAYS</div>
                    <div style="font-size:10.5px;color:#4A3D34;margin-top:4px;line-height:1.45;">
                      <strong>CIN:</strong> U55101UP2026PTC244637 &nbsp;|&nbsp; <strong>GSTIN:</strong> 09AAMCT8448C1ZX<br>
                      <strong>Website:</strong> uniquehavenhomesstay.com &nbsp;|&nbsp; <strong>Email:</strong> hello@uniquehavenhomes.com
                    </div>
                  </div>
                </div>

                <!-- 3-Tone Espresso-Burgundy · Antique Gold · Terracotta Bar -->
                <div style="display:grid;grid-template-columns:1fr 1fr 1fr;height:5px;margin-top:14px;border-radius:4px;overflow:hidden;">
                  <div style="background:#3A071E;"></div><div style="background:#B5892D;"></div><div style="background:#E05A34;"></div>
                </div>

                <!-- Reference & Date (Blank for Press or 002+ for Digital) -->
                ${letterheadMode === 'blank' ? `
                  <div style="display:flex;justify-content:space-between;margin:20px 0;font-size:12px;font-weight:700;color:#3E3229;">
                    <div>Ref. No.: <span style="display:inline-block;width:140px;border-bottom:1px solid #8C7A6B;height:12px;"></span></div>
                    <div>Date: <span style="display:inline-block;width:140px;border-bottom:1px solid #8C7A6B;height:12px;"></span></div>
                  </div>
                ` : `
                  <div style="display:flex;justify-content:space-between;margin:18px 0 20px;font-size:12px;color:#5C4D42;">
                    <div><strong>Ref No.:</strong> <span contenteditable="true" style="outline:none;border-bottom:1px dashed #DFD5C8;">TUHH/LKO/2026/002</span></div>
                    <div><strong>Date:</strong> <span contenteditable="true" style="outline:none;border-bottom:1px dashed #DFD5C8;">${todayStr}</span></div>
                  </div>
                `}
              </div>

              <!-- Subtle Crest + Anti-Forgery Diagonal Security Watermark -->
              <div style="position:relative;flex:1;display:flex;align-items:center;justify-content:center;min-height:400px;">
                <img src="assets/logo-transparent.png?v=626" alt="" style="position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);width:300px;opacity:0.065;pointer-events:none;z-index:0;" />
                <div style="position:absolute;left:50%;top:48%;transform:translate(-50%,-50%) rotate(-30deg);font-family:'Fraunces',Georgia,serif;font-size:20px;font-weight:700;letter-spacing:3.5px;color:rgba(140,98,24,0.055);white-space:nowrap;pointer-events:none;z-index:0;text-transform:uppercase;">
                  THE UNIQUE HAVEN HOMES PVT. LTD.
                </div>
                ${letterheadMode === 'digital' ? `
                  <div contenteditable="true" style="width:100%;min-height:320px;font-size:13.5px;line-height:1.75;color:#140B04;outline:none;position:relative;z-index:1;align-self:flex-start;">
                    <p style="margin:0 0 14px;"><strong>To Whomsoever It May Concern,</strong></p>
                    <p style="margin:0 0 12px;"><strong>Subject:</strong> Official Corporate Authorisation &amp; Hospitality Operations Letter</p>
                    <p style="margin:0 0 12px;">This letter is issued on behalf of <strong>The Unique Haven Homes Private Limited</strong> (CIN: U55101UP2026PTC244637), operating luxury villas and serviced residences across Gomti Nagar and Shaheed Path, Lucknow.</p>
                    <p style="margin:0 0 16px;">Kindly verify the enclosed details for vendor registration, corporate billing, or municipal / society permissions.</p>
                  </div>
                ` : ''}
              </div>

              <!-- Footer & Bottom Tri-Tone Bar -->
              <div>
                ${letterheadMode === 'digital' ? `
                  <div style="text-align:right;margin-bottom:12px;">
                    <img src="assets/signature-stamp.svg" alt="Seal" style="height:64px;display:block;margin-left:auto;" />
                    <div style="font-size:11.5px;font-weight:800;color:#140B04;">For The Unique Haven Homes Pvt. Ltd.</div>
                    <div style="font-size:10.5px;color:#5C4D42;">Authorised Signatory</div>
                  </div>
                ` : ''}
                <div style="border-top:1.5px solid #B5892D;padding-top:10px;text-align:center;font-size:11px;color:#3E3229;line-height:1.55;">
                  <div><strong>Mr. Shahanshah</strong> &nbsp;+91 94500 55554 &nbsp;&nbsp;|&nbsp;&nbsp; <strong>Mr. Firoz Khan</strong> &nbsp;+91 82996 00709</div>
                  <div style="color:#8C6218;font-weight:600;">hello@uniquehavenhomes.com &nbsp;|&nbsp; uniquehavenhomesstay.com</div>
                  <div style="font-size:10px;color:#6B5C50;">Plot No. 39 &amp; 40, Radhikapuri Colony, Takrohi, Indira Nagar, Lucknow – 226016, Uttar Pradesh, India</div>
                </div>
                <div style="position:absolute;left:0;right:0;bottom:0;height:8px;display:grid;grid-template-columns:1fr 1fr 1fr;">
                  <div style="background:#3A071E;"></div><div style="background:#B5892D;"></div><div style="background:#E05A34;"></div>
                </div>
              </div>
            </div>
          ` : ''}

          ${activeTab === 'visiting' ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="bk-holder-btn" data-holder="praveen" style="min-height:38px;padding:6px 14px;border-radius:999px;font-weight:700;font-size:12px;cursor:pointer;${cardHolderKey === 'praveen' ? 'background:#3A071E;color:#fff;border:1px solid #3A071E;' : 'background:#fff;color:#140B04;border:1px solid #D9CCBD;'}">Praveen Singh (Manager)</button>
                <button type="button" class="bk-holder-btn" data-holder="shahanshah" style="min-height:38px;padding:6px 14px;border-radius:999px;font-weight:700;font-size:12px;cursor:pointer;${cardHolderKey === 'shahanshah' ? 'background:#3A071E;color:#fff;border:1px solid #3A071E;' : 'background:#fff;color:#140B04;border:1px solid #D9CCBD;'}">Mr. Shahanshah (Director)</button>
                <button type="button" class="bk-holder-btn" data-holder="firoz" style="min-height:38px;padding:6px 14px;border-radius:999px;font-weight:700;font-size:12px;cursor:pointer;${cardHolderKey === 'firoz' ? 'background:#3A071E;color:#fff;border:1px solid #3A071E;' : 'background:#fff;color:#140B04;border:1px solid #D9CCBD;'}">Mr. Firoz Khan (Director)</button>
              </div>
              <button type="button" id="bkPrintVisitingBtn" style="min-height:40px;padding:8px 16px;border:none;border-radius:10px;background:#E05A34;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">Print Card (Front + Back)</button>
            </div>

            <div id="bkVisitingSheet" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px;">
              <!-- FRONT SIDE (3.5 x 2 luxury proportion) -->
              <div>
                <div style="font-size:11px;font-weight:700;color:#6B5C50;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:6px;">Front Side (Print Foil Look)</div>
                <div id="bkCardFront" style="aspect-ratio:1.75 / 1;background:linear-gradient(145deg,#140B04 0%,#2D160B 60%,#3A071E 100%);border-radius:14px;padding:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#FFF8F2;position:relative;box-shadow:0 14px 32px rgba(20,11,4,0.22);border:1px solid #B5892D;">
                  <div style="position:absolute;inset:8px;border:1px solid rgba(212,175,55,0.38);border-radius:10px;pointer-events:none;"></div>
                  <img src="assets/logo-transparent.png" alt="TUHH Gold" style="width:74px;height:74px;object-fit:contain;margin-bottom:8px;" />
                  <div style="font-family:'Fraunces',Georgia,serif;font-size:16px;font-weight:700;letter-spacing:1.2px;color:#FDE68A;">THE UNIQUE HAVEN HOMES</div>
                  <div style="font-size:9.5px;font-weight:700;letter-spacing:2.4px;color:rgba(255,248,242,0.75);text-transform:uppercase;margin-top:4px;">PRIVATE LIMITED &middot; LUCKNOW</div>
                </div>
                <button type="button" id="bkDlFrontBtn" style="width:100%;margin-top:8px;min-height:38px;border:1px solid #D9CCBD;border-radius:10px;background:#fff;color:#140B04;font-weight:700;font-size:12px;cursor:pointer;">Download Front PNG</button>
              </div>

              <!-- BACK SIDE -->
              <div>
                <div style="font-size:11px;font-weight:700;color:#6B5C50;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:6px;">Back Side (Contact Details)</div>
                <div id="bkCardBack" style="aspect-ratio:1.75 / 1;background:#FFFFFF;border-radius:14px;padding:18px 20px;display:flex;flex-direction:column;justify-content:space-between;color:#140B04;position:relative;box-shadow:0 14px 32px rgba(20,11,4,0.12);border:1px solid #DFD5C8;overflow:hidden;">
                  <div style="position:absolute;top:0;left:0;bottom:0;width:7px;background:linear-gradient(180deg,#3A071E,#B5892D,#E05A34);"></div>
                  <div style="padding-left:8px;display:flex;justify-content:space-between;align-items:flex-start;">
                    <div>
                      <div style="font-family:'Fraunces',Georgia,serif;font-size:18px;font-weight:700;color:#140B04;">${holder.name}</div>
                      <div style="font-size:11px;font-weight:700;color:#B5892D;text-transform:uppercase;letter-spacing:0.5px;margin-top:2px;">${holder.role}</div>
                    </div>
                    <img src="assets/logo-transparent.png" alt="" style="width:36px;height:36px;object-fit:contain;" />
                  </div>
                  <div style="padding-left:8px;font-size:11.5px;line-height:1.55;color:#3E3229;">
                    <div><strong>Mobile:</strong> ${holder.phone}</div>
                    <div><strong>Email:</strong> ${holder.email}</div>
                    <div><strong>Web:</strong> uniquehavenhomesstay.com</div>
                    <div style="font-size:10px;color:#6B5C50;margin-top:4px;">39 &amp; 40 Radhikapuri, Takrohi, Gomti Nagar &amp; Shaheed Path, Lucknow</div>
                  </div>
                </div>
                <button type="button" id="bkDlBackBtn" style="width:100%;margin-top:8px;min-height:38px;border:1px solid #D9CCBD;border-radius:10px;background:#fff;color:#140B04;font-weight:700;font-size:12px;cursor:pointer;">Download Back PNG</button>
              </div>
            </div>
          ` : ''}

          ${activeTab === 'gmb' ? (() => {
            const revPortalUrl = 'https://uniquehavenhomesstay.com/review.html';
            const revQrSrc = 'https://api.qrserver.com/v1/create-qr-code/?size=440x440&margin=10&color=140B04&bgcolor=FFFFFF&data=' + encodeURIComponent(revPortalUrl);
            const gmbFields = [
              { label: 'Business Name (Verified ✓)', val: 'The Unique Haven Homes Private Limited' },
              { label: 'Primary Category', val: 'Holiday apartment rental' },
              { label: 'Additional Categories', val: 'Serviced accommodation, Villa, Holiday home' },
              { label: 'Registered Address (Pin: 26.897803, 81.01098)', val: 'Plot No. 39 & 40, Radhikapuri Colony, Shivaji Puram, Takrohi, Indira Nagar, Lucknow, Uttar Pradesh 226016' },
              { label: 'Primary Phone', val: '+91 94500 55554' },
              { label: 'Secondary Phone', val: '+91 82996 00709' },
              { label: 'Website URL', val: 'https://uniquehavenhomesstay.com' },
              { label: 'Verified Google Maps Link', val: 'https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9' },
              { label: 'Verified Google Review Short Link', val: 'https://g.page/r/CULu3L6UlTelEBM/review' },
              { label: 'Business Hours', val: 'Open 24 hours (Monday - Sunday)' },
              { label: 'Hotel Details (Check-in / Check-out)', val: 'Check-in: 3:00 PM | Check-out: 11:00 AM' },
              { label: 'Services & Areas Served', val: 'Luxury 3BHK & 4BHK Serviced Apartments | Private Luxury Villas & Family Stays (Up to 10 BHK) | Corporate & NRI Long-Stay Suites | 1BHK Boutique Studio Near Lulu Mall · Service Areas: Vikalp Khand, Vishesh Khand, Vibhuti Khand, Khargapur, Gomti Nagar Extension, Gomti Nagar, Sushant Golf City, Lulu Mall, Phoenix Palassio Mall, Omaxe City, Indira Nagar, Chinhat (Lucknow)' },
              { label: 'GMB 750-Char SEO Description', val: 'The Unique Haven Homes Private Limited offers curated luxury 1BHK boutique studios, 3BHK & 4BHK serviced apartments, private villas & estates up to 10BHK across Lucknow (Vikalp Khand, Vishesh Khand, Khargapur, Gomti Nagar, Lulu Mall, Phoenix Palassio Mall, Omaxe City & Indira Nagar). Verified gated homes with high-speed Wi-Fi, modular kitchens, daily housekeeping, dedicated parking & 24x7 caretaker support — ideal for families, corporate travelers & NRIs. Direct zero-fee bookings at uniquehavenhomesstay.com.' }
            ];
            const gmbClusters = [
              {
                hub: 'Hub 1 · Vikalp Khand, Gomti Nagar (10 Flats & Penthouse -> 1 GMB Profile)',
                gmbName: 'The Unique Haven Homes - Blossom Skyline Vikalp Khand',
                units: 'Flat 101 RedRose Palace, Flat 102 Black Beauty, Flat 201 The Dark Blue, Flat 202 The Brown, Flat 301 The Light Green, Flat 302 The Unique, Flat 401 The Nawabi Stay, Flat 402 The Tehzeeb Nest, Flat 501 Starlight Blue Penthouse, Flat 502 Sukoon Stay',
                address: 'Blossom Skyline, [Plot/Building No. Needed], Vikalp Khand, Gomti Nagar / Malhaur, Lucknow 226010',
                mapPin: 'https://maps.app.goo.gl/7ULuctS1cwQSUFdW7',
                hubUrl: 'https://uniquehavenhomesstay.com/vikalp-khand-homestays.html',
                desc: '10 company-managed 3BHK luxury serviced apartments & Starlight Blue Penthouse inside Blossom Skyline, Vikalp Khand, Gomti Nagar, Lucknow — 0.9 km Kathauta Lake, 1.0 km Malhaur Station, 1.7 km Amity University & 2.0 km Max Hospital.'
              },
              {
                hub: 'Hub 2 · Vishesh Khand 3, Gomti Nagar (3 Villa Floors -> 1 GMB Profile · READY)',
                gmbName: 'The Unique Haven Homes - Vishesh Khand Villa Gomti Nagar',
                units: 'The Yellow House (Ground 3BHK), The Green House (1st Floor 3BHK), The Pink House (2nd & 3rd Floor 5BHK Duplex) — combinable as 11BHK Villa Estate',
                address: '3/64 Vishesh Khand 3, Gomti Nagar, Lucknow 226010',
                mapPin: 'https://maps.app.goo.gl/hCYdm2zNrfsK7yN78',
                hubUrl: 'https://uniquehavenhomesstay.com/vishesh-khand-villas.html',
                desc: 'Independent 3BHK & 5BHK private villa suites (or full 11BHK family estate) at 3/64 Vishesh Khand 3, Gomti Nagar, Lucknow — 0.6 km Rishi & Divine Heart Hospital, 0.7 km Cinepolis / Vibhuti Khand & 1.7 km Max/Sahara Hospital.'
              },
              {
                hub: 'Hub 3 · Khargapur / Geetapuri, Gomti Nagar Extension (1 Standalone Villa)',
                gmbName: 'Gomti Grand Villa by The Unique Haven Homes',
                units: 'VIL-101 Gomti Grand Villa (4BHK-6BHK Independent Estate)',
                address: '[Villa/Plot No. Needed], Geetapuri Colony, Khargapur, Gomti Nagar Extension, Lucknow 226010',
                mapPin: 'https://maps.app.goo.gl/aX1bimVPmSDapdk67',
                hubUrl: 'https://uniquehavenhomesstay.com/khargapur-gomti-grand-villa.html',
                desc: 'Rated 4.97★ private courtyard villa in Khargapur / Geetapuri Colony, Gomti Nagar Extension, Lucknow — 1.5 km Sahara Hospital, 2.7 km Ekana Cricket Stadium & 3.2 km Phoenix Palassio Mall.'
              },
              {
                hub: 'Hub 4 · Madhav Kunj Near Lulu Mall & Medanta (4 Properties -> 1 GMB Profile · READY)',
                gmbName: 'The Unique Haven Homes - Madhav Kunj Near Lulu Mall',
                units: 'The Luxe Haven (1BHK Studio), The Velvet House (1st Floor 3BHK), Green Forest (2nd Floor 3BHK), Pink Paradise (3rd Floor 3BHK)',
                address: 'Madhav Kunj, D-137, Friends Colony, Roberts Lines (Near Lulu Mall & Medanta), Lucknow 226002',
                mapPin: 'https://maps.app.goo.gl/Fd3KmnT9PLYrRtTX9',
                hubUrl: 'https://uniquehavenhomesstay.com/lulu-mall-golf-city-stays.html',
                desc: 'Luxury 1BHK executive studio and 3BHK villa floors at D-137 Madhav Kunj, Friends Colony, Roberts Lines, Lucknow — 1.0 km (3 min) from Lulu Mall & 1.7 km (5 min) from Medanta Hospital.'
              },
              {
                hub: 'Hub 5 · Celebrity Garden, Bagiamau / Sushant Golf City (1 Standalone Suite)',
                gmbName: 'Celebrity Garden Villa by The Unique Haven Homes',
                units: 'LUL-402 Celebrity Garden (4BHK Villa & Lawn)',
                address: 'Celebrity Garden, [Flat/Villa No. Needed], Sector C, Bagiamau, Sushant Golf City (Behind Lulu Mall), Lucknow 226030',
                mapPin: 'https://maps.app.goo.gl/Sev89di4cKGBuR289',
                hubUrl: 'https://uniquehavenhomesstay.com/celebrity-garden.html',
                desc: 'Celebration villa with private garden lawn at Bagiamau, Sushant Golf City, Lucknow — 0.4 km (2 min) from Lulu Mall, 1.2 km from Medanta Hospital & 3.7 km from Ekana Cricket Stadium.'
              },
              {
                hub: 'Hub 6 · Royal White House, Omaxe City Shaheed Path (1 Standalone Estate)',
                gmbName: 'Royal White House by The Unique Haven Homes',
                units: 'VIL-102 Royal White House (10BHK / 6BR Presidential Estate)',
                address: '[Villa/Plot No. Needed], Omaxe City, Near BBAU, SGPGI & Shaheed Path, Lucknow 226025',
                mapPin: 'https://maps.app.goo.gl/oHSaUjbBXr5Qaxc47',
                hubUrl: 'https://uniquehavenhomesstay.com/royal-white-house.html',
                desc: 'Flagship palatial white villa in Omaxe City on Shaheed Path — private lawn for up to 18 guests, 1.0 km from BBAU University, 1.8 km from SGPGI Hospital & 3.0 km from CCS Airport.'
              },
              {
                hub: 'Hub 7 · Indira Nagar / Bhoothnath Market (1 Standalone Villa · READY)',
                gmbName: 'The Spacious Royal Villa by The Unique Haven Homes',
                units: 'VIL-110 The Spacious Royal Villa (3BHK Independent Marble Villa)',
                address: 'B-1023 Indira Nagar, Opposite Gurukul Academy, Near Bhoothnath Market, Lucknow 226016',
                mapPin: 'https://maps.app.goo.gl/jiwfK6EhCcsSQaUz6',
                hubUrl: 'https://uniquehavenhomesstay.com/book.html?property=VIL-110',
                desc: 'Independent marble villa at B-1023 Indira Nagar opposite Gurukul Academy — 0.4 km Shekhar Hospital & 0.5 km Bhootnath Metro & Market, Lucknow.'
              }
            ];
            return `
            <div style="display:grid;gap:18px;">
              <div style="background:#fff;border:1px solid #EAE2D7;border-radius:16px;padding:16px;">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
                  <div>
                    <div style="font-weight:800;font-size:15px;color:#3A071E;">✅ Google Business Profile (Verified · Shop Code: 09686472802751271859)</div>
                    <div style="font-size:12px;color:#6B5C50;">Profile verified! Complete any remaining fields below inside <a href="https://business.google.com/locations" target="_blank" style="color:#3A071E;font-weight:700;">Google Business Manager</a> and use your verified <b>Ask for reviews</b> link below.</div>
                  </div>
                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <a href="https://maps.app.goo.gl/8KWwtV4m2SuKoK7Y9" target="_blank" style="text-decoration:none;padding:9px 14px;border-radius:10px;background:#059669;color:#fff;font-weight:700;font-size:12px;">📍 View Live Maps Pin</a>
                    <a href="https://g.page/r/CULu3L6UlTelEBM/review" target="_blank" style="text-decoration:none;padding:9px 14px;border-radius:10px;background:#D97706;color:#fff;font-weight:700;font-size:12px;">⭐ Google Review Link</a>
                    <a href="https://business.google.com/locations" target="_blank" style="text-decoration:none;padding:9px 14px;border-radius:10px;background:#1A73E8;color:#fff;font-weight:700;font-size:12px;">⚙️ Manage Google Business</a>
                  </div>
                </div>

                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;margin-bottom:14px;">
                  ${gmbFields.map(f => `
                    <div style="background:#FAF7F2;border:1px solid #E5D7C3;border-radius:10px;padding:10px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
                        <span style="font-size:11px;font-weight:800;color:#8C6218;text-transform:uppercase;">${f.label}</span>
                        <button type="button" class="bk-copy-field" data-val="${f.val.replace(/"/g, '&quot;')}" style="border:1px solid #D9CCBD;background:#fff;color:#140B04;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;cursor:pointer;">📋 Copy</button>
                      </div>
                      <div style="font-size:12px;color:#140B04;font-weight:600;line-height:1.4;word-break:break-word;">${f.val}</div>
                    </div>
                  `).join('')}
                </div>

                <div style="background:#EEF2FF;border:1px solid #C7D2FE;border-radius:12px;padding:12px 14px;font-size:12px;color:#1E1B4B;line-height:1.6;margin-bottom:12px;">
                  <div style="font-weight:800;font-size:13px;margin-bottom:6px;color:#312E81;">🏨 How to Show Up in Google "Hotels in Lucknow" Pack with Live ₹ Prices:</div>
                  <div><b>1. Accommodation Category:</b> Keep GMB category as <b>Serviced accommodation / Extended stay hotel / Holiday apartment rental</b> so Google Travel classifies your listings as bookable stays.</div>
                  <div><b>2. Live Nightly Rates (Free Booking Links):</b> Google shows the <b>₹3,500–₹5,969 price pin</b> ONLY when connected to a partner channel — link your properties on <b>Booking.com / MakeMyTrip / Goibibo / Agoda</b> or a channel manager (like <b>eZee</b>) matching the exact GMB Name &amp; Pin. <i>(Airbnb does not feed Google Hotels pricing.)</i></div>
                  <div><b>3. Launch All 7 Area GMB Hubs Below:</b> Verify one GMB per unique building/address so each Lucknow hotspot (Vikalp Khand, Vishesh Khand, Khargapur, Lulu Mall, Omaxe City, Indira Nagar) ranks locally.</div>
                </div>

                <div style="background:#FEF3C7;border:1px solid #F59E0B;border-radius:12px;padding:12px 14px;font-size:12px;color:#78350F;line-height:1.55;">
                  <div style="font-weight:800;font-size:13px;margin-bottom:6px;color:#92400E;">🎥 60-Second Google Video Verification Checklist (1-Take Continuous Video, No Cuts):</div>
                  <div><b>1. Bahar Street &amp; House No. (0–15 sec):</b> Ghar ke bahar road/gali dikhate hue Plot No. 39 &amp; 40 ya Gate Board dikhayein.</div>
                  <div><b>2. Permanent Signage / Door Nameplate (15–30 sec):</b> Neeche wala <b>Official Door Signage Board</b> print karke main gate/door par lagayein aur clear zoom karein.</div>
                  <div><b>3. Keys Unlock + Office Desk + Proof (30–60 sec):</b> Taala/door khol kar andar aayein, desk par printed <b>TUHH Visiting Card, Letterhead, MCA Certificate (CIN: U55101UP2026PTC244637) ya Electricity Bill</b> aur guest keys/laptop CRM dikhayein.</div>
                </div>
              </div>

              <div style="background:#fff;border:1px solid #EAE2D7;border-radius:16px;padding:16px;">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
                  <div>
                    <div style="font-weight:800;font-size:15px;color:#3A071E;">📍 7 Duplicate-Safe GMB Hub Profiles (Covering All 21 Stays)</div>
                    <div style="font-size:12px;color:#6B5C50;">Google bans multiple GMBs at the same address — group flats in the same building (e.g. 10 Vikalp Khand flats) into <b>1 GMB Hub</b> and verify each hub with its exact street number + printed signboard.</div>
                  </div>
                  <a href="https://business.google.com/create" target="_blank" style="text-decoration:none;padding:8px 13px;border-radius:10px;background:#3A071E;color:#fff;font-weight:700;font-size:12px;">+ Add Hub Location in GMB</a>
                </div>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(285px,1fr));gap:12px;">
                  ${gmbClusters.map(c => `
                    <div style="background:#FAF7F2;border:1px solid #E5D7C3;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:6px;">
                      <div style="font-size:11px;font-weight:800;color:#8C6218;text-transform:uppercase;">${c.hub}</div>
                      <div style="font-size:13px;font-weight:800;color:#140B04;">${c.gmbName}</div>
                      <div style="font-size:11.5px;color:#3E3229;line-height:1.45;"><b>Properties:</b> ${c.units}</div>
                      <div style="font-size:11.5px;color:#5C4D42;line-height:1.45;"><b>Address:</b> ${c.address}</div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;padding-top:6px;">
                        <button type="button" class="bk-copy-field" data-val="${c.gmbName.replace(/"/g, '&quot;')}" style="border:1px solid #D9CCBD;background:#fff;border-radius:6px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;">📋 Name</button>
                        <button type="button" class="bk-copy-field" data-val="${c.desc.replace(/"/g, '&quot;')}" style="border:1px solid #D9CCBD;background:#fff;border-radius:6px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;">📋 Description</button>
                        <button type="button" class="bk-copy-field" data-val="${c.hubUrl}" style="border:1px solid #D9CCBD;background:#fff;border-radius:6px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;">📋 URL</button>
                        <a href="${c.mapPin}" target="_blank" style="text-decoration:none;border:1px solid #D9CCBD;background:#fff;color:#059669;border-radius:6px;padding:4px 8px;font-size:11px;font-weight:700;">Map Pin ↗</a>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;">
                <div style="background:#fff;border:1px solid #EAE2D7;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <div>
                      <div style="font-weight:800;font-size:13.5px;color:#140B04;">1. GMB Gate / Office Door Nameplate</div>
                      <div style="font-size:11.5px;color:#6B5C50;">Video shoot se pehle main gate / office desk par print lagayein</div>
                    </div>
                    <div style="display:flex;gap:6px;">
                      <button type="button" id="bkDlDoorPngBtn" style="padding:6px 10px;border-radius:8px;border:1px solid #D9CCBD;background:#fff;font-size:11.5px;font-weight:700;cursor:pointer;">⬇️ PNG</button>
                      <button type="button" id="bkPrintDoorBtn" style="padding:6px 12px;border-radius:8px;border:none;background:#3A071E;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;">🖨️ Print A4</button>
                    </div>
                  </div>
                  <div id="bkGmbDoorBoard" style="background:linear-gradient(155deg,#140B04 0%,#2D160B 55%,#3A071E 100%);color:#FFF8F2;border-radius:14px;padding:24px 20px;text-align:center;border:3px solid #D4AF37;position:relative;">
                    <div style="position:absolute;inset:8px;border:1px solid rgba(212,175,55,0.45);border-radius:9px;pointer-events:none;"></div>
                    <img src="assets/logo-transparent.png" alt="TUHH" style="width:68px;height:68px;object-fit:contain;margin-bottom:8px;" />
                    <div style="font-size:10px;font-weight:800;letter-spacing:2.4px;color:#FDE68A;text-transform:uppercase;">REGISTERED CORPORATE OFFICE</div>
                    <div style="font-family:'Fraunces',Georgia,serif;font-size:18px;font-weight:700;letter-spacing:0.8px;color:#FFFFFF;margin-top:4px;line-height:1.25;">THE UNIQUE HAVEN HOMES PRIVATE LIMITED</div>
                    <div style="font-size:11.5px;color:#FCD34D;font-weight:600;margin-top:6px;">Luxury Serviced Apartments, Private Villas &amp; Hospitality</div>
                    <div style="margin:12px auto;height:1px;background:rgba(212,175,55,0.4);max-width:85%;"></div>
                    <div style="font-size:11px;line-height:1.55;color:rgba(255,248,242,0.92);">
                      <div><b>Plot No. 39 &amp; 40, Radhikapuri Colony, Takrohi</b></div>
                      <div>Indira Nagar, Lucknow, Uttar Pradesh – 226016</div>
                      <div style="margin-top:6px;color:#FDE68A;"><b>CIN:</b> U55101UP2026PTC244637 &nbsp;|&nbsp; <b>GSTIN:</b> 09AAMCT8448C1ZX</div>
                      <div style="margin-top:4px;"><b>Desk:</b> +91 91941 09911 / +91 94500 55554</div>
                      <div><b>Web:</b> uniquehavenhomesstay.com</div>
                    </div>
                  </div>
                </div>

                <div style="background:#fff;border:1px solid #EAE2D7;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <div>
                      <div style="font-weight:800;font-size:13.5px;color:#140B04;">2. Guest Review QR Standee Poster</div>
                      <div style="font-size:11.5px;color:#6B5C50;">Har Villa/Flat table par rakhein — 5★ Google Review + 10% Voucher</div>
                    </div>
                    <div style="display:flex;gap:6px;">
                      <button type="button" id="bkDlStandeePngBtn" style="padding:6px 10px;border-radius:8px;border:1px solid #D9CCBD;background:#fff;font-size:11.5px;font-weight:700;cursor:pointer;">⬇️ PNG</button>
                      <button type="button" id="bkPrintStandeeBtn" style="padding:6px 12px;border-radius:8px;border:none;background:#E05A34;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;">🖨️ Print A4</button>
                    </div>
                  </div>
                  <div id="bkReviewStandee" style="background:#FFF8F2;color:#140B04;border-radius:14px;padding:20px 18px;text-align:center;border:3px solid #3A071E;position:relative;">
                    <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:6px;">
                      <img src="assets/logo-emblem.png?v=623" alt="TUHH" style="width:32px;height:32px;border-radius:8px;" />
                      <span style="font-family:'Fraunces',Georgia,serif;font-size:15px;font-weight:700;color:#3A071E;">THE UNIQUE HAVEN HOMES</span>
                    </div>
                    <div style="font-size:19px;font-weight:800;color:#140B04;line-height:1.2;">Enjoyed Your Stay? ⭐</div>
                    <div style="font-size:11.5px;color:#5C4D42;margin-top:3px;">Scan below in 30 seconds to share a <b>5-Star Google Review</b></div>
                    <div style="background:#fff;display:inline-block;padding:10px;border-radius:14px;border:2px solid #D4AF37;margin:12px 0;box-shadow:0 6px 18px rgba(58,7,30,0.08);">
                      <img src="${revQrSrc}" alt="Review QR" style="width:155px;height:155px;display:block;" crossorigin="anonymous" />
                    </div>
                    <div style="font-size:11px;font-weight:800;color:#3A071E;letter-spacing:0.3px;">uniquehavenhomesstay.com/review.html</div>
                    <div style="margin-top:8px;background:#ECFDF5;border:1px dashed #10B981;color:#065F46;font-size:11px;font-weight:700;padding:6px 10px;border-radius:8px;">
                      🎁 Bonus: Unlock <b>10% OFF (REPEAT10)</b> on your next direct stay!
                    </div>
                  </div>
                </div>
              </div>
            </div>
            `;
          })() : ''}
        </div>
      `;

      modal.querySelector('#bkCloseBtn')?.addEventListener('click', () => overlay.remove());
      modal.querySelectorAll('[data-bktab]').forEach(btn => {
        btn.onclick = () => { activeTab = btn.getAttribute('data-bktab'); renderModal(); };
      });
      modal.querySelectorAll('.bk-dl-btn').forEach(btn => {
        btn.onclick = () => downloadAssetUrl(btn.getAttribute('data-url'), btn.getAttribute('data-name'));
      });
      modal.querySelector('#bkDlMarkSvgBtn')?.addEventListener('click', () => {
        downloadBlobFile('TUHH-Official-Emblem-Vector.svg', OFFICIAL_VECTOR_MARK, 'image/svg+xml');
      });
      modal.querySelector('#bkDlLockupSvgBtn')?.addEventListener('click', () => {
        downloadBlobFile('TUHH-Official-Letterhead-Lockup.svg', buildHorizontalLockupSvg(), 'image/svg+xml');
      });
      modal.querySelectorAll('.bk-lhmode-btn').forEach(btn => {
        btn.onclick = () => { letterheadMode = btn.getAttribute('data-lhmode'); renderModal(); };
      });
      modal.querySelector('#bkPrintLetterheadBtn')?.addEventListener('click', () => {
        const el = document.getElementById('bkLetterheadSheet');
        if (el) printBrandDocument(el.outerHTML, 'TUHH Official Letterhead', '@page { size: A4 portrait; margin: 0; } body { margin: 0; padding: 0; } #bkLetterheadSheet { border: none !important; box-shadow: none !important; border-radius: 0 !important; min-height: 297mm !important; height: 297mm !important; width: 210mm !important; padding: 14mm 15mm 14mm !important; }');
      });
      modal.querySelector('#bkPngLetterheadBtn')?.addEventListener('click', () => {
        exportElementAsPng('bkLetterheadSheet', 'TUHH-Official-Letterhead.png');
      });
      modal.querySelectorAll('.bk-holder-btn').forEach(btn => {
        btn.onclick = () => { cardHolderKey = btn.getAttribute('data-holder'); renderModal(); };
      });
      modal.querySelector('#bkDlFrontBtn')?.addEventListener('click', () => {
        exportElementAsPng('bkCardFront', `TUHH-VisitingCard-Front-${cardHolderKey}.png`);
      });
      modal.querySelector('#bkDlBackBtn')?.addEventListener('click', () => {
        exportElementAsPng('bkCardBack', `TUHH-VisitingCard-Back-${cardHolderKey}.png`);
      });
      modal.querySelector('#bkPrintVisitingBtn')?.addEventListener('click', () => {
        const el = document.getElementById('bkVisitingSheet');
        if (el) {
          printBrandDocument(
            `<div style="max-width:740px;margin:20px auto;display:grid;gap:24px;">${el.innerHTML}</div>`,
            `TUHH Visiting Card — ${holder.name}`,
            '@page { size: A4; margin: 14mm; } button { display:none !important; }'
          );
        }
      });
      modal.querySelectorAll('.bk-copy-field').forEach(btn => {
        btn.onclick = () => {
          const val = btn.getAttribute('data-val') || '';
          navigator.clipboard.writeText(val).then(() => {
            const orig = btn.textContent;
            btn.textContent = '✓ Copied';
            setTimeout(() => { btn.textContent = orig; }, 1600);
          }).catch(() => {});
        };
      });
      modal.querySelector('#bkDlDoorPngBtn')?.addEventListener('click', () => {
        exportElementAsPng('bkGmbDoorBoard', 'TUHH-GMB-Door-Nameplate.png');
      });
      modal.querySelector('#bkPrintDoorBtn')?.addEventListener('click', () => {
        const el = document.getElementById('bkGmbDoorBoard');
        if (el) {
          printBrandDocument(
            `<div style="max-width:680px;margin:30px auto;">${el.outerHTML}</div>`,
            'TUHH GMB Gate & Office Nameplate',
            '@page { size: A4 landscape; margin: 12mm; }'
          );
        }
      });
      modal.querySelector('#bkDlStandeePngBtn')?.addEventListener('click', () => {
        exportElementAsPng('bkReviewStandee', 'TUHH-Guest-Review-QR-Standee.png');
      });
      modal.querySelector('#bkPrintStandeeBtn')?.addEventListener('click', () => {
        const el = document.getElementById('bkReviewStandee');
        if (el) {
          printBrandDocument(
            `<div style="max-width:460px;margin:24px auto;">${el.outerHTML}</div>`,
            'TUHH Guest Review QR Standee',
            '@page { size: A4 portrait; margin: 14mm; }'
          );
        }
      });
    }

    renderModal();
  };
})(window);
