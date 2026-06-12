/**
 * SkyCast — Weather Monitor
 * Uses OpenWeatherMap Free API (replace API_KEY with your own)
 * Free tier: https://openweathermap.org/api
 */

// ─── CONFIG ─────────────────────────────────────────────────────────────────
const API_KEY = 'YOUR_API_KEY_HERE'; // 🔑 Replace with your OpenWeatherMap key
const BASE    = 'https://api.openweathermap.org/data/2.5';
const GEO     = 'https://api.openweathermap.org/geo/1.0';
const AQI_URL = 'https://api.openweathermap.org/data/2.5/air_pollution';

// ─── STATE ───────────────────────────────────────────────────────────────────
let tempChart   = null;
let currentCity = 'London'; // Default city on load

// ─── DOM REFS ────────────────────────────────────────────────────────────────
const cityInput      = document.getElementById('cityInput');
const searchBtn      = document.getElementById('searchBtn');
const searchError    = document.getElementById('searchError');
const themeToggle    = document.getElementById('themeToggle');
const liveClock      = document.getElementById('live-clock');

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function fmt(n, decimals = 0) {
  return typeof n === 'number' ? n.toFixed(decimals) : '--';
}

function degToCompass(deg) {
  const dirs = ['N','NE','E','SE','S','SW','W','NW'];
  return dirs[Math.round(deg / 45) % 8];
}

function fmtTime(unix, tz) {
  const date = new Date((unix + tz) * 1000);
  return date.toUTCString().slice(17, 22);
}

