// 한국수출입은행 환율 계산기 기능
// 사용자가 직접 입력한 API KEY로 날짜별 USD/JPY/CNH/EUR 환율을 조회하고 KRW 기준 계산/비교합니다.
const EXCHANGE_API_BASE = 'https://oapi.koreaexim.go.kr/site/program/financial/exchangeJSON';
const EXCHANGE_KEY_STORAGE = 'keximExchangeApiKey';

const exchangeCurrencyMeta = {
    KRW: { label: '원화(KRW)', unit: 'KRW', rate: 1 },
    USD: { label: '미국 달러(USD)', unit: 'USD', aliases: ['USD'] },
    JPY: { label: '일본 엔화(JPY)', unit: 'JPY', aliases: ['JPY(100)', 'JPY'] },
    CNY: { label: '중국 위안화(CNY/CNH)', unit: 'CNY', aliases: ['CNH', 'CNY'] },
    EUR: { label: '유로(EUR)', unit: 'EUR', aliases: ['EUR'] }
};

let exchangeState = {
    initialized: false,
    ratesByDate: {},
    lastLoadedDates: []
};

function initExchangeApp() {
    if (exchangeState.initialized) return;
    exchangeState.initialized = true;

    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    const apiKeyInput = document.getElementById('exchangeApiKey');
    const dateAInput = document.getElementById('exchangeDateA');
    const dateBInput = document.getElementById('exchangeDateB');

    if (apiKeyInput) apiKeyInput.value = localStorage.getItem(EXCHANGE_KEY_STORAGE) || '';
    if (dateAInput && !dateAInput.value) dateAInput.value = formatExchangeDateForInput(yesterday);
    if (dateBInput && !dateBInput.value) dateBInput.value = formatExchangeDateForInput(today);

    renderExchangeSavedKeyStatus();
}

