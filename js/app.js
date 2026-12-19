const state = {
  orders: loadOrders(),
  activeView: "orders", // 'orders' | 'analytics' | 'clients'
  searchQuery: "",
  statusFilter: "all",
  sortBy: "createdAt",
  sortOrder: "desc",
};

// Единая функция обновления экрана
function updateApp() {
  const ordersView = document.getElementById("ordersView");
  const analyticsView = document.getElementById("analyticsView");
  const clientsView = document.getElementById("clientsView");
  const topbarSearch = document.querySelector(".topbar__search");
  const searchInput = document.getElementById("searchInput");

  const query = state.searchQuery.trim().toLowerCase();

  // 1. Постоянный крестик очистки горит всегда, когда в поиске есть текст
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  if (clearSearchBtn) {
    clearSearchBtn.hidden = state.searchQuery.length === 0;
  }

  // 2. Скрываем поиск в Аналитике и меняем подсказку под текущий раздел
  if (topbarSearch) {
    topbarSearch.hidden = state.activeView === "analytics";
  }
  if (searchInput) {
    searchInput.placeholder =
      state.activeView === "clients"
        ? "Поиск по имени клиента или телефону..."
        : "Поиск по номеру (ORD-1001) или клиенту...";
  }

  // 3. Переключаем видимость экранов
  ordersView.hidden = state.activeView !== "orders";
  analyticsView.hidden = state.activeView !== "analytics";
  clientsView.hidden = state.activeView !== "clients";

  if (state.activeView === "analytics") {
    renderAnalytics(state.orders);
    return;
  }

  if (state.activeView === "clients") {
    renderClients(state.orders, state.searchQuery);
    return;
  }

  // 4. Кнопка "Сбросить фильтры" в панели заказов
  const resetFiltersBtn = document.getElementById("resetFiltersBtn");
  if (resetFiltersBtn) {
    const hasActiveFilters = query.length > 0 || state.statusFilter !== "all";
    resetFiltersBtn.hidden = !hasActiveFilters;
  }

  renderKPI(state.orders);

  const processedOrders = state.orders
    .filter((order) => {
      const matchesStatus =
        state.statusFilter === "all" ||
        (state.statusFilter === "special"
          ? Boolean(order.isSpecialControl)
          : order.status === state.statusFilter);

      const matchesSearch =
        order.id.toLowerCase().includes(query) ||
        order.clientName.toLowerCase().includes(query) ||
        order.productName.toLowerCase().includes(query);

      return matchesStatus && matchesSearch;
    })
    .sort((a, b) => {
      // Приоритет бизнес-логики: заказы 'paid' всегда поднимаются на самый верх
      const isAPaid = a.status === "paid";
      const isBPaid = b.status === "paid";

      if (isAPaid && !isBPaid) return -1;
      if (!isAPaid && isBPaid) return 1;

      const direction = state.sortOrder === "asc" ? 1 : -1;

      if (state.sortBy === "totalPrice") {
        return (a.totalPrice - b.totalPrice) * direction;
      }
      return a.createdAt.localeCompare(b.createdAt) * direction;
    });

  renderTable(processedOrders);
}

// Генерация следующего номера заказа (ORD-1007 и т.д.)
function generateNextOrderId(orders) {
  const maxNum = orders.reduce((max, order) => {
    const num = parseInt(order.id.replace("ORD-", ""), 10);
    return !isNaN(num) && num > max ? num : max;
  }, 1000);

  return `ORD-${maxNum + 1}`;
}

// --- Обработчики событий ---

// 1. Поиск в реальном времени
document.getElementById("searchInput").addEventListener("input", (event) => {
  state.searchQuery = event.target.value;
  updateApp();
});

// 2. Переключение табов-фильтров (делегирование)
document
  .getElementById("statusFilterGroup")
  .addEventListener("click", (event) => {
    const tab = event.target.closest(".filter-tab");
    if (!tab) return;

    document
      .querySelectorAll(".filter-tab")
      .forEach((btn) => btn.classList.remove("filter-tab--active"));
    tab.classList.add("filter-tab--active");

    state.statusFilter = tab.dataset.status;
    updateApp();
  });

// 3. Сортировка
document.getElementById("sortSelect").addEventListener("change", (event) => {
  const [sortBy, sortOrder] = event.target.value.split("-");
  state.sortBy = sortBy;
  state.sortOrder = sortOrder;
  updateApp();
});

// 4. Действия внутри таблицы (смена статуса и удаление)
const ordersTableBody = document.getElementById("ordersTableBody");

