class WeatherHistory extends HTMLElement {
  static get observedAttributes() {
    return ['city', 'lat', 'lng', 'days', 'months'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.state = {
      loading: true,
      error: null,
      data: null
    };
  }

  connectedCallback() {
    this.render();
    this.fetchHistoryData();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue !== newValue) {
      this.fetchHistoryData();
    }
  }

  formatDate(date) {
    return date.toISOString().split('T')[0];
  }

  getDateRangeByDays(daysBack = 7) {
    const end = new Date();
    end.setDate(end.getDate() - 1);
    const start = new Date(end);
    start.setDate(end.getDate() - (daysBack - 1));

    return {
      startDate: this.formatDate(start),
      endDate: this.formatDate(end)
    };
  }

  getDateRangeByMonths(monthsBack = 12) {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    const start = new Date(end.getFullYear(), end.getMonth() - (monthsBack - 1), 1);

    return {
      startDate: this.formatDate(start),
      endDate: this.formatDate(end)
    };
  }

  aggregateMonthly(daily) {
    const groups = new Map();

    daily.time.forEach((dateStr, idx) => {
      const monthKey = dateStr.slice(0, 7); // YYYY-MM
      const maxT = daily.temperature_2m_max[idx];
      const minT = daily.temperature_2m_min[idx];
      const code = daily.weather_code[idx];

      if (maxT === null || minT === null) return;

      if (!groups.has(monthKey)) {
        groups.set(monthKey, {
          monthKey,
          maxSum: 0,
          minSum: 0,
          count: 0,
          codeCounts: new Map()
        });
      }

      const entry = groups.get(monthKey);
      entry.maxSum += maxT;
      entry.minSum += minT;
      entry.count += 1;

      if (code !== null && code !== undefined) {
        entry.codeCounts.set(code, (entry.codeCounts.get(code) || 0) + 1);
      }
    });

    const monthNames = [
      'Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun',
      'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'
    ];

    return Array.from(groups.values()).map((entry) => {
      const avgMax = entry.maxSum / entry.count;
      const avgMin = entry.minSum / entry.count;
      const avgMean = (avgMax + avgMin) / 2;

      const [yearStr, monthStr] = entry.monthKey.split('-');
      const monthIdx = parseInt(monthStr, 10) - 1;
      const label = `${monthNames[monthIdx]} ${yearStr.slice(2)}`;

      let dominantCode = 3;
      let highestCount = -1;
      for (const [code, cnt] of entry.codeCounts.entries()) {
        if (cnt > highestCount) {
          highestCount = cnt;
          dominantCode = code;
        }
      }

      return {
        monthKey: entry.monthKey,
        label,
        avgMax: Number(avgMax.toFixed(1)),
        avgMin: Number(avgMin.toFixed(1)),
        avgMean: Number(avgMean.toFixed(1)),
        dominantCode
      };
    });
  }

