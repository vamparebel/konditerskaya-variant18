"use strict";

const orderForm = document.getElementById("order-form");
const cakeSelect = document.getElementById("cake");
const fillingSelect = document.getElementById("filling");
const sizeSelect = document.getElementById("size");
const inscriptionInput = document.getElementById("inscription");
const orderName = document.getElementById("order-name");
const orderPhone = document.getElementById("order-phone");
const pickupDate = document.getElementById("pickup-date");
const orderResult = document.getElementById("order-result");

// Переход «Собрать этот торт» выбирает нужную основу по адресу страницы.
const requestedCake = new URLSearchParams(window.location.search).get("cake");
if (Array.from(cakeSelect.options).some(option => option.value === requestedCake)) {
  cakeSelect.value = requestedCake;
}

// Локальная дата, без перевода в UTC: минимум — завтрашний день.
const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
const minDate = tomorrow.getFullYear() + "-"
  + String(tomorrow.getMonth() + 1).padStart(2, "0") + "-"
  + String(tomorrow.getDate()).padStart(2, "0");
pickupDate.min = minDate;

function calculateTotal() {
  const basePrice = Number(cakeSelect.selectedOptions[0].dataset.price);
  const fillingPrice = Number(fillingSelect.value);
  const weight = Number(sizeSelect.value);
  const inscriptionPrice = inscriptionInput.value.trim() ? 200 : 0;
  return (basePrice + fillingPrice) * weight + inscriptionPrice;
}

function updateOrderSummary() {
  const option = cakeSelect.selectedOptions[0];
  const basePrice = Number(option.dataset.price);
  const weight = Number(sizeSelect.value);
  const fillingTotal = Number(fillingSelect.value) * weight;
  const cakeName = option.textContent.split(" — ")[0];
  document.getElementById("summary-name").textContent = cakeName;
  document.querySelector(".summary-card > img").src = "assets/" + cakeSelect.value + ".jpg";
  document.querySelector(".summary-card > img").alt = "Фотография торта «" + cakeName + "»";
  document.getElementById("summary-base").textContent = formatRubles(basePrice)
    + " × " + String(weight).replace(".", ",") + " кг";
  document.getElementById("summary-filling").textContent = fillingTotal
    ? formatRubles(fillingTotal) : "Без доплаты";
  document.getElementById("summary-inscription").textContent = inscriptionInput.value.trim()
    ? formatRubles(200) : "Без надписи";
  document.getElementById("order-total").textContent = formatRubles(calculateTotal());
  // Курсы уже загружены? Обновляем перевод без нового запроса к API.
  if (typeof updateCurrencyTotal === "function") updateCurrencyTotal();
}

orderForm.addEventListener("input", updateOrderSummary);
orderForm.addEventListener("change", updateOrderSummary);
orderForm.addEventListener("submit", function (event) {
  event.preventDefault();
  orderResult.hidden = true;
  const nameValid = validateName(orderName);
  const digits = orderPhone.value.replace(/\D/g, "");
  const phoneValid = showFieldError(orderPhone,
    /^[78]\d{10}$/.test(digits) && /^[+\d\s()-]+$/.test(orderPhone.value)
      ? "" : "Укажите российский номер: +7 или 8 и ещё 10 цифр.");
  const dateValid = showFieldError(pickupDate,
    pickupDate.value && pickupDate.value >= minDate && pickupDate.validity.valid
      ? "" : "Выберите дату не раньше завтрашнего дня.");
  const inscriptionValid = showFieldError(inscriptionInput,
    inscriptionInput.value.length <= 40 ? "" : "Надпись должна быть не длиннее 40 символов.");

  if (!nameValid || !phoneValid || !dateValid || !inscriptionValid) {
    focusFirstError(orderForm);
    return;
  }
  updateOrderSummary();
  const caption = inscriptionInput.value.trim()
    ? " Надпись: «" + inscriptionInput.value.trim() + "»." : " Без надписи.";
  orderResult.textContent = orderName.value.trim() + ", расчёт готов: "
    + formatRubles(calculateTotal()) + ". "
    + cakeSelect.selectedOptions[0].textContent.split(" — ")[0]
    + ", " + sizeSelect.selectedOptions[0].textContent
    + ", " + fillingSelect.selectedOptions[0].textContent + "." + caption
    + " Дата самовывоза: " + pickupDate.value.split("-").reverse().join(".")
    + ". Данные проверены. Заказ не отправлен и не сохранён.";
  orderResult.hidden = false;
});

clearErrorsOnInput(orderForm, orderResult);
updateOrderSummary();
document.getElementById("order-submit").disabled = false;