ordersTableBody.addEventListener("change", (event) => {
  if (event.target.dataset.action !== "change-status") return;

  const row = event.target.closest("tr");
  if (!row) return;

  const orderId = row.dataset.id;
  const newStatus = event.target.value;

  const targetOrder = state.orders.find((item) => item.id === orderId);
  if (!targetOrder) return;

  // 1. Проверка разрешённого перехода (State Machine)
  const allowed = STATUS_CONFIG[targetOrder.status]?.allowedNext || [];
  if (!allowed.includes(newStatus)) {
    alert("Недопустимый переход статуса!");
    updateApp();
    return;
  }

  // 2. Подтверждение для финальных статусов
  if (newStatus === "completed" || newStatus === "cancelled") {
    const statusLabel = STATUS_CONFIG[newStatus].label;
    const isConfirmed = confirm(
      `Перевести заказ ${orderId} в статус «${statusLabel}»? Отменить это действие будет нельзя.`,
    );
    if (!isConfirmed) {
      updateApp();
      return;
    }
  }

  targetOrder.status = newStatus;
  saveOrders(state.orders);
  updateApp();
});

ordersTableBody.addEventListener("click", (event) => {
  const resolveBtn = event.target.closest('[data-action="resolve-special"]');
  if (resolveBtn) {
    const row = resolveBtn.closest("tr");
    const orderId = row?.dataset.id;
    const targetOrder = state.orders.find((item) => item.id === orderId);

    if (targetOrder && targetOrder.isSpecialControl) {
      if (
        confirm(
          `Подтвердить поступление оплаты по заказу ${orderId} и снять его с особого контроля?`,
        )
      ) {
        targetOrder.isSpecialControl = false;
        saveOrders(state.orders);
        updateApp();
      }
    }
    return;
  }

  const deleteBtn = event.target.closest('[data-action="delete"]');
  if (!deleteBtn) return;

  const row = deleteBtn.closest("tr");
  if (!row) return;

  const orderId = row.dataset.id;
  const targetOrder = state.orders.find((item) => item.id === orderId);
  if (!targetOrder) return;

  // Запрещаем удалять выполненные заказы (опционально, но защищает отчётность)
  if (targetOrder.status === "completed") {
    showToast("Нельзя удалить выполненный или контрольный заказ", "danger");
    return;
  }

  if (!confirm(`Удалить заказ ${orderId}?`)) return;

  state.orders = state.orders.filter((item) => item.id !== orderId);
  saveOrders(state.orders);
  if (newStatus === "cancelled" && targetOrder.isSpecialControl) {
    const reason = prompt(
      `Заказ ${orderId} находится на особом контроле. Укажите причину отмены / возврата на склад:`,
    );
    if (!reason || !reason.trim()) {
      alert(
        "Отмена не выполнена: для контрольного заказа обязательно указать причину.",
      );
      updateApp();
      return;
    }

    targetOrder.cancelReason = reason.trim();
    targetOrder.isSpecialControl = false; // Снимаем с контроля, так как причина зафиксирована
  }
  updateApp();
});

// 5. Управление модальным окном (<dialog>) и авторасчёт заказа
const modal = document.getElementById("createOrderModal");
const createForm = document.getElementById("createOrderForm");
const productSelect = document.getElementById("productSelect");
const quantityInput = document.getElementById("quantity");
const unitDisplayInput = document.getElementById("unitDisplay");
const totalPriceInput = document.getElementById("totalPrice");

// Заполняем выпадающий список товаров из справочника PRODUCTS_CATALOG
function initProductSelect() {
  productSelect.innerHTML = PRODUCTS_CATALOG.map(
    (product) =>
      `<option value="${product.id}">${product.name} (${currencyFormatter.format(product.price)} / ${product.unit})</option>`,
  ).join("");
}

// Автоматический пересчёт единицы измерения и итоговой суммы
function recalculateOrderForm() {
  const selectedProduct = PRODUCTS_CATALOG.find(
    (p) => p.id === productSelect.value,
  );
  if (!selectedProduct) return;

  const qty = Math.max(1, Number(quantityInput.value) || 1);
  unitDisplayInput.value = `${selectedProduct.unit} × ${currencyFormatter.format(selectedProduct.price)}`;
  totalPriceInput.value = selectedProduct.price * qty;
}

productSelect.addEventListener("change", recalculateOrderForm);
quantityInput.addEventListener("input", recalculateOrderForm);