  async fetchHistoryData() {
    this.state.loading = true;
    this.render();

    try {
      let lat = this.getAttribute('lat');
      let lng = this.getAttribute('lng');
      let locationName = this.getAttribute('city') || 'Standort';

      const monthsAttr = this.getAttribute('months');
      const useMonthly = monthsAttr !== null && monthsAttr !== '';
      const months = useMonthly
        ? Math.min(Math.max(parseInt(monthsAttr, 10) || 12, 2), 24)
        : 12;
      const days = Math.min(Math.max(parseInt(this.getAttribute('days') || '7', 10), 3), 30);

      if (!lat || !lng) {
        const cityName = this.getAttribute('city') || 'Berlin';
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=de`
        );
        const geoData = await geoRes.json();

        if (!geoData.results || geoData.results.length === 0) {
          throw new Error('Stadt nicht gefunden');
        }

        lat = geoData.results[0].latitude;
        lng = geoData.results[0].longitude;
        locationName = geoData.results[0].name;
      }

      const { startDate, endDate } = useMonthly
        ? this.getDateRangeByMonths(months)
        : this.getDateRangeByDays(days);

      const timezone = 'Europe/Berlin';
      const historyRes = await fetch(
        `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=${startDate}&end_date=${endDate}&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=${timezone}`
      );

      if (!historyRes.ok) {
        throw new Error('Historische Daten konnten nicht geladen werden');
      }

      const historyData = await historyRes.json();

      this.state.data = {
        locationName,
        startDate,
        endDate,
        mode: useMonthly ? 'monthly' : 'daily',
        daily: historyData.daily,
        monthly: useMonthly ? this.aggregateMonthly(historyData.daily) : []
      };
      this.state.loading = false;
      this.state.error = null;
    } catch (err) {
      this.state.loading = false;
      this.state.error = err.message;
    }

    this.render();
  }

  getWeatherIcon(code) {
    if (code === 0) return '☀️';
    if (code <= 2) return '🌤️';
    if (code === 3) return '☁️';
    if (code >= 40 && code <= 49) return '🌫️';
    if (code >= 50 && code <= 67) return '🌧️';
    if (code >= 70 && code <= 79) return '❄️';
    if (code >= 80 && code <= 82) return '🌦️';
    if (code >= 91) return '⛈️';
    return '🌡️';
  }

  buildMonthlySvgChart(monthly) {
    const width = 560;
    const height = 225;
    const padLeft = 38;
    const padRight = 18;
    const padTop = 34;
    const padBottom = 40;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const allTemps = monthly.flatMap((m) => [m.avgMax, m.avgMin, m.avgMean]);
    const minVal = Math.floor(Math.min(...allTemps) - 2);
    const maxVal = Math.ceil(Math.max(...allTemps) + 2);
    const range = maxVal - minVal || 1;

    const stepX = monthly.length > 1 ? plotW / (monthly.length - 1) : plotW / 2;
    const getX = (i) => padLeft + (monthly.length > 1 ? i * stepX : plotW / 2);
    const getY = (val) => padTop + plotH - ((val - minVal) / range) * plotH;

    const maxPoints = monthly.map((m, i) => `${getX(i)},${getY(m.avgMax)}`).join(' ');
    const minPoints = monthly.map((m, i) => `${getX(i)},${getY(m.avgMin)}`).join(' ');
    const meanPoints = monthly.map((m, i) => `${getX(i)},${getY(m.avgMean)}`).join(' ');

    const midVal = Math.round((minVal + maxVal) / 2);
    const gridLines = [minVal, midVal, maxVal]
      .map((val) => {
        const y = getY(val);
        return `
          <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="rgba(255,255,255,0.15)" stroke-dasharray="3,3" />
          <text x="${padLeft - 6}" y="${y + 4}" text-anchor="end" fill="rgba(255,255,255,0.7)" font-size="10">${val}°</text>
        `;
      })
      .join('');

    const nodes = monthly
      .map((m, i) => {
        const x = getX(i);
        const yMax = getY(m.avgMax);
        const yMin = getY(m.avgMin);
        const yMean = getY(m.avgMean);

        return `
          <text x="${x}" y="${padTop - 10}" text-anchor="middle" font-size="13">${this.getWeatherIcon(m.dominantCode)}</text>
          <polyline fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.5" stroke-dasharray="2,2" points="${x},${yMax} ${x},${yMin}" />
          <circle cx="${x}" cy="${yMax}" r="3.5" fill="#ff9f43" />
          <circle cx="${x}" cy="${yMean}" r="3.5" fill="#ffeaa7" />
          <circle cx="${x}" cy="${yMin}" r="3.5" fill="#70a1ff" />
          <text x="${x}" y="${yMean - 7}" text-anchor="middle" fill="#ffeaa7" font-size="9.5" font-weight="600">${m.avgMean}°</text>
          <text x="${x}" y="${height - 12}" text-anchor="middle" fill="rgba(255,255,255,0.85)" font-size="10">${m.label}</text>
        `;
      })
      .join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="Monatliche Durchschnittstemperaturen">
        ${gridLines}
        <polyline fill="none" stroke="#ff9f43" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${maxPoints}" />
        <polyline fill="none" stroke="#ffeaa7" stroke-width="2.2" stroke-dasharray="4,3" stroke-linecap="round" stroke-linejoin="round" points="${meanPoints}" />
        <polyline fill="none" stroke="#70a1ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${minPoints}" />
        ${nodes}
      </svg>
    `;
  }

  buildDailySvgChart(daily) {
    const dates = daily.time;
    const maxTemps = daily.temperature_2m_max;
    const minTemps = daily.temperature_2m_min;
    const codes = daily.weather_code;

    const width = 460;
    const height = 190;
    const padLeft = 36;
    const padRight = 20;
    const padTop = 30;
    const padBottom = 38;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const allTemps = [...maxTemps, ...minTemps].filter((v) => v !== null);
    const minVal = Math.floor(Math.min(...allTemps) - 2);
    const maxVal = Math.ceil(Math.max(...allTemps) + 2);
    const range = maxVal - minVal || 1;

    const getX = (i) => padLeft + (dates.length > 1 ? (i / (dates.length - 1)) * plotW : plotW / 2);
    const getY = (val) => padTop + plotH - ((val - minVal) / range) * plotH;

    const maxPoints = maxTemps.map((t, i) => `${getX(i)},${getY(t)}`).join(' ');
    const minPoints = minTemps.map((t, i) => `${getX(i)},${getY(t)}`).join(' ');

    const midVal = Math.round((minVal + maxVal) / 2);
    const gridLines = [minVal, midVal, maxVal]
      .map((val) => {
        const y = getY(val);
        return `
          <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="rgba(255,255,255,0.15)" stroke-dasharray="3,3" />
          <text x="${padLeft - 6}" y="${y + 4}" text-anchor="end" fill="rgba(255,255,255,0.7)" font-size="10">${val}°</text>
        `;
      })
      .join('');

    const pointsAndLabels = dates
      .map((dateStr, i) => {
        const x = getX(i);
        const yMax = getY(maxTemps[i]);
        const yMin = getY(minTemps[i]);
        const code = codes[i];
        const shortDate = dateStr.slice(5).split('-').reverse().join('.');

        return `
          <text x="${x}" y="${padTop - 8}" text-anchor="middle" font-size="13">${this.getWeatherIcon(code)}</text>
          <circle cx="${x}" cy="${yMax}" r="3.5" fill="#ff9f43" />
          <circle cx="${x}" cy="${yMin}" r="3.5" fill="#70a1ff" />
          <text x="${x}" y="${height - 12}" text-anchor="middle" fill="rgba(255,255,255,0.8)" font-size="10">${shortDate}</text>
        `;
      })
      .join('');

    return `
      <svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="Historischer Temperaturverlauf">
        ${gridLines}
        <polyline fill="none" stroke="#ff9f43" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${maxPoints}" />
        <polyline fill="none" stroke="#70a1ff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${minPoints}" />
        ${pointsAndLabels}
      </svg>
    `;
  }

  render() {
    const { loading, error, data } = this.state;
    const isMonthly = data?.mode === 'monthly';

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: system-ui, -apple-system, sans-serif;
          max-width: ${isMonthly ? '580px' : '500px'};
          border-radius: 16px;
          background: linear-gradient(135deg, #1e272e, #2f3640);
          color: white;
          padding: 20px;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-bottom: 12px;
          gap: 8px;
          flex-wrap: wrap;
        }
        h3 {
          margin: 0;
          font-size: 1.15rem;
        }
        .range {
          font-size: 0.8rem;
          opacity: 0.75;
        }
        .chart-svg {
          width: 100%;
          height: auto;
          display: block;
          margin-top: 8px;
        }
        .legend {
          display: flex;
          flex-wrap: wrap;
          gap: 16px;
          margin-top: 12px;
          padding-top: 10px;
          border-top: 1px solid rgba(255, 255, 255, 0.15);
          font-size: 0.8rem;
        }
        .dot {
          display: inline-block;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          margin-right: 5px;
        }
        .dot-max { background: #ff9f43; }
        .dot-mean { background: #ffeaa7; }
        .dot-min { background: #70a1ff; }
        .loader {
          text-align: center;
          padding: 30px;
        }
        .error {
          color: #ff6b6b;
          font-size: 0.9rem;
        }
      </style>

      <div class="history-widget">
        ${loading ? `<div class="loader">Verlaufsdaten werden geladen...</div>` : ''}
        ${error ? `<div class="error">Fehler: ${error}</div>` : ''}
        ${!loading && !error && data ? `
          <div class="header">
            <h3>📊 ${isMonthly ? 'Monatsdurchschnitt' : 'Rückblick'}: ${data.locationName}</h3>
            <span class="range">${data.startDate} bis ${data.endDate}</span>
          </div>
          ${
            isMonthly
              ? this.buildMonthlySvgChart(data.monthly)
              : this.buildDailySvgChart(data.daily)
          }
          <div class="legend">
            <span><i class="dot dot-max"></i>${isMonthly ? 'Ø Tageshöchstwert' : 'Tageshöchstwert'}</span>
            ${isMonthly ? `<span><i class="dot dot-mean"></i>Ø Monatsmittel</span>` : ''}
            <span><i class="dot dot-min"></i>${isMonthly ? 'Ø Tagestiefstwert' : 'Tagestiefstwert'}</span>
          </div>
        ` : ''}
      </div>
    `;
  }
}

customElements.define('weather-history', WeatherHistory);