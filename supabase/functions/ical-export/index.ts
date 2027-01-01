// TUHH iCal export feed for Airbnb import.
// URL: /functions/v1/ical-export/<ROOM_ID>.ics  (must end in .ics for Airbnb)
// Toggle-gated: dates are exported ONLY when the owner has turned ON both
// the global Airbnb date-block toggle AND this property's toggle in CRM
// Settings (app_settings key "airbnb_date_block_toggle"). Default OFF:
// feed is an empty calendar, so no date blocks on Airbnb.
// Exports offline/direct/blocked dates only. Online-Airbnb bookings are
// excluded so Airbnb dates never loop back and block themselves.
// Cancelled and pending/rejected bookings are excluded. No guest data.

function emptyCalendar(roomId: string) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Unique Haven Homes//TUHH Calendar Feed//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:TUHH ${roomId}`,
    'END:VCALENDAR',
  ];
  return new Response(lines.join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="${roomId}.ics"`,
      'Cache-Control': 'no-cache',
    },
  });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const last = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() || '');
  const roomId = (url.searchParams.get('room') || last.replace(/\.ics$/i, '')).trim();
  if (!roomId || roomId === 'ical-export') {
    return new Response('Missing room id', { status: 400 });
  }

  const base = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const headers = { apikey: key, Authorization: `Bearer ${key}` };

  // Owner toggle check. Any failure or missing setting = OFF (empty feed).
  try {
    const sRes = await fetch(
      `${base}/rest/v1/app_settings?select=value&key=eq.airbnb_date_block_toggle&limit=1`,
      { headers },
    );
    if (!sRes.ok) return emptyCalendar(roomId);
    const sRows = await sRes.json();
    let cfg = sRows?.[0]?.value;
    if (typeof cfg === 'string') { try { cfg = JSON.parse(cfg); } catch { cfg = null; } }
    const globalOn = cfg?.global === true;
    const roomOn = cfg?.rooms?.[roomId] === true;
    if (!globalOn || !roomOn) return emptyCalendar(roomId);
  } catch {
    return emptyCalendar(roomId);
  }

  const today = new Date().toISOString().slice(0, 10);
  const q = new URLSearchParams({
    select: 'booking_id,check_in,check_out,booking_mode,verification_status',
    room_id: `eq.${roomId}`,
    is_cancelled: 'neq.true',
    check_out: `gte.${today}`,
    order: 'check_in.asc',
  });
  const res = await fetch(`${base}/rest/v1/guest_register?${q}`, { headers });
  if (!res.ok) return new Response('Feed error', { status: 502 });
  const rows = await res.json();

  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Unique Haven Homes//TUHH Calendar Feed//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:TUHH ${roomId}`,
  ];
  for (const b of rows) {
    if (!b.check_in || !b.check_out) continue;
    if (String(b.booking_mode || '').toLowerCase().includes('airbnb')) continue;
    const vs = String(b.verification_status || '').trim().toLowerCase();
    if (vs === 'rejected' || vs === 'pending' || vs === 'phone_verified') continue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:tuhh-${b.booking_id}@uniquehavenhomesstay.com`,
      `DTSTAMP:${now}`,
      `DTSTART;VALUE=DATE:${b.check_in.replace(/-/g, '')}`,
      `DTEND;VALUE=DATE:${b.check_out.replace(/-/g, '')}`,
      'SUMMARY:Not available',
      'STATUS:CONFIRMED',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return new Response(lines.join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="${roomId}.ics"`,
      'Cache-Control': 'no-cache',
    },
  });
});
