"use strict";

async function loadCake() {
  const status = document.getElementById("data-status");
  const oldPage = window.location.pathname.match(/cake-(.+)\.html$/);
  const id = new URLSearchParams(window.location.search).get("id") || (oldPage ? oldPage[1] : "");
  try {
    if (!id) throw new Error("Торт не выбран. Откройте каталог.");
    const cake = await apiRequest("/api/cakes/" + encodeURIComponent(id));
    document.title = cake.name + " — Крошка";
    document.getElementById("cake-order").href = "order.html?cake=" + encodeURIComponent(cake.id);
    document.getElementById("cake-breadcrumb").textContent = cake.name;
    document.getElementById("cake-title").textContent = cake.name;
    document.getElementById("cake-description").textContent = cake.description;
    document.getElementById("cake-category").textContent = cake.category + " · ручная работа";
    document.getElementById("cake-price").textContent = rubles(cake.price) + " / кг";
    document.getElementById("cake-ingredients").textContent = cake.ingredients;
    const image = document.getElementById("cake-image");
    image.src = cake.image;
    image.alt = "Торт «" + cake.name + "»: пример оформления";
    document.getElementById("cake-order").href = "order.html?cake=" + encodeURIComponent(cake.id);
    document.getElementById("cake-detail").hidden = false;
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message;
  }
}
loadCake();
