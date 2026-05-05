/**
 * RAHHAL - Main Application Controller
 * Orchestrates: search, API fetching, rendering, state management
 */

import { fetchFlight, fetchWeather, fetchTrafficToAirport } from './api.js';
import { buildRecommendations, getGradientTheme } from './recommendationEngine.js';
import { BackgroundAnimator } from './background.js';

// ─────────────────────────────────────────────
// APP STATE
// ─────────────────────────────────────────────
const state = {
  phase: 'search',      // search | loading | dashboard | error
  flight: null,
  originWeather: null,
  destWeather: null,
  traffic: null,
  recommendations: null,
  userLocation: null,
};

// ─────────────────────────────────────────────
// DOM REFS
// ─────────────────────────────────────────────
const $ = (id) => document.getElementById(id);

const dom = {
  searchView:    () => $('search-view'),
  loadingView:   () => $('loading-view'),
  dashboardView: () => $('dashboard-view'),
  errorView:     () => $('error-view'),
  flightInput:   () => $('flight-input'),
  dateInput:     () => $('date-input'),
  searchBtn:     () => $('search-btn'),
  alertBanner:   () => $('alert-banner'),
  alertText:     () => $('alert-text'),
  loadingText:   () => $('loading-text'),
  backBtn:       () => $('back-btn'),
  errorBackBtn:  () => $('error-back-btn'),
};

// ─────────────────────────────────────────────
// BACKGROUND
// ─────────────────────────────────────────────
let animator;

// ─────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────
export function initApp() {
  // Set default date to today
  const today = new Date().toISOString().split('T')[0];
  dom.dateInput().value = today;

  // Start background animation
  animator = new BackgroundAnimator('bg-canvas');
  animator.start();
  animator.setTheme('day');

  // Event listeners
  dom.searchBtn().addEventListener('click', handleSearch);
  dom.flightInput().addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSearch();
  });
  dom.backBtn()?.addEventListener('click', () => showView('search'));
  dom.errorBackBtn()?.addEventListener('click', () => showView('search'));

  // Try to get user's location silently
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        state.userLocation = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      },
      () => { state.userLocation = null; }
    );
  }

  // Animate search card on load
  setTimeout(() => {
    document.querySelector('.search-card')?.classList.add('visible');
  }, 100);
}

// ─────────────────────────────────────────────
// SEARCH HANDLER
// ─────────────────────────────────────────────
async function handleSearch() {
  const rawFlight = dom.flightInput().value.trim();
  const date = dom.dateInput().value;

  if (!rawFlight) {
    shakeInput();
    return;
  }

  showView('loading');
  setLoadingText('Scanning flight routes...');

  try {
    // Step 1: Fetch flight
    const flight = await fetchFlight(rawFlight, date);
    state.flight = flight;
    setLoadingText('Reading the skies for weather...');

    // Step 2: Fetch weather for both cities (parallel)
    const [originWeather, destWeather] = await Promise.all([
      fetchWeather(flight.departure.iata, flight.departure.city),
      fetchWeather(flight.arrival.iata, flight.arrival.city),
    ]);
    state.originWeather = originWeather;
    state.destWeather = destWeather;
    setLoadingText('Checking traffic to the airport...');

    // Step 3: Fetch traffic
    const traffic = await fetchTrafficToAirport(
      state.userLocation?.lat ?? 31.9539,
      state.userLocation?.lng ?? 35.9106,
      flight.departure.iata
    );
    state.traffic = traffic;
    setLoadingText('Building your travel plan...');

    // Step 4: Build recommendations
    state.recommendations = buildRecommendations(flight, originWeather, destWeather, traffic);

    // Set gradient theme based on flight time
    const theme = getGradientTheme(flight.departure.scheduled);
    animator.setTheme(theme);

    // Short pause for UX feel
    await _delay(600);

    renderDashboard();
    showView('dashboard');

  } catch (err) {
    if (err.message === 'NOT_FOUND') {
      showView('error');
    } else {
      console.error(err);
      showView('error');
    }
  }
}

