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
          const isManualAllowed =
            allowedStatuses.includes(key) &&
            (key !== "paid" || order.status === "paid");
          const isSelected = order.status === key ? "selected" : "";
          const isDisabled = !isManualAllowed ? "disabled" : "";
          return `<option value="${escapeHtml(key)}" ${isSelected} ${isDisabled}>${escapeHtml(config.label)}</option>`;
        })
        .join("");

      // 1. Таймер для обычных новых заказов
      const timerHtml =
        order.status === "new" && order.expiresAt
          ? `<span class="payment-timer" data-expires="${order.expiresAt}">${escapeHtml(formatTimeLeft(order.expiresAt))}</span>`
          : "";

      // 2. Причина отмены (если контрольный заказ был отменён)
      const cancelReasonHtml = order.cancelReason
        ? `<span class="cell-sub">Причина: ${escapeHtml(order.cancelReason)}</span>`
        : "";

      // 3. Метка особого контроля под номером заказа
      const specialMarkHtml = order.isSpecialControl
        ? `<span class="special-flag" title="Заказ создан в обход этапа оплаты через кассу">⚠️ Особый контроль</span>`
        : "";

      // 4. Кнопка оплаты: для новых — "Оплата", для нестандартных — "Закрыть долг"
      let cashboxBtnHtml = "";
      if (order.status === "new") {
        cashboxBtnHtml = `<button type="button" class="btn-cashbox" data-action="simulate-payment" title="Имитировать сигнал оплаты от кассы">💳 Оплата</button>`;
      } else if (order.isSpecialControl && order.status !== "cancelled") {
        cashboxBtnHtml = `<button type="button" class="btn-cashbox" data-action="resolve-special" title="Подтвердить поступление оплаты и снять с контроля">💳 Закрыть долг</button>`;
      }

      // 5. Блокируем удаление для выполненных и контрольных заказов
      const isDeleteLocked =
        order.status === "completed" || order.isSpecialControl;
      const deleteTitle = isDeleteLocked
        ? "Удаление запрещено для выполненных и контрольных заказов"
        : "Удалить заказ";

      return `
      <tr data-id="${escapeHtml(order.id)}" class="${order.isSpecialControl ? "row--special" : ""}">
        <td>
          <span class="cell-main">${escapeHtml(order.id)}</span>
          ${specialMarkHtml}
        </td>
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
          ${cancelReasonHtml}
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
            <button
              type="button"
              class="btn-delete"
              data-action="delete"
              title="${deleteTitle}"
              aria-label="Удалить заказ"
              ${isDeleteLocked ? "disabled" : ""}
            >
              &times;
            </button>
          </div>
        </td>
      </tr>
    `;
    })
    .join("");
}

// Отрисовка экрана аналитики и графиков
function renderAnalytics(allOrders) {
  const paidOrders = allOrders.filter((o) =>
    REVENUE_STATUSES.includes(o.status),
  );
  const pendingOrders = allOrders.filter((o) => o.status === "new");
  const cancelledOrders = allOrders.filter((o) => o.status === "cancelled");

  const paidRevenue = paidOrders.reduce((sum, o) => sum + o.totalPrice, 0);
  const pendingRevenue = pendingOrders.reduce(
    (sum, o) => sum + o.totalPrice,
    0,
  );
  const lostRevenue = cancelledOrders.reduce((sum, o) => sum + o.totalPrice, 0);

  const avgCheck =
    paidOrders.length > 0 ? Math.round(paidRevenue / paidOrders.length) : 0;
  const conversionRate =
    allOrders.length > 0
      ? Math.round((paidOrders.length / allOrders.length) * 100)
      : 0;

  document.getElementById("statAvgCheck").textContent =
    currencyFormatter.format(avgCheck);
  document.getElementById("statPendingRevenue").textContent =
    currencyFormatter.format(pendingRevenue);
  document.getElementById("statConversionRate").textContent =
    `${conversionRate}%`;
  document.getElementById("statLostRevenue").textContent =
    currencyFormatter.format(lostRevenue);

  // 1. График распределения заказов по статусам
  const statusContainer = document.getElementById("statusChartContainer");
  const totalCount = allOrders.length || 1;

  const statusFillClasses = {
    new: "",
    paid: "bar-row__fill--priority",
    in_progress: "bar-row__fill--warning",
    completed: "bar-row__fill--success",
    cancelled: "bar-row__fill--danger",
  };

  statusContainer.innerHTML = Object.entries(STATUS_CONFIG)
    .map(([key, config]) => {
      const count = allOrders.filter((o) => o.status === key).length;
      const percent = Math.round((count / totalCount) * 100);
      const fillClass = statusFillClasses[key] || "";

      return `
        <div class="bar-row">
          <div class="bar-row__header">
            <span class="bar-row__label">${escapeHtml(config.label)}</span>
            <span class="bar-row__value">${count} шт. (${percent}%)</span>
          </div>
          <div class="bar-row__track">
            <div class="bar-row__fill ${fillClass}" style="width: ${percent}%"></div>
          </div>
        </div>
      `;
    })
    .join("");

  // 2. График "Топ клиентов по оплаченной выручке"
  const clientsContainer = document.getElementById("topClientsContainer");
  const clientTotals = {};

  paidOrders.forEach((order) => {
    clientTotals[order.clientName] =
      (clientTotals[order.clientName] || 0) + order.totalPrice;
  });

  const sortedClients = Object.entries(clientTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  if (sortedClients.length === 0) {
    clientsContainer.innerHTML =
      '<p class="empty-state__desc">Нет оплаченных заказов для построения рейтинга.</p>';
    return;
  }

  const maxClientRevenue = sortedClients[0][1] || 1;

  clientsContainer.innerHTML = sortedClients
    .map(([clientName, sum]) => {
      const percent = Math.round((sum / maxClientRevenue) * 100);
      return `
        <div class="bar-row">
          <div class="bar-row__header">
            <span class="bar-row__label">${escapeHtml(clientName)}</span>
            <span class="bar-row__value">${currencyFormatter.format(sum)}</span>
          </div>
          <div class="bar-row__track">
            <div class="bar-row__fill bar-row__fill--success" style="width: ${percent}%"></div>
          </div>
        </div>
      `;
    })
    .join("");
}
