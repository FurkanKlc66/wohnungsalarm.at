// Erzeugt die Stadtseiten der Webseite (genossenschaftswohnung-<stadt>/index.html),
// die Übersicht staedte.html und sitemap.xml.
// Zahlen kommen aus der Datenbank (Funktion city_stats, nur Summen). Keine KI, keine Kosten.
// Läuft täglich per GitHub Action (.github/workflows/stadtseiten.yml), von Hand: node scripts/stadtseiten.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const docs = root;
const SITE = 'https://wohnungsalarm.at';

// Öffentliche Zugangsdaten der App (dieselben, die in der App stecken; nur lesend)
const URL_ = process.env.SUPABASE_URL || 'https://jmrbcryfbgeelvfdwjrd.supabase.co';
const KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImptcmJjcnlmYmdlZWx2ZmR3anJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MjYxNTksImV4cCI6MjExMzEwMjE1OX0.ndmF3kiVitwjWWpnBkYWLuFuhi2asp5fOnPHOlxS740';

const BL = {
  W: ['Wien', 'Wiener Wohnbauförderung'],
  NOE: ['Niederösterreich', 'NÖ Wohnbauförderung'],
  OOE: ['Oberösterreich', 'OÖ Wohnbauförderung'],
  ST: ['Steiermark', 'steirische Wohnbauförderung'],
  S: ['Salzburg', 'Salzburger Wohnbauförderung'],
  K: ['Kärnten', 'Kärntner Wohnbauförderung'],
  B: ['Burgenland', 'burgenländische Wohnbauförderung'],
};

// [Name, Bundesland, lat, lng, Umkreis km]
const CITIES = [
  ['Wien', 'W', 48.2082, 16.3738, 13],
  ['Graz', 'ST', 47.0707, 15.4395, 8],
  ['Linz', 'OOE', 48.3069, 14.2858, 7],
  ['Salzburg', 'S', 47.8095, 13.055, 7],
  ['St. Pölten', 'NOE', 48.2047, 15.6256, 7],
  ['Wiener Neustadt', 'NOE', 47.8151, 16.2465, 6],
  ['Klagenfurt', 'K', 46.6247, 14.3053, 7],
  ['Wels', 'OOE', 48.1575, 14.0289, 6],
  ['Krems', 'NOE', 48.4106, 15.6103, 6],
  ['Mödling', 'NOE', 48.0856, 16.2833, 4],
  ['Baden', 'NOE', 48.0058, 16.2333, 5],
  ['Klosterneuburg', 'NOE', 48.3053, 16.3256, 4],
  ['Steyr', 'OOE', 48.0427, 14.4213, 6],
  ['Amstetten', 'NOE', 48.1229, 14.8721, 6],
  ['Leonding', 'OOE', 48.2792, 14.2528, 4],
  ['Traun', 'OOE', 48.2167, 14.2333, 4],
  ['Kapfenberg', 'ST', 47.4444, 15.2933, 5],
  ['Bruck an der Mur', 'ST', 47.4106, 15.2686, 4],
  ['Leoben', 'ST', 47.3817, 15.0972, 6],
  ['Eisenstadt', 'B', 47.8456, 16.5233, 6],
];

const slugOf = (n) =>
  'genossenschaftswohnung-' +
  n.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/st\. /g, 'st-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const eur = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const km = (a, b) => {
  const r = Math.PI / 180, dLat = (b[2] - a[2]) * r, dLng = (b[3] - a[3]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[2] * r) * Math.cos(b[2] * r) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

async function stats(c) {
  const r = await fetch(`${URL_}/rest/v1/rpc/city_stats`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_lat: c[2], p_lng: c[3], p_km: c[4] }),
  });
  if (!r.ok) throw new Error(`${c[0]}: HTTP ${r.status} ${await r.text()}`);
  return r.json();
}

const head = (title, desc, canonical) => `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
<link rel="stylesheet" href="/style.css">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#CF3A1E">
</head>
<body>
<header class="top"><div class="wrap">
  <a class="logo" href="/"><img src="/favicon.svg" alt="" width="30" height="30">Wohnungsalarm <span>Österreich</span></a>
  <nav class="top" aria-label="Hauptnavigation">
    <a class="hide-sm" href="/#so-gehts">So geht&#39;s</a>
    <a class="hide-sm" href="/staedte.html">Städte</a>
    <a class="hide-sm" href="/#fragen">Fragen</a>
    <a href="/#kontakt">Kontakt</a>
  </nav>
</div></header>
<main>`;

