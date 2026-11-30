"use strict";

const feedbackForm = document.getElementById("feedback-form");
const feedbackResult = document.getElementById("feedback-result");
const feedbackName = document.getElementById("feedback-name");
const feedbackEmail = document.getElementById("feedback-email");
const feedbackMessage = document.getElementById("feedback-message");

feedbackForm.addEventListener("submit", async function (event) {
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
  const button = feedbackForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await apiRequest("/api/feedback", {
      name: feedbackName.value.trim(), email: feedbackEmail.value.trim(),
      message: feedbackMessage.value.trim()
    });
    feedbackResult.textContent = feedbackName.value.trim() + ", сообщение сохранено. Спасибо за обратную связь!";
  } catch (error) {
    feedbackResult.textContent = error.message;
  } finally {
    button.disabled = false;
    feedbackResult.hidden = false;
  }
});

clearErrorsOnInput(feedbackForm, feedbackResult);
document.getElementById("feedback-submit").disabled = false;
