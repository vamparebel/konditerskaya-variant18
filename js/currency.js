"use strict";

// Один запрос при открытии страницы. Пересчёт цены не обращается к сети.
let exchangeRates = null;
const currencyStatus = document.getElementById("currency-status");
const currencyResult = document.getElementById("currency-result");
const retryButton = document.getElementById("currency-retry");

function updateCurrencyTotal() {
  if (!exchangeRates) return;
  const total = calculateTotal();
  const usd = (total / exchangeRates.usd).toLocaleString("ru-RU", { maximumFractionDigits: 2 });
  const eur = (total / exchangeRates.eur).toLocaleString("ru-RU", { maximumFractionDigits: 2 });
  currencyResult.textContent = "Примерно " + usd + " USD / " + eur + " EUR";
  currencyResult.hidden = false;
}

async function loadExchangeRates() {
  exchangeRates = null;
  currencyResult.hidden = true;
  retryButton.disabled = true;
  currencyStatus.textContent = "Загружаем курсы валют…";
  // При недоступном источнике не оставляем загрузку навсегда.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch("https://www.cbr-xml-daily.ru/daily_json.js", {
      signal: controller.signal
    });
    if (!response.ok) throw new Error("Ошибка ответа источника");
    const data = await response.json();
    const usd = Number(data.Valute.USD.Value) / Number(data.Valute.USD.Nominal);
    const eur = Number(data.Valute.EUR.Value) / Number(data.Valute.EUR.Nominal);
    const rateDate = new Date(data.Date);
    if (!Number.isFinite(usd) || !Number.isFinite(eur) || usd <= 0 || eur <= 0
      || Number.isNaN(rateDate.getTime())) {
      throw new Error("Некорректные данные источника");
    }
    exchangeRates = { usd: usd, eur: eur };
    currencyStatus.textContent = "Курс на " + rateDate.toLocaleDateString("ru-RU") + ".";
    updateCurrencyTotal();
  } catch (error) {
    currencyStatus.textContent = "Не удалось загрузить курсы. Проверьте интернет и повторите. Расчёт в рублях доступен.";
  } finally {
    clearTimeout(timeout);
    // Соблюдаем ограничение источника: не чаще одного запроса в секунду.
    setTimeout(() => { retryButton.disabled = false; }, 1100);
  }
}

retryButton.addEventListener("click", loadExchangeRates);
loadExchangeRates();
