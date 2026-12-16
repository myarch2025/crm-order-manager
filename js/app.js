const state = {
  orders: loadOrders(),
  searchQuery: "",
  statusFilter: "all",
  sortBy: "createdAt",
  sortOrder: "desc",
};

// Единая функция обновления экрана
function updateApp() {
  renderKPI(state.orders);

  const query = state.searchQuery.trim().toLowerCase();

  const processedOrders = state.orders
    .filter((order) => {
      const matchesStatus =
        state.statusFilter === "all" || order.status === state.statusFilter;
      const matchesSearch =
        order.id.toLowerCase().includes(query) ||
        order.clientName.toLowerCase().includes(query) ||
        order.productName.toLowerCase().includes(query);

      return matchesStatus && matchesSearch;
    })
    .sort((a, b) => {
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
  const orderId = row.dataset.id;
  const newStatus = event.target.value;

  const targetOrder = state.orders.find((item) => item.id === orderId);
  if (targetOrder) {
    targetOrder.status = newStatus;
    saveOrders(state.orders);
    updateApp();
  }
});
ordersTableBody.addEventListener("change", (event) => {
  if (event.target.dataset.action !== "change-status") return;

  const row = event.target.closest("tr");
  const orderId = row.dataset.id;
  const newStatus = event.target.value;

  const targetOrder = state.orders.find((item) => item.id === orderId);
  if (!targetOrder) return;

  // 1. Проверяем, разрешен ли переход по правилам
  const allowed = STATUS_CONFIG[targetOrder.status].allowedNext;
  if (!allowed.includes(newStatus)) {
    alert("Недопустимый переход статуса!");
    updateApp();
    return;
  }

  // 2. Запрашиваем подтверждение для финальных статусов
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

// ordersTableBody.addEventListener("click", (event) => {
//   const deleteBtn = event.target.closest('[data-action="delete"]');
//   if (!deleteBtn) return;

//   const row = deleteBtn.closest("tr");
//   const orderId = row.dataset.id;

//   state.orders = state.orders.filter((item) => item.id !== orderId);
//   saveOrders(state.orders);
//   updateApp();
// });

// 5. Управление модальным окном (<dialog>)
const modal = document.getElementById("createOrderModal");
const createForm = document.getElementById("createOrderForm");

document.getElementById("openCreateModalBtn").addEventListener("click", () => {
  modal.showModal();
});

document.getElementById("closeModalBtn").addEventListener("click", () => {
  modal.close();
});

document.getElementById("cancelModalBtn").addEventListener("click", () => {
  modal.close();
});

// Закрытие по клику на тёмный фон (backdrop)
modal.addEventListener("click", (event) => {
  if (event.target === modal) {
    modal.close();
  }
});

// Создание нового заказа
createForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(createForm);
  const today = new Date().toISOString().split("T")[0];

  const newOrder = {
    id: generateNextOrderId(state.orders),
    clientName: formData.get("clientName").trim(),
    clientPhone: formData.get("clientPhone").trim(),
    productName: formData.get("productName").trim(),
    quantity: Number(formData.get("quantity")),
    unit: formData.get("unit"),
    totalPrice: Number(formData.get("totalPrice")),
    status: formData.get("status"),
    createdAt: today,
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

// Первый запуск при загрузке страницы
updateApp();
