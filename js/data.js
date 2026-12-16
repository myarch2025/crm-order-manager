// const STATUS_CONFIG = {
//   new: {
//     label: "Новый",
//     badgeClass: "badge--blue",
//   },
//   in_progress: {
//     label: "В работе",
//     badgeClass: "badge--orange",
//   },
//   completed: {
//     label: "Выполнен",
//     badgeClass: "badge--green",
//   },
//   cancelled: {
//     label: "Отменен",
//     badgeClass: "badge--red",
//   },
// };
const STATUS_CONFIG = {
  new: {
    label: "Новый",
    badgeClass: "badge--blue",
    allowedNext: ["in_progress", "cancelled"],
  },
  in_progress: {
    label: "В работе",
    badgeClass: "badge--orange",
    allowedNext: ["completed", "cancelled"],
  },
  completed: {
    label: "Выполнен",
    badgeClass: "badge--green",
    allowedNext: [],
  },
  cancelled: {
    label: "Отменен",
    badgeClass: "badge--red",
    allowedNext: [],
  },
};

const initialOrders = [
  {
    id: "ORD-1001",
    clientName: "ООО «СибСтройМонтаж»",
    clientPhone: "+7 (391) 245-18-90",
    productName: "Брус хвойный 150×150×6000",
    quantity: 12,
    unit: "м³",
    totalPrice: 186000,
    status: "completed",
    createdAt: "2026-12-10",
  },
  {
    id: "ORD-1002",
    clientName: "ИП Ковалев А. В.",
    clientPhone: "+7 (902) 999-34-12",
    productName: "Утеплитель базальтовый 100 мм",
    quantity: 45,
    unit: "уп.",
    totalPrice: 54000,
    status: "in_progress",
    createdAt: "2026-12-12",
  },
  {
    id: "ORD-1003",
    clientName: "СК «Енисей-Дом»",
    clientPhone: "+7 (391) 288-00-45",
    productName: "Металлочерепица Монтеррей RAL 7024",
    quantity: 140,
    unit: "м²",
    totalPrice: 91000,
    status: "new",
    createdAt: "2026-12-14",
  },
  {
    id: "ORD-1004",
    clientName: "Соколов Дмитрий",
    clientPhone: "+7 (913) 550-77-21",
    productName: "Доска обрезная 50×150×6000",
    quantity: 30,
    unit: "шт.",
    totalPrice: 28500,
    status: "new",
    createdAt: "2026-12-15",
  },
  {
    id: "ORD-1005",
    clientName: "ООО «РемСервис»",
    clientPhone: "+7 (923) 301-19-88",
    productName: "Цемент М500 (мешок 50 кг)",
    quantity: 60,
    unit: "меш.",
    totalPrice: 31200,
    status: "cancelled",
    createdAt: "2026-12-11",
  },
  {
    id: "ORD-1006",
    clientName: "ИП Морозова Е. Н.",
    clientPhone: "+7 (950) 412-66-09",
    productName: "Фанера влагостойкая ФСФ 18 мм",
    quantity: 20,
    unit: "лист",
    totalPrice: 46000,
    status: "completed",
    createdAt: "2026-12-13",
  },
];
