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

let orderCakes = [];
async function loadOrderCakes() {
  const status = document.getElementById("order-status");
  try {
    orderCakes = await apiRequest("/api/cakes");
    cakeSelect.replaceChildren(...orderCakes.map(function (cake) {
      const option = document.createElement("option");
      option.value = cake.id;
      option.dataset.price = cake.price;
      option.textContent = cake.name + " — " + formatRubles(cake.price) + "/кг";
      return option;
    }));
    const requestedCake = new URLSearchParams(window.location.search).get("cake");
    if (orderCakes.some(cake => cake.id === requestedCake)) cakeSelect.value = requestedCake;
    if (!orderCakes.length) throw new Error("В каталоге пока нет тортов.");
    cakeSelect.disabled = false;
    document.getElementById("order-submit").disabled = false;
    updateOrderSummary();
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message + " Обновите страницу для повторной загрузки.";
  }
}

// Локальная дата, без перевода в UTC: минимум — завтрашний день.
const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
const minDate = tomorrow.getFullYear() + "-"
  + String(tomorrow.getMonth() + 1).padStart(2, "0") + "-"
  + String(tomorrow.getDate()).padStart(2, "0");
pickupDate.min = minDate;

function calculateTotal() {
  if (!orderCakes.length) return 0;
  const basePrice = Number(cakeSelect.selectedOptions[0].dataset.price);
  const fillingPrice = Number(fillingSelect.value);
  const weight = Number(sizeSelect.value);
  const inscriptionPrice = inscriptionInput.value.trim() ? 200 : 0;
  return (basePrice + fillingPrice) * weight + inscriptionPrice;
}

function updateOrderSummary() {
  if (!orderCakes.length) return;
  const option = cakeSelect.selectedOptions[0];
  const basePrice = Number(option.dataset.price);
  const weight = Number(sizeSelect.value);
  const fillingTotal = Number(fillingSelect.value) * weight;
  const cakeName = option.textContent.split(" — ")[0];
  document.getElementById("summary-name").textContent = cakeName;
  const cake = orderCakes.find(item => item.id === cakeSelect.value);
  document.querySelector(".summary-card > img").src = cake.image;
  document.querySelector(".summary-card > img").hidden = false;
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
orderForm.addEventListener("submit", async function (event) {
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
  const button = document.getElementById("order-submit");
  button.disabled = true;
  try {
    const order = await apiRequest("/api/orders", {
      cake_id: cakeSelect.value,
      filling: Number(fillingSelect.value),
      weight: Number(sizeSelect.value),
      inscription: inscriptionInput.value.trim(),
      name: orderName.value.trim(),
      phone: orderPhone.value.trim(),
      pickup_date: pickupDate.value
    });
    orderResult.textContent = "Заказ № " + order.id + " сохранён. Стоимость: "
      + formatRubles(order.total) + ". Посмотреть его можно в личном кабинете.";
  } catch (error) {
    orderResult.textContent = error.status === 401
      ? "Для сохранения заказа войдите в личном кабинете. Введённые здесь данные пока сохранены в форме."
      : error.message;
  } finally {
    button.disabled = false;
    orderResult.hidden = false;
  }
});

clearErrorsOnInput(orderForm, orderResult);
loadOrderCakes();
