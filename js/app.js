
"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = value => new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(value);
const uid = prefix => `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const state = {
  user: { name: "Carlos Mendoza Ríos", profile: "Responsable de MYPE", ruc: "10458291042" },
  movements: [
    { id: "mov-1", date: "12/10/2024", description: "Factura a Innovatech Perú", type: "Ingreso", category: "Servicios profesionales", amount: 4000, status: "Validado" },
    { id: "mov-2", date: "10/10/2024", description: "Consultoría Corporación Retail", type: "Ingreso", category: "Servicios profesionales", amount: 8500, status: "Validado" },
    { id: "mov-3", date: "07/10/2024", description: "Servicio Gonzalo Vega", type: "Ingreso", category: "Asesoría contable", amount: 1200, status: "Validado" },
    { id: "mov-4", date: "05/10/2024", description: "Licencia de software", type: "Gasto", category: "Servicios", amount: 1920, status: "Revisado" },
    { id: "mov-5", date: "03/10/2024", description: "Alquiler de oficina", type: "Gasto", category: "Servicios básicos", amount: 7000, status: "Validado" },
    { id: "mov-6", date: "01/10/2024", description: "Proyecto Artesanías Andinas", type: "Ingreso", category: "Servicios profesionales", amount: 14750, status: "Validado" }
  ],
  receipts: [
    { id: "rec-1", code: "E001-0492", provider: "Innovatech Perú S.A.C.", amount: 4720, date: "12/10/2024", documentType: "Factura", category: "Servicios", deductible: true, status: "Validado", tone: "success", fileName: "comprobante_demostrativo.pdf" },
    { id: "rec-2", code: "F001-1934", provider: "Software Cloud Perú", amount: 2265.60, date: "10/10/2024", documentType: "Factura", category: "", deductible: true, status: "Requiere categoría", tone: "warning", fileName: "factura_cloud.pdf" },
    { id: "rec-3", code: "B002-0088", provider: "Transportes Lima", amount: 285, date: "08/10/2024", documentType: "Boleta", category: "Transporte", deductible: false, status: "Requiere revisión", tone: "warning", fileName: "boleta_transporte.jpg" },
    { id: "rec-4", code: "E001-0490", provider: "Artesanías Andinas", amount: 3500, date: "01/10/2024", documentType: "Factura", category: "Compras", deductible: true, status: "Validado", tone: "success", fileName: "factura_artesanias.pdf" }
  ],
  currentTax: 1425,
  activeView: "dashboard",
  editingMovementId: null,
  deletingMovementId: null,
  activeReceiptId: null,
  pendingReceiptFile: null,
  selectedCalendarDay: 18,
  calendarEvents: {
    12: { title: "Revisión de gastos", detail: "Verifica que los comprobantes estén registrados y correctamente categorizados.", amount: "Sin importe", status: "Pendiente", due: "Revisión programada" },
    15: { title: "DJ RUC 1", detail: "Declaración informativa registrada para el periodo.", amount: "Sin importe", status: "Presentado", due: "Presentado" },
    18: { title: "Declaración y pago mensual", detail: "Formulario Virtual N.° 621 · Periodo septiembre 2024", amount: "S/ 1,425.00", status: "Pendiente", due: "Vence en 6 días" },
    22: { title: "PLAME", detail: "Revisión de la declaración mensual de trabajadores y prestadores.", amount: "Por calcular", status: "Pendiente", due: "Vence el 22 de octubre" },
    25: { title: "SIRE", detail: "Revisión de los registros electrónicos de compras y ventas.", amount: "Sin importe", status: "Pendiente", due: "Vence el 25 de octubre" }
  }
};

document.addEventListener("DOMContentLoaded", init);

function init() {
  restorePreferences();
  bindAuth();
  bindNavigation();
  bindGlobalActions();
  bindDialogs();
  bindMovements();
  bindReceipts();
  bindCalculator();
  buildCalendar();
  bindAssistant();
  bindSettings();
  renderAll();
}

function bindAuth() {
  $("#showRegister").addEventListener("click", () => swapAuth("register"));
  $("#backLogin").addEventListener("click", () => swapAuth("login"));
  $$(".password-toggle").forEach(button => button.addEventListener("click", () => {
    const input = button.parentElement.querySelector("input");
    input.type = input.type === "password" ? "text" : "password";
    button.setAttribute("aria-label", input.type === "password" ? "Mostrar contraseña" : "Ocultar contraseña");
  }));
  $("#loginForm").addEventListener("submit", event => {
    event.preventDefault();
    const user = $("#loginUser");
    const pass = $("#loginPassword");
    $("#loginUserError").textContent = user.value.trim() ? "" : "Ingresa un correo o RUC.";
    $("#loginPasswordError").textContent = pass.value.length >= 8 ? "" : "La contraseña debe contener al menos 8 caracteres.";
    if (!user.value.trim() || !pass.value) return;
    const key = user.value.trim().toLowerCase();
    if ((loginLocks[key] || 0) > Date.now()) { $("#loginPasswordError").textContent = "Cuenta bloqueada temporalmente (60 segundos)."; return; }
    const account = demoAccounts[key];
    if (!account || account.password !== pass.value) {
      loginFails[key] = (loginFails[key] || 0) + 1;
      if (loginFails[key] >= 5) { loginLocks[key] = Date.now()+60000; loginFails[key]=0; $("#loginPasswordError").textContent="Cuenta bloqueada temporalmente (60 segundos)."; }
      else $("#loginPasswordError").textContent="Correo o contraseña incorrectos.";
      return;
    }
    loginFails[key]=0; Object.assign(state.user, {name:account.name,profile:account.profile,ruc:account.ruc}); renderAll(); enterApp();
  });
  $("#regPass").addEventListener("input", updateStrength);
  $("#registerForm").addEventListener("submit", event => {
    event.preventDefault();
    const pass = $("#regPass").value;
    const same = pass === $("#regPass2").value;
    if (!/^(?=.*[A-Z])(?=.*\d).{8,}$/.test(pass)) { $("#registerError").textContent="Usa al menos 8 caracteres, una mayúscula y un número."; return; }
    if (demoAccounts[$("#regEmail").value.trim().toLowerCase()]) { $("#registerError").textContent="Este correo ya está registrado."; return; }
    if (!event.currentTarget.checkValidity() || !same) {
      $("#registerError").textContent = same ? "Completa correctamente los campos obligatorios." : "Las contraseñas no coinciden.";
      event.currentTarget.reportValidity();
      return;
    }
    state.user.name = $("#regName").value.trim();
    state.user.profile = $("input[name='profile']:checked").value;
    demoAccounts[$("#regEmail").value.trim().toLowerCase()]={name:state.user.name, profile:state.user.profile,ruc:"10458291042",password:pass};
    renderAll();
    enterApp();
    toast("Cuenta de demostración creada para esta sesión.", "success");
  });
}

function swapAuth(target) {
  $("#authScreen").classList.toggle("hidden", target !== "login");
  $("#registerScreen").classList.toggle("hidden", target !== "register");
}

function enterApp() {
  $("#authScreen").classList.add("hidden");
  $("#registerScreen").classList.add("hidden");
  $("#appShell").classList.remove("hidden");
  showView("dashboard");
  requestAnimationFrame(drawCharts);
}

function updateStrength() {
  const value = $("#regPass").value;
  const box = $(".strength");
  box.className = "strength";
  let level = "sin evaluar";
  if (value.length) { level = "débil"; box.classList.add("weak"); }
  if (value.length >= 8) { level = "media"; box.classList.add("medium"); }
  if (value.length >= 10 && /\d/.test(value)) { level = "fuerte"; box.classList.add("strong"); }
  if (value.length >= 10 && /\d/.test(value) && /[^\w]/.test(value)) { level = "segura"; box.classList.add("secure"); }
  $("#strengthLabel").textContent = `Fortaleza: ${level}`;
}

function bindNavigation() {
  $$(".nav-item").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
  $$('[data-view-target]').forEach(button => button.addEventListener("click", () => showView(button.dataset.viewTarget)));
  $("#menuToggle").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
}

function showView(name) {
  state.activeView = name;
  $$(".view").forEach(view => view.classList.toggle("active", view.id === `view-${name}`));
  $$(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === name));
  $("#sidebar").classList.remove("open");
  $("#notificationPanel").classList.add("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (["dashboard", "reports"].includes(name)) requestAnimationFrame(drawCharts);
  $("#mainContent").focus({ preventScroll: true });
}

function bindGlobalActions() {
  $$('[data-toast]').forEach(button => button.addEventListener("click", () => toast(button.dataset.toast)));
  $("#notificationButton").addEventListener("click", () => $("#notificationPanel").classList.toggle("hidden"));
  $("#closeNotifications").addEventListener("click", () => $("#notificationPanel").classList.add("hidden"));
  $$(".notification-panel [data-view-target]").forEach(button => button.addEventListener("click", () => showView(button.dataset.viewTarget)));
  $$(".dismiss-alert").forEach(button => button.addEventListener("click", () => button.closest(".alert").remove()));
  const modules = [
    ["Inicio y resumen tributario", "dashboard"], ["Ingresos y gastos", "movements"], ["Comprobantes", "receipts"],
    ["Calculadora de impuestos", "calculator"], ["Calendario tributario", "calendar"], ["Asistente IA", "assistant"], ["Reportes", "reports"], ["Configuración", "settings"]
  ];
  $("#globalSearch").addEventListener("input", event => {
    const query = event.target.value.toLowerCase().trim();
    const box = $("#searchResults");
    const found = modules.filter(([label]) => label.toLowerCase().includes(query));
    box.innerHTML = found.map(([label, view]) => `<button data-search-view="${view}">${label}</button>`).join("");
    box.classList.toggle("hidden", !query || !found.length);
    $$('[data-search-view]', box).forEach(button => button.addEventListener("click", () => { showView(button.dataset.searchView); box.classList.add("hidden"); event.target.value = ""; }));
  });
  $("#downloadCsv").addEventListener("click", downloadCsv);
}

function bindDialogs() {
  $$('[data-close-dialog]').forEach(button => button.addEventListener('click', () => closeDialogWithoutSaving(button.closest('dialog'))));
  $$('dialog').forEach(dialog => {
    dialog.addEventListener('click', event => {
      const bounds = dialog.getBoundingClientRect();
      const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
      if (event.target === dialog && outside) closeDialogWithoutSaving(dialog);
    });
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      closeDialogWithoutSaving(dialog);
    });
  });
}

function closeDialogWithoutSaving(dialog) {
  if (!dialog?.open) return;
  if (dialog.id === 'movementDialog') {
    state.editingMovementId = null;
    $('#movementForm').reset();
    $('#movementDate').value = '2024-10-12';
  }
  if (dialog.id === 'deleteMovementDialog') state.deletingMovementId = null;
  if (dialog.id === 'receiptUploadDialog') {
    clearReceiptPreview();
    $('#receiptForm').reset();
    $('#receiptDate').value = '2024-10-12';
    $('#receiptFileError').textContent = '';
  }
  if (dialog.id === 'receiptDetailDialog') state.activeReceiptId = null;
  dialog.close('cancel');
}

function bindMovements() {
  $$(".open-movement").forEach(button => button.addEventListener("click", () => openMovement(button.dataset.type)));
  $("#saveMovement").addEventListener("click", event => {
    event.preventDefault();
    const form = $("#movementForm");
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const rawDate = $("#movementDate").value.split("-").reverse().join("/");
    const values = { docType: $("#movementDocType").value, code: $("#movementCode").value.trim(), party: $("#movementParty").value.trim(), ruc: $("#movementRuc").value.trim(), agent: $("#movementAgent").checked, retention: retentionValue(), date: rawDate, description: $("#movementDescription").value.trim(), type: $("#movementType").value, category: $("#movementCategory").value, amount: Number($("#movementAmount").value) };
    if (state.editingMovementId) {
      const item = state.movements.find(movement => movement.id === state.editingMovementId);
      Object.assign(item, values, { status: $("#movementPracticeStatus").value === "Anulado" ? "Anulado" : "Editado" });
      toast("Movimiento corregido y totales actualizados.", "success");
    } else {
      state.movements.unshift({ id: uid("mov"), ...values, status: $("#movementPracticeStatus").value === "Anulado" ? "Anulado" : values.ruc ? "Registrado" : "Observado" });
      toast("Movimiento registrado y totales actualizados.", "success");
    }
    state.editingMovementId = null; $("#movementDialog").close(); form.reset(); renderAll();
  });
  $("#movementSearch").addEventListener("input", renderMovementTable);
  $("#movementTypeFilter").addEventListener("change", renderMovementTable);
  $("#clearMovementFilters").addEventListener("click", () => { $("#movementSearch").value = ""; $("#movementTypeFilter").value = "Todos"; renderMovementTable(); });
  $("#confirmDeleteMovement").addEventListener("click", event => {
    event.preventDefault();
    state.movements = state.movements.filter(item => item.id !== state.deletingMovementId);
    state.deletingMovementId = null; $("#deleteMovementDialog").close(); renderAll(); toast("Movimiento eliminado y totales recalculados.", "success");
  });
}

function openMovement(type) {
  state.editingMovementId = null;
  $("#movementForm").reset();
  $("#movementType").value = type; $("#movementDocType").value=type==="Ingreso" && state.user.profile==="Profesional independiente"?"Recibo por honorarios":"Factura"; updateRetention();
  $("#movementDialogTitle").textContent = `Registrar ${type.toLowerCase()}`;
  $("#saveMovement").textContent = "Guardar movimiento";
  $("#movementDialog").showModal();
}

function editMovement(id) {
  const item = state.movements.find(movement => movement.id === id); if (!item) return;
  state.editingMovementId = id;
  $("#movementType").value = item.type; $("#movementDocType").value=item.docType||"Factura"; $("#movementCode").value=item.code||""; $("#movementParty").value=item.party||item.description; $("#movementRuc").value=item.ruc||""; $("#movementAgent").checked=!!item.agent; $("#movementDescription").value = item.description; $("#movementAmount").value = item.amount;
  $("#movementDate").value = item.date.split("/").reverse().join("-"); $("#movementCategory").value = item.category; updateRetention();
  $("#movementDialogTitle").textContent = `Editar ${item.type.toLowerCase()}`; $("#saveMovement").textContent = "Guardar cambios"; $("#movementDialog").showModal();
}

function askDeleteMovement(id) {
  const item = state.movements.find(movement => movement.id === id); if (!item) return;
  state.deletingMovementId = id; $("#deleteMovementText").textContent = `${item.description} · ${money(item.amount)}. Esta acción actualizará inmediatamente los totales.`; $("#deleteMovementDialog").showModal();
}

function totals() {
  return state.movements.reduce((acc, item) => { acc[item.type === "Ingreso" ? "income" : "expense"] += item.amount; return acc; }, { income: 0, expense: 0 });
}

function renderAll() {
  updateUserUI(); renderMovementTable(); renderRecentTable(); renderReceipts(); updateMetrics();
}

function updateMetrics() {
  const t = totals();
  const tax = state.currentTax;
  const values = { metricIncome: t.income, movementIncome: t.income, reportIncome: t.income, assistantIncome: t.income, metricExpense: t.expense, movementExpense: t.expense, reportExpense: t.expense, metricTax: tax, reportTax: tax };
  Object.entries(values).forEach(([id, value]) => { const el = $(`#${id}`); if (el) el.textContent = money(value); });
  $("#movementIgv").textContent = money(Math.max(0, (t.income - t.expense) * .18));
  $("#movementCount").textContent = state.movements.length;
}