const foot = `</main>
<footer><div class="wrap">
  <p>© ${new Date().getFullYear()} Wohnungsalarm Österreich</p>
  <p><a href="/impressum.html">Impressum</a><a href="/datenschutz.html">Datenschutz</a><a href="/agb.html">AGB</a><a href="/staedte.html">Städte</a><a href="/#kontakt">Kontakt</a></p>
</div></footer>
</body>
</html>
`;

const badges = `<div class="badges">
      <a class="store" aria-disabled="true" role="link"><span><small>Bald im</small>App Store</span></a>
      <a class="store" aria-disabled="true" role="link"><span><small>Bald bei</small>Google Play</span></a>
    </div>`;

function page(c, s, today) {
  const [name, bl] = c;
  const [blName, foerderung] = BL[bl];
  const slug = slugOf(name);
  const n = s.total;
  const nTxt = n === 1 ? '1 freie Genossenschaftswohnung' : `${n} freie Genossenschaftswohnungen`;
  const coopN = s.coop_count ?? s.coops.length;
  const title = n ? `Genossenschaftswohnung ${name} – ${n} freie Wohnungen | Wohnungsalarm` : `Genossenschaftswohnung ${name} | Wohnungsalarm`;
  const desc = n
    ? `Aktuell ${nTxt} in ${name} und Umgebung${s.median_miete ? `, mittlere Miete ${eur(s.median_miete)}` : ''}. Täglich aktualisiert – neue Wohnungen sofort aufs Handy mit Wohnungsalarm.`
    : `Genossenschaftswohnungen in ${name}: Mit Wohnungsalarm bekommst du jede neue freie Wohnung gemeinnütziger Bauträger sofort aufs Handy.`;
  const near = CITIES.filter((x) => x !== c).sort((a, b) => km(c, a) - km(c, b)).slice(0, 6);
  const tiles = [
    [n, n === 1 ? 'freie Wohnung' : 'freie Wohnungen'],
    s.median_miete ? [eur(s.median_miete), 'mittlere Miete'] : null,
    s.median_eigenmittel ? [eur(s.median_eigenmittel), 'mittl. Eigenmittel'] : s.median_kaufpreis ? [eur(s.median_kaufpreis), 'mittl. Kaufpreis'] : null,
  ].filter(Boolean);
  const z = s.zimmer;
  const rooms = [['1 Zimmer', z['1']], ['2 – 2,5 Zimmer', z['2']], ['3 – 3,5 Zimmer', z['3']], ['4 Zimmer und mehr', z['4']]].filter((r) => r[1] > 0);

  return `${head(title, desc, `${SITE}/${slug}/`)}
<section class="hero"><div class="wrap">
  <div>
    <p class="bc"><a href="/">Österreich</a> › ${blName === name ? '' : `${esc(blName)} › `}${esc(name)}</p>
    <h1>Genossenschafts&shy;wohnung in <em>${esc(name)}</em></h1>
    <p class="lead">${
      n
        ? `Aktuell <strong>${nTxt}</strong> in ${esc(name)} und Umgebung (${c[4]} km) von ${coopN} gemeinnützigen Bauträger${coopN === 1 ? '' : 'n'} – automatisch geprüft.`
        : `Gerade ist in ${esc(name)} keine Genossenschaftswohnung frei. Das ändert sich oft schnell.`
    } Mit der App bekommst du jede neue passende Wohnung sofort aufs Handy.</p>
    <div class="stats">${tiles.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    <p class="upd">Stand: ${today} · wird täglich aktualisiert</p>
    ${badges}
  </div>
</div></section>
${
  n
    ? `
<section class="alt"><div class="wrap">
  <h2>Wer in ${esc(name)} gerade Wohnungen anbietet</h2>
  <ul class="rows">
${s.coops.map((x) => `    <li><span>${esc(x.name)}</span><b>${x.n === 1 ? '1 Wohnung' : `${x.n} Wohnungen`}</b></li>`).join('\n')}
  </ul>
  ${rooms.length ? `<h2 class="mt">Nach Zimmern</h2>
  <ul class="rows">
${rooms.map(([l, v]) => `    <li><span>${l}</span><b>${v}</b></li>`).join('\n')}
  </ul>` : ''}
  ${s.kauf ? `<p class="note">Davon ${s.kauf === 1 ? 'ist 1 Wohnung' : `sind ${s.kauf} Wohnungen`} zum Kaufen${s.median_kaufpreis ? ` (mittlerer Kaufpreis ${eur(s.median_kaufpreis)})` : ''}.</p>` : ''}
</div></section>`
    : ''
}
<section><div class="wrap narrow">
  <h2>So bekommst du eine Genossenschaftswohnung in ${esc(name)}</h2>
  <p>Wohnungen gemeinnütziger Bauvereinigungen sind meist deutlich günstiger als freie Mietwohnungen. Viele sind mit der ${foerderung} gebaut, dafür gelten Einkommensgrenzen und man braucht beim Einzug einen Finanzierungsbeitrag (Eigenmittel), den man beim Auszug großteils zurückbekommt.</p>
  <p>Frei werdende Wohnungen in ${esc(name)} sind oft nach wenigen Tagen vergeben. Wer jeden Tag die Webseiten aller Bauträger durchklickt, verliert viel Zeit. Mit Wohnungsalarm stellst du einmal Ort, Umkreis, Zimmer und Budget ein und bekommst jede neue passende Wohnung sofort als Nachricht – mit Miete, Eigenmitteln, Fläche und dem Link zum Bauträger.</p>
  <h2 class="mt">Häufige Fragen</h2>
  <div class="faq">
    <details><summary>Wie viele Genossenschaftswohnungen sind in ${esc(name)} frei?</summary><p>${n ? `Heute (${today}) sind es ${n} im Umkreis von ${c[4]} km.` : 'Heute ist keine frei.'} Die Zahl wird jeden Tag neu berechnet.</p></details>
    <details><summary>Was kostet eine Genossenschaftswohnung in ${esc(name)}?</summary><p>${s.median_miete ? `Die mittlere Monatsmiete der freien Wohnungen liegt bei ${eur(s.median_miete)}${s.median_eigenmittel ? `, die mittleren Eigenmittel bei ${eur(s.median_eigenmittel)}` : ''}.` : 'Das hängt stark von Größe, Lage und Förderung ab.'} Genaue Zahlen siehst du bei jeder Wohnung in der App.</p></details>
    <details><summary>Muss ich mich bei jeder Genossenschaft anmelden?</summary><p>Beworben oder vorgemerkt wird direkt beim Bauträger. Wohnungsalarm sagt dir, wo gerade etwas frei ist, und führt dich mit einem Tipp zum Angebot.</p></details>
  </div>
  <h2 class="mt">Auch in der Nähe</h2>
  <p class="cities">${near.map((x) => `<a href="/${slugOf(x[0])}/">${esc(x[0])}</a>`).join('')}<a href="/staedte.html">Alle Städte</a></p>
</div></section>
${foot}`;
}