document.getElementById("openCreateModalBtn").addEventListener("click", () => {
  initProductSelect();
  createForm.reset();
  recalculateOrderForm();
  modal.showModal();
});

document.getElementById("closeModalBtn").addEventListener("click", () => {
  modal.close();
});

document.getElementById("cancelModalBtn").addEventListener("click", () => {
  modal.close();
});

modal.addEventListener("click", (event) => {
  if (event.target === modal) {
    modal.close();
  }
});

// Создание нового заказа
createForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(createForm);
  const selectedProduct = PRODUCTS_CATALOG.find(
    (p) => p.id === formData.get("productId"),
  );
  if (!selectedProduct) return;

  const qty = Math.max(1, Number(formData.get("quantity")) || 1);
  const selectedStatus = formData.get("status");
  const today = new Date().toISOString().split("T")[0];

  const newOrder = {
    id: generateNextOrderId(state.orders),
    clientName: formData.get("clientName").trim(),
    clientPhone: formData.get("clientPhone").trim(),
    productName: selectedProduct.name,
    quantity: qty,
    unit: selectedProduct.unit,
    totalPrice: selectedProduct.price * qty,
    status: selectedStatus,
    // Если заказ создан сразу в работу или выполнен в обход кассы — ставим на особый контроль
    isSpecialControl: selectedStatus !== "new",
    createdAt: today,
    expiresAt: selectedStatus === "new" ? Date.now() + 2 * 60 * 1000 : null,
  };

  state.orders.unshift(newOrder);
  saveOrders(state.orders);
  updateApp();

  createForm.reset();
  modal.close();
});

// 6. Сброс демо-данных в сайдбаре
document.getElementById("resetDemoDataBtn").addEventListener("click", () => {
  state.orders = resetOrdersStorage();
  updateApp();
});

// Имитация автоматического сигнала от кассы / эквайринга
ordersTableBody.addEventListener("click", (event) => {
  const payBtn = event.target.closest('[data-action="simulate-payment"]');
  if (!payBtn) return;

  const row = payBtn.closest("tr");
  if (!row) return;

  const orderId = row.dataset.id;
  const targetOrder = state.orders.find((item) => item.id === orderId);

  if (targetOrder && targetOrder.status === "new") {
    targetOrder.status = "paid";
    targetOrder.expiresAt = null;
    saveOrders(state.orders);
    updateApp();
    showToast("Оплата по заказу ${orderId} подтверждена!", "success");
  }
});

// Фоновый робот: обновляет текст таймеров точечно и отменяет просроченные заказы
setInterval(() => {
  let hasChanges = false;
  const now = Date.now();

  state.orders.forEach((order) => {
    if (order.status === "new" && order.expiresAt && now >= order.expiresAt) {
      order.status = "cancelled";
      order.expiresAt = null;
      hasChanges = true;
    }
  });

  if (hasChanges) {
    saveOrders(state.orders);
    updateApp(); // Перерисовываем таблицу ТОЛЬКО если какой-то заказ реально отменился
    return;
  }

  // Если ничего не отменилось — обновляем только цифры внутри спанов, не трогая <select>
  document
    .querySelectorAll(".payment-timer[data-expires]")
    .forEach((timerEl) => {
      const expiresAt = Number(timerEl.dataset.expires);
      timerEl.textContent = formatTimeLeft(expiresAt);
    });
}, 1000);

// Перетаскивание таблицы зажатой левой кнопкой мыши + прокрутка колесиком
const tableResponsive = document.querySelector(".table-responsive");

