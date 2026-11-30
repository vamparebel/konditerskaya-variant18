"use strict";

// Общий запрос к нашему серверу. Cookie входа браузер отправляет сам.
async function apiRequest(path, data) {
  let response;
  try {
    response = await fetch(path, data === undefined ? {} : {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
  } catch (error) {
    throw new Error("Сервер недоступен. Проверьте соединение и повторите.");
  }
  let result;
  try {
    result = await response.json();
  } catch (error) {
    throw new Error("Сервер вернул непонятный ответ. Попробуйте позже.");
  }
  if (!response.ok) {
    const error = new Error(typeof result.detail === "string" ? result.detail : "Проверьте введённые данные.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function rubles(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency", currency: "RUB", maximumFractionDigits: 0
  }).format(value);
}

// Данные из базы вставляются через textContent, а не как HTML.
function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function cakeLink(cake) {
  return "cake.html?id=" + encodeURIComponent(cake.id);
}

function makeCakeCard(cake) {
  const card = makeElement("li", "product-card");
  const article = makeElement("article");
  const link = makeElement("a", "card-image");
  link.href = cakeLink(cake);
  link.setAttribute("aria-label", "Подробнее о торте «" + cake.name + "»");
  const image = makeElement("img");
  image.src = cake.image;
  image.alt = "Торт «" + cake.name + "»: пример оформления";
  image.width = 640;
  image.height = 480;
  image.loading = "lazy";
  link.append(image);
  if (cake.badge) link.append(makeElement("span", "card-badge", cake.badge));
  const content = makeElement("div", "card-content");
  const title = makeElement("h3");
  const titleLink = makeElement("a", "", cake.name);
  titleLink.href = cakeLink(cake);
  title.append(titleLink);
  const bottom = makeElement("div", "card-bottom");
  const price = makeElement("p");
  price.append(makeElement("strong", "", rubles(cake.price)), makeElement("span", "", " / кг"));
  bottom.append(price);
  content.append(makeElement("p", "eyebrow", cake.category), title,
    makeElement("p", "card-description", cake.description), bottom);
  article.append(link, content);
  card.append(article);
  return card;
}
