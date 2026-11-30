"use strict";

const accountStatus = document.getElementById("account-status");
const authPanels = document.getElementById("auth-panels");
const accountContent = document.getElementById("account-content");

async function showAccount() {
  try {
    const user = await apiRequest("/api/me");
    authPanels.hidden = true;
    accountContent.hidden = false;
    document.getElementById("profile-name").textContent = user.name + " · " + user.email;
    accountStatus.textContent = "";
    await loadOrders();
  } catch (error) {
    authPanels.hidden = false;
    accountContent.hidden = true;
    accountStatus.textContent = error.status === 401 ? "Войдите или создайте учётную запись." : error.message;
  }
}

async function loadOrders() {
  const status = document.getElementById("orders-status");
  status.textContent = "Загружаем заказы…";
  try {
    const orders = await apiRequest("/api/orders");
    const cards = orders.map(function (order) {
      const card = makeElement("li", "order-card");
      const filling = { 0: "сливочная", 150: "шоколадная", 250: "ягодная" }[order.filling];
      card.append(makeElement("h3", "", "Заказ № " + order.id + " · " + order.cake_name),
        makeElement("p", "", "Вес: " + order.weight + " кг. Начинка: " + filling + "."),
        makeElement("p", "", order.inscription ? "Надпись: «" + order.inscription + "»" : "Без надписи"),
        makeElement("p", "", "Самовывоз: " + order.pickup_date.split("-").reverse().join(".") + ". Статус: " + order.status),
        makeElement("p", "", "Стоимость: " + formatRubles(order.total)));
      return card;
    });
    document.getElementById("orders-list").replaceChildren(...cards);
    status.textContent = orders.length ? "" : "У вас пока нет заказов.";
  } catch (error) {
    status.textContent = error.message;
  }
}

function setupAuthForm(prefix) {
  const form = document.getElementById(prefix + "-form");
  const result = document.getElementById(prefix + "-result");
  const email = document.getElementById(prefix + "-email");
  const password = document.getElementById(prefix + "-password");
  const name = document.getElementById(prefix + "-name");
  clearErrorsOnInput(form, result);
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    result.hidden = true;
    const nameValid = !name || validateName(name);
    const emailValid = showFieldError(email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) && email.value.length <= 254
      ? "" : "Введите почту в формате name@example.com.");
    const passwordValid = showFieldError(password, password.value.length >= 8 && password.value.length <= 128
      ? "" : "Введите пароль длиной от 8 до 128 символов.");
    if (!nameValid || !emailValid || !passwordValid) {
      focusFirstError(form);
      return;
    }
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      const data = { email: email.value.trim(), password: password.value };
      if (name) data.name = name.value.trim();
      await apiRequest("/api/" + prefix, data);
      password.value = "";
      await showAccount();
    } catch (error) {
      result.textContent = error.message;
      result.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
}

setupAuthForm("login");
setupAuthForm("register");
document.getElementById("logout").addEventListener("click", async function () {
  try {
    await apiRequest("/api/logout", {});
    document.getElementById("orders-list").replaceChildren();
    document.getElementById("profile-name").textContent = "";
    await showAccount();
  } catch (error) {
    accountStatus.textContent = error.message;
  }
});
showAccount();
