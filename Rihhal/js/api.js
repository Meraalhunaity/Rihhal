/**
 * RAHHAL - API Service Layer
 * Handles: Aviationstack, OpenWeatherMap, Google Maps Distance Matrix
 * Falls back to mock data when API keys are not configured.
 */

const API_CONFIG = {
  aviationstack: {
    key: 'YOUR_AVIATIONSTACK_KEY', // Replace with your key
    base: 'http://api.aviationstack.com/v1',
  },
  openweather: {
    key: 'YOUR_OPENWEATHERMAP_KEY', // Replace with your key
    base: 'https://api.openweathermap.org/data/2.5',
  },
  googlemaps: {
    key: 'YOUR_GOOGLE_MAPS_KEY', // Replace with your key
  },
};

const USE_MOCK = true; // Set to false when real API keys are configured

// ─────────────────────────────────────────────
// MOCK DATA
// ─────────────────────────────────────────────
const MOCK_FLIGHTS = {
  RJ610: {
    flight_number: 'RJ610',
    airline: { name: 'Royal Jordanian' },
    departure: {
      airport: 'Queen Alia International Airport',
      iata: 'AMM',
      terminal: '1',
      gate: 'A12',
      scheduled: new Date(Date.now() + 6 * 3600 * 1000).toISOString(),
      timezone: 'Asia/Amman',
      city: 'Amman',
      country: 'Jordan',
    },
    arrival: {
      airport: 'Dubai International Airport',
      iata: 'DXB',
      terminal: '2',
      gate: 'C44',
      scheduled: new Date(Date.now() + 9 * 3600 * 1000).toISOString(),
      timezone: 'Asia/Dubai',
      city: 'Dubai',
      country: 'United Arab Emirates',
    },
    flight_status: 'scheduled',
    delay: 0,
  },
  EK903: {
    flight_number: 'EK903',
    airline: { name: 'Emirates' },
    departure: {
      airport: 'Dubai International Airport',
      iata: 'DXB',
      terminal: '3',
      gate: 'B22',
      scheduled: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
      timezone: 'Asia/Dubai',
      city: 'Dubai',
      country: 'United Arab Emirates',
    },
    arrival: {
      airport: 'Heathrow Airport',
      iata: 'LHR',
      terminal: '3',
      gate: 'D10',
      scheduled: new Date(Date.now() + 11 * 3600 * 1000).toISOString(),
      timezone: 'Europe/London',
      city: 'London',
      country: 'United Kingdom',
    },
    flight_status: 'active',
    delay: 15,
  },
  WY101: {
    flight_number: 'WY101',
    airline: { name: 'Oman Air' },
    departure: {
      airport: 'Muscat International Airport',
      iata: 'MCT',
      terminal: '1',
      gate: 'G5',
      scheduled: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
      timezone: 'Asia/Muscat',
      city: 'Muscat',
      country: 'Oman',
    },
    arrival: {
      airport: 'King Khalid International Airport',
      iata: 'RUH',
      terminal: '5',
      gate: 'F8',
      scheduled: new Date(Date.now() + 4.5 * 3600 * 1000).toISOString(),
      timezone: 'Asia/Riyadh',
      city: 'Riyadh',
      country: 'Saudi Arabia',
    },
    flight_status: 'scheduled',
    delay: 0,
  },
};

const MOCK_WEATHER = {
  AMM: { city: 'Amman', temp: 18, feels_like: 16, humidity: 52, wind: 12, description: 'Partly Cloudy', icon: 'cloud-sun', high: 22, low: 14 },
  DXB: { city: 'Dubai', temp: 36, feels_like: 39, humidity: 68, wind: 20, description: 'Sunny & Humid', icon: 'sun', high: 38, low: 30 },
  LHR: { city: 'London', temp: 12, feels_like: 9, humidity: 80, wind: 25, description: 'Overcast', icon: 'cloud', high: 14, low: 8 },
  MCT: { city: 'Muscat', temp: 33, feels_like: 37, humidity: 72, wind: 15, description: 'Sunny', icon: 'sun', high: 35, low: 28 },
  RUH: { city: 'Riyadh', temp: 38, feels_like: 41, humidity: 15, wind: 18, description: 'Clear & Hot', icon: 'sun', high: 40, low: 28 },
};

const MOCK_TRAFFIC = {
  duration: 38,         // minutes
  distance: '24 km',
  status: 'moderate',   // light | moderate | heavy
};