// ─────────────────────────────────────────────
// RENDER DASHBOARD
// ─────────────────────────────────────────────
function renderDashboard() {
  const { flight, originWeather, destWeather, traffic, recommendations } = state;
  const { congestion, departure, clothing } = recommendations;

  // ── Header
  $('dash-flight-number').textContent = flight.flight_number;
  $('dash-airline').textContent = flight.airline.name;
  $('dash-status').textContent = _formatStatus(flight.flight_status, flight.delay);
  $('dash-status').className = `status-badge ${flight.flight_status === 'active' ? 'status-active' : flight.delay > 0 ? 'status-delayed' : 'status-ontime'}`;

  // ── Alert banner
  const alertBanner = dom.alertBanner();
  if (congestion.isPeak) {
    dom.alertText().textContent = `✈ Higher airport traffic expected due to ${congestion.label} — Plan an extra 60 minutes!`;
    alertBanner.classList.add('visible');
  } else if (flight.delay > 0) {
    dom.alertText().textContent = `⚠ Flight delayed by ${flight.delay} minutes. Stay updated.`;
    alertBanner.classList.add('visible');
  } else {
    alertBanner.classList.remove('visible');
  }

  // ── Travel Timeline
  renderTimeline(flight, departure);

  // ── Departure Timer Card
  renderDepartureCard(departure, traffic, congestion);

  // ── Weather Cards
  renderWeatherCards(originWeather, destWeather, flight);

  // ── Clothing Card
  renderClothingCard(clothing);

  // Stagger card animations
  setTimeout(() => {
    document.querySelectorAll('.dash-card').forEach((card, i) => {
      setTimeout(() => card.classList.add('card-visible'), i * 120);
    });
  }, 100);
}

// ── Travel Timeline
function renderTimeline(flight, departure) {
  const sdt = new Date(flight.departure.scheduled);
  const arr = new Date(flight.arrival.scheduled);
  const steps = [
    { icon: '🏠', label: 'Home',        sub: `Leave by ${_formatTime(departure.leaveAt)}`,    done: departure.minutesUntilLeave < 0 },
    { icon: '🚗', label: 'En Route',    sub: `~${departure.travelMinutes} min drive`,          done: false },
    { icon: '🏢', label: 'Airport',     sub: `${flight.departure.airport}`,                   done: false },
    { icon: '✈️', label: 'Takeoff',     sub: `${_formatTime(sdt)} — Terminal ${flight.departure.terminal}`, done: false },
    { icon: '🛬', label: 'Destination', sub: `${_formatTime(arr)} — ${flight.arrival.city}`,  done: false },
  ];

  $('timeline-steps').innerHTML = steps.map((s, i) => `
    <div class="timeline-step ${s.done ? 'step-done' : ''}" style="--step-idx:${i}">
      <div class="step-icon-wrap">
        <div class="step-icon">${s.icon}</div>
        ${i < steps.length - 1 ? '<div class="step-connector"></div>' : ''}
      </div>
      <div class="step-info">
        <div class="step-label">${s.label}</div>
        <div class="step-sub">${s.sub}</div>
      </div>
    </div>
  `).join('');
}

// ── Departure Card
function renderDepartureCard(departure, traffic, congestion) {
  const urgencyMap = {
    late:        { color: '#DC143C', emoji: '🚨', msg: "You should have left already! Head to the airport NOW." },
    now:         { color: '#FF6B35', emoji: '⚡', msg: "Time to go! Grab your bags and head out immediately." },
    soon:        { color: '#F5A623', emoji: '⏰', msg: `Leave within ${departure.minutesUntilLeave} minutes to stay on track.` },
    comfortable: { color: '#2ECC71', emoji: '✅', msg: `You have ${departure.minutesUntilLeave} minutes before you need to leave. Stay relaxed!` },
  };
  const u = urgencyMap[departure.urgency];

  $('depart-leave-time').textContent = _formatTime(departure.leaveAt);
  $('depart-leave-time').style.color = u.color;
  $('depart-emoji').textContent = u.emoji;
  $('depart-message').textContent = u.msg;
  $('depart-message').style.color = u.color;

  const trafficLabel = { light: '🟢 Light Traffic', moderate: '🟡 Moderate Traffic', heavy: '🔴 Heavy Traffic' };
  $('depart-breakdown').innerHTML = `
    <div class="breakdown-row"><span>Drive to Airport</span><span>${departure.travelMinutes} min</span></div>
    <div class="breakdown-row"><span>Airport Buffer</span><span>${departure.bufferMinutes} min (3 hrs)</span></div>
    ${congestion.isPeak ? `<div class="breakdown-row peak-row"><span>Peak Season Extra ⚠</span><span>+${departure.extraMinutes} min</span></div>` : ''}
    <div class="breakdown-row total-row"><span>Total Buffer</span><span>${departure.totalMinutes} min</span></div>
    <div class="traffic-indicator">${trafficLabel[traffic.status]} · ${traffic.distance}</div>
  `;
}

