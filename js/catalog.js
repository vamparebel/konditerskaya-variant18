"use strict";

const filterForm = document.getElementById("filter-form");
const categorySelect = document.getElementById("category");
const sortSelect = document.getElementById("sort");
const catalogList = document.getElementById("catalog-list");
let catalogCakes = [];

function updateCatalog() {
  const cakes = catalogCakes.filter(cake => categorySelect.value === "all" || cake.category === categorySelect.value);
  if (sortSelect.value === "price-asc") cakes.sort((a, b) => a.price - b.price);
  else if (sortSelect.value === "price-desc") cakes.sort((a, b) => b.price - a.price);
  else if (sortSelect.value === "name") cakes.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  catalogList.replaceChildren(...cakes.map(makeCakeCard));
  document.getElementById("catalog-count").textContent = "Найдено тортов: " + cakes.length;
}

async function loadCatalog() {
  const status = document.getElementById("data-status");
  try {
    catalogCakes = await apiRequest("/api/cakes");
    updateCatalog();
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message + " Обновите страницу для повторной загрузки.";
    document.getElementById("catalog-count").textContent = "Каталог не загружен";
  }
}
filterForm.addEventListener("change", updateCatalog);
filterForm.addEventListener("submit", event => event.preventDefault());
filterForm.addEventListener("reset", function (event) {
  event.preventDefault();
  categorySelect.value = "all";
  sortSelect.value = "default";
  updateCatalog();
});
loadCatalog();
