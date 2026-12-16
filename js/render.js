const currencyFormatter = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

// Защита от XSS при выводе пользовательского текста
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-");
  return `${day}.${month}.${year}`;
}

// Пересчёт 4 карточек сверху (считается по всем заказам, без учёта фильтров)
function renderKPI(allOrders) {
  const totalOrders = allOrders.length;

  const totalRevenue = allOrders
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + order.totalPrice, 0);

  const inProgressCount = allOrders.filter(
    (order) => order.status === "in_progress",
  ).length;
  const completedCount = allOrders.filter(
    (order) => order.status === "completed",
  ).length;

  document.getElementById("statTotalOrders").textContent = totalOrders;
  document.getElementById("statTotalRevenue").textContent =
    currencyFormatter.format(totalRevenue);
  document.getElementById("statInProgress").textContent = inProgressCount;
  document.getElementById("statCompleted").textContent = completedCount;
}

// Отрисовка строк таблицы
function renderTable(filteredOrders) {
  const tbody = document.getElementById("ordersTableBody");
  const emptyState = document.getElementById("emptyState");

  if (filteredOrders.length === 0) {
    tbody.innerHTML = "";
    emptyState.hidden = false;
    return;
  }

  emptyState.hidden = true;

  tbody.innerHTML = filteredOrders
    .map((order) => {
      const statusInfo = STATUS_CONFIG[order.status] || STATUS_CONFIG.new;

      return `
      <tr data-id="${escapeHtml(order.id)}">
        <td><span class="cell-main">${escapeHtml(order.id)}</span></td>
        <td>
          <span class="cell-main">${escapeHtml(order.clientName)}</span>
          <span class="cell-sub">${escapeHtml(order.clientPhone)}</span>
        </td>
        <td>
          <span class="cell-main">${escapeHtml(order.productName)}</span>
          <span class="cell-sub">${order.quantity} ${escapeHtml(order.unit)}</span>
        </td>
        <td class="text-right">
          <span class="cell-price">${currencyFormatter.format(order.totalPrice)}</span>
        </td>
        <td>
          <span class="badge ${statusInfo.badgeClass}">${statusInfo.label}</span>
        </td>
        <td>${formatDate(order.createdAt)}</td>
        <td class="text-right">
          <div class="row-actions">
            <select class="status-select" data-action="change-status" aria-label="Изменить статус">
              <option value="new" ${order.status === "new" ? "selected" : ""}>Новый</option>
              <option value="in_progress" ${order.status === "in_progress" ? "selected" : ""}>В работе</option>
              <option value="completed" ${order.status === "completed" ? "selected" : ""}>Выполнен</option>
              <option value="cancelled" ${order.status === "cancelled" ? "selected" : ""}>Отменен</option>
            </select>
            <button type="button" class="btn-delete" data-action="delete" title="Удалить заказ" aria-label="Удалить заказ">
              &times;
            </button>
          </div>
        </td>
      </tr>
    `;
    })
    .join("");
}
