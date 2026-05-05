s/* RAHHAL - All-in-one script (no ES modules, works over file://) */

// ── API Config ──
const API_CONFIG = {
  aviationstack: {
    key: '88cd1468d1862d203c363ada67665060',
    base: 'http://api.aviationstack.com/v1'
  },
  visualcrossing: {
    key: '7L8H4985KSZM5AV349CKUM57K',
    base: 'https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline'
  },
  openrouteservice: {
    key: 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6Ijg3ZDY4YjZmY2YyMDQ3MWY4Yjk2OTc4ZmZlZjkxNjZmIiwiaCI6Im11cm11cjY0In0=',
    base: 'https://api.openrouteservice.org/v2/directions/driving-car'
  }
};
const USE_MOCK = true;


// ── Mock Data ──
const MOCK_FLIGHTS = {
  RJ610: { flight_number: 'RJ610', airline: { name: 'Royal Jordanian' }, departure: { airport: 'Queen Alia International Airport', iata: 'AMM', terminal: '1', gate: 'A12', scheduled: new Date(Date.now() + 6 * 3600000).toISOString(), city: 'Amman' }, arrival: { airport: 'Dubai International Airport', iata: 'DXB', terminal: '2', gate: 'C44', scheduled: new Date(Date.now() + 9 * 3600000).toISOString(), city: 'Dubai' }, flight_status: 'scheduled', delay: 0 },
  EK903: { flight_number: 'EK903', airline: { name: 'Emirates' }, departure: { airport: 'Dubai International Airport', iata: 'DXB', terminal: '3', gate: 'B22', scheduled: new Date(Date.now() + 4 * 3600000).toISOString(), city: 'Dubai' }, arrival: { airport: 'Heathrow Airport', iata: 'LHR', terminal: '3', gate: 'D10', scheduled: new Date(Date.now() + 11 * 3600000).toISOString(), city: 'London' }, flight_status: 'active', delay: 15 },
  WY101: { flight_number: 'WY101', airline: { name: 'Oman Air' }, departure: { airport: 'Muscat International Airport', iata: 'MCT', terminal: '1', gate: 'G5', scheduled: new Date(Date.now() + 2 * 3600000).toISOString(), city: 'Muscat' }, arrival: { airport: 'King Khalid International Airport', iata: 'RUH', terminal: '5', gate: 'F8', scheduled: new Date(Date.now() + 4.5 * 3600000).toISOString(), city: 'Riyadh' }, flight_status: 'scheduled', delay: 0 },
};
const MOCK_WEATHER = {
  AMM: { city: 'Amman', temp: 18, feels_like: 16, humidity: 52, wind: 12, description: 'Partly Cloudy', icon: 'cloud-sun', high: 22, low: 14 },
  DXB: { city: 'Dubai', temp: 36, feels_like: 39, humidity: 68, wind: 20, description: 'Sunny & Humid', icon: 'sun', high: 38, low: 30 },
  LHR: { city: 'London', temp: 12, feels_like: 9, humidity: 80, wind: 25, description: 'Overcast', icon: 'cloud', high: 14, low: 8 },
  MCT: { city: 'Muscat', temp: 33, feels_like: 37, humidity: 72, wind: 15, description: 'Sunny', icon: 'sun', high: 35, low: 28 },
  RUH: { city: 'Riyadh', temp: 38, feels_like: 41, humidity: 15, wind: 18, description: 'Clear & Hot', icon: 'sun', high: 40, low: 28 },
};
const MOCK_TRAFFIC = { duration: 38, distance: '24 km', status: 'moderate' };

// ── API Helpers ──
function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

async function fetchFlight(code) {
  if (USE_MOCK) { await delay(1200); const d = MOCK_FLIGHTS[code.toUpperCase()]; if (!d) throw new Error('NOT_FOUND'); return d; }

  // Try 1: Search by flight_iata (e.g., RJ610)
  let res = await fetch(`${API_CONFIG.aviationstack.base}/flights?access_key=${API_CONFIG.aviationstack.key}&flight_iata=${code}`);
  let json = await res.json();

  // Try 2: If nothing found, try splitting the code (e.g., EK 201)
  if (!json.data || json.data.length === 0) {
    const match = code.match(/^([A-Z]{2,3})(\d+)$/i);
    if (match) {
      const airline = match[1];
      const num = match[2];
      res = await fetch(`${API_CONFIG.aviationstack.base}/flights?access_key=${API_CONFIG.aviationstack.key}&airline_iata=${airline}&flight_number=${num}`);
      json = await res.json();
    }
  }

  if (!json.data || json.data.length === 0) throw new Error('NOT_FOUND');

  // Ensure we have at least basic coordinate data or defaults
  const flight = json.data[0];
  if (!flight.departure.latitude) {
    // Default AMM coordinates if missing for Amman flights
    if (flight.departure.iata === 'AMM') {
      flight.departure.latitude = 31.7226;
      flight.departure.longitude = 35.9932;
    }
  }
  return flight;
}

