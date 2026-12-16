const STORAGE_KEY = "stroysnab_crm_orders_v1";

function loadOrders() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    saveOrders(initialOrders);
    return [...initialOrders];
  }
  try {
    return JSON.parse(saved);
  } catch (error) {
    console.error("Ошибка чтения localStorage:", error);
    return [...initialOrders];
  }
}

function saveOrders(orders) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
}

function resetOrdersStorage() {
  localStorage.removeItem(STORAGE_KEY);
  return loadOrders();
}