// ── Weather Cards
function renderWeatherCards(originWeather, destWeather, flight) {
  $('weather-origin').innerHTML = _buildWeatherCard(originWeather, flight.departure.iata, 'Origin');
  $('weather-dest').innerHTML   = _buildWeatherCard(destWeather, flight.arrival.iata, 'Destination');
}

function _buildWeatherCard(w, iata, label) {
  const weatherIcons = {
    'sun': '☀️', 'cloud-sun': '⛅', 'cloud': '☁️',
    'cloud-rain': '🌧️', 'cloud-lightning': '⛈️', 'snowflake': '❄️',
  };
  const icon = weatherIcons[w.icon] || '🌡️';
  return `
    <div class="weather-top">
      <div>
        <div class="weather-label">${label}</div>
        <div class="weather-city">${w.city}</div>
        <div class="weather-iata">${iata}</div>
      </div>
      <div class="weather-icon-big">${icon}</div>
    </div>
    <div class="weather-temp">${w.temp}°<span class="weather-unit">C</span></div>
    <div class="weather-desc">${w.description}</div>
    <div class="weather-meta">
      <span>💧 ${w.humidity}%</span>
      <span>💨 ${w.wind} km/h</span>
      <span>↑${w.high}° ↓${w.low}°</span>
    </div>
  `;
}

// ── Clothing Card
function renderClothingCard(clothing) {
  const iconMap = {
    'shirt': '👕', 'jacket': '🧥', 'coat': '🧣', 'pants': '👖',
    'boots': '👢', 'sneakers': '👟', 'sun-hat': '🧢', 'scarf': '🧣',
    'droplets': '💧',
  };
  const deltaArrow = clothing.delta > 0
    ? `<span class="delta-up">+${Math.round(clothing.delta)}°C warmer ↑</span>`
    : clothing.delta < 0
    ? `<span class="delta-down">${Math.round(clothing.delta)}°C cooler ↓</span>`
    : `<span class="delta-same">Similar temperature</span>`;

  $('clothing-strategy').innerHTML = `<p>${clothing.strategy}</p>${deltaArrow}`;
  $('clothing-items').innerHTML = clothing.items.map(item => `
    <div class="clothing-item">
      <div class="clothing-icon">${iconMap[item.icon] || '👚'}</div>
      <div class="clothing-text">
        <div class="clothing-label">${item.label}</div>
        <div class="clothing-note">${item.note}</div>
      </div>
    </div>
  `).join('');

  if (clothing.layered) {
    $('clothing-layered-tip').innerHTML = `
      <div class="layered-tip">
        <span>💡</span> Pro Tip: Wear layers! Airport & plane AC can be intense — easy to remove at your destination.
      </div>`;
  } else {
    $('clothing-layered-tip').innerHTML = '';
  }
}

// ─────────────────────────────────────────────
// VIEW MANAGEMENT
// ─────────────────────────────────────────────
function showView(viewName) {
  ['search-view', 'loading-view', 'dashboard-view', 'error-view'].forEach(id => {
    const el = $(id);
    if (el) el.classList.toggle('view-active', id === `${viewName}-view`);
  });
  state.phase = viewName;
}

// ─────────────────────────────────────────────
// UTILITIES
// ─────────────────────────────────────────────
function shakeInput() {
  const input = dom.flightInput();
  input.classList.add('shake');
  setTimeout(() => input.classList.remove('shake'), 600);
}

function setLoadingText(text) {
  const el = dom.loadingText();
  if (el) el.textContent = text;
}

function _formatTime(dateObj) {
  return new Date(dateObj).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function _formatStatus(status, delay) {
  if (status === 'active') return '✈ In Flight';
  if (delay > 0) return `⚠ Delayed ${delay}m`;
  if (status === 'landed') return '✅ Landed';
  return '🟢 On Schedule';
}

function _delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}