async function fetchWeather(iata, city) {
  if (USE_MOCK) { await delay(600); return MOCK_WEATHER[iata] || { city, temp: 25, feels_like: 25, humidity: 50, wind: 10, description: 'Clear', icon: 'sun', high: 28, low: 20 }; }

  let res, json;
  try {
    // Try city first
    res = await fetch(`${API_CONFIG.visualcrossing.base}/${city}?key=${API_CONFIG.visualcrossing.key}&unitGroup=metric&include=current`);
    json = await res.json();
    if (!json.currentConditions) throw new Error('Retry with IATA');
  } catch (e) {
    // Fallback to IATA code
    res = await fetch(`${API_CONFIG.visualcrossing.base}/${iata}?key=${API_CONFIG.visualcrossing.key}&unitGroup=metric&include=current`);
    json = await res.json();
  }

  if (!json.currentConditions) throw new Error('WEATHER_ERROR');

  const curr = json.currentConditions;
  return {
    city: city || iata,
    temp: Math.round(curr.temp),
    feels_like: Math.round(curr.feelslike || curr.temp),
    humidity: curr.humidity,
    wind: Math.round(curr.windspeed),
    description: curr.conditions,
    icon: curr.icon.includes('cloud') ? 'cloud' : curr.icon.includes('rain') ? 'cloud-rain' : 'sun',
    high: Math.round(json.days[0].tempmax),
    low: Math.round(json.days[0].tempmin)
  };
}

async function fetchTraffic(lat, lon) {
  if (USE_MOCK) { await delay(400); return MOCK_TRAFFIC; }

  // If we don't have coordinates, we can't get real traffic. Return mock as fallback.
  if (!lat || !lon) {
    console.warn('Missing coordinates for traffic lookup. Using default values.');
    return MOCK_TRAFFIC;
  }

  const start = '35.9231,31.9522'; // Amman (Downtown)
  const end = `${lon},${lat}`;

  try {
    const res = await fetch(`${API_CONFIG.openrouteservice.base}?start=${start}&end=${end}`, {
      headers: { 'Authorization': API_CONFIG.openrouteservice.key }
    });
    const json = await res.json();
    if (!json.features || json.features.length === 0) return MOCK_TRAFFIC;

    const summary = json.features[0].properties.summary;
    return {
      duration: Math.round(summary.duration / 60),
      distance: (summary.distance / 1000).toFixed(1) + ' km',
      status: (summary.duration / 60) > 45 ? 'heavy' : 'moderate'
    };
  } catch (e) {
    console.error('Traffic API error:', e);
    return MOCK_TRAFFIC;
  }
}