function dayName(unix) {
  const d = new Date(unix * 1000);
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

function conditionEmoji(id) {
  if (id >= 200 && id < 300) return '⛈';
  if (id >= 300 && id < 400) return '🌧';
  if (id >= 500 && id < 600) return '🌧';
  if (id >= 600 && id < 700) return '❄️';
  if (id >= 700 && id < 800) return '🌫';
  if (id === 800)             return '☀️';
  if (id === 801)             return '🌤';
  if (id <= 804)             return '⛅';
  return '🌡';
}

function aqiLabel(aqi) {
  const levels = [
    { max: 50,  label: 'Good',       desc: 'Air quality is great. Ideal for outdoor activities.', color: '#3fb950' },
    { max: 100, label: 'Moderate',   desc: 'Acceptable quality. Sensitive groups should limit prolonged exertion.', color: '#d29922' },
    { max: 150, label: 'Unhealthy',  desc: 'Sensitive groups may experience health effects.', color: '#f0883e' },
    { max: 200, label: 'Very Unhealthy', desc: 'Everyone may begin to experience adverse health effects.', color: '#f85149' },
    { max: 300, label: 'Hazardous',  desc: 'Health warnings. Entire population is affected.', color: '#bc8cff' },
    { max: 500, label: 'Severe',     desc: 'Serious health emergency. Stay indoors.', color: '#ff7b72' },
  ];
  return levels.find(l => aqi <= l.max) || levels[levels.length - 1];
}

function setError(msg) {
  searchError.textContent = msg;
  searchError.classList.remove('hidden');
}

function clearError() {
  searchError.classList.add('hidden');
  searchError.textContent = '';
}

function setLastUpdated() {
  const now = new Date();
  document.getElementById('lastUpdated').textContent =
    'Last updated: ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ─── LIVE CLOCK ──────────────────────────────────────────────────────────────
function startClock() {
  function tick() {
    const now = new Date();
    liveClock.textContent = now.toLocaleTimeString([], {
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }
  tick();
  setInterval(tick, 1000);
}

// ─── THEME TOGGLE ────────────────────────────────────────────────────────────
themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('light');
  themeToggle.textContent = document.body.classList.contains('light') ? '☀' : '☽';
  if (tempChart) {
    updateChartTheme();
    tempChart.update();
  }
});

function getCSSVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// ─── FETCH WEATHER ───────────────────────────────────────────────────────────
async function fetchWeather(city) {
  clearError();

  // Check API key
  if (API_KEY === 'YOUR_API_KEY_HERE') {
    showDemoData(city);
    return;
  }

  try {
    searchBtn.textContent = '...';
    searchBtn.disabled = true;

    // 1. Current weather
    const res = await fetch(
      `${BASE}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`
    );
    if (!res.ok) {
      if (res.status === 404) throw new Error(`City "${city}" not found.`);
      if (res.status === 401) throw new Error('Invalid API key. Replace YOUR_API_KEY_HERE in script.js');
      throw new Error(`Error ${res.status}`);
    }
    const data = await res.json();

    // 2. Forecast
    const fRes = await fetch(
      `${BASE}/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`
    );
    const fData = await fRes.json();

    // 3. AQI
    const { lat, lon } = data.coord;
    const aRes = await fetch(`${AQI_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}`);
    const aData = await aRes.json();

    renderWeather(data, fData, aData);
    setLastUpdated();

  } catch (err) {
    setError(err.message);
  } finally {
    searchBtn.textContent = 'Search';
    searchBtn.disabled = false;
  }
}

// ─── RENDER ──────────────────────────────────────────────────────────────────
function renderWeather(data, fData, aData) {
  // Hero card
  document.getElementById('cityName').textContent   = data.name;
  document.getElementById('countryCode').textContent = data.sys.country;
  document.getElementById('weatherIcon').textContent = conditionEmoji(data.weather[0].id);
  document.getElementById('tempValue').textContent   = fmt(data.main.temp);
  document.getElementById('conditionText').textContent = data.weather[0].description
    .replace(/\b\w/g, c => c.toUpperCase());
  document.getElementById('feelsLike').textContent  = `Feels like ${fmt(data.main.feels_like)}°C`;
  document.getElementById('humidity').textContent   = `${data.main.humidity}%`;
  document.getElementById('windSpeed').textContent  = `${fmt(data.wind.speed * 3.6)} km/h`;
  document.getElementById('pressure').textContent   = `${data.main.pressure} hPa`;
  document.getElementById('visibility').textContent = `${fmt(data.visibility / 1000, 1)} km`;
  document.getElementById('uvIndex').textContent    = '--'; // UV not in free /weather
  const dp = dewPoint(data.main.temp, data.main.humidity);
  document.getElementById('dewPoint').textContent   = `${fmt(dp)}°C`;

  // Sun bar
  const srTime = fmtTime(data.sys.sunrise, data.timezone);
  const ssTime = fmtTime(data.sys.sunset,  data.timezone);
  document.getElementById('sunrise').textContent = srTime;
  document.getElementById('sunset').textContent  = ssTime;
  const nowUTC = Math.floor(Date.now() / 1000);
  const total  = data.sys.sunset - data.sys.sunrise;
  const elapsed = Math.max(0, Math.min(nowUTC - data.sys.sunrise, total));
  const pct = (elapsed / total) * 100;
  document.getElementById('sunProgress').style.width = `${pct}%`;
  document.getElementById('sunDot').style.left       = `${pct}%`;

  // Forecast
  renderForecast(fData.list);

  // Hourly chart
  renderChart(fData.list);

  // AQI
  if (aData && aData.list && aData.list.length) {
    const aqiVal = aData.list[0].components.pm2_5 ?
      Math.round(aData.list[0].components.pm2_5 * 4.2) : // rough AQI estimate
      aData.list[0].main.aqi * 50;
    renderAQI(aqiVal);
  }

  // Wind compass
  renderCompass(data.wind);
}

function dewPoint(T, RH) {
  const a = 17.27, b = 237.7;
  const alpha = ((a * T) / (b + T)) + Math.log(RH / 100);
  return (b * alpha) / (a - alpha);
}

function renderForecast(list) {
  // Get one entry per day (noon) for 5 days
  const days = {};
  list.forEach(item => {
    const date = new Date(item.dt * 1000);
    const key  = date.toDateString();
    if (!days[key]) days[key] = [];
    days[key].push(item);
  });

  const dayKeys = Object.keys(days).slice(0, 5);
  const html = dayKeys.map(key => {
    const items = days[key];
    const temps = items.map(i => i.main.temp);
    const high  = Math.max(...temps);
    const low   = Math.min(...temps);
    const mid   = items[Math.floor(items.length / 2)];
    const icon  = conditionEmoji(mid.weather[0].id);
    const label = new Date(mid.dt * 1000).toDateString() === new Date().toDateString()
      ? 'Today'
      : dayName(mid.dt);

    return `
      <div class="forecast-card">
        <span class="fc-day">${label}</span>
        <span class="fc-icon">${icon}</span>
        <span class="fc-high">${fmt(high)}°</span>
        <span class="fc-low">${fmt(low)}°</span>
        <span class="fc-desc">${mid.weather[0].description}</span>
      </div>
    `;
  }).join('');

  document.getElementById('forecastRow').innerHTML = html;
}

function renderChart(list) {
  const first24 = list.slice(0, 8); // 3h intervals × 8 = 24h
  const labels  = first24.map(i => fmtTime(i.dt, 0));
  const temps   = first24.map(i => i.main.temp);

  const ctx = document.getElementById('tempChart').getContext('2d');

  if (tempChart) tempChart.destroy();

  const textMuted = '#8b949e';
  const accent    = '#58a6ff';

  tempChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Temperature (°C)',
        data: temps,
        borderColor: accent,
        backgroundColor: 'rgba(88,166,255,.08)',
        borderWidth: 2.5,
        pointBackgroundColor: accent,
        pointRadius: 4,
        pointHoverRadius: 6,
        tension: 0.4,
        fill: true,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#161b22',
          borderColor: '#30363d',
          borderWidth: 1,
          titleColor: '#e6edf3',
          bodyColor: '#8b949e',
          callbacks: {
            label: ctx => ` ${fmt(ctx.raw, 1)}°C`
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(48,54,61,.6)' },
          ticks: { color: textMuted, font: { family: 'Space Mono', size: 11 } }
        },
        y: {
          grid: { color: 'rgba(48,54,61,.6)' },
          ticks: {
            color: textMuted,
            font: { family: 'Space Mono', size: 11 },
            callback: v => v + '°'
          }
        }
      }
    }
  });
}