function movementRows(items, actions = false) {
  return items.map(item => `<tr><td>${item.date}</td><td><b>${escapeHtml(item.description)}</b></td><td><span class="badge ${item.type === "Ingreso" ? "success" : "warning"}">${item.type}</span></td><td>${escapeHtml(item.category)}</td><td><b>${item.type === "Gasto" ? "− " : "+ "}${money(item.amount)}</b></td><td>${item.status}</td>${actions ? `<td><div class="row-actions"><button class="action-btn edit-movement" data-id="${item.id}" aria-label="Editar ${escapeHtml(item.description)}">✎ Editar</button><button class="action-btn delete delete-movement" data-id="${item.id}" aria-label="Eliminar ${escapeHtml(item.description)}">⌫ Eliminar</button></div></td>` : ""}</tr>`).join("");
}

function renderMovementTable() {
  const query = ($("#movementSearch")?.value || "").toLowerCase();
  const type = $("#movementTypeFilter")?.value || "Todos";
  const filtered = state.movements.filter(item => (!query || `${item.description} ${item.category}`.toLowerCase().includes(query)) && (type === "Todos" || item.type === type));
  $("#movementTable").innerHTML = movementRows(filtered, true);
  $$(".edit-movement").forEach(button => button.addEventListener("click", () => editMovement(button.dataset.id)));
  $$(".delete-movement").forEach(button => button.addEventListener("click", () => askDeleteMovement(button.dataset.id)));
}

function renderRecentTable() { $("#recentTable").innerHTML = movementRows(state.movements.slice(0, 5)); }

function renderReceipts() {
  $("#receiptGrid").innerHTML = state.receipts.map(item => `<article class="receipt-card" data-receipt-id="${item.id}"><header><div><small>${escapeHtml(item.documentType || "COMPROBANTE")}</small><h2>${escapeHtml(item.code)}</h2></div><span class="badge ${item.tone}">${item.status}</span></header><p>${escapeHtml(item.provider)}</p><dl><div><dt>Importe</dt><dd>${money(item.amount)}</dd></div><div><dt>Emisión</dt><dd>${item.date || "Octubre 2024"}</dd></div><div><dt>Archivo</dt><dd class="file-name">${escapeHtml(item.fileName || "Demostrativo")}</dd></div></dl><button class="btn ${item.status !== "Validado" ? "primary" : "secondary"} wide view-receipt" data-id="${item.id}">${item.status !== "Validado" ? "Revisar datos" : "Ver detalle"}</button></article>`).join("");
  $$(".view-receipt").forEach(button => button.addEventListener("click", () => openReceiptDetail(button.dataset.id)));
  updateReceiptReviewSummary();
}

function updateReceiptReviewSummary() {
  const pending = state.receipts.filter(item => item.status !== "Validado").length;
  const alert = $("#receiptReviewAlert");
  const noun = pending === 1 ? "comprobante requiere" : "comprobantes requieren";
  const count = $("#receiptReviewCount"); const message = $("#receiptReviewMessage"); const icon = $("#receiptReviewIcon");
  if (count) count.textContent = pending ? `${pending} ${noun} revisión` : "Todos los comprobantes están validados";
  if (message) message.textContent = pending ? "Abre cada registro pendiente, completa su categoría y confirma su condición." : "No quedan registros pendientes de revisión en este periodo.";
  if (icon) icon.textContent = pending ? "!" : "✓";
  if (alert) alert.className = `alert ${pending ? "warning" : "success"}`;
  const dashboardPending = $("#dashboardReceiptPending"); const notificationPending = $("#notificationReceiptPending");
  if (dashboardPending) dashboardPending.textContent = pending ? `${pending} ${pending === 1 ? "registro requiere" : "registros requieren"} revisión` : "Todos los comprobantes están validados";
  if (notificationPending) notificationPending.textContent = pending ? `Revisa ${pending} ${pending === 1 ? "registro incompleto" : "registros incompletos"}.` : "No tienes comprobantes pendientes.";
}

function refreshReceiptInterface() {
  renderReceipts();
  requestAnimationFrame(() => {
    renderReceipts();
    updateReceiptReviewSummary();
  });
}

function bindReceipts() {
  $("#simulateUpload").addEventListener("click", () => {
    $("#receiptForm").reset(); $("#receiptDate").value = "2024-10-12"; clearReceiptPreview(); $("#receiptUploadDialog").showModal();
  });
  $("#receiptFile").addEventListener("change", event => previewReceiptFile(event.target.files[0]));
  $("#saveReceipt").addEventListener("click", event => {
    event.preventDefault(); const form = $("#receiptForm");
    if (!state.pendingReceiptFile) { $("#receiptFileError").textContent = "Selecciona una imagen o un PDF para continuar."; return; }
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const category = $("#receiptCategory").value; if(category) categoryMemory[$("#receiptProvider").value.trim().toLowerCase()]=category;
    state.receipts.unshift({ id: uid("rec"), code: $("#receiptCode").value.trim(), ruc: $("#receiptRuc").value.trim(), provider: $("#receiptProvider").value.trim(), amount: Number($("#receiptAmount").value), date: $("#receiptDate").value.split("-").reverse().join("/"), documentType: $("#receiptDocumentType").value, category, deductible: $("#receiptDeductible").checked, status: category ? "Requiere validación" : "Requiere categoría", tone: "warning", fileName: state.pendingReceiptFile.name, fileType: state.pendingReceiptFile.type, fileUrl: URL.createObjectURL(state.pendingReceiptFile) });
    $("#receiptUploadDialog").close(); renderAll(); toast("Comprobante cargado. Revisa sus datos antes de validarlo.", "success"); clearReceiptPreview();
  });
  $("#validateReceipt").addEventListener("click", () => {
    const item = state.receipts.find(receipt => receipt.id === state.activeReceiptId); if (!item) return;
    if (item.status === "Validado" && item.ruc) { toast("Este comprobante ya se encuentra validado."); return; }
    const category = $("#detailReceiptCategory").value;
    if (!category) { $("#detailReceiptError").textContent = "Selecciona una categoría antes de validar."; $("#detailReceiptCategory").focus(); return; }
    if (!$("#detailReceiptRuc").checkValidity()) { $("#detailReceiptRuc").reportValidity(); return; } item.ruc=$("#detailReceiptRuc").value.trim(); categoryMemory[item.provider.toLowerCase()]=category; item.category = category; item.deductible = $("#detailReceiptDeductible").checked;
    item.status = "Validado";
    item.tone = "success";
    refreshReceiptInterface(); renderAll();
    const detailDialog = $("#receiptDetailDialog");
    if (detailDialog.open) detailDialog.close();
    state.activeReceiptId = null;
    toast("Datos guardados y comprobante validado. El contador de pendientes fue actualizado.", "success");
  });
  $("#openReceiptFile").addEventListener("click", () => {
    const item = state.receipts.find(receipt => receipt.id === state.activeReceiptId);
    if (item?.fileUrl) window.open(item.fileUrl, "_blank", "noopener"); else toast("Este registro inicial no contiene un archivo real. Carga uno nuevo para probar esta función.");
  });
}

