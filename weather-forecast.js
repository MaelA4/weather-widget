class WeatherForecast extends HTMLElement {
  static get observedAttributes() {
    return ['city', 'lat', 'lng', 'days'];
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
    this.fetchForecastData();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue !== newValue) {
      this.fetchForecastData();
    }
  }

  async fetchForecastData() {
    this.state.loading = true;
    this.render();

    try {
      let lat = this.getAttribute('lat');
      let lng = this.getAttribute('lng');
      let locationName = this.getAttribute('city') || 'Standort';
      const days = Math.min(Math.max(parseInt(this.getAttribute('days') || '7', 10), 1), 16);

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

      const timezone = 'Europe/Berlin';
      const forecastRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=${days}&timezone=${timezone}`
      );

      if (!forecastRes.ok) {
        throw new Error('Wettervorhersage konnte nicht geladen werden');
      }

      const forecastData = await forecastRes.json();

      this.state.data = {
        locationName,
        daily: forecastData.daily
      };
      this.state.loading = false;
      this.state.error = null;
    } catch (err) {
      this.state.loading = false;
      this.state.error = err.message;
    }

    this.render();
  }

  getWeatherInfo(code) {
    if (code === 0) return { text: 'Klarer Himmel', icon: '☀️' };
    if (code === 1) return { text: 'Überwiegend klar', icon: '🌤️' };
    if (code === 2) return { text: 'Teilweise bewölkt', icon: '⛅' };
    if (code === 3) return { text: 'Bedeckt', icon: '☁️' };
    if (code >= 40 && code <= 49) return { text: 'Nebel', icon: '🌫️' };
    if (code >= 50 && code <= 59) return { text: 'Nieselregen', icon: '🌦️' };
    if (code >= 60 && code <= 67) return { text: 'Regen', icon: '🌧️' };
    if (code >= 70 && code <= 79) return { text: 'Schneefall', icon: '❄️' };
    if (code >= 80 && code <= 82) return { text: 'Regenschauer', icon: '🌦️' };
    if (code >= 85 && code <= 86) return { text: 'Schneeschauer', icon: '🌨️' };
    if (code >= 91) return { text: 'Gewitter', icon: '⛈️' };
    return { text: `Code ${code}`, icon: '🌡️' };
  }

  formatDayLabel(dateStr, index) {
    if (index === 0) return 'Heute';
    if (index === 1) return 'Morgen';

    const date = new Date(`${dateStr}T12:00:00`);
    const weekday = date.toLocaleDateString('de-DE', { weekday: 'short' });
    const dayMonth = date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
    return `${weekday}, ${dayMonth}`;
  }

  render() {
    const { loading, error, data } = this.state;

    let rowsHtml = '';
    if (!loading && !error && data?.daily) {
      const { time, weather_code, temperature_2m_max, temperature_2m_min, precipitation_probability_max } = data.daily;

      rowsHtml = time
        .map((dateStr, i) => {
          const info = this.getWeatherInfo(weather_code[i]);
          const minT = Math.round(temperature_2m_min[i]);
          const maxT = Math.round(temperature_2m_max[i]);
          const rainProb = precipitation_probability_max?.[i] ?? 0;

          return `
            <div class="forecast-row">
              <div class="day">${this.formatDayLabel(dateStr, i)}</div>
              <div class="condition" title="${info.text}">
                <span class="icon">${info.icon}</span>
                <span class="rain">${rainProb > 0 ? `💧 ${rainProb}%` : ''}</span>
              </div>
              <div class="temps">
                <span class="temp-min">${minT}°</span>
                <span class="temp-sep">/</span>
                <span class="temp-max">${maxT}°</span>
              </div>
            </div>
          `;
        })
        .join('');
    }

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: system-ui, -apple-system, sans-serif;
          max-width: 360px;
          border-radius: 16px;
          background: linear-gradient(135deg, #1b4f72, #2874a6);
          color: white;
          padding: 20px;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          margin-bottom: 14px;
        }
        h3 {
          margin: 0;
          font-size: 1.15rem;
        }
        .subtitle {
          font-size: 0.8rem;
          opacity: 0.8;
        }
        .forecast-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .forecast-row {
          display: grid;
          grid-template-columns: 95px 1fr auto;
          align-items: center;
          gap: 10px;
          padding: 8px 10px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.1);
          font-size: 0.9rem;
        }
        .day {
          font-weight: 600;
          white-space: nowrap;
        }
        .condition {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .icon {
          font-size: 1.25rem;
        }
        .rain {
          font-size: 0.75rem;
          color: #aed6f1;
        }
        .temps {
          display: flex;
          align-items: center;
          gap: 4px;
          white-space: nowrap;
        }
        .temp-min {
          opacity: 0.8;
          font-size: 0.88rem;
        }
        .temp-sep {
          opacity: 0.5;
          font-size: 0.8rem;
        }
        .temp-max {
          font-weight: 700;
          font-size: 0.92rem;
        }
        .loader {
          text-align: center;
          padding: 24px;
        }
        .error {
          color: #ff6b6b;
          font-size: 0.9rem;
        }
      </style>

      <div class="forecast-widget">
        ${loading ? `<div class="loader">Vorhersage wird geladen...</div>` : ''}
        ${error ? `<div class="error">Fehler: ${error}</div>` : ''}
        ${!loading && !error && data ? `
          <div class="header">
            <h3>📅 Vorhersage: ${data.locationName}</h3>
            <span class="subtitle">${data.daily.time.length} Tage</span>
          </div>
          <div class="forecast-list">
            ${rowsHtml}
          </div>
        ` : ''}
      </div>
    `;
  }
}

customElements.define('weather-forecast', WeatherForecast);