// 서울 날씨 및 미세먼지 체크 기능
// Open-Meteo Forecast API + Air Quality API 사용, 5분마다 자동 갱신
// 지도는 Leaflet + OpenStreetMap을 사용하고, 마커 좌표는 서울 25개 구청 GPS 좌표를 기준으로 표시합니다.
const SEOUL_WEATHER_REFRESH_MS = 5 * 60 * 1000;

const seoulNeighborhoods = [
    { name: '종로구', office: '종로구청', lat: 37.572950, lon: 126.979357 },
    { name: '중구', office: '중구청', lat: 37.563843, lon: 126.997602 },
    { name: '용산구', office: '용산구청', lat: 37.532608, lon: 126.990182 },
    { name: '성동구', office: '성동구청', lat: 37.563424, lon: 127.036966 },
    { name: '광진구', office: '광진구청', lat: 37.538617, lon: 127.082375 },
    { name: '동대문구', office: '동대문구청', lat: 37.574368, lon: 127.039615 },
    { name: '중랑구', office: '중랑구청', lat: 37.606324, lon: 127.092584 },
    { name: '성북구', office: '성북구청', lat: 37.589400, lon: 127.016749 },
    { name: '강북구', office: '강북구청', lat: 37.639751, lon: 127.025538 },
    { name: '도봉구', office: '도봉구청', lat: 37.668691, lon: 127.047210 },
    { name: '노원구', office: '노원구청', lat: 37.654259, lon: 127.056295 },
    { name: '은평구', office: '은평구청', lat: 37.602749, lon: 126.929280 },
    { name: '서대문구', office: '서대문구청', lat: 37.579225, lon: 126.936800 },
    { name: '마포구', office: '마포구청', lat: 37.566325, lon: 126.901492 },
    { name: '양천구', office: '양천구청', lat: 37.516872, lon: 126.866399 },
    { name: '강서구', office: '강서구청', lat: 37.550979, lon: 126.849538 },
    { name: '구로구', office: '구로구청', lat: 37.495486, lon: 126.887676 },
    { name: '금천구', office: '금천구청', lat: 37.456872, lon: 126.895537 },
    { name: '영등포구', office: '영등포구청', lat: 37.526371, lon: 126.896228 },
    { name: '동작구', office: '동작구청', lat: 37.512409, lon: 126.939252 },
    { name: '관악구', office: '관악구청', lat: 37.478154, lon: 126.951484 },
    { name: '서초구', office: '서초구청', lat: 37.483712, lon: 127.032411 },
    { name: '강남구', office: '강남구청', lat: 37.517236, lon: 127.047325 },
    { name: '송파구', office: '송파구청', lat: 37.514543, lon: 127.105918 },
    { name: '강동구', office: '강동구청', lat: 37.530126, lon: 127.123771 }
];

let weatherState = {
    initialized: false,
    timerId: null,
    selectedName: '종로구',
    data: {},
    loading: false,
    map: null,
    markers: {}
};

function weatherCodeToText(code) {
    const table = {
        0: '맑음', 1: '대체로 맑음', 2: '부분 흐림', 3: '흐림',
        45: '안개', 48: '서리 안개', 51: '약한 이슬비', 53: '이슬비', 55: '강한 이슬비',
        61: '약한 비', 63: '비', 65: '강한 비', 71: '약한 눈', 73: '눈', 75: '강한 눈',
        80: '소나기', 81: '소나기', 82: '강한 소나기', 95: '천둥번개'
    };
    return table[code] || '날씨 정보';
}

function getAqiLevel(aqi) {
    if (aqi === null || aqi === undefined || Number.isNaN(aqi)) return { label: '정보 없음', cls: 'unknown' };
    if (aqi <= 50) return { label: '좋음', cls: 'good' };
    if (aqi <= 100) return { label: '보통', cls: 'moderate' };
    return { label: '나쁨', cls: 'unhealthy' };
}

function pickLatestHourly(hourly, key) {
    if (!hourly || !hourly.time || !hourly[key]) return null;
    const now = new Date();
    let bestIndex = 0;
    let bestDiff = Infinity;
    hourly.time.forEach((timeText, index) => {
        const diff = Math.abs(new Date(timeText).getTime() - now.getTime());
        if (diff < bestDiff) {
            bestDiff = diff;
            bestIndex = index;
        }
    });
    return hourly[key][bestIndex];
}

async function fetchNeighborhoodWeather(place) {
    const lat = encodeURIComponent(place.lat);
    const lon = encodeURIComponent(place.lon);
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FSeoul`;
    const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&hourly=pm10,pm2_5,us_aqi&timezone=Asia%2FSeoul&forecast_days=1`;

    const [weatherRes, airRes] = await Promise.all([fetch(weatherUrl), fetch(airUrl)]);
    if (!weatherRes.ok || !airRes.ok) throw new Error(`${place.name} 데이터 요청 실패`);

    const weatherJson = await weatherRes.json();
    const airJson = await airRes.json();
    const current = weatherJson.current || {};

    return {
        name: place.name,
        office: place.office,
        lat: place.lat,
        lon: place.lon,
        temperature: current.temperature_2m ?? null,
        humidity: current.relative_humidity_2m ?? null,
        wind: current.wind_speed_10m ?? null,
        weatherCode: current.weather_code ?? null,
        weatherText: weatherCodeToText(current.weather_code),
        pm10: pickLatestHourly(airJson.hourly, 'pm10'),
        pm25: pickLatestHourly(airJson.hourly, 'pm2_5'),
        aqi: pickLatestHourly(airJson.hourly, 'us_aqi'),
        updatedAt: new Date()
    };
}

