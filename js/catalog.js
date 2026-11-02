"use strict";

const filterForm = document.getElementById("filter-form");
const categorySelect = document.getElementById("category");
const sortSelect = document.getElementById("sort");
const catalogList = document.getElementById("catalog-list");
// Сохраняем исходный порядок для пункта «Как в каталоге».
const catalogCards = Array.from(catalogList.querySelectorAll(".product-card"));

function updateCatalog() {
  const sortedCards = catalogCards.slice();
  if (sortSelect.value === "price-asc") {
    sortedCards.sort((a, b) => Number(a.dataset.price) - Number(b.dataset.price));
  } else if (sortSelect.value === "price-desc") {
    sortedCards.sort((a, b) => Number(b.dataset.price) - Number(a.dataset.price));
  } else if (sortSelect.value === "name") {
    sortedCards.sort((a, b) => a.dataset.name.localeCompare(b.dataset.name, "ru"));
  }

  let visibleCount = 0;
  sortedCards.forEach(function (card) {
    card.hidden = categorySelect.value !== "all" && card.dataset.category !== categorySelect.value;
    if (!card.hidden) visibleCount += 1;
    catalogList.appendChild(card);
  });
  document.getElementById("catalog-count").textContent = "Найдено тортов: " + visibleCount;
}

filterForm.addEventListener("change", updateCatalog);
filterForm.addEventListener("submit", function (event) { event.preventDefault(); });
filterForm.addEventListener("reset", function (event) {
  event.preventDefault();
  categorySelect.value = "all";
  sortSelect.value = "default";
  updateCatalog();
});
