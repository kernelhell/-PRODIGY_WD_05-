const elements = {
  searchForm: document.querySelector("#searchForm"),
  locationInput: document.querySelector("#locationInput"),
  geoButton: document.querySelector("#geoButton"),
  unitToggle: document.querySelector("#unitToggle"),
  statusMessage: document.querySelector("#statusMessage"),
  conditionIcon: document.querySelector("#conditionIcon"),
  locationName: document.querySelector("#locationName"),
  conditionText: document.querySelector("#conditionText"),
  updatedTime: document.querySelector("#updatedTime"),
  temperature: document.querySelector("#temperature"),
  temperatureUnit: document.querySelector("#temperatureUnit"),
  feelsLike: document.querySelector("#feelsLike"),
  humidity: document.querySelector("#humidity"),
  wind: document.querySelector("#wind"),
  gusts: document.querySelector("#gusts"),
  pressure: document.querySelector("#pressure"),
  cloudCover: document.querySelector("#cloudCover"),
  hourlyList: document.querySelector("#hourlyList"),
  timezoneLabel: document.querySelector("#timezoneLabel"),
};

const state = {
  unit: "celsius",
  lastPlace: null,
};

const weatherCodes = {
  0: { label: "Clear sky", day: "☀", night: "☾" },
  1: { label: "Mainly clear", day: "☀", night: "☾" },
  2: { label: "Partly cloudy", day: "◐", night: "◐" },
  3: { label: "Overcast", day: "☁", night: "☁" },
  45: { label: "Fog", day: "≋", night: "≋" },
  48: { label: "Depositing rime fog", day: "≋", night: "≋" },
  51: { label: "Light drizzle", day: "☂", night: "☂" },
  53: { label: "Moderate drizzle", day: "☂", night: "☂" },
  55: { label: "Dense drizzle", day: "☂", night: "☂" },
  56: { label: "Light freezing drizzle", day: "☂", night: "☂" },
  57: { label: "Dense freezing drizzle", day: "☂", night: "☂" },
  61: { label: "Slight rain", day: "☔", night: "☔" },
  63: { label: "Moderate rain", day: "☔", night: "☔" },
  65: { label: "Heavy rain", day: "☔", night: "☔" },
  66: { label: "Light freezing rain", day: "☔", night: "☔" },
  67: { label: "Heavy freezing rain", day: "☔", night: "☔" },
  71: { label: "Slight snow", day: "✳", night: "✳" },
  73: { label: "Moderate snow", day: "✳", night: "✳" },
  75: { label: "Heavy snow", day: "✳", night: "✳" },
  77: { label: "Snow grains", day: "✳", night: "✳" },
  80: { label: "Slight showers", day: "☔", night: "☔" },
  81: { label: "Moderate showers", day: "☔", night: "☔" },
  82: { label: "Violent showers", day: "☔", night: "☔" },
  85: { label: "Slight snow showers", day: "✳", night: "✳" },
  86: { label: "Heavy snow showers", day: "✳", night: "✳" },
  95: { label: "Thunderstorm", day: "⚡", night: "⚡" },
  96: { label: "Thunderstorm with hail", day: "⚡", night: "⚡" },
  99: { label: "Severe thunderstorm with hail", day: "⚡", night: "⚡" },
};

elements.searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = elements.locationInput.value.trim();

  if (!query) {
    setStatus("Type a city or postal code first.");
    return;
  }

  await searchLocation(query);
});

elements.geoButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setStatus("Location lookup is not supported in this browser.", true);
    return;
  }

  setStatus("Asking for location permission...");
  elements.geoButton.disabled = true;

  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      const place = {
        name: "Your location",
        detail: `${coords.latitude.toFixed(3)}, ${coords.longitude.toFixed(3)}`,
        latitude: coords.latitude,
        longitude: coords.longitude,
      };

      await loadWeather(place);
      elements.geoButton.disabled = false;
    },
    (error) => {
      const message =
        error.code === error.PERMISSION_DENIED
          ? "Location access was blocked. Search for a city instead."
          : "Could not read your location. Try a city search.";
      setStatus(message, true);
      elements.geoButton.disabled = false;
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
  );
});

elements.unitToggle.addEventListener("click", async () => {
  state.unit = state.unit === "celsius" ? "fahrenheit" : "celsius";
  updateUnitButton();

  if (state.lastPlace) {
    await loadWeather(state.lastPlace, false);
  }
});

async function searchLocation(query) {
  try {
    setStatus("Finding that location...");
    elements.searchForm.querySelector("button").disabled = true;

    const params = new URLSearchParams({
      name: query,
      count: "5",
      language: "en",
      format: "json",
    });

    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);

    if (!response.ok) {
      throw new Error("The location search failed.");
    }

    const data = await response.json();
    const result = data.results?.[0];

    if (!result) {
      setStatus("No matching location found. Try a nearby city.", true);
      return;
    }

    const place = {
      name: result.name,
      detail: [result.admin1, result.country].filter(Boolean).join(", "),
      latitude: result.latitude,
      longitude: result.longitude,
    };

    await loadWeather(place);
  } catch (error) {
    setStatus(error.message || "Something went wrong during search.", true);
  } finally {
    elements.searchForm.querySelector("button").disabled = false;
  }
}