// ─────────────────────────────────────────────
// FLIGHT API
// ─────────────────────────────────────────────
export async function fetchFlight(flightNumber, date) {
  const code = flightNumber.toUpperCase().replace(/\s+/g, '');

  if (USE_MOCK) {
    await _delay(1200);
    const data = MOCK_FLIGHTS[code];
    if (!data) throw new Error('NOT_FOUND');
    return data;
  }

  try {
    const params = new URLSearchParams({
      access_key: API_CONFIG.aviationstack.key,
      flight_iata: code,
      flight_date: date,
    });
    const res = await fetch(`${API_CONFIG.aviationstack.base}/flights?${params}`);
    const json = await res.json();
    if (!json.data || json.data.length === 0) throw new Error('NOT_FOUND');
    return json.data[0];
  } catch (e) {
    if (e.message === 'NOT_FOUND') throw e;
    throw new Error('API_ERROR');
  }
}

// ─────────────────────────────────────────────
// WEATHER API
// ─────────────────────────────────────────────
export async function fetchWeather(iataCode, cityName) {
  if (USE_MOCK) {
    await _delay(800);
    return MOCK_WEATHER[iataCode] || { city: cityName, temp: 25, feels_like: 25, humidity: 50, wind: 10, description: 'Clear', icon: 'sun', high: 28, low: 20 };
  }

  try {
    const params = new URLSearchParams({
      q: cityName
      appid: API_CONFIG.openweather.key,
      units: 'metric',
    });
    const res = await fetch(`${API_CONFIG.openweather.base}/weather?${params}`);
    const json = await res.json();
    if (json.cod !== 200) throw new Error('WEATHER_ERROR');
    return {
      city: json.name,
      temp: Math.round(json.main.temp),
      feels_like: Math.round(json.main.feels_like),
      humidity: json.main.humidity,
      wind: Math.round(json.wind.speed * 3.6),
      description: json.weather[0].description,
      icon: _mapOwmIcon(json.weather[0].icon),
      high: Math.round(json.main.temp_max),
      low: Math.round(json.main.temp_min),
    };
  } catch {
    throw new Error('WEATHER_ERROR');
  }
}

// ─────────────────────────────────────────────
// TRAFFIC / DISTANCE MATRIX API
// ─────────────────────────────────────────────
export async function fetchTrafficToAirport(userLat, userLng, airportIata) {
  if (USE_MOCK) {
    await _delay(600);
    return MOCK_TRAFFIC;
  }

  // Google Maps Distance Matrix API requires a backend proxy in production
  // to protect the API key. This is a direct call for demonstration.
  const AIRPORT_COORDS = {
    AMM: { lat: 31.7226, lng: 35.9932 },
    DXB: { lat: 25.2532, lng: 55.3657 },
    LHR: { lat: 51.4775, lng: -0.4614 },
    MCT: { lat: 23.5931, lng: 58.2844 },
    RUH: { lat: 24.9578, lng: 46.6988 },
  };

  const dest = AIRPORT_COORDS[airportIata];
  if (!dest) return MOCK_TRAFFIC;

  try {
    const params = new URLSearchParams({
      origins: `${userLat},${userLng}`,
      destinations: `${dest.lat},${dest.lng}`,
      key: API_CONFIG.googlemaps.key,
      departure_time: 'now',
      traffic_model: 'best_guess',
    });
    const res = await fetch(`https://maps.googleapis.com/maps/api/distancematrix/json?${params}`);
    const json = await res.json();
    const element = json.rows[0]?.elements[0];
    if (!element || element.status !== 'OK') return MOCK_TRAFFIC;

    const duration = Math.round((element.duration_in_traffic?.value || element.duration.value) / 60);
    return {
      duration,
      distance: element.distance.text,
      status: duration > 60 ? 'heavy' : duration > 35 ? 'moderate' : 'light',
    };
  } catch {
    return MOCK_TRAFFIC;
  }
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
function _delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function _mapOwmIcon(icon) {
  if (icon.startsWith('01')) return 'sun';
  if (icon.startsWith('02') || icon.startsWith('03') || icon.startsWith('04')) return 'cloud-sun';
  if (icon.startsWith('09') || icon.startsWith('10')) return 'cloud-rain';
  if (icon.startsWith('11')) return 'cloud-lightning';
  if (icon.startsWith('13')) return 'snowflake';
  return 'cloud';
}