function previewReceiptFile(file) {
  clearReceiptPreview(); if (!file) return;
  const allowed = ["image/png", "image/jpeg", "application/pdf"];
  if (!allowed.includes(file.type)) { $("#receiptFileError").textContent = "Formato no permitido. Utiliza JPG, PNG o PDF."; $("#receiptFile").value = ""; return; }
  if (file.size > 5 * 1024 * 1024) { $("#receiptFileError").textContent = "El archivo supera el máximo de 5 MB."; $("#receiptFile").value = ""; return; }
  state.pendingReceiptFile = file; $("#receiptFileError").textContent = "";
  const url = URL.createObjectURL(file); $("#receiptPreview").dataset.url = url;
  $("#receiptPreviewMedia").innerHTML = file.type === "application/pdf" ? `<embed src="${url}" type="application/pdf">` : `<img src="${url}" alt="Vista previa del comprobante seleccionado">`;
  $("#receiptFileName").textContent = file.name; $("#receiptFileMeta").textContent = `${file.type === "application/pdf" ? "PDF" : "Imagen"} · ${(file.size / 1024).toFixed(1)} KB · Listo para revisar`; $("#receiptPreview").classList.remove("hidden");
}

function clearReceiptPreview() {
  const oldUrl = $("#receiptPreview")?.dataset.url; if (oldUrl) URL.revokeObjectURL(oldUrl);
  state.pendingReceiptFile = null; $("#receiptPreview")?.classList.add("hidden"); if ($("#receiptPreviewMedia")) $("#receiptPreviewMedia").innerHTML = "";
}

function openReceiptDetail(id) {
  const item = state.receipts.find(receipt => receipt.id === id); if (!item) return;
  state.activeReceiptId = id; $("#detailReceiptCode").textContent = item.code;
  $("#detailReceiptPreview").innerHTML = item.fileUrl ? (item.fileType === "application/pdf" ? `<embed src="${item.fileUrl}" type="application/pdf">` : `<img src="${item.fileUrl}" alt="Comprobante ${escapeHtml(item.code)}">`) : `<div class="empty-file"><span>▤</span><b>Archivo demostrativo</b><small>Carga un nuevo comprobante para visualizar un archivo real.</small></div>`;
  const fields = [["Emisor", item.provider], ["Tipo", item.documentType || "Comprobante"], ["Fecha de emisión", item.date || "Octubre 2024"], ["Importe", money(item.amount)], ["Categoría", item.category || "Pendiente"], ["Deducible", item.deductible ? "Sí, marcado por el usuario" : "No marcado"], ["Archivo", item.fileName || "Sin archivo"], ["Estado", item.status]];
  $("#detailReceiptData").innerHTML = fields.map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join("");
  const validated = item.status === "Validado" && !!item.ruc;
  $("#detailReceiptRuc").value=item.ruc||""; $("#deductionResult").textContent=""; $("#detailReceiptCategory").value = item.category || "";
  $("#detailReceiptDeductible").checked = Boolean(item.deductible);
  $("#detailReceiptError").textContent = "";
  $("#receiptReviewFields").classList.toggle("hidden", validated);
  $("#validateReceipt").classList.toggle("hidden", validated);
  $("#receiptDetailDialog").showModal();
}

function bindCalculator() {
  $("#taxForm").addEventListener("submit", event => { event.preventDefault(); calculateTax(); });
  $("#sendResultToAssistant").addEventListener("click", () => { showView("assistant"); sendChat(`¿Cómo se obtuvo la estimación de ${state.lastSimulation?.total===null?"este caso":money(state.lastSimulation?.total??state.currentTax)}?`); });
}

function calculateTax() {
  const income = Math.max(0, Number($("#taxIncome").value));
  const expenses = Math.max(0, Number($("#taxExpenses").value));
  const paid = Math.max(0, Number($("#taxWithholdings").value));
  const profile = $("#taxProfile").value;
  const rate = profile === "independent" ? .08 : profile === "commerce" ? .015 : .01;
  const base = Math.max(0, income - expenses);
  const rent = income * rate;
  const igv = $("#includeIgv").checked ? Math.max(0, (income - expenses) * .18) : 0;
  const total = Math.max(0, rent + igv - paid);
  state.currentTax = total;
  $("#taxBase").textContent = money(base); $("#taxRent").textContent = money(rent); $("#taxIgv").textContent = money(igv); $("#taxPaid").textContent = `− ${money(paid)}`; $("#taxTotal").textContent = money(total);
  $("#taxExplanation").textContent = `Se consideraron ${money(income)} de ingresos y ${money(expenses)} de gastos. Se aplicó una tasa de renta demostrativa de ${(rate * 100).toFixed(1)}%${igv ? " y un IGV referencial de 18% sobre la diferencia" : ""}; luego se descontaron ${money(paid)} de pagos previos.`;
  updateMetrics(); toast("Estimación actualizada y explicación generada.", "success");
}

function buildCalendar() {
  const box = $("#calendarGrid");
  const firstOffset = 1;
  const cells = [];
  for (let i = 0; i < firstOffset; i++) cells.push(`<button class="calendar-day muted" disabled>30</button>`);
  for (let day = 1; day <= 31; day++) {
    const event = state.calendarEvents[day];
    const completed = event?.status === "Presentado" ? "completed" : "";
    const selected = day === state.selectedCalendarDay ? "selected" : "";
    cells.push(`<button class="calendar-day ${event ? "has-event" : ""} ${completed} ${selected}" data-day="${day}" ${event ? `data-event="${escapeHtml(event.status === "Presentado" ? "Presentado" : event.title)}"` : ""}>${day}</button>`);
  }
  box.innerHTML = cells.join("");
  $$(".calendar-day:not([disabled])", box).forEach(button => button.addEventListener("click", () => selectCalendarDay(button)));
  $("#markCompleted").addEventListener("click", markSelectedObligationCompleted);
  $("#requestCalendarGuide").addEventListener("click", requestCalendarGuide);
  updateObligationDetail(state.selectedCalendarDay);
}

function selectCalendarDay(button) {
  $$(".calendar-day").forEach(day => day.classList.remove("selected")); button.classList.add("selected");
  state.selectedCalendarDay = Number(button.dataset.day);
  updateObligationDetail(state.selectedCalendarDay);
}

function updateObligationDetail(day) {
  const event = state.calendarEvents[day];
  const detail = $("#obligationDetail");
  detail.querySelector("h2").textContent = `${day} de octubre`;
  const badge = detail.querySelector(".badge");
  const markButton = $("#markCompleted");
  const guideButton = $("#requestCalendarGuide");
  if (!event) {
    badge.textContent = "Sin obligación"; badge.className = "badge";
    detail.querySelector("h3").textContent = "No hay obligaciones programadas";
    detail.querySelector(".obligation-card p").textContent = "Selecciona una fecha resaltada para revisar sus datos.";
    detail.querySelector(".obligation-card strong").textContent = "—";
    detail.querySelector(".obligation-card small").textContent = "Sin importe estimado";
    markButton.disabled = true; markButton.textContent = "Sin acción pendiente"; guideButton.disabled = true;
    return;
  }
  const completed = event.status === "Presentado";
  badge.textContent = completed ? "Presentado" : `Pendiente · ${event.due.toLowerCase()}`;
  badge.className = `badge ${completed ? "success" : "warning"}`;
  detail.querySelector("h3").textContent = event.title;
  detail.querySelector(".obligation-card p").textContent = event.detail;
  detail.querySelector(".obligation-card strong").textContent = event.amount;
  detail.querySelector(".obligation-card small").textContent = event.amount.startsWith("S/") ? "Importe estimado" : "Información referencial";
  markButton.disabled = completed; markButton.textContent = completed ? "Obligación presentada" : "Marcar como presentado"; guideButton.disabled = false;
}

function markSelectedObligationCompleted() {
  const event = state.calendarEvents[state.selectedCalendarDay]; if (!event || event.status === "Presentado") return;
  event.status = "Presentado";
  const selected = $(`.calendar-day[data-day="${state.selectedCalendarDay}"]`);
  selected?.classList.add("completed"); if (selected) selected.dataset.event = "Presentado";
  updateObligationDetail(state.selectedCalendarDay); toast("Obligación marcada como presentada.", "success");
}

function requestCalendarGuide() {
  const event = state.calendarEvents[state.selectedCalendarDay]; if (!event) return;
  showView("assistant");
  const box = $("#chatMessages");
  box.insertAdjacentHTML("beforeend", `<div class="message assistant guide-question"><span class="bot-avatar">P</span><div><b>PagaPE Asistente</b><p>Solicitaste una guía para <b>${escapeHtml(event.title)}</b> del ${state.selectedCalendarDay} de octubre. ¿En qué parte tienes dificultad?</p><div class="guide-options"><button type="button" data-guide-answer="No sé qué datos debo reunir">Datos necesarios</button><button type="button" data-guide-answer="No sé cómo realizar la declaración paso a paso">Cómo realizarla</button><button type="button" data-guide-answer="No sé cómo confirmar si quedó presentada">Confirmar presentación</button></div><small>Selecciona una opción o escribe tu problema</small></div></div>`);
  $$('[data-guide-answer]', box).slice(-3).forEach(button => button.addEventListener('click', () => sendChat(`${button.dataset.guideAnswer} para ${event.title}.`)));
  box.scrollTop = box.scrollHeight; $("#chatInput").focus();
}

