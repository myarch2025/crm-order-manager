const currencyFormatter = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

// Защита от XSS при выводе пользовательского текста
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-");
  return `${day}.${month}.${year}`;
}
function formatTimeLeft(expiresAt) {
  if (!expiresAt) return "";
  const diff = expiresAt - Date.now();
  if (diff <= 0) return "Время истекло...";

  const mins = Math.floor(diff / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  return `Осталось: ${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

// Пересчёт 4 карточек сверху (считается по всем заказам, без учёта фильтров)
// Статусы, по которым деньги уже поступили в кассу/на счёт
const REVENUE_STATUSES = ["paid", "in_progress", "completed"];

function renderKPI(allOrders) {
  const totalOrders = allOrders.length;

  const totalRevenue = allOrders
    .filter((order) => REVENUE_STATUSES.includes(order.status))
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
      const allowedStatuses = [order.status, ...statusInfo.allowedNext];
      const isFinalStatus = statusInfo.allowedNext.length === 0;

      const optionsHtml = Object.entries(STATUS_CONFIG)
        .map(([key, config]) => {
          // Вручную в select нельзя поставить 'paid' — это делает только касса
          const isManualAllowed =
            allowedStatuses.includes(key) &&
            (key !== "paid" || order.status === "paid");
          const isSelected = order.status === key ? "selected" : "";
          const isDisabled = !isManualAllowed ? "disabled" : "";
          return `<option value="${escapeHtml(key)}" ${isSelected} ${isDisabled}>${escapeHtml(config.label)}</option>`;
        })
        .join("");

      const timerHtml =
        order.status === "new" && order.expiresAt
          ? `<span class="payment-timer" data-expires="${order.expiresAt}">${escapeHtml(formatTimeLeft(order.expiresAt))}</span>`
          : "";

      const cashboxBtnHtml =
        order.status === "new"
          ? `<button type="button" class="btn-cashbox" data-action="simulate-payment" title="Имитировать сигнал оплаты от кассы">💳 Оплата</button>`
          : "";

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
          <span class="badge ${escapeHtml(statusInfo.badgeClass)}">${escapeHtml(statusInfo.label)}</span>
          ${timerHtml}
        </td>
        <td>${escapeHtml(formatDate(order.createdAt))}</td>
        <td class="text-right">
          <div class="row-actions">
            ${cashboxBtnHtml}
            <select
              class="status-select"
              data-action="change-status"
              aria-label="Изменить статус"
              ${isFinalStatus ? "disabled" : ""}
            >
              ${optionsHtml}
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
