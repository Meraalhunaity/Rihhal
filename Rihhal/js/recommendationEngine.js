/**
 * RAHHAL - Recommendation Engine
 * Calculates: Clothing advice, Departure timing, Congestion factor
 */

// ─────────────────────────────────────────────
// HOLIDAY / CONGESTION CALENDAR
// ─────────────────────────────────────────────
const PEAK_PERIODS = [
  // Format: { label, startMD, endMD }  (MM-DD)
  { label: 'Eid Al-Fitr',   startMD: '03-29', endMD: '04-05' },
  { label: 'Eid Al-Adha',   startMD: '06-05', endMD: '06-12' },
  { label: 'Christmas & New Year', startMD: '12-22', endMD: '01-03' },
  { label: 'Summer School Holiday', startMD: '06-20', endMD: '09-01' },
  { label: 'National Day Season',   startMD: '11-28', endMD: '12-05' },
];

function _toMD(dateStr) {
  const d = new Date(dateStr);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${mm}-${dd}`;
}

function _mdToMinutes(md) {
  const [m, d] = md.split('-').map(Number);
  return m * 31 + d;
}

function checkCongestion(dateStr) {
  const md = _toMD(dateStr);
  const target = _mdToMinutes(md);

  for (const period of PEAK_PERIODS) {
    let start = _mdToMinutes(period.startMD);
    let end = _mdToMinutes(period.endMD);

    // Handle year-wrap (e.g., Dec 22 → Jan 03)
    if (start > end) {
      if (target >= start || target <= end) {
        return { isPeak: true, label: period.label, extraMinutes: 60 };
      }
    } else if (target >= start && target <= end) {
      return { isPeak: true, label: period.label, extraMinutes: 60 };
    }
  }
  return { isPeak: false, label: null, extraMinutes: 0 };
}

// ─────────────────────────────────────────────
// DEPARTURE TIMER
// ─────────────────────────────────────────────
export function calculateDeparture(scheduledDepartureISO, travelMinutes, congestion) {
  const sdt = new Date(scheduledDepartureISO);
  const bufferMinutes = 180; // 3-hour standard airport buffer
  const totalMinutes = travelMinutes + bufferMinutes + congestion.extraMinutes;

  const leaveAt = new Date(sdt.getTime() - totalMinutes * 60 * 1000);
  const now = new Date();
  const minutesUntilLeave = Math.round((leaveAt - now) / 60000);

  let urgency = 'comfortable'; // comfortable | soon | now | late
  if (minutesUntilLeave < 0) urgency = 'late';
  else if (minutesUntilLeave < 20) urgency = 'now';
  else if (minutesUntilLeave < 60) urgency = 'soon';

  return {
    leaveAt,
    minutesUntilLeave,
    bufferMinutes,
    travelMinutes,
    extraMinutes: congestion.extraMinutes,
    totalMinutes,
    urgency,
    scheduledDeparture: sdt,
  };
}

// ─────────────────────────────────────────────
// CLOTHING RECOMMENDATIONS
// ─────────────────────────────────────────────
export function getClothingRecommendation(originWeather, destWeather) {
  const delta = destWeather.temp - originWeather.temp;
  const destTemp = destWeather.temp;
  const originTemp = originWeather.temp;

  const items = [];
  let strategy = '';
  let layered = false;

  // Big temperature swing — recommend layering
  if (Math.abs(delta) >= 10) {
    layered = true;
    if (delta > 0) {
      // Flying to somewhere hotter
      strategy = `You're flying from ${originWeather.city} (${originTemp}°C) to much warmer ${destWeather.city} (${destTemp}°C).`;
      items.push({ icon: 'shirt', label: 'Light breathable top', note: 'Wear at destination' });
      items.push({ icon: 'jacket', label: 'Light jacket or cardigan', note: 'For the cool airport & plane' });
      items.push({ icon: 'pants', label: 'Comfortable trousers or shorts', note: 'Easy to pack layers' });
    } else {
      // Flying to somewhere colder
      strategy = `You're flying from ${originWeather.city} (${originTemp}°C) to cooler ${destWeather.city} (${destTemp}°C).`;
      items.push({ icon: 'jacket', label: 'Warm jacket or coat', note: 'Essential at destination' });
      items.push({ icon: 'shirt', label: 'Warm base layer', note: 'Wear underneath' });
      items.push({ icon: 'boots', label: 'Closed-toe shoes', note: 'For colder weather' });
    }
  } else if (destTemp > 30) {
    strategy = `It will be hot in ${destWeather.city} (${destTemp}°C). Dress light.`;
    items.push({ icon: 'shirt', label: 'Breathable fabrics (linen/cotton)', note: 'Avoid dark colors' });
    items.push({ icon: 'sun-hat', label: 'Hat & sunglasses', note: 'Sun protection essential' });
    items.push({ icon: 'sneakers', label: 'Light open footwear', note: 'Sandals or breathable shoes' });
  } else if (destTemp < 10) {
    strategy = `Expect cold weather in ${destWeather.city} (${destTemp}°C).`;
    items.push({ icon: 'coat', label: 'Heavy winter coat', note: 'Required for outdoor comfort' });
    items.push({ icon: 'scarf', label: 'Scarf, gloves, beanie', note: 'Cold-weather accessories' });
    items.push({ icon: 'boots', label: 'Warm waterproof boots', note: 'Rain/snow possible' });
  } else {
    strategy = `Mild weather at both ends. Dress comfortably.`;
    items.push({ icon: 'shirt', label: 'Comfortable casual outfit', note: 'Layers optional' });
    items.push({ icon: 'sneakers', label: 'Comfortable walking shoes', note: 'Airport-friendly' });
  }

  // Humidity advice
  if (destWeather.humidity > 75) {
    items.push({ icon: 'droplets', label: 'Moisture-wicking fabrics', note: `Humidity at ${destWeather.humidity}% — avoid synthetics` });
  }

  return { strategy, items, layered, delta };
}

// ─────────────────────────────────────────────
// FULL RECOMMENDATION BUNDLE
// ─────────────────────────────────────────────
export function buildRecommendations(flight, originWeather, destWeather, traffic) {
  const congestion = checkCongestion(flight.departure.scheduled);
  const departure = calculateDeparture(flight.departure.scheduled, traffic.duration, congestion);
  const clothing = getClothingRecommendation(originWeather, destWeather);

  return { congestion, departure, clothing };
}

// ─────────────────────────────────────────────
// TIME-BASED GRADIENT THEME
// ─────────────────────────────────────────────
export function getGradientTheme(scheduledISO) {
  const hour = new Date(scheduledISO).getHours();
  if (hour >= 5 && hour < 8)   return 'sunrise';   // 5am-8am   → orange
  if (hour >= 8 && hour < 17)  return 'day';        // 8am-5pm   → sky blue
  if (hour >= 17 && hour < 20) return 'sunset';     // 5pm-8pm   → amber
  return 'night';                                    // 8pm-5am   → purple
}
