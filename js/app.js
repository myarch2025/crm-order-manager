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
      // 1. Приоритет бизнес-логики: заказы 'paid' всегда поднимаются на самый верх
      const isAPaid = a.status === "paid";
      const isBPaid = b.status === "paid";

      if (isAPaid && !isBPaid) return -1; // a идёт выше b
      if (!isAPaid && isBPaid) return 1; // b идёт выше a

      // 2. Обычная сортировка (по дате или сумме) для остальных заказов и внутри группы 'paid'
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
  const deleteBtn = event.target.closest('[data-action="delete"]');
  if (!deleteBtn) return;

  const row = deleteBtn.closest("tr");
  if (!row) return;

  const orderId = row.dataset.id;
  const targetOrder = state.orders.find((item) => item.id === orderId);
  if (!targetOrder) return;

  // Запрещаем удалять выполненные заказы (опционально, но защищает отчётность)
  if (targetOrder.status === "completed") {
    alert("Нельзя удалить выполненный заказ.");
    return;
  }

  if (!confirm(`Удалить заказ ${orderId}?`)) return;

  state.orders = state.orders.filter((item) => item.id !== orderId);
  saveOrders(state.orders);
  updateApp();
});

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

  const selectedStatus = formData.get("status");

  const newOrder = {
    id: generateNextOrderId(state.orders),
    clientName: formData.get("clientName").trim(),
    clientPhone: formData.get("clientPhone").trim(),
    productName: formData.get("productName").trim(),
    quantity: Number(formData.get("quantity")),
    unit: formData.get("unit"),
    totalPrice: Number(formData.get("totalPrice")),
    status: selectedStatus,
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

// Первый запуск при загрузке страницы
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
// // Перетаскивание таблицы мышью (Drag-to-Scroll) + прокрутка колесиком
// const tableResponsive = document.querySelector(".table-responsive");

// if (tableResponsive) {
//   let isDown = false;
//   let startX = 0;
//   let scrollLeftStart = 0;

//   tableResponsive.addEventListener("mousedown", (event) => {
//     const scrollbarHeight =
//       tableResponsive.offsetHeight - tableResponsive.clientHeight;
//     const scrollbarTop =
//       tableResponsive.getBoundingClientRect().bottom - scrollbarHeight;

//     if (event.button !== 0 || event.clientY >= scrollbarTop) return;
//     // Не перехватываем клик по селекту, кнопкам и ссылкам
//     if (event.target.closest("select, button, a, input")) return;
//     isDown = true;
//     tableResponsive.style.cursor = "grabbing";
//     startX = event.pageX - tableResponsive.offsetLeft;
//     scrollLeftStart = tableResponsive.scrollLeft;
//   });

//   window.addEventListener("mouseup", () => {
//     isDown = false;
//     tableResponsive.style.cursor = "";
//   });

//   tableResponsive.addEventListener("mousemove", (event) => {
//     if (!isDown) return;
//     event.preventDefault();
//     const x = event.pageX - tableResponsive.offsetLeft;
//     const walk = (x - startX) * 1.5;
//     tableResponsive.scrollLeft = scrollLeftStart - walk;
//   });

//   tableResponsive.addEventListener(
//     "wheel",
//     (event) => {
//       if (event.deltaX !== 0 || event.deltaY === 0) return;
//       event.preventDefault();
//       tableResponsive.scrollLeft += event.deltaY;
//     },
//     { passive: false },
//   );
// }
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