function formatExchangeDateForInput(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function formatExchangeDateForApi(dateText) {
    return String(dateText || '').replaceAll('-', '');
}

function getExchangeApiKey() {
    const input = document.getElementById('exchangeApiKey');
    return input ? input.value.trim() : '';
}

function saveExchangeApiKey() {
    const key = getExchangeApiKey();
    if (!key) {
        alert('저장할 API KEY를 입력해 주세요.');
        return;
    }
    localStorage.setItem(EXCHANGE_KEY_STORAGE, key);
    renderExchangeSavedKeyStatus();
    alert('한국수출입은행 API KEY가 이 브라우저에 저장되었습니다.');
}

function clearExchangeApiKey() {
    localStorage.removeItem(EXCHANGE_KEY_STORAGE);
    const input = document.getElementById('exchangeApiKey');
    if (input) input.value = '';
    renderExchangeSavedKeyStatus();
}

function renderExchangeSavedKeyStatus() {
    const status = document.getElementById('exchangeKeyStatus');
    if (!status) return;
    status.textContent = localStorage.getItem(EXCHANGE_KEY_STORAGE) ? 'API KEY 저장됨' : 'API KEY 미저장';
}

function parseKeximRate(value) {
    if (value === null || value === undefined) return null;
    const normalized = String(value).replaceAll(',', '').trim();
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
}

function normalizeKeximRows(rows, dateText) {
    const rates = {
        KRW: {
            code: 'KRW',
            name: '원화',
            displayRate: 1,
            krwPerUnit: 1,
            rawUnit: 'KRW',
            rawRate: '1',
            date: dateText
        }
    };

    rows.forEach(row => {
        const unit = row.cur_unit;
        Object.entries(exchangeCurrencyMeta).forEach(([code, meta]) => {
            if (!meta.aliases || !meta.aliases.includes(unit)) return;
            const baseRate = parseKeximRate(row.deal_bas_r);
            if (baseRate === null) return;
            const krwPerUnit = unit === 'JPY(100)' ? baseRate / 100 : baseRate;
            rates[code] = {
                code,
                name: row.cur_nm || meta.label,
                displayRate: baseRate,
                krwPerUnit,
                rawUnit: unit,
                rawRate: row.deal_bas_r,
                date: dateText
            };
        });
    });

    return rates;
}

async function fetchExchangeRates(dateText, apiKey) {
    const searchDate = formatExchangeDateForApi(dateText);
    const url = `${EXCHANGE_API_BASE}?authkey=${encodeURIComponent(apiKey)}&searchdate=${encodeURIComponent(searchDate)}&data=AP01`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${dateText} 환율 API 요청 실패`);
    const json = await response.json();

    if (!Array.isArray(json)) {
        throw new Error(`${dateText} 환율 응답 형식이 올바르지 않습니다.`);
    }
    if (json.length === 0) {
        throw new Error(`${dateText} 환율 데이터가 없습니다. 주말/공휴일 또는 아직 고시 전일 수 있습니다.`);
    }
    if (json[0] && json[0].result && String(json[0].result) !== '1') {
        throw new Error(`${dateText} 환율 조회 실패: API KEY 또는 요청 조건을 확인하세요.`);
    }

    return normalizeKeximRows(json, dateText);
}

async function loadExchangeRates() {
    const apiKey = getExchangeApiKey();
    const dateA = document.getElementById('exchangeDateA')?.value;
    const dateB = document.getElementById('exchangeDateB')?.value;

    if (!apiKey) {
        alert('한국수출입은행 API KEY를 입력해 주세요.');
        return;
    }
    if (!dateA || !dateB) {
        alert('비교할 두 날짜를 모두 선택해 주세요.');
        return;
    }

    const status = document.getElementById('exchangeLoadStatus');
    if (status) status.textContent = '환율 데이터를 불러오는 중입니다...';

    try {
        const uniqueDates = [...new Set([dateA, dateB])];
        const loaded = await Promise.all(uniqueDates.map(date => fetchExchangeRates(date, apiKey)));
        uniqueDates.forEach((date, index) => {
            exchangeState.ratesByDate[date] = loaded[index];
        });
        exchangeState.lastLoadedDates = [dateA, dateB];
        if (status) status.textContent = `환율 데이터 로드 완료: ${dateA}, ${dateB}`;
        renderExchangeRateTable();
        calculateExchange();
    } catch (error) {
        console.error(error);
        if (status) status.textContent = error.message;
        alert(error.message);
    }
}

function getLoadedRate(dateText, currencyCode) {
    return exchangeState.ratesByDate[dateText]?.[currencyCode] || null;
}

function convertCurrency(amount, fromCode, toCode, dateText) {
    const fromRate = getLoadedRate(dateText, fromCode);
    const toRate = getLoadedRate(dateText, toCode);
    if (!fromRate || !toRate) return null;
    const amountInKrw = amount * fromRate.krwPerUnit;
    return amountInKrw / toRate.krwPerUnit;
}

function calculateExchange() {
    const amount = Number(document.getElementById('exchangeAmount')?.value || 0);
    const fromCode = document.getElementById('exchangeFromCurrency')?.value || 'KRW';
    const toCode = document.getElementById('exchangeToCurrency')?.value || 'USD';
    const [dateA, dateB] = exchangeState.lastLoadedDates;
    const resultBox = document.getElementById('exchangeResultBox');

    if (!resultBox) return;
    if (!dateA || !dateB) {
        resultBox.innerHTML = '<div class="empty-message">먼저 API KEY와 날짜를 입력한 뒤 환율 조회를 눌러주세요.</div>';
        return;
    }
    if (!amount || amount <= 0) {
        resultBox.innerHTML = '<div class="empty-message">계산할 금액을 0보다 크게 입력해 주세요.</div>';
        return;
    }

    const resultA = convertCurrency(amount, fromCode, toCode, dateA);
    const resultB = convertCurrency(amount, fromCode, toCode, dateB);
    if (resultA === null || resultB === null) {
        resultBox.innerHTML = '<div class="empty-message">선택한 통화의 환율 데이터가 없습니다.</div>';
        return;
    }

    const diff = resultB - resultA;
    const diffRate = resultA === 0 ? 0 : (diff / resultA) * 100;
    const toLabel = exchangeCurrencyMeta[toCode].unit;
    const fromLabel = exchangeCurrencyMeta[fromCode].unit;

    resultBox.innerHTML = `
        <div class="exchange-result-card">
            <span>${dateA}</span>
            <strong>${formatExchangeNumber(resultA)} ${toLabel}</strong>
            <em>${formatExchangeNumber(amount)} ${fromLabel} 기준</em>
        </div>
        <div class="exchange-result-card highlight">
            <span>${dateB}</span>
            <strong>${formatExchangeNumber(resultB)} ${toLabel}</strong>
            <em>${diff >= 0 ? '+' : ''}${formatExchangeNumber(diff)} ${toLabel} (${diffRate >= 0 ? '+' : ''}${diffRate.toFixed(2)}%)</em>
        </div>
    `;
}

function formatExchangeNumber(value) {
    const abs = Math.abs(value);
    const digits = abs >= 100 ? 2 : 4;
    return Number(value).toLocaleString('ko-KR', {
        minimumFractionDigits: 0,
        maximumFractionDigits: digits
    });
}

function renderExchangeRateTable() {
    const tbody = document.getElementById('exchangeRateTableBody');
    if (!tbody) return;
    const [dateA, dateB] = exchangeState.lastLoadedDates;
    if (!dateA || !dateB) {
        tbody.innerHTML = '<tr><td colspan="5">환율 조회 후 날짜별 비교표가 표시됩니다.</td></tr>';
        return;
    }

    const rows = ['USD', 'JPY', 'CNY', 'EUR'].map(code => {
        const a = getLoadedRate(dateA, code);
        const b = getLoadedRate(dateB, code);
        const diff = a && b ? b.krwPerUnit - a.krwPerUnit : null;
        const diffPct = diff !== null && a.krwPerUnit ? (diff / a.krwPerUnit) * 100 : null;
        return `
            <tr>
                <td>${exchangeCurrencyMeta[code].label}</td>
                <td>${a ? `${formatExchangeNumber(a.krwPerUnit)} KRW` : '-'}</td>
                <td>${b ? `${formatExchangeNumber(b.krwPerUnit)} KRW` : '-'}</td>
                <td class="${diff > 0 ? 'exchange-up' : diff < 0 ? 'exchange-down' : ''}">${diff !== null ? `${diff >= 0 ? '+' : ''}${formatExchangeNumber(diff)} KRW` : '-'}</td>
                <td>${diffPct !== null ? `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(2)}%` : '-'}</td>
            </tr>
        `;
    }).join('');

    tbody.innerHTML = rows;
}

document.addEventListener('DOMContentLoaded', function () {
    renderExchangeRateTable();
});
