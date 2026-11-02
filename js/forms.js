"use strict";

// Общие функции двух форм. Ошибка связана с полем через aria-describedby.
function showFieldError(field, message) {
  document.getElementById(field.id + "-error").textContent = message;
  field.setAttribute("aria-invalid", message ? "true" : "false");
  return message === "";
}

function validateName(field) {
  const length = field.value.trim().length;
  return showFieldError(field, length < 2 || length > 60
    ? "Введите имя длиной от 2 до 60 символов." : "");
}

function focusFirstError(form) {
  const field = form.querySelector('[aria-invalid="true"]');
  if (field) field.focus();
}

function clearErrorsOnInput(form, result) {
  form.addEventListener("input", function (event) {
    const field = event.target;
    if (document.getElementById(field.id + "-error")) {
      showFieldError(field, "");
    }
    // Старое сообщение об успехе уже не относится к изменённым данным.
    result.hidden = true;
  });
}

function formatRubles(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency", currency: "RUB", maximumFractionDigits: 0
  }).format(value);
}