async function loadWeather(place, showLoading = true) {
  try {
    state.lastPlace = place;

    if (showLoading) {
      setStatus("Loading weather data...");
    }

    const params = new URLSearchParams({
      latitude: place.latitude,
      longitude: place.longitude,
      current: [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "is_day",
        "weather_code",
        "cloud_cover",
        "pressure_msl",
        "wind_speed_10m",
        "wind_direction_10m",
        "wind_gusts_10m",
      ].join(","),
      hourly: ["temperature_2m", "weather_code", "is_day"].join(","),
      forecast_days: "2",
      timezone: "auto",
      timeformat: "unixtime",
      temperature_unit: state.unit === "fahrenheit" ? "fahrenheit" : "celsius",
      wind_speed_unit: state.unit === "fahrenheit" ? "mph" : "kmh",
    });

    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);

    if (!response.ok) {
      throw new Error("The weather service did not return a forecast.");
    }

    const data = await response.json();
    renderWeather(data, place);
    setStatus("");
  } catch (error) {
    setStatus(error.message || "Unable to load weather right now.", true);
  }
}

function renderWeather(data, place) {
  const current = data.current;
  const units = data.current_units;
  const code = current.weather_code;
  const isDay = current.is_day === 1;
  const condition = describeWeather(code, isDay);

  elements.conditionIcon.textContent = condition.icon;
  elements.locationName.textContent = [place.name, place.detail].filter(Boolean).join(" · ");
  elements.conditionText.textContent = condition.label;
  elements.updatedTime.textContent = `Updated ${formatDateTime(current.time, data.timezone)}`;
  elements.temperature.textContent = Math.round(current.temperature_2m);
  elements.temperatureUnit.textContent = units.temperature_2m;
  elements.feelsLike.textContent = `${Math.round(current.apparent_temperature)}${units.apparent_temperature}`;
  elements.humidity.textContent = `${current.relative_humidity_2m}${units.relative_humidity_2m}`;
  elements.wind.textContent = `${Math.round(current.wind_speed_10m)} ${units.wind_speed_10m} ${windDirection(current.wind_direction_10m)}`;
  elements.gusts.textContent = `${Math.round(current.wind_gusts_10m)} ${units.wind_gusts_10m}`;
  elements.pressure.textContent = `${Math.round(current.pressure_msl)} ${units.pressure_msl}`;
  elements.cloudCover.textContent = `${current.cloud_cover}${units.cloud_cover}`;
  elements.timezoneLabel.textContent = data.timezone_abbreviation || data.timezone || "";

  renderHourly(data);
}

function renderHourly(data) {
  const currentTime = data.current.time;
  const hours = data.hourly.time
    .map((time, index) => ({
      time,
      temperature: data.hourly.temperature_2m[index],
      code: data.hourly.weather_code[index],
      isDay: data.hourly.is_day[index] === 1,
    }))
    .filter((item) => item.time >= currentTime)
    .slice(0, 6);

  elements.hourlyList.innerHTML = hours
    .map((hour) => {
      const condition = describeWeather(hour.code, hour.isDay);

      return `
        <article class="hour-card">
          <span>${formatHour(hour.time, data.timezone)}</span>
          <div class="hour-icon" aria-hidden="true">${condition.icon}</div>
          <strong>${Math.round(hour.temperature)}${data.hourly_units.temperature_2m}</strong>
        </article>
      `;
    })
    .join("");
}

function describeWeather(code, isDay) {
  const weather = weatherCodes[code] || { label: "Weather update", day: "○", night: "○" };

  return {
    label: weather.label,
    icon: isDay ? weather.day : weather.night,
  };
}

function formatDateTime(value, timezone) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(value * 1000));
}

function formatHour(value, timezone) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    timeZone: timezone,
  }).format(new Date(value * 1000));
}

function windDirection(degrees) {
  if (typeof degrees !== "number") {
    return "";
  }

  const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const index = Math.round(degrees / 45) % directions.length;
  return directions[index];
}

function updateUnitButton() {
  const nextUnit = state.unit === "celsius" ? "Fahrenheit" : "Celsius";
  elements.unitToggle.setAttribute("aria-label", `Switch to ${nextUnit}`);
  elements.unitToggle.querySelector("span").textContent = state.unit === "celsius" ? "°C" : "°F";
}

function setStatus(message, isError = false) {
  elements.statusMessage.textContent = message;
  elements.statusMessage.dataset.error = String(isError);
}

searchLocation("New York");