// ── Recommendation Engine ──
const PEAK_PERIODS = [
  { label: 'Eid Al-Fitr', startMD: '03-29', endMD: '04-05' },
  { label: 'Eid Al-Adha', startMD: '06-05', endMD: '06-12' },
  { label: 'Christmas & New Year', startMD: '12-22', endMD: '01-03' },
  { label: 'Summer Holiday', startMD: '06-20', endMD: '09-01' },
];
function mdToN(md) { const [m, d] = md.split('-').map(Number); return m * 31 + d; }
function checkCongestion(iso) {
  const d = new Date(iso), md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, t = mdToN(md);
  for (const p of PEAK_PERIODS) { let s = mdToN(p.startMD), e = mdToN(p.endMD); if (s > e ? (t >= s || t <= e) : (t >= s && t <= e)) return { isPeak: true, label: p.label, extraMinutes: 60 }; }
  return { isPeak: false, label: null, extraMinutes: 0 };
}
function calcDeparture(iso, travelMins, congestion) {
  const sdt = new Date(iso), buffer = 180, total = travelMins + buffer + congestion.extraMinutes;
  const leaveAt = new Date(sdt - total * 60000), now = new Date(), minsLeft = Math.round((leaveAt - now) / 60000);
  let urgency = minsLeft < 0 ? 'late' : minsLeft < 20 ? 'now' : minsLeft < 60 ? 'soon' : 'comfortable';
  return { leaveAt, minutesUntilLeave: minsLeft, bufferMinutes: buffer, travelMinutes: travelMins, extraMinutes: congestion.extraMinutes, totalMinutes: total, urgency, scheduledDeparture: sdt };
}
function getClothing(orig, dest) {
  const delta = dest.temp - orig.temp, items = [];
  let strategy = '', layered = false;
  if (Math.abs(delta) >= 10) {
    layered = true;
    if (delta > 0) { strategy = `Flying from ${orig.city} (${orig.temp}°C) to warmer ${dest.city} (${dest.temp}°C).`; items.push({ icon: '🧥', label: 'Light jacket or cardigan', note: 'For the cool airport & plane' }, { icon: '👕', label: 'Light breathable top', note: 'Perfect at destination' }, { icon: '👖', label: 'Comfortable trousers', note: 'Easy to adjust layers' }); }
    else { strategy = `Flying from ${orig.city} (${orig.temp}°C) to cooler ${dest.city} (${dest.temp}°C).`; items.push({ icon: '🧥', label: 'Warm coat', note: 'Essential at destination' }, { icon: '👕', label: 'Warm base layer', note: 'Wear underneath' }, { icon: '👢', label: 'Closed-toe shoes', note: 'For colder weather' }); }
  } else if (dest.temp > 30) { strategy = `Hot weather in ${dest.city} (${dest.temp}°C). Dress light!`; items.push({ icon: '👕', label: 'Breathable fabrics (linen/cotton)', note: 'Avoid dark colors' }, { icon: '🧢', label: 'Hat & sunglasses', note: 'Sun protection' }, { icon: '👟', label: 'Light footwear', note: 'Sandals or breathable shoes' }); }
  else if (dest.temp < 10) { strategy = `Cold weather in ${dest.city} (${dest.temp}°C).`; items.push({ icon: '🧥', label: 'Heavy winter coat', note: 'Required outdoors' }, { icon: '🧣', label: 'Scarf, gloves, beanie', note: 'Cold accessories' }, { icon: '👢', label: 'Warm waterproof boots', note: 'Rain/snow possible' }); }
  else { strategy = `Mild weather at both ends. Dress comfortably.`; items.push({ icon: '👕', label: 'Comfortable casual outfit', note: 'Layers optional' }, { icon: '👟', label: 'Comfortable walking shoes', note: 'Airport-friendly' }); }
  if (dest.humidity > 75) items.push({ icon: '💧', label: 'Moisture-wicking fabrics', note: `Humidity ${dest.humidity}% — avoid synthetics` });
  return { strategy, items, layered, delta };
}
function getTheme(iso) { const h = new Date(iso).getHours(); return h >= 5 && h < 8 ? 'sunrise' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'sunset' : 'night'; }

// ── Anti-Gravity Background ──
const PLANE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M60 30L10 6l8 22H6l-4 4 12 4-4 12 6-4 6 10 4-14h14l-8 22z" fill="white" opacity="0.9"/>
</svg>`;

const floaters = [];
function initBackground() {
  const canvas = document.getElementById('bg-canvas');
  const count = 22;
  for (let i = 0; i < count; i++) {
    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'position:absolute;pointer-events:none;';
    wrapper.innerHTML = PLANE_SVG;
    const size = 14 + Math.random() * 28; // tiny: 14–42px
    wrapper.firstChild.style.cssText = `width:${size}px;height:${size}px;display:block;filter:drop-shadow(0 2px 6px rgba(0,0,0,0.15));`;
    wrapper.style.left = Math.random() * 100 + 'vw';
    wrapper.style.top = Math.random() * 100 + 'vh';
    wrapper.style.opacity = 0.15 + Math.random() * 0.55;
    canvas.appendChild(wrapper);
    floaters.push({
      el: wrapper,
      x: parseFloat(wrapper.style.left),
      y: parseFloat(wrapper.style.top),
      vx: (Math.random() - 0.5) * 0.014,
      vy: (Math.random() - 0.5) * 0.009,
      rot: Math.random() * 360,
      rotV: (Math.random() - 0.5) * 0.05,
      dX: Math.random() * Math.PI * 2,
      dY: Math.random() * Math.PI * 2,
      dS: 0.0003 + Math.random() * 0.0006,
    });
  }
  requestAnimationFrame(animateBackground);
}
function animateBackground(t) {
  floaters.forEach(f => {
    f.x += f.vx + Math.sin(t * f.dS + f.dX) * .005;
    f.y += f.vy + Math.cos(t * f.dS + f.dY) * .004;
    f.rot += f.rotV;
    if (f.x > 110) f.x = -15; if (f.x < -15) f.x = 110;
    if (f.y > 110) f.y = -15; if (f.y < -15) f.y = 110;
    f.el.style.left = f.x + 'vw'; f.el.style.top = f.y + 'vh';
    f.el.style.transform = `rotate(${f.rot}deg)`;
  });
  requestAnimationFrame(animateBackground);
}

// ── DOM Helpers ──
const $ = id => document.getElementById(id);
function showView(name) {
  ['search-view', 'loading-view', 'dashboard-view', 'error-view'].forEach(id => $(id).classList.toggle('view-active', id === name + '-view'));
}
function setLoadingText(t) { $('loading-text').textContent = t; }
function formatTime(d) { return new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }

// ── Render Functions ──
function renderTimeline(flight, dep) {
  const sdt = new Date(flight.departure.scheduled), arr = new Date(flight.arrival.scheduled);
  const steps = [
    { icon: '🏠', label: 'Home', sub: `Leave by ${formatTime(dep.leaveAt)}` },
    { icon: '🚗', label: 'En Route', sub: `~${dep.travelMinutes} min drive` },
    { icon: '🏢', label: 'Airport', sub: flight.departure.airport },
    { icon: '✈️', label: 'Takeoff', sub: `${formatTime(sdt)} — Terminal ${flight.departure.terminal}` },
    { icon: '🛬', label: 'Destination', sub: `${formatTime(arr)} — ${flight.arrival.city}` },
  ];
  $('timeline-steps').innerHTML = steps.map((s, i) => `
    <div class="timeline-step" style="--step-idx:${i}">
      <div class="step-icon-wrap">
        <div class="step-icon">${s.icon}</div>
        ${i < steps.length - 1 ? '<div class="step-connector"></div>' : ''}
      </div>
      <div class="step-info"><div class="step-label">${s.label}</div><div class="step-sub">${s.sub}</div></div>
    </div>`).join('');
}
function renderDepart(dep, traffic, cong) {
  const u = { late: { c: '#DC143C', e: '🚨', m: "Head to the airport NOW!" }, now: { c: '#FF6B35', e: '⚡', m: "Time to go! Leave immediately." }, soon: { c: '#F5A623', e: '⏰', m: `Leave within ${dep.minutesUntilLeave} minutes!` }, comfortable: { c: '#2ECC71', e: '✅', m: `${dep.minutesUntilLeave} mins before you need to leave.` } }[dep.urgency];
  $('depart-leave-time').textContent = formatTime(dep.leaveAt);
  $('depart-leave-time').style.color = u.c;
  $('depart-emoji').textContent = u.e;
  $('depart-message').textContent = u.m;
  $('depart-message').style.color = u.c;
  const tl = { light: '🟢 Light', moderate: '🟡 Moderate', heavy: '🔴 Heavy' }[traffic.status];
  $('depart-breakdown').innerHTML = `
    <div class="breakdown-row"><span>Drive to Airport</span><span>${dep.travelMinutes} min</span></div>
    <div class="breakdown-row"><span>Airport Buffer</span><span>${dep.bufferMinutes} min (3 hrs)</span></div>
    ${cong.isPeak ? `<div class="breakdown-row peak-row"><span>Peak Season ⚠</span><span>+${dep.extraMinutes} min</span></div>` : ''}
    <div class="breakdown-row total-row"><span>Total Buffer</span><span>${dep.totalMinutes} min</span></div>
    <div class="traffic-indicator">${tl} Traffic · ${traffic.distance}</div>`;
}
function weatherCard(w, iata, label) {
  const icons = { sun: '☀️', 'cloud-sun': '⛅', cloud: '☁️', 'cloud-rain': '🌧️', 'cloud-lightning': '⛈️', snowflake: '❄️' };
  return `<div class="weather-top"><div><div class="weather-label">${label}</div><div class="weather-city">${w.city}</div><div class="weather-iata">${iata}</div></div><div class="weather-icon-big">${icons[w.icon] || '🌡️'}</div></div><div class="weather-temp">${w.temp}°<span class="weather-unit">C</span></div><div class="weather-desc">${w.description}</div><div class="weather-meta"><span>💧 ${w.humidity}%</span><span>💨 ${w.wind} km/h</span><span>↑${w.high}° ↓${w.low}°</span></div>`;
}
function renderClothing(cl) {
  const arrow = cl.delta > 10 ? `<span class="delta-up">+${Math.round(cl.delta)}°C warmer ↑</span>` : cl.delta < -10 ? `<span class="delta-down">${Math.round(cl.delta)}°C cooler ↓</span>` : `<span class="delta-same">Similar temperature</span>`;
  $('clothing-strategy').innerHTML = `<p>${cl.strategy}</p>${arrow}`;
  $('clothing-items').innerHTML = cl.items.map(it => `<div class="clothing-item"><div class="clothing-icon">${it.icon}</div><div class="clothing-text"><div class="clothing-label">${it.label}</div><div class="clothing-note">${it.note}</div></div></div>`).join('');
  $('clothing-layered-tip').innerHTML = cl.layered ? `<div class="layered-tip"><span>💡</span> Pro Tip: Wear layers! Airport AC can be intense — easy to remove at destination.</div>` : '';
}

// ── Main Search Handler ──
async function handleSearch() {
  const code = $('flight-input').value.trim().toUpperCase().replace(/\s/g, '');
  if (!code) { $('flight-input').classList.add('shake'); setTimeout(() => $('flight-input').classList.remove('shake'), 600); return; }
  showView('loading');
  try {
    setLoadingText('Scanning flight routes...');
    const flight = await fetchFlight(code);
    setLoadingText('Reading the skies for weather...');
    const [ow, dw] = await Promise.all([fetchWeather(flight.departure.iata, flight.departure.city), fetchWeather(flight.arrival.iata, flight.arrival.city)]);
    setLoadingText('Checking traffic to the airport...');
    const traffic = await fetchTraffic(flight.departure.latitude, flight.departure.longitude);
    setLoadingText('Building your travel plan...');
    const cong = checkCongestion(flight.departure.scheduled);
    const dep = calcDeparture(flight.departure.scheduled, traffic.duration, cong);
    const clothing = getClothing(ow, dw);
    await delay(500);

    // Set gradient theme
    document.documentElement.setAttribute('data-theme', getTheme(flight.departure.scheduled));

    // Populate header
    $('dash-flight-number').textContent = flight.flight_number;
    $('dash-airline').textContent = flight.airline.name;
    const statusText = flight.flight_status === 'active' ? '✈ In Flight' : flight.delay > 0 ? `⚠ Delayed ${flight.delay}m` : '🟢 On Schedule';
    const statusClass = flight.flight_status === 'active' ? 'status-active' : flight.delay > 0 ? 'status-delayed' : 'status-ontime';
    $('dash-status').textContent = statusText; $('dash-status').className = 'status-badge ' + statusClass;

    // Alert banner
    const banner = $('alert-banner');
    if (cong.isPeak) { $('alert-text').textContent = `✈ Higher airport traffic expected due to ${cong.label} — Plan an extra 60 minutes!`; banner.classList.add('visible'); }
    else if (flight.delay > 0) { $('alert-text').textContent = `⚠ Flight delayed by ${flight.delay} minutes. Stay updated.`; banner.classList.add('visible'); }
    else { banner.classList.remove('visible'); }

    renderTimeline(flight, dep);
    renderDepart(dep, traffic, cong);
    $('weather-origin').innerHTML = weatherCard(ow, flight.departure.iata, 'Origin');
    $('weather-dest').innerHTML = weatherCard(dw, flight.arrival.iata, 'Destination');
    renderClothing(clothing);

    showView('dashboard');
    setTimeout(() => { document.querySelectorAll('.dash-card').forEach((c, i) => setTimeout(() => c.classList.add('card-visible'), i * 120)); }, 100);

  } catch (e) {
    showView('error');
  }
}

// ── Init ──
window.tryExample = function (code) { $('flight-input').value = code; $('flight-input').focus(); };

document.addEventListener('DOMContentLoaded', () => {
  $('date-input').value = new Date().toISOString().split('T')[0];
  initBackground();
  $('search-btn').addEventListener('click', handleSearch);
  $('flight-input').addEventListener('keydown', e => { if (e.key === 'Enter') handleSearch(); });
  $('back-btn').addEventListener('click', () => { showView('search'); document.documentElement.setAttribute('data-theme', 'day'); });
  $('error-back-btn').addEventListener('click', () => showView('search'));
  setTimeout(() => document.querySelector('.search-card')?.classList.add('visible'), 100);
});