function bindAssistant() {
  $("#chatInput").addEventListener("input", event => $("#charCount").textContent = `${event.target.value.length} / 500`);
  $("#chatForm").addEventListener("submit", event => { event.preventDefault(); const text = $("#chatInput").value.trim(); if (!text) return; sendChat(text); $("#chatInput").value = ""; $("#charCount").textContent = "0 / 500"; });
  $$(".suggestion").forEach(button => button.addEventListener("click", () => sendChat(button.textContent)));
  $("#newChat").addEventListener("click", () => { $("#chatMessages").innerHTML = `<div class="message assistant"><span class="bot-avatar">P</span><div><b>PagaPE Asistente</b><p>Nueva conversación iniciada. ¿Qué deseas consultar?</p><small>Orientación académica</small></div></div>`; });
}

function sendChat(text) {
  const box = $("#chatMessages");
  box.insertAdjacentHTML("beforeend", `<div class="message user"><div><p>${escapeHtml(text)}</p><small>Tú</small></div></div>`);
  box.scrollTop = box.scrollHeight;
  setTimeout(() => { box.insertAdjacentHTML("beforeend", assistantResponse(text)); box.scrollTop = box.scrollHeight; }, 450);
}

function assistantResponse(text) {
  const lower = text.toLowerCase(); let answer;
  if (lower.includes("datos debo reunir") || lower.includes("datos necesarios")) answer = "Para preparar esta obligación reúne: periodo tributario, ingresos y ventas, compras o gastos sustentados, comprobantes, retenciones o pagos previos y la información de tu perfil tributario. Verifica que los comprobantes coincidan con el periodo antes de continuar.";
  else if (lower.includes("cómo realizar") || lower.includes("paso a paso")) answer = "Guía demostrativa: <b>1)</b> revisa el periodo y la fecha límite; <b>2)</b> valida ingresos, gastos y comprobantes; <b>3)</b> revisa la estimación; <b>4)</b> ingresa al servicio oficial correspondiente; <b>5)</b> confirma los datos antes de presentar; y <b>6)</b> conserva la constancia. PagaPE no realiza la presentación oficial.";
  else if (lower.includes("confirmar si quedó") || lower.includes("confirmar presentación")) answer = "Comprueba que el sistema oficial muestre la declaración como presentada y descarga la constancia con número de orden y fecha. En este prototipo puedes volver al Calendario y usar “Marcar como presentado” únicamente como seguimiento personal.";
  else if (lower.includes("monto") || lower.includes("estimación") || lower.includes("obtuvo")) answer = `La estimación actual es <b>${money(state.currentTax)}</b>. Proviene de los ingresos, gastos deducibles, la tasa demostrativa del perfil y los pagos previos. Puedes revisar el desglose en la Calculadora.`;
  else if (lower.includes("recibo") || lower.includes("honorario")) answer = "Para emitir un recibo por honorarios se requiere acceder a los servicios en línea de SUNAT, registrar al usuario del servicio, el monto y la fecha. Verifica si corresponde retención o suspensión.";
  else if (lower.includes("cuándo") || lower.includes("fecha") || lower.includes("declar")) answer = "Tu calendario de demostración muestra como próxima fecha el 18 de octubre. Confirma siempre el cronograma oficial según el último dígito de tu RUC.";
  else if (lower.includes("gasto")) answer = "Registra únicamente gastos vinculados con la actividad y conserva el comprobante. La deducibilidad depende del régimen y de los requisitos de la normativa aplicable.";
  else answer = "Puedo orientarte sobre cálculos, comprobantes, gastos y fechas. Para una respuesta confiable, describe tu perfil y el periodo al que se refiere la consulta.";
  return `<div class="message assistant"><span class="bot-avatar">P</span><div><b>PagaPE Asistente</b><p>${answer}</p><small>Respuesta simulada · Verifica fuentes oficiales</small></div></div>`;
}

function bindSettings() {
  $("#saveProfile").addEventListener("click", () => { state.user.profile = $("#settingsProfileSelect").value; renderAll(); localStorage.setItem("pagapeProfile", state.user.profile); toast("Perfil actualizado; la orientación se adaptó al nuevo segmento.", "success"); });
  $$(".theme-btn").forEach(button => button.addEventListener("click", () => setTheme(button.dataset.theme)));
  $("#logoutButton").addEventListener("click", () => { $("#appShell").classList.add("hidden"); $("#authScreen").classList.remove("hidden"); toast("Sesión de demostración cerrada."); });
}

function setTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  $$(".theme-btn").forEach(button => button.classList.toggle("active", button.dataset.theme === theme));
  localStorage.setItem("pagapeTheme", theme); requestAnimationFrame(drawCharts);
}

function restorePreferences() {
  const theme = localStorage.getItem("pagapeTheme") || "light";
  const profile = localStorage.getItem("pagapeProfile");
  if (profile) state.user.profile = profile;
  setTheme(theme);
}

function updateUserUI() {
  const first = state.user.name.split(" ")[0] || "Usuario";
  const initials = state.user.name.split(" ").slice(0,2).map(word => word[0]).join("").toUpperCase();
  $("#dashboardName").textContent = first; $("#userName").textContent = `${first} M.`; $("#userProfile").textContent = state.user.profile; $("#sideProfile").textContent = state.user.profile; $("#assistantProfile").textContent = state.user.profile; $("#settingsProfile").textContent = state.user.profile; $("#settingsName").textContent = state.user.name; $$(".avatar").forEach(el => el.textContent = initials);
  $("#settingsProfileSelect").value = state.user.profile;
}

function drawCharts() {
  drawBarChart($("#financeChart"), [10400,9300,11500,10800,13100,11900], [4600,4200,5600,5000,6300,4900], ["MAY","JUN","JUL","AGO","SET","OCT"]);
  const t = totals(); drawDonut($("#reportChart"), t.income, t.expense);
}

function canvasSetup(canvas) {
  if (!canvas || !canvas.offsetParent) return null;
  const ratio = window.devicePixelRatio || 1; const width = canvas.clientWidth; const height = Number(canvas.getAttribute("height")) || 260;
  canvas.width = width * ratio; canvas.height = height * ratio; const ctx = canvas.getContext("2d"); ctx.scale(ratio, ratio); return { ctx, width, height };
}

function drawBarChart(canvas, income, expense, labels) {
  const setup = canvasSetup(canvas); if (!setup) return; const {ctx,width,height}=setup; const max=Math.max(...income)*1.15; const pad={l:35,r:15,t:20,b:35}; const plotH=height-pad.t-pad.b; const group=(width-pad.l-pad.r)/labels.length;
  ctx.clearRect(0,0,width,height); ctx.font="12px Segoe UI"; ctx.fillStyle=getComputedStyle(document.body).getPropertyValue("--muted");
  for(let i=0;i<=4;i++){const y=pad.t+plotH*i/4;ctx.strokeStyle=getComputedStyle(document.body).getPropertyValue("--border");ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(width-pad.r,y);ctx.stroke();}
  labels.forEach((label,i)=>{const x=pad.l+i*group+group*.18;const iw=group*.28;const ih=income[i]/max*plotH;const eh=expense[i]/max*plotH;ctx.fillStyle="#07558f";ctx.fillRect(x,pad.t+plotH-ih,iw,ih);ctx.fillStyle="#b7cee7";ctx.fillRect(x+iw+4,pad.t+plotH-eh,iw,eh);ctx.fillStyle=getComputedStyle(document.body).getPropertyValue("--muted");ctx.fillText(label,x,pad.t+plotH+22);});
}

function drawDonut(canvas, income, expense) {
  const setup=canvasSetup(canvas);if(!setup)return;const{ctx,width,height}=setup;ctx.clearRect(0,0,width,height);const cx=width/2,cy=height/2,r=Math.min(width,height)*.31,total=income+expense,angle=income/total*Math.PI*2;ctx.lineWidth=30;ctx.strokeStyle="#07558f";ctx.beginPath();ctx.arc(cx,cy,r,-Math.PI/2,-Math.PI/2+angle);ctx.stroke();ctx.strokeStyle="#b7cee7";ctx.beginPath();ctx.arc(cx,cy,r,-Math.PI/2+angle,Math.PI*1.5);ctx.stroke();ctx.fillStyle=getComputedStyle(document.body).getPropertyValue("--text");ctx.textAlign="center";ctx.font="700 17px Segoe UI";ctx.fillText("Movimientos",cx,cy-4);ctx.font="13px Segoe UI";ctx.fillText(`${Math.round(income/total*100)}% ingresos`,cx,cy+18);
}