function initWeatherApp() {
    if (!weatherState.initialized) {
        weatherState.initialized = true;
        initWeatherMap();
        renderWeatherMarkers();
        refreshWeatherData(false);
        weatherState.timerId = setInterval(() => refreshWeatherData(false), SEOUL_WEATHER_REFRESH_MS);
    }
    setTimeout(() => {
        if (weatherState.map) weatherState.map.invalidateSize();
    }, 120);
}

function initWeatherMap() {
    const mapEl = document.getElementById('weatherLeafletMap');
    const fallbackEl = document.getElementById('weatherMarkers');
    if (!mapEl || typeof L === 'undefined') {
        if (fallbackEl) fallbackEl.classList.remove('leaflet-active');
        return;
    }
    if (weatherState.map) return;

    if (fallbackEl) fallbackEl.classList.add('leaflet-active');

    weatherState.map = L.map(mapEl, {
        center: [37.5665, 126.9780],
        zoom: 11,
        minZoom: 10,
        maxZoom: 15,
        scrollWheelZoom: true,
        zoomControl: true
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(weatherState.map);

    const bounds = L.latLngBounds(seoulNeighborhoods.map(place => [place.lat, place.lon]));
    weatherState.map.fitBounds(bounds.pad(0.18));
}

async function refreshWeatherData(showAlert) {
    if (weatherState.loading) return;
    weatherState.loading = true;
    setWeatherUpdatedText('갱신 중...');

    try {
        const results = await Promise.allSettled(seoulNeighborhoods.map(fetchNeighborhoodWeather));
        results.forEach((result, index) => {
            const place = seoulNeighborhoods[index];
            if (result.status === 'fulfilled') {
                weatherState.data[place.name] = result.value;
            } else {
                console.warn(result.reason);
            }
        });
        setWeatherUpdatedText(`최근 갱신: ${formatWeatherTime(new Date())}`);
        renderWeatherMarkers();
        renderWeatherGrid();
        renderWeatherDetail(weatherState.selectedName);
        if (showAlert) alert('서울 날씨·미세먼지 데이터가 갱신되었습니다.');
    } catch (error) {
        console.error(error);
        setWeatherUpdatedText('갱신 실패: 네트워크 또는 API 상태를 확인하세요.');
    } finally {
        weatherState.loading = false;
    }
}

function setWeatherUpdatedText(text) {
    const el = document.getElementById('weatherUpdatedText');
    if (el) el.textContent = text;
}

function formatWeatherTime(date) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function makeMarkerHtml(place, data, level) {
    const temp = data && data.temperature !== null ? `${Math.round(data.temperature)}°` : '-';
    return `<div class="weather-leaflet-marker ${level.cls}"><span>${place.name.replace('구', '')}</span><strong>${temp}</strong></div>`;
}

function makePopupHtml(place, data) {
    const level = getAqiLevel(data ? data.aqi : null);
    if (!data) {
        return `<div class="weather-map-popup"><strong>${place.name}</strong><p>${place.office} 기준<br>데이터를 불러오는 중입니다.</p></div>`;
    }
    return `
        <div class="weather-map-popup">
            <strong>${place.name}</strong>
            <p>${place.office} GPS 좌표 기준</p>
            <ul>
                <li>기온: ${data.temperature !== null ? data.temperature.toFixed(1) + '°C' : '-'}</li>
                <li>날씨: ${data.weatherText}</li>
                <li>PM10: ${data.pm10 !== null ? Math.round(data.pm10) + ' ㎍/㎥' : '-'}</li>
                <li>PM2.5: ${data.pm25 !== null ? Math.round(data.pm25) + ' ㎍/㎥' : '-'}</li>
                <li>AQI: ${data.aqi !== null ? Math.round(data.aqi) + ' · ' + level.label : '-'}</li>
            </ul>
        </div>
    `;
}

function selectWeatherPlace(name, moveMap) {
    weatherState.selectedName = name;
    renderWeatherMarkers();
    renderWeatherGrid();
    renderWeatherDetail(name);

    const place = seoulNeighborhoods.find(item => item.name === name);
    if (moveMap && weatherState.map && place) {
        weatherState.map.flyTo([place.lat, place.lon], Math.max(weatherState.map.getZoom(), 12), { duration: 0.45 });
        const marker = weatherState.markers[name];
        if (marker) marker.openPopup();
    }
}

function renderWeatherMarkers() {
    renderLeafletMarkers();
    renderFallbackMarkers();
}

function renderLeafletMarkers() {
    if (!weatherState.map || typeof L === 'undefined') return;

    seoulNeighborhoods.forEach(place => {
        const data = weatherState.data[place.name];
        const level = getAqiLevel(data ? data.aqi : null);
        const icon = L.divIcon({
            className: `weather-leaflet-icon ${weatherState.selectedName === place.name ? 'active' : ''}`,
            html: makeMarkerHtml(place, data, level),
            iconSize: [54, 44],
            iconAnchor: [27, 44],
            popupAnchor: [0, -42]
        });

        if (!weatherState.markers[place.name]) {
            const marker = L.marker([place.lat, place.lon], { icon, title: `${place.name} ${place.office}` })
                .addTo(weatherState.map)
                .on('click', () => selectWeatherPlace(place.name, false));
            weatherState.markers[place.name] = marker;
        } else {
            weatherState.markers[place.name].setIcon(icon);
        }
        weatherState.markers[place.name].bindPopup(makePopupHtml(place, data));
    });
}

function renderFallbackMarkers() {
    const container = document.getElementById('weatherMarkers');
    if (!container) return;
    container.innerHTML = '';

    const minLat = 37.43;
    const maxLat = 37.69;
    const minLon = 126.82;
    const maxLon = 127.15;

    seoulNeighborhoods.forEach(place => {
        const data = weatherState.data[place.name];
        const level = getAqiLevel(data ? data.aqi : null);
        const x = ((place.lon - minLon) / (maxLon - minLon)) * 100;
        const y = (1 - ((place.lat - minLat) / (maxLat - minLat))) * 100;
        const marker = document.createElement('button');
        marker.className = `weather-marker ${level.cls} ${weatherState.selectedName === place.name ? 'active' : ''}`;
        marker.style.left = `${Math.max(2, Math.min(98, x))}%`;
        marker.style.top = `${Math.max(2, Math.min(98, y))}%`;
        marker.title = `${place.name} ${place.office}`;
        marker.onclick = () => selectWeatherPlace(place.name, false);
        marker.innerHTML = `<span>${place.name.replace('구', '')}</span><strong>${data && data.temperature !== null ? Math.round(data.temperature) + '°' : '-'}</strong>`;
        container.appendChild(marker);
    });
}

function renderWeatherGrid() {
    const grid = document.getElementById('weatherGrid');
    if (!grid) return;
    grid.innerHTML = '';

    seoulNeighborhoods.forEach(place => {
        const data = weatherState.data[place.name];
        const level = getAqiLevel(data ? data.aqi : null);
        const card = document.createElement('button');
        card.className = `weather-mini-card ${weatherState.selectedName === place.name ? 'active' : ''}`;
        card.onclick = () => selectWeatherPlace(place.name, true);
        card.innerHTML = `
            <span class="weather-place">${place.name}</span>
            <strong>${data && data.temperature !== null ? data.temperature.toFixed(1) + '°C' : '-'}</strong>
            <span>${data ? data.weatherText : '불러오는 중'}</span>
            <em class="aqi-pill ${level.cls}">${level.label}</em>
        `;
        grid.appendChild(card);
    });
}

function renderWeatherDetail(name) {
    const detail = document.getElementById('weatherDetailCard');
    if (!detail) return;
    const data = weatherState.data[name];
    const place = seoulNeighborhoods.find(item => item.name === name);
    if (!data) {
        detail.innerHTML = `<h2>${name}</h2><div class="empty-message">데이터를 불러오는 중입니다.</div>`;
        return;
    }
    const level = getAqiLevel(data.aqi);
    detail.innerHTML = `
        <div class="weather-detail-head">
            <div>
                <h2>${name}</h2>
                <p>${place ? place.office + ' GPS 좌표 기준 · ' : ''}${data.weatherText} · ${formatWeatherTime(data.updatedAt)} 기준</p>
            </div>
            <div class="weather-temp">${data.temperature !== null ? data.temperature.toFixed(1) : '-'}°C</div>
        </div>
        <div class="weather-stat-list">
            <div><span>기준 위치</span><strong>${place ? `${place.lat.toFixed(6)}, ${place.lon.toFixed(6)}` : '-'}</strong></div>
            <div><span>미세먼지 PM10</span><strong>${data.pm10 !== null ? Math.round(data.pm10) : '-'} ㎍/㎥</strong></div>
            <div><span>초미세먼지 PM2.5</span><strong>${data.pm25 !== null ? Math.round(data.pm25) : '-'} ㎍/㎥</strong></div>
            <div><span>미국 AQI</span><strong class="aqi-text ${level.cls}">${data.aqi !== null ? Math.round(data.aqi) : '-'} · ${level.label}</strong></div>
            <div><span>습도</span><strong>${data.humidity !== null ? data.humidity + '%' : '-'}</strong></div>
            <div><span>풍속</span><strong>${data.wind !== null ? data.wind + ' km/h' : '-'}</strong></div>
        </div>
    `;
}

document.addEventListener('DOMContentLoaded', function () {
    initWeatherMap();
    renderWeatherMarkers();
    renderWeatherGrid();
});