function overview(rows, today) {
  return `${head('Genossenschaftswohnungen nach Stadt | Wohnungsalarm', 'Freie Genossenschaftswohnungen in den größten Städten Österreichs – täglich aktualisiert.', `${SITE}/staedte.html`)}
<section><div class="wrap narrow">
  <h1>Genossenschafts&shy;wohnungen nach Stadt</h1>
  <p class="lead">Freie Wohnungen gemeinnütziger Bauträger in und um die größten Städte Österreichs. Stand: ${today}.</p>
  <ul class="rows">
${rows.map(([c, s]) => `    <li><a href="/${slugOf(c[0])}/">${esc(c[0])}</a><b>${s.total === 1 ? '1 Wohnung' : `${s.total} Wohnungen`}</b></li>`).join('\n')}
  </ul>
</div></section>
${foot}`;
}

const today = new Intl.DateTimeFormat('de-AT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Vienna' }).format(new Date());
const rows = [];
for (const c of CITIES) rows.push([c, await stats(c)]);
for (const [c, s] of rows) {
  const dir = path.join(docs, slugOf(c[0]));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page(c, s, today));
}
fs.writeFileSync(path.join(docs, 'staedte.html'), overview(rows, today));
const urls = ['/', '/staedte.html', ...CITIES.map((c) => `/${slugOf(c[0])}/`), '/impressum.html', '/datenschutz.html', '/agb.html'];
fs.writeFileSync(
  path.join(docs, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`,
);
console.log(rows.map(([c, s]) => `${c[0]}: ${s.total}`).join(', '));
