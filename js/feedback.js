"use strict";

const feedbackForm = document.getElementById("feedback-form");
const feedbackResult = document.getElementById("feedback-result");
const feedbackName = document.getElementById("feedback-name");
const feedbackEmail = document.getElementById("feedback-email");
const feedbackMessage = document.getElementById("feedback-message");

feedbackForm.addEventListener("submit", function (event) {
  event.preventDefault();
  feedbackResult.hidden = true;
  const nameValid = validateName(feedbackName);
  const emailValid = showFieldError(feedbackEmail,
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(feedbackEmail.value.trim())
      && feedbackEmail.value.length <= 254
      ? "" : "Введите почту в формате name@example.com.");
  const messageLength = feedbackMessage.value.trim().length;
  const messageValid = showFieldError(feedbackMessage,
    messageLength >= 10 && messageLength <= 1000
      ? "" : "Напишите сообщение длиной от 10 до 1000 символов.");

  if (!nameValid || !emailValid || !messageValid) {
    focusFirstError(feedbackForm);
    return;
  }
  // Никаких отправок: сервер появится только в ПР 3.
  feedbackResult.textContent = feedbackName.value.trim()
    + ", сообщение проверено. Поля заполнены корректно. Отправка и сохранение пока не выполняются.";
  feedbackResult.hidden = false;
});

clearErrorsOnInput(feedbackForm, feedbackResult);
document.getElementById("feedback-submit").disabled = false;