function downloadCsv() {
  const header = ["Fecha","Descripción","Tipo","Categoría","Monto","Estado"];
  const rows = state.movements.map(item => [item.date,item.description,item.type,item.category,item.amount,item.status]);
  const csv = [header,...rows].map(row => row.map(cell => `"${String(cell).replaceAll('"','""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff"+csv], {type:"text/csv;charset=utf-8"})); const link=document.createElement("a"); link.href=url; link.download="PagaPE_reporte_demostrativo.csv"; link.click(); URL.revokeObjectURL(url); toast("Reporte CSV generado.","success");
}

function toast(message, type="") { const el=document.createElement("div");el.className=`toast ${type}`;el.textContent=message;$("#toastRegion").appendChild(el);setTimeout(()=>el.remove(),3500); }
function escapeHtml(value) { const div=document.createElement("div");div.textContent=value;return div.innerHTML; }
window.addEventListener("resize", () => { if (["dashboard","reports"].includes(state.activeView)) drawCharts(); });

// Mejoras de aceptación: entorno académico, datos ficticios y reglas de demostración.
const demoAccounts=Object.assign(Object.create(null),{'demo@pagape.test':{name:'Carlos Mendoza Ríos',profile:'Responsable de MYPE',ruc:'10458291042',password:'Demo2026'}}), loginFails=Object.create(null),loginLocks=Object.create(null),categoryMemory=Object.create(null);
const profileRegime=()=>state.user.profile==='Profesional independiente'?'independent':state.user.profile==='Pequeño comerciante'?'commerce':'mype';
const n=id=>Math.max(0,Number($(id).value)||0);
function retentionValue(){return $('#movementType').value==='Ingreso'&&$('#movementDocType').value==='Recibo por honorarios'&&$('#movementAgent').checked&&n('#movementAmount')>1500?n('#movementAmount')*.08:0;}
function updateRetention(){const a=n('#movementAmount'),r=retentionValue();$('#movementRetention').textContent=$('#movementDocType').value==='Recibo por honorarios'?`Bruto: ${money(a)} · Retención: ${money(r)} · Neto a cobrar: ${money(a-r)} (simulación)`:'';}
function taxModel(profile,income,expenses,paid=0,credit=0,annual=0,coef=1.5,threshold=3755,include=true){
 const base=Math.max(0,income-expenses);let rate=profile==='independent'?.08:profile==='commerce'?.015:annual>300?Math.max(coef,1.5)/100:.01;
 let rent=profile==='independent'&&income<=threshold?0:income*rate, diff=include&&['commerce','mype'].includes(profile)?(income-expenses)*.18-credit:0, notice='', eligible=true;
 if(profile==='nrus'){rate=0;const max=Math.max(income,expenses);eligible=max<=8000;rent=max<=5000?20:max<=8000?50:0;notice=eligible?`NRUS categoría ${max<=5000?1:2} · Cuota fija ${money(rent)}`:'Exceso del límite NRUS de S/ 8,000; no corresponde esta simulación.';diff=0;}
 if(profile==='independent')notice=`Umbral mensual académico: ${money(threshold)}. ${income<=threshold?'No se estima pago a cuenta.':'Se aplica 8% al ingreso bruto.'}`;
 if(profile==='mype')notice=annual>300?'Supera 300 UIT: se usa el mayor entre el coeficiente ingresado y 1.5% (regla del caso académico).':'Hasta 300 UIT: tasa demostrativa de 1%.';
 return {profile,income,expenses,paid,base,rate,rent,igv:Math.max(0,diff),credit:Math.max(0,-diff),total:eligible?Math.max(0,rent+Math.max(0,diff)-paid):null,notice};
}
function inputTax(profile=$('#taxProfile').value){return taxModel(profile,n('#taxIncome'),n('#taxExpenses'),n('#taxWithholdings'),n('#taxCredit'),n('#taxAnnualUit'),n('#taxCoefficient'),n('#taxThreshold'),$('#includeIgv').checked);}
function renderTax(r){state.lastSimulation=r;$('#taxBase').textContent=money(r.base);$('#taxRent').textContent=money(r.rent);$('#taxIgv').textContent=money(r.igv);$('#taxIgvCredit').textContent=money(r.credit);$('#taxPaid').textContent='− '+money(r.paid);$('#taxTotal').textContent=r.total===null?'No aplicable':money(r.total);$('#taxNotice').textContent=r.notice;$('#taxExplanation').textContent=`Ingresos ${money(r.income)}; compras ${money(r.expenses)}. ${r.profile==='nrus'?'Cuota fija: '+money(r.rent):'Renta: '+money(r.rent)+' (tasa de '+(r.rate*100).toFixed(1)+'%).'} IGV a pagar ${money(r.igv)}; saldo a favor ${money(r.credit)}; pagos previos ${money(r.paid)}. Simulación no oficial.`;}
calculateTax=function(){if(!$('#taxForm').checkValidity())return;renderTax(inputTax());toast('Simulación no oficial actualizada.','success');};
function recordsForPeriod(){const month=$('#taxMonth').value||'2024-10';return state.movements.filter(m=>m.date.split('/').reverse().join('-').slice(0,7)===month&&m.status!=='Anulado');}
function loadRecords(){const items=recordsForPeriod(),p=$('#taxProfile').value;const income=items.filter(m=>m.type==='Ingreso'&&(p!=='independent'||m.docType==='Recibo por honorarios'));$('#taxIncome').value=income.reduce((a,m)=>a+m.amount,0);$('#taxExpenses').value=items.filter(m=>m.type==='Gasto').reduce((a,m)=>a+m.amount,0);$('#taxWithholdings').value=income.reduce((a,m)=>a+(m.retention||0),0);calculateTax();}
function dashboardTax(){const t=totals();return taxModel(profileRegime(),t.income,t.expense,state.movements.reduce((a,m)=>a+(m.retention||0),0));}
const baseUpdateMetrics=updateMetrics;updateMetrics=function(){state.currentTax=dashboardTax().total||0;baseUpdateMetrics();$('#monthlyBalance').textContent='Saldo del periodo de práctica: '+money(totals().income-totals().expense);if($('#dueBanner'))updateAlerts();};
const baseUpdateUser=updateUserUI;updateUserUI=function(){baseUpdateUser();const p=profileRegime(),labels=p==='independent'?['Honorarios y gastos','Recibos por honorarios','Calculadora 4ta categoría']:p==='commerce'?['Ventas y compras','Comprobantes del negocio','Calculadora RER / NRUS']:['Ingresos y gastos','Comprobantes MYPE','Calculadora RMT'];['movements','receipts','calculator'].forEach((v,i)=>{$(`.nav-item[data-view="${v}"]`).innerHTML='<span>▣</span> '+labels[i]});$('#view-dashboard .page-heading p:last-child').textContent=`${state.user.profile}: revisa ${p==='independent'?'honorarios y retenciones':p==='commerce'?'ventas, compras y obligaciones RER/NRUS':'ventas, crédito fiscal y obligaciones RMT'} del periodo de práctica.`;$('#taxProfile').value=p;$('#sideRuc').textContent='RUC de prueba: '+state.user.ruc;};
const baseRows=movementRows;movementRows=function(items,actions=false){if(!actions)return baseRows(items,false);return items.map(item=>{const tr=baseRows([item],true);const tax=item.docType==='Recibo por honorarios'?item.retention||0:item.amount*.18;return tr.replace('<td><div class="row-actions">',`<td>${escapeHtml((item.docType||'Factura')+' '+(item.code||'—'))}</td><td>${escapeHtml(item.ruc||'—')}</td><td>${escapeHtml(item.party||item.description)}</td><td>${money(tax)}</td><td><div class="row-actions">`)}).join('');};
renderMovementTable=function(){const q=$('#movementSearch').value.toLowerCase(),type=$('#movementTypeFilter').value,month=$('#movementMonthFilter').value,status=$('#movementStatusFilter').value;const rows=state.movements.filter(m=>(!q||`${m.description} ${m.category} ${m.ruc||''} ${m.party||''}`.toLowerCase().includes(q))&&(type==='Todos'||m.type===type)&&(!month||m.date.split('/').reverse().join('-').slice(0,7)===month)&&(status==='Todos'||m.status===status));$('#movementTable').innerHTML=movementRows(rows,true);$$('.edit-movement').forEach(b=>b.onclick=()=>editMovement(b.dataset.id));$$('.delete-movement').forEach(b=>b.onclick=()=>askDeleteMovement(b.dataset.id));const inc=rows.filter(m=>m.type==='Ingreso').reduce((a,m)=>a+m.amount,0),exp=rows.filter(m=>m.type==='Gasto').reduce((a,m)=>a+m.amount,0);$('#filteredTotals').textContent=`${rows.length} registros · Ingresos: ${money(inc)} · Gastos: ${money(exp)} · Saldo: ${money(inc-exp)}`;};
function suggestCategory(text){const t=text.toLowerCase();return categoryMemory[t]||(/restaur|comida/.test(t)?'Restaurantes':/hotel|hosped/.test(t)?'Hoteles':/internet|luz|agua|electric/.test(t)?'Servicios básicos':/transporte|taxi/.test(t)?'Transporte':/librer|insumo|material|compra/.test(t)?'Compras':'Servicios');}
function deduction(){const item=state.receipts.find(r=>r.id===state.activeReceiptId);if(!item)return;const category=$('#detailReceiptCategory').value||item.category;const valid=$('#detailReceiptDeductible').checked;const percent=valid&&category!=='Gasto personal'?(['Restaurantes','Hoteles'].includes(category)?30:100):0;$('#deductionResult').textContent=`Importe registrado: ${money(item.amount)} · Deducción de ejemplo (${percent}%): ${money(item.amount*percent/100)}. ${percent?'Estimación sujeta a los requisitos aplicables.':'Sin sustento declarado o gasto personal.'} Caso académico, no verificación legal.`;}
function issues(){return [...state.movements.filter(m=>!m.ruc&&m.docType!=='Sin comprobante').map(m=>({label:`Falta RUC/DNI: ${m.description}`,id:m.id,type:'movement'})),...state.receipts.filter(r=>!r.ruc||!r.category||r.status!=='Validado').map(r=>({label:`${r.ruc?'Revisar datos':'Falta RUC/DNI'}: ${r.code}`,id:r.id,type:'receipt'}))];}
function renderRisk(){const list=issues(),annulled=[...state.movements,...state.receipts].filter(m=>m.status==='Anulado');const overdue=Object.entries(state.calendarEvents).filter(([d,e])=>Number(d)<12&&e.status!=='Presentado'),near=Object.entries(state.calendarEvents).filter(([d,e])=>Number(d)>=12&&Number(d)-12<5&&e.status!=='Presentado'&&e.amount!=='Sin importe');const level=annulled.length||overdue.length?'Alto':list.length||near.length?'Medio':'Bajo';const b=$('#riskIndicator');b.textContent='Nivel de riesgo: '+level;b.style.background=level==='Alto'?'var(--red-bg)':level==='Medio'?'var(--amber-bg)':'var(--green-bg)';$('#riskReasons').textContent=level==='Bajo'?'Registros completos en la revisión de práctica.':`${list.length} inconsistencias, ${annulled.length} anulados, ${overdue.length} vencidos y ${near.length} vencimientos próximos. Revisión local; no constituye auditoría SUNAT.`;$('#inconsistencyList').replaceChildren(...(list.length?list.map(i=>{const b=document.createElement('button');b.className='btn secondary';b.textContent=i.label+' · Corregir';b.onclick=()=>i.type==='movement'?editMovement(i.id):openReceiptDetail(i.id);return b;}):[document.createTextNode('Sin inconsistencias detectadas en los datos de práctica.')]));}
const baseRenderAll=renderAll;renderAll=function(){baseRenderAll();renderRisk();};
const origTotals=totals;totals=function(){return state.movements.filter(m=>m.status!=='Anulado'&&m.date.endsWith('/10/2024')).reduce((a,m)=>{a[m.type==='Ingreso'?'income':'expense']+=m.amount;return a;},{income:0,expense:0});};
let calYear=2024,calMonth=9;const demoNow=new Date(2024,9,12);const calLabel=()=>new Intl.DateTimeFormat('es-PE',{month:'long',year:'numeric'}).format(new Date(calYear,calMonth,1));
function eventsForMonth(){return calYear===2024&&calMonth===9?state.calendarEvents:{};}
function eventDays(day){return Math.round((new Date(calYear,calMonth,day)-demoNow)/86400000);}
function renderCalendar(){const box=$('#calendarGrid'),mode=$('#calendarMode').value,events=eventsForMonth();$('.calendar-header h2').textContent=calLabel();$('.weekdays').classList.toggle('hidden',mode!=='Mensual');box.style.gridTemplateColumns=mode==='Lista'?'1fr':'repeat(7,1fr)';const days=new Date(calYear,calMonth+1,0).getDate();const start=mode==='Semanal'?Math.max(1,state.selectedCalendarDay-3):1;let cells=[];if(mode==='Mensual')for(let i=0;i<(new Date(calYear,calMonth,1).getDay()+6)%7;i++)cells.push('<span></span>');for(let d=start;d<=Math.min(days,mode==='Semanal'?start+6:days);d++){const e=events[d];if(mode==='Lista'&&!e)continue;const left=eventDays(d),kind=e?(e.status==='Presentado'?'completed':left<=0?'overdue':left<5?'soon':'future'):'';cells.push(`<button class="calendar-day ${e?'has-event':''} ${kind} ${d===state.selectedCalendarDay?'selected':''}" data-day="${d}" ${e?`data-event="${escapeHtml(e.status==='Presentado'?'Presentado':e.title)}"`:''}>${d}</button>`);}box.innerHTML=cells.join('')||'<p>No hay eventos de práctica para este mes.</p>';$$('.calendar-day',box).forEach(b=>b.onclick=()=>{state.selectedCalendarDay=Number(b.dataset.day);renderCalendar();});updateObligationDetail(state.selectedCalendarDay);}
const oldDetail=updateObligationDetail;updateObligationDetail=function(day){if(calYear===2024&&calMonth===9){oldDetail(day);const e=state.calendarEvents[day];if(e&&e.status!=='Presentado')$('#obligationDetail .badge').textContent=`Pendiente · ${eventDays(day)} días restantes (práctica)`;}else{const d=$('#obligationDetail');d.querySelector('h2').textContent=`${day} · ${calLabel()}`;d.querySelector('.badge').textContent='Sin obligación de práctica';d.querySelector('h3').textContent='No hay eventos programados';d.querySelector('.obligation-card p').textContent='Consulta el cronograma oficial de SUNAT.';d.querySelector('.obligation-card strong').textContent='—';$('#markCompleted').disabled=true;$('#requestCalendarGuide').disabled=true;}};
buildCalendar=function(){$('#markCompleted').onclick=()=>{if(calYear===2024&&calMonth===9){markSelectedObligationCompleted();renderCalendar();updateAlerts();renderRisk();}};$('#requestCalendarGuide').onclick=requestCalendarGuide;$('#calendarMode').onchange=renderCalendar;$('#alertDays').onchange=updateAlerts;['Mes anterior','Mes siguiente'].forEach((a,i)=>$(`[aria-label="${a}"]`).onclick=()=>{const date=new Date(calYear,calMonth+(i?1:-1),1);calYear=date.getFullYear();calMonth=date.getMonth();state.selectedCalendarDay=1;renderCalendar();});renderCalendar();};
function updateAlerts(){const days=n('#alertDays'),events=Object.entries(state.calendarEvents).filter(([d,e])=>e.status!=='Presentado'&&Number(d)-12>=0&&Number(d)-12<=days);const msg=events.length?events.map(([d,e])=>`${e.title}: ${Number(d)-12} días · ${e.amount}`).join(' | '):'No hay vencimientos en el intervalo seleccionado.';$('#dueBanner').textContent='Alertas académicas: '+msg;const first=$('#notificationPanel button[data-view-target="calendar"]');if(first)first.querySelector('small').textContent=msg;}
const originalResponse=assistantResponse;assistantResponse=function(text){const q=text.toLowerCase();let out=originalResponse(text);if(/monto|estimación|obtuvo|cálculo/.test(q)&&state.lastSimulation){const r=state.lastSimulation;out=out.replace(/<p>.*?<\/p>/,`<p>Ingresos: ${money(r.income)}; compras: ${money(r.expenses)}. Renta: ${money(r.rent)} (tasa ${(r.rate*100).toFixed(1)}%); IGV a pagar: ${money(r.igv)}; pagos previos: ${money(r.paid)}. Total: ${r.total===null?'No aplicable':money(r.total)}. Consulta a un contador colegiado en situaciones complejas.</p>`);}else if(/boleta|factura/.test(q)){out=out.replace(/<p>.*?<\/p>/,'<p>Una boleta se usa normalmente para consumidores finales; la factura permite sustentar operaciones empresariales cuando corresponde. Verifica los requisitos del comprobante en SUNAT.</p>');}else if(/igv/.test(q)){out=out.replace(/<p>.*?<\/p>/,'<p>El IGV grava determinadas ventas y servicios. En una simulación de negocio se compara el IGV de ventas con el crédito fiscal de compras que cumplan los requisitos.</p>');}return out.replace('Respuesta simulada · Verifica fuentes oficiales','Respuesta simulada · Material académico de referencia: octubre de 2024. No verificado como vigente. <a href="https://www.sunat.gob.pe/" target="_blank" rel="noopener noreferrer">Portal oficial SUNAT</a>');};
function downloadPdf(){const t=totals(),r=dashboardTax(),lines=['Reporte Informativo Generado por PagaPE','SIMULACION ACADEMICA - NO CONSTITUYE DECLARACION OFICIAL',`Nombre: ${state.user.name}`,`RUC: ${state.user.ruc} | Regimen: ${state.user.profile}`,`Periodo de practica: octubre 2024`,`Ingresos: ${money(t.income)} | Gastos: ${money(t.expense)}`,`Renta estimada: ${money(r.rent)} | IGV: ${money(r.igv)}`,`Total estimado: ${money(r.total||0)}`];for(const type of ['Ingreso','Gasto']){lines.push('',type==='Ingreso'?'TABLA DE INGRESOS':'TABLA DE GASTOS');state.movements.filter(m=>m.type===type).forEach(m=>lines.push(`${m.date} | ${m.description} | ${money(m.amount)}`));}lines.push('','COMPROBANTES');state.receipts.forEach(m=>lines.push(`${m.code} | ${m.provider} | ${money(m.amount)} | ${m.status}`));lines.push('Notas: valores de demostracion. Revisar fuentes oficiales y consultar a un contador.');const esc=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\u0020-\u007E]/g,' ').replace(/[\\()]/g,'\\$&');const chunks=[];for(let i=0;i<lines.length;i+=42)chunks.push(lines.slice(i,i+42));const objs=['<< /Type /Catalog /Pages 2 0 R >>',`<< /Type /Pages /Kids [${chunks.map((_,i)=>`${4+2*i} 0 R`).join(' ')}] /Count ${chunks.length} >>`,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];chunks.forEach((c,i)=>{const stream='BT /F1 10 Tf 45 790 Td 16 TL '+c.map((l,j)=>`${j?'T* ':''}(${esc(l).slice(0,120)}) Tj`).join('\n')+' ET';objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5+2*i} 0 R >>`,`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);});let pdf='%PDF-1.4\n',offsets=[0];objs.forEach((o,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});const xref=pdf.length;pdf+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`+offsets.slice(1).map(o=>`${String(o).padStart(10,'0')} 00000 n \n`).join('')+`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download='Resumen_Tributario_2024-10.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('PDF informativo generado.','success');}
function practiceGuide(kind){const panel=$('#practiceGuide');panel.classList.remove('hidden');if(kind==='receipt'){panel.innerHTML='<h2>Guía RHE · simulador académico</h2><ol><li>Datos del cliente</li><li>Tipo de servicio</li><li>Monto y retención</li><li>Confirmación</li></ol><label>Cliente de prueba <input id="guideClient"></label><label> Servicio <input id="guideService"></label><label> Monto <input type="number" id="guideAmount" min="0" value="2000"></label><label class="check"><input type="checkbox" id="guideAgent" checked> Agente retenedor</label><button class="btn primary" id="guidePreview">Vista previa</button><p id="guideOutput"></p><p>Simulación de PagaPE, no captura del portal oficial.</p>';$('#guidePreview').onclick=()=>{const a=n('#guideAmount'),r=a>1500&&$('#guideAgent').checked?a*.08:0;$('#guideOutput').textContent=`Bruto ${money(a)} · Retención ${money(r)} · Neto ${money(a-r)}`;};}else{const r=state.lastSimulation||dashboardTax();panel.innerHTML='<h2>Guía de práctica FV 621</h2><p>Ejemplo académico de mapeo del informe; verifica las casillas vigentes en SUNAT.</p>'+[['100','Ventas',r.income],['107','Compras',r.expenses],['180','Impuesto a pagar',r.total||0]].map(([id,label,value])=>`<p><label>Casilla ${id} — ${label}: ${money(value)} <input type="number" step=".01" id="field${id}" value="${value}"></label></p>`).join('')+'<button class="btn primary" id="verifyFields">Verificar importes</button><p id="guideOutput"></p><p>Opciones de pago a consultar en SUNAT: NPS, tarjeta o débito en cuenta.</p>';$('#verifyFields').onclick=()=>{$('#guideOutput').textContent=[['100',r.income],['107',r.expenses],['180',r.total||0]].every(([id,v])=>Math.abs(Number($('#field'+id).value)-v)<.005)?'Los importes coinciden con la simulación.':'Alerta: existen importes incongruentes con el cálculo de PagaPE.';};}panel.scrollIntoView({block:'start'});}
const origInit=init;document.removeEventListener('DOMContentLoaded',origInit);document.addEventListener('DOMContentLoaded',()=>{
 state.movements.forEach((m,i)=>Object.assign(m,{docType:'Factura',code:'F001-00'+(i+1),party:m.description,ruc:'10458291042'}));state.receipts.forEach((r,i)=>{if(i===0||i===3)r.ruc='10458291042';});
 origInit();$('#terms').onchange=()=>$('#registerForm button[type=submit]').disabled=!$('#terms').checked;['#movementAmount','#movementDocType','#movementAgent'].forEach(id=>$(id).addEventListener('input',updateRetention));$('#movementMonthFilter').onchange=renderMovementTable;$('#movementStatusFilter').onchange=renderMovementTable;$('#clearMovementFilters').addEventListener('click',()=>{$('#movementMonthFilter').value='';$('#movementStatusFilter').value='Todos';renderMovementTable();});$('#receiptProvider').addEventListener('input',()=>{$('#receiptCategory').value=suggestCategory($('#receiptProvider').value);});$('#evaluateDeduction').onclick=deduction;$('#loadTaxRecords').onclick=loadRecords;$('#compareRegimes').onclick=()=>{const rows=['nrus','commerce','mype'].map(p=>inputTax(p));const best=rows.filter(r=>r.total!==null).sort((a,b)=>a.total-b.total)[0];$('#regimeComparison').innerHTML='<h3>Comparación académica</h3><table style="min-width:0"><thead><tr><th>Régimen</th><th>Estimación</th></tr></thead><tbody>'+rows.map((r,i)=>`<tr><td>${['NRUS','RER','RMT'][i]}</td><td>${r.total===null?'No aplicable':money(r.total)} ${r===best?'· Menor costo simulado':''}</td></tr>`).join('')+'</tbody></table><small>No determina elegibilidad legal; consulta a un contador.</small>';};$('#downloadPdf').onclick=downloadPdf;$('#riskIndicator').onclick=()=>{const el=$('#riskReasons');el.classList.toggle('hidden');$('#riskIndicator').setAttribute('aria-expanded',String(!el.classList.contains('hidden')));};$('#openReceiptGuide').onclick=()=>practiceGuide('receipt');$('#openDeclarationGuide').onclick=()=>practiceGuide('declaration');$('#sendResultToAssistant').addEventListener('click',()=>{if(!state.lastSimulation)renderTax(inputTax());},true);renderAll();
});

// Segunda iteración: pruebas fallidas. Datos y reglas explícitamente académicos.
const officialLinks={calendar:'https://www.sunat.gob.pe/orientacion/cronogramas/2026/cObligacionMensual2026.html',guide:'https://personas.sunat.gob.pe/sites/default/files/inline-files/Recibo_honorarios.pdf',receipt:'https://personas.sunat.gob.pe/trabajador-independiente/comprobantes-pago-registro',fourth:'https://personas.sunat.gob.pe/trabajador-independiente/declaracion-pago',suspend:'https://www.gob.pe/institucion/sunat/pages/8017-solicitar-la-suspension-de-retenciones-de-cuarta-categoria-formulario-n-1609',rer:'https://emprender.sunat.gob.pe/ruc/regimenes-tributarios-mype/regimen-especial-renta-rer',mype:'https://emprender.sunat.gob.pe/ruc/regimenes-tributarios-mype/regimen-mype-tributario',nrus:'https://orientacion.sunat.gob.pe/3100-04-determinacion-y-pago-categorias-del-nrus',docs:'https://cpe.sunat.gob.pe/informacion_general/tipos_comprobantes_pago',procedures:'https://orientacion.sunat.gob.pe/3325-transacciones-y-tramites-con-la-clave-sol-personas'};
const sourceAnchor=(url,label='Consultar fuente oficial')=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
const reviewDate='02/12/2026';
const annualSchedule=[[16,17,18,19,20,23,24],[16,17,18,19,20,23,24],[17,20,21,22,23,24,27],[18,19,20,21,22,25,26],[15,16,17,18,19,22,23],[15,16,17,20,21,22,24],[18,19,20,21,24,25,26],[15,16,17,18,21,22,23],[16,19,20,21,22,23,26],[16,17,18,19,20,23,24],[17,18,21,22,23,24,28],[18,19,20,21,22,25,26]];
const monthNames=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const digitGroup=d=>d==='bc'?6:Number(d)<2?Number(d):Math.floor(Number(d)/2)+1;
function scheduleTable(){const digit=$('#officialDigit').value;const group=digitGroup(digit);const headers=['0','1','2 y 3','4 y 5','6 y 7','8 y 9','Buenos contribuyentes / UESP'];$('#officialScheduleTable').innerHTML=`<thead><tr><th>Periodo tributario</th>${headers.map((h,i)=>`<th class="${i===group?'selected-digit':''}">${h}</th>`).join('')}</tr></thead><tbody>${annualSchedule.map((row,m)=>`<tr><th>${monthNames[m]} 2026</th>${row.map((d,i)=>`<td class="${i===group?'selected-digit':''}">${String(d).padStart(2,'0')}/${String((m+1)%12+1).padStart(2,'0')}/${m===11?2027:2026}</td>`).join('')}</tr>`).join('')}</tbody>`;$('#officialScheduleInfo').textContent=`Columna resaltada: ${headers[group]}. Periodo noviembre 2026: vence el ${annualSchedule[10][group]}/12/2026. Aplica cronograma general; revisa posibles prórrogas.`;}
function selectUserDigit(){const d=(state.user.ruc||'').slice(-1);if(/^\d$/.test(d))$('#officialDigit').value=d;scheduleTable();}
const priorUserUI2=updateUserUI;updateUserUI=function(){priorUserUI2();if($('#officialDigit'))selectUserDigit();};
// Lote de documentos: XML UBL, PDF manual si no existe extracción fiable.
let batchRows=[];
const nodeText=(root,name)=>root&&([...root.getElementsByTagNameNS('*',name)][0]?.textContent||'').trim();
function parseUBL(text){const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror'))throw new Error('XML inválido');const root=doc.documentElement;if(!['Invoice','CreditNote','DebitNote'].includes(root.localName))throw new Error('No es un comprobante UBL admitido');const child=name=>[...root.children].find(n=>n.localName===name);const party=child('AccountingSupplierParty'), legal=child('LegalMonetaryTotal')||child('RequestedMonetaryTotal'),tax=child('TaxTotal');const code=child('ID')?.textContent.trim()||'', date=child('IssueDate')?.textContent.trim()||'',ruc=nodeText(party,'ID')||nodeText(party,'CustomerAssignedAccountID'),provider=nodeText(party,'RegistrationName')||nodeText(party,'Name'),amount=Number(nodeText(legal,'PayableAmount')),taxAmount=Number(nodeText(tax,'TaxAmount')),type=child('InvoiceTypeCode')?.textContent.trim();if(!code||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{11}$/.test(ruc)||!provider||!Number.isFinite(amount)||amount<=0)throw new Error('Faltan datos obligatorios del XML');return {code,date,ruc,provider,amount,taxAmount:Number.isFinite(taxAmount)?taxAmount:0,documentType:root.localName==='CreditNote'?'Nota de crédito':type==='03'?'Boleta':'Factura'};}
function batchDuplicate(r,i){return state.receipts.some(x=>x.code===r.code&&x.ruc===r.ruc)||batchRows.slice(0,i).some(x=>!x.error&&x.code===r.code&&x.ruc===r.ruc);}
function renderBatch(){const tbody=$('#batchBody');tbody.replaceChildren();let ready=0,errors=0,duplicates=0,manual=0;batchRows.forEach((r,i)=>{const tr=document.createElement('tr');if(r.error){errors++;const td=document.createElement('td');td.colSpan=9;td.textContent=`${r.file.name}: ${r.error}`;tr.append(td);tbody.append(tr);return;}const dup=batchDuplicate(r,i);if(dup)duplicates++;else if(r.manual)manual++;else ready++;const cell=v=>{const t=document.createElement('td');t.textContent=v;tr.append(t);};cell(r.file.name);for(const key of ['code','ruc','provider','date','amount','taxAmount']){const td=document.createElement('td'),input=document.createElement('input');input.setAttribute('aria-label',`${r.file.name} ${key}`);input.type=key==='date'?'date':['amount','taxAmount'].includes(key)?'number':'text';if(input.type==='number'){input.min='0';input.step='.01';}input.value=r[key]??'';input.onchange=()=>{r[key]=input.type==='number'?Number(input.value):input.value.trim();};td.append(input);tr.append(td);}cell(dup?'Duplicado':r.manual?'PDF: revisión manual':'XML leído');const td=document.createElement('td'),sel=document.createElement('select');['Guardar / omitir duplicado','Omitir','Reemplazar duplicado'].forEach((v,j)=>sel.add(new Option(v,String(j))));sel.value=String(r.action||0);sel.onchange=()=>r.action=Number(sel.value);td.append(sel);tr.append(td);tbody.append(tr);});$('#batchSummary').textContent=`${ready} XML procesados · ${manual} PDF por revisar · ${duplicates} duplicados · ${errors} errores`;$('#batchConfirm').disabled=!batchRows.some(r=>!r.error);}
async function processBatch(files){const list=[...files];batchRows=[];if(list.length>20){renderBatch();$('#batchSummary').textContent='Límite superado. Máximo 20 archivos por carga masiva.';return;}$('#batchSummary').textContent='Procesando archivos…';for(const file of list){let r={file,action:0};try{if(file.size>5*1024*1024)throw new Error('Supera 5 MB');if(/\.xml$/i.test(file.name)){Object.assign(r,parseUBL(await file.text()));}else if(/\.pdf$/i.test(file.name)){if(!(await file.slice(0,5).text()).startsWith('%PDF-'))throw new Error('PDF inválido');Object.assign(r,{manual:true,code:'',ruc:'',provider:'',date:'2024-10-12',amount:'',taxAmount:0,documentType:'Factura'});}else throw new Error('Formato no admitido: solo PDF o XML');}catch(e){r.error=e.message;}batchRows.push(r);}renderBatch();}
function confirmBatch(){let saved=0,skipped=0,invalid=0;const invalidRows=[];for(const r of batchRows){if(r.error||r.action===1){skipped++;continue;}if(!r.code||!/^\d{11}$/.test(r.ruc)||!r.provider||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!(Number(r.amount)>0)||!Number.isFinite(Number(r.taxAmount))||Number(r.taxAmount)<0){invalid++;invalidRows.push(r);continue;}const idx=state.receipts.findIndex(x=>x.code===r.code&&x.ruc===r.ruc);if(idx>=0&&r.action!==2){skipped++;continue;}const item={id:uid('rec'),code:r.code,ruc:r.ruc,provider:r.provider,amount:Number(r.amount),taxAmount:Number(r.taxAmount),date:r.date.split('-').reverse().join('/'),documentType:r.documentType,category:suggestCategory(r.provider),deductible:false,status:'Requiere validación',tone:'warning',fileName:r.file.name,fileType:r.file.type,fileUrl:URL.createObjectURL(r.file)};if(idx>=0){if(state.receipts[idx].fileUrl)URL.revokeObjectURL(state.receipts[idx].fileUrl);state.receipts[idx]=item;}else state.receipts.unshift(item);saved++;}batchRows=invalidRows;renderBatch();$('#batchSummary').textContent=`Guardados: ${saved} · Omitidos: ${skipped} · Datos incompletos: ${invalid}`;renderAll();if(saved)toast(`${saved} comprobantes guardados en la sesión de práctica.`,'success');}
// Base de conocimiento limitada, revisada con fuentes oficiales, no IA generativa.
const normTopics={suspension:{title:'Suspensión de retenciones de cuarta categoría',audience:'Trabajadores independientes que cumplen requisitos de suspensión',effective:'Ejercicio 2026, desde el 1 de enero de 2026',points:['La suspensión se solicita mediante el Formulario Virtual 1609.','Para el ejercicio 2026, el límite general proyectado es S/ 48,125; para dietas y funciones similares, S/ 38,500.','Presenta la constancia al pagador y revisa si corresponde reiniciar retenciones cuando cambien tus ingresos.'],url:officialLinks.suspend},rhe:{title:'Recibos por honorarios electrónicos',audience:'Trabajadores independientes con renta de cuarta categoría, salvo excepciones',effective:'Emisión exclusivamente electrónica desde el 1 de abril de 2017, según SUNAT',points:['Accede a SUNAT Operaciones en Línea con tu Clave SOL.','Registra los datos del cliente, el servicio, la fecha y el importe.','Revisa la retención aplicable y confirma los datos antes de emitir.'],url:officialLinks.receipt},rmt:{title:'Régimen MYPE Tributario',audience:'Contribuyentes elegibles que generan renta de tercera categoría',effective:'Desde el 1 de enero de 2017 (D. Leg. 1269)',points:['Hasta 300 UIT de ingresos netos anuales, el pago a cuenta mensual es 1% de los ingresos netos del mes.','Al superar ese límite se debe revisar el coeficiente o la tasa aplicable.','Consulta los requisitos de acogimiento y exclusiones antes de elegir el régimen.'],url:officialLinks.mype}};
function matchTopic(q){return /suspensi[oó]n|suspender/.test(q)?'suspension':/r[eé]gimen mype|\brmt\b|1269/.test(q)?'rmt':/recibo.*honorarios|\brhe\b|182-2008/.test(q)?'rhe':null;}
function topicMarkup(t){return `<h3>${t.title}</h3><ul>${t.points.map(p=>`<li>${escapeHtml(p)}</li>`).join('')}</ul><p><b>A quiénes aplica:</b> ${t.audience}</p><p><b>Vigencia:</b> ${t.effective}</p><p>${sourceAnchor(t.url,'Ver norma o procedimiento oficial')}</p>`;}
function simplifiedNorm(){const sel=$('#normTopic').value,txt=$('#normText').value.trim(),key=sel==='auto'?matchTopic(txt.toLowerCase()):sel;const t=normTopics[key];if(!t){$('#normOutput').innerHTML='<p><b>Norma no identificada.</b> No es posible verificar su alcance o vigencia de forma local. Consulta el texto original y a un contador. No se generará una interpretación no sustentada.</p>';if(txt){const lines=txt.split(/(?<=[.!?;])\s+|\n+/).filter(Boolean).slice(0,4);const ul=document.createElement('ul');for(const l of lines){const li=document.createElement('li');li.textContent=l.slice(0,400);ul.append(li);}$('#normOutput').append('Extracto literal del texto ingresado (no interpretación):',ul);}return;}$('#normOutput').innerHTML=topicMarkup(t)+`<small>Ficha preconfigurada. Revisión documental: ${reviewDate}. No interpreta automáticamente el texto libre.</small>`;}
const prevAssistant=assistantResponse;assistantResponse=function(text){const q=text.toLowerCase(),topic=matchTopic(q);let url=officialLinks.procedures,answer='';if(/monto|estimaci[oó]n|obtuvo|c[aá]lculo/.test(q)){const r=state.lastSimulation||inputTax();url=r.profile==='independent'?officialLinks.fourth:r.profile==='commerce'?officialLinks.rer:r.profile==='nrus'?officialLinks.nrus:officialLinks.mype;const rate=(r.rate*100).toFixed(1);answer=`<p>Ingresos ${money(r.income)}; compras ${money(r.expenses)}; base de diferencia ${money(r.base)}.</p><p>${r.profile==='nrus'?`Cuota NRUS: ${money(r.rent)}`:`Renta = ${money(r.income)} × ${rate}% = ${money(r.rent)} (sujeta a umbrales y condiciones del régimen).`} IGV referencial: ${money(r.igv)}; saldo a favor: ${money(r.credit)}; pagos previos: ${money(r.paid)}.</p><p>Total = renta + IGV a pagar − pagos previos, con mínimo cero: <b>${r.total===null?'No aplicable':money(r.total)}</b>. ${escapeHtml(r.notice||'')}</p>`;}else if(topic){const t=normTopics[topic];url=t.url;answer=topicMarkup(t);}else if(/boleta|factura/.test(q)){url=officialLinks.docs;answer='<p>La boleta se usa habitualmente con consumidores finales. La factura permite sustentar operaciones de negocio cuando se cumplen sus requisitos.</p>';}else if(/igv/.test(q)){url=officialLinks.rer;answer='<p>En la simulación se compara el impuesto sobre ventas gravadas con el crédito fiscal de compras que cumplen los requisitos. Revisa el régimen aplicable.</p>';}else if(/nr[ou]s|nuevo rus/.test(q)){url=officialLinks.nrus;answer='<p>El NRUS emplea cuotas según ingresos y compras del mes. Usa la calculadora de práctica y verifica si puedes acogerte al régimen.</p>';}else if(/rer|especial/.test(q)){url=officialLinks.rer;answer='<p>En el RER el pago a cuenta se calcula sobre ingresos netos mensuales. Revisa las condiciones y el IGV aplicable.</p>';}else if(/cu[aá]ndo|fecha|venc|cronograma|declar/.test(q)){url=officialLinks.calendar;answer='<p>Consulta la matriz oficial de 2026 y selecciona el último dígito de tu RUC. El calendario de ejercicios de PagaPE es independiente y usa datos de práctica.</p>';}else if(/gasto|deduc/.test(q)){url=officialLinks.fourth;answer='<p>La deducibilidad requiere revisar el régimen, la categoría y el sustento. No todo gasto registrado es deducible.</p>';}else{const fallback=prevAssistant(text);answer=(fallback.match(/<p>[\s\S]*?<\/p>/)||['<p>No se identificó un tema de la base de conocimiento.</p>'])[0];}return `<div class="message assistant"><span class="bot-avatar">P</span><div><b>PagaPE · Orientación local</b>${answer}<p>${sourceAnchor(url)}. Consulta a un contador colegiado en casos complejos.</p><small>Base documental revisada: ${reviewDate}. Respuesta por reglas, no IA generativa ni garantía de vigencia individual. Perfil: ${escapeHtml(state.user.profile)}.</small></div></div>`;};
// Riesgo: eventos de práctica, omisiones declaradas y estado editable de documentos.
const priorEdit=editMovement;editMovement=function(id){priorEdit(id);const item=state.movements.find(m=>m.id===id);if(item)$('#movementPracticeStatus').value=item.status==='Anulado'?'Anulado':'Activo';};
const priorOpen=openMovement;openMovement=function(type){priorOpen(type);$('#movementPracticeStatus').value='Activo';};
function riskDetails(){const list=issues(),annulled=[...state.movements,...state.receipts].filter(m=>m.status==='Anulado');const day=Number($('#riskPracticeDay').value)||12;const overdue=Object.entries(state.calendarEvents).filter(([d,e])=>Number(d)<day&&e.status!=='Presentado'&&e.amount!=='Sin importe');const near=Object.entries(state.calendarEvents).filter(([d,e])=>Number(d)>=day&&Number(d)-day<5&&e.status!=='Presentado'&&e.amount!=='Sin importe');const omitted=$('#riskMissingPurchases').checked;const level=annulled.length||overdue.length||omitted?'Alto':list.length||near.length?'Medio':'Bajo';return {list,annulled,overdue,near,omitted,level};}
const priorRisk=renderRisk;renderRisk=function(){priorRisk();if(!$('#riskPracticeDay'))return;const {list,annulled,overdue,near,omitted,level}=riskDetails();const b=$('#riskIndicator');b.textContent=`Nivel de riesgo: ${level}`;b.style.background=level==='Alto'?'var(--red-bg)':level==='Medio'?'var(--amber-bg)':'var(--green-bg)';b.style.color=level==='Alto'?'var(--red)':level==='Medio'?'#8d5600':'var(--green)';const reasons=[];if(list.length)reasons.push(`${list.length} registros con inconsistencias`);if(annulled.length)reasons.push(`${annulled.length} comprobantes anulados detectados; excluir del cálculo y revisar`);if(overdue.length)reasons.push(...overdue.map(([d,e])=>`Vencido: ${e.title} (${d}/10/2024)`));if(near.length)reasons.push(...near.map(([d,e])=>`Próximo: ${e.title} (${d}/10/2024)`));if(omitted)reasons.push('Omisión de compras obligatorias declarada por el usuario');$('#riskReasons').textContent=(reasons.join(' · ')||'Información completa y sin vencimientos próximos en la práctica.')+' · Evaluación académica local, no fiscalización oficial.';};
const beforeGuide=practiceGuide;practiceGuide=function(kind){beforeGuide(kind);if(kind!=='receipt')return;const panel=$('#practiceGuide'),extra=document.createElement('section');extra.className='panel';extra.innerHTML=`<h3>Referencia visual oficial de SUNAT</h3><p>Consulta el instructivo con capturas del portal y los controles de emisión. No ingreses tu Clave SOL en PagaPE.</p><div class="guide-options">${sourceAnchor(officialLinks.guide+'#page=1','1. Acceso al portal')}${sourceAnchor(officialLinks.guide+'#page=2','2. Cliente y servicio')}${sourceAnchor(officialLinks.guide+'#page=3','3. Monto y confirmación')}</div><details><summary>Mostrar instructivo oficial con capturas</summary><iframe title="Instructivo SUNAT para emitir recibos por honorarios" src="about:blank" data-guide-src="${officialLinks.guide}#page=2" width="100%" height="520" loading="lazy"></iframe><p>Si el PDF no aparece, abre los enlaces anteriores.</p></details>`;extra.querySelector('details').ontoggle=e=>{if(e.target.open){const f=e.target.querySelector('iframe');if(f.src==='about:blank')f.src=f.dataset.guideSrc;}};panel.append(extra);};
document.addEventListener('DOMContentLoaded',()=>{
 $('#batchOpen').onclick=()=>{$('#batchDialog').showModal();};$('#batchClose').onclick=()=>$('#batchDialog').close();$('#batchInput').onchange=e=>processBatch(e.target.files);const zone=$('#batchDrop');zone.ondragover=e=>{e.preventDefault();zone.classList.add('dragging');};zone.ondragleave=()=>zone.classList.remove('dragging');zone.ondrop=e=>{e.preventDefault();zone.classList.remove('dragging');processBatch(e.dataTransfer.files);};$('#batchConfirm').onclick=confirmBatch;
 $('#officialDigit').onchange=scheduleTable;$('#officialRucSave').onclick=()=>{const v=$('#officialRuc').value.trim();if(!/^\d{11}$/.test(v)){$('#officialScheduleInfo').textContent='Ingresa un RUC de prueba de 11 dígitos.';return;}state.user.ruc=v;updateUserUI();};$('#officialRuc').value=state.user.ruc;selectUserDigit();
 $('#normExplain').onclick=simplifiedNorm;$('#riskPracticeDay').onchange=renderRisk;$('#riskMissingPurchases').onchange=renderRisk;$('#openReceiptGuide').onclick=()=>practiceGuide('receipt');renderAll();
});