function updateChartTheme() {
  if (!tempChart) return;
  const isLight = document.body.classList.contains('light');
  const textMuted = isLight ? '#57606a' : '#8b949e';
  const accent    = isLight ? '#0969da' : '#58a6ff';
  const gridColor = isLight ? 'rgba(205,213,223,.6)' : 'rgba(48,54,61,.6)';

  tempChart.data.datasets[0].borderColor = accent;
  tempChart.data.datasets[0].pointBackgroundColor = accent;
  tempChart.options.scales.x.grid.color = gridColor;
  tempChart.options.scales.y.grid.color = gridColor;
  tempChart.options.scales.x.ticks.color = textMuted;
  tempChart.options.scales.y.ticks.color = textMuted;
}

function renderAQI(val) {
  const info = aqiLabel(val);
  document.getElementById('aqiNumber').textContent = val;
  document.getElementById('aqiLevel').textContent  = info.label;
  document.getElementById('aqiDesc').textContent   = info.desc;

  // Arc animation
  const arc = document.getElementById('aqiArc');
  const pct = Math.min(val / 300, 1);
  arc.style.strokeDashoffset = 157 - (157 * pct);
  arc.style.stroke = info.color;
  document.getElementById('aqiNumber').style.color = info.color;
}

function renderCompass(wind) {
  const deg = wind.deg || 0;
  document.getElementById('compassNeedle').style.transform = `rotate(${deg}deg)`;
  document.getElementById('windSpeedDetail').textContent = `${fmt(wind.speed * 3.6)} km/h`;
  document.getElementById('windDirDetail').textContent   = `${deg}° ${degToCompass(deg)}`;
  document.getElementById('windGust').textContent        = wind.gust
    ? `${fmt(wind.gust * 3.6)} km/h`
    : `${fmt(wind.speed * 3.6 * 1.3)} km/h`;
}

// ─── DEMO DATA (shown when no API key) ───────────────────────────────────────
function showDemoData(city) {
  const demo = {
    name: city || 'London',
    sys: { country: 'GB', sunrise: 1718072400, sunset: 1718127600 },
    timezone: 3600,
    coord: {},
    main: { temp: 18, feels_like: 16, humidity: 72, pressure: 1015 },
    wind: { speed: 4.5, deg: 225, gust: 7 },
    weather: [{ id: 802, description: 'Scattered Clouds' }],
    visibility: 10000,
  };
  const fakeList = Array.from({ length: 40 }, (_, i) => ({
    dt: Math.floor(Date.now() / 1000) + i * 10800,
    main: {
      temp: 14 + Math.sin(i * 0.4) * 6 + Math.random() * 2,
      feels_like: 12,
      humidity: 70,
      pressure: 1015
    },
    wind: { speed: 4 + Math.random() * 2 },
    weather: [{ id: [800, 801, 802, 803, 500][i % 5], description: 'partly cloudy' }]
  }));

  renderWeather(demo, { list: fakeList }, { list: [{ main: { aqi: 2 }, components: { pm2_5: 18 } }] });
  setLastUpdated();

  setError(
    '🔑 Demo mode — replace YOUR_API_KEY_HERE in script.js with a free key from openweathermap.org'
  );
  searchError.style.color = '#f0883e';
}

// ─── SEARCH ──────────────────────────────────────────────────────────────────
searchBtn.addEventListener('click', () => {
  const val = cityInput.value.trim();
  if (!val) return;
  fetchWeather(val);
  cityInput.blur();
});

cityInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const val = cityInput.value.trim();
    if (val) fetchWeather(val);
  }
});

// ─── INIT ────────────────────────────────────────────────────────────────────
startClock();
showDemoData('London'); // Load demo on start
