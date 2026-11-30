"use strict";

async function loadHome() {
  const status = document.getElementById("data-status");
  try {
    const cakes = await apiRequest("/api/cakes");
    document.getElementById("home-list").replaceChildren(...cakes.slice(0, 6).map(makeCakeCard));
    document.querySelector(".hero-note").textContent = cakes.length + " вкусов · от 1 кг · надпись по вашему желанию";
    const featured = cakes[0];
    if (featured) {
      document.querySelector(".hero-art img").src = featured.image;
      document.querySelector(".hero-art img").hidden = false;
      document.querySelector(".hero-art img").alt = "Торт «" + featured.name + "»";
      document.querySelector(".hero-caption strong").textContent = featured.name;
      document.querySelector(".hero-caption a").href = cakeLink(featured);
    }
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message + " Обновите страницу для повторной загрузки.";
  }
}
loadHome();