if (tableResponsive) {
  let isDragging = false;
  let startX = 0;
  let startScrollLeft = 0;

  tableResponsive.addEventListener("mousedown", (event) => {
    // 1. Работаем только по левой кнопке мыши (button === 0)
    if (event.button !== 0) return;

    // 2. Не перехватываем клик по интерактивным элементам
    if (event.target.closest("select, button, a, input")) return;

    // 3. Не перехватываем клик по самой полосе прокрутки внизу
    const rect = tableResponsive.getBoundingClientRect();
    if (event.clientY > rect.top + tableResponsive.clientHeight) return;

    isDragging = true;
    startX = event.pageX;
    startScrollLeft = tableResponsive.scrollLeft;
    tableResponsive.style.cursor = "grabbing";
    tableResponsive.style.userSelect = "none"; // Запрещаем выделение текста при перетаскивании
  });

  window.addEventListener("mousemove", (event) => {
    if (!isDragging) return;
    event.preventDefault();
    const deltaX = event.pageX - startX;
    tableResponsive.scrollLeft = startScrollLeft - deltaX;
  });

  window.addEventListener("mouseup", () => {
    if (!isDragging) return;
    isDragging = false;
    tableResponsive.style.cursor = "";
    tableResponsive.style.userSelect = "";
  });
}
// Переключение разделов меню в сайдбаре (Заказы / Аналитика)
document.querySelector(".sidebar__nav").addEventListener("click", (event) => {
  const link = event.target.closest(".nav-list__link");
  if (!link) return;

  const targetHash = link.getAttribute("href");
  if (
    targetHash !== "#orders" &&
    targetHash !== "#analytics" &&
    targetHash !== "#clients"
  ) {
    event.preventDefault();
    showToast("Раздел «Номенклатура» находится в разработке", "info");
    return;
  }

  event.preventDefault();
  document.querySelectorAll(".nav-list__link").forEach((item) => {
    item.classList.remove("nav-list__link--active");
  });
  link.classList.add("nav-list__link--active");

  state.activeView = targetHash.replace("#", "");
  state.searchQuery = "";
  searchInputEl.value = "";
  updateApp();

  updateApp();
});
// Сброс поиска и фильтров из заглушки "Заказы не найдены"
const clearFiltersBtn = document.getElementById("clearFiltersBtn");
if (clearFiltersBtn) {
  clearFiltersBtn.addEventListener("click", () => {
    state.searchQuery = "";
    state.statusFilter = "all";

    document.getElementById("searchInput").value = "";
    document.querySelectorAll(".filter-tab").forEach((btn) => {
      btn.classList.toggle("filter-tab--active", btn.dataset.status === "all");
    });

    updateApp();
  });
}
const searchInputEl = document.getElementById("searchInput");

// Очистка только строки поиска по клику на крестик
document.getElementById("clearSearchBtn")?.addEventListener("click", () => {
  state.searchQuery = "";
  searchInputEl.value = "";
  searchInputEl.focus();
  updateApp();
});

// Очистка строки поиска по клавише Escape
searchInputEl?.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.searchQuery.length > 0) {
    state.searchQuery = "";
    searchInputEl.value = "";
    updateApp();
  }
});

// Единая функция полного сброса поиска и вкладок статусов
function resetAllFilters() {
  state.searchQuery = "";
  state.statusFilter = "all";
  searchInputEl.value = "";

  document.querySelectorAll(".filter-tab").forEach((btn) => {
    btn.classList.toggle("filter-tab--active", btn.dataset.status === "all");
  });

  updateApp();
}

document
  .getElementById("resetFiltersBtn")
  ?.addEventListener("click", resetAllFilters);
document
  .getElementById("clearFiltersBtn")
  ?.addEventListener("click", resetAllFilters);

document
  .getElementById("clearClientsSearchBtn")
  ?.addEventListener("click", resetAllFilters);

// Переход из карточки клиента к его заказам
document
  .getElementById("clientsTableBody")
  ?.addEventListener("click", (event) => {
    const btn = event.target.closest('[data-action="filter-client-orders"]');
    if (!btn) return;

    const clientName = btn.dataset.client;
    state.activeView = "orders";
    state.statusFilter = "all";
    state.searchQuery = clientName;

    document.getElementById("searchInput").value = clientName;

    document.querySelectorAll(".nav-list__link").forEach((link) => {
      link.classList.toggle(
        "nav-list__link--active",
        link.getAttribute("href") === "#orders",
      );
    });

    document.querySelectorAll(".filter-tab").forEach((tab) => {
      tab.classList.toggle("filter-tab--active", tab.dataset.status === "all");
    });

    updateApp();
  });
document
  .getElementById("clearClientsSearchBtn")
  ?.addEventListener("click", resetAllFilters);
document
  .getElementById("resetClientsToolbarBtn")
  ?.addEventListener("click", resetAllFilters);

// Если пользователь ввёл номер заказа в "Клиентах" — перекидываем его в "Заказы" с этим же запросом
document
  .getElementById("searchInOrdersFallbackBtn")
  ?.addEventListener("click", () => {
    state.activeView = "orders";
    state.statusFilter = "all";

    document.querySelectorAll(".nav-list__link").forEach((link) => {
      link.classList.toggle(
        "nav-list__link--active",
        link.getAttribute("href") === "#orders",
      );
    });

    document.querySelectorAll(".filter-tab").forEach((tab) => {
      tab.classList.toggle("filter-tab--active", tab.dataset.status === "all");
    });

    updateApp();
  });

// Первый запуск при загрузке страницы
updateApp();
