/* ==========================================
   IT HELP DESK MANAGEMENT SYSTEM
   PROFESSIONAL JAVASCRIPT
========================================== */

/**
 * @typedef {Object} Ticket
 * @property {string} id
 * @property {string} employee
 * @property {string} issue
 * @property {string} category
 * @property {string} priority
 * @property {string} description
 * @property {string} status
 */

// ==========================================
// 1. CONFIGURATION
// ==========================================

const STORAGE_KEY = "itHelpDeskTickets";

const OLD_STORAGE_KEYS = [
  "itHelpDeskTickets",
  "tickets"
];

const CATEGORIES = [
  "Hardware",
  "Software",
  "Network",
  "Account"
];

const PRIORITIES = [
  "Low",
  "Medium",
  "High",
  "Critical"
];

const STATUSES = [
  "Open",
  "In Progress",
  "Resolved",
  "Closed"
];

let tickets = [];

// LESSON 21: Activity history is stored separately.
const ACTIVITY_STORAGE_KEY = "itHelpDeskActivityLog";
const MAX_ACTIVITY_ITEMS = 500;
let activities = [];

// ==========================================
// 2. HTML ELEMENTS
// ==========================================

const $ = id => document.getElementById(id);

const ticketForm = $("ticketForm");
const ticketList = $("ticketList");

const employeeName = $("employeeName");
const issueTitle = $("issueTitle");
const category = $("category");
const priority = $("priority");
const description = $("description");

const totalCount = $("totalCount");
const openCount = $("openCount");
const progressCount = $("progressCount");
const resolvedCount = $("resolvedCount");
const closedCount = $("closedCount");

const searchInput = $("searchInput");
const filterStatus = $("filterStatus");

const criticalCount = $("criticalCount");
const highCount = $("highCount");
const mediumCount = $("mediumCount");
const lowCount = $("lowCount");

const criticalBar = $("criticalBar");
const highBar = $("highBar");
const mediumBar = $("mediumBar");
const lowBar = $("lowBar");

const completionRate = $("completionRate");
const completionBar = $("completionBar");
const completionText = $("completionText");

const recentTickets = $("recentTickets");
const ticketSummary = $("ticketSummary");
const exportCsvBtn = $("exportCsvBtn");
const backupJsonBtn = $("backupJsonBtn");
const restoreJsonBtn = $("restoreJsonBtn");
const restoreJsonInput = $("restoreJsonInput");
const backupStatus = $("backupStatus");

const activitySearch = $("activitySearch");
const activityFilter = $("activityFilter");
const activityList = $("activityList");
const activitySummary = $("activitySummary");

const ticketModal = $("ticketModal");
const closeModalButton = $("closeModal");
const ticketDetails = $("ticketDetails");
const modalTitle = $("modalTitle");

// ==========================================
// 3. DATA NORMALIZATION
// ==========================================

function normalizeTicket(record) {
  if (!record || typeof record !== "object") {
    return null;
  }

  const item = record;
  const id = String(item.id ?? item.ticketId ?? "").trim();

  if (!id) return null;

  const employee = String(
    item.employee ?? item.employeeName ?? "Unknown Employee"
  );

  const issue = String(
    item.issue ?? item.issueTitle ?? "Untitled Issue"
  );

  const savedCategory = String(item.category ?? "Software");
  const savedPriority = String(item.priority ?? "Medium");
  const savedStatus = String(item.status ?? "Open");

  return {
    id,
    employee,
    issue,
    category: CATEGORIES.includes(savedCategory)
      ? savedCategory : "Software",
    priority: PRIORITIES.includes(savedPriority)
      ? savedPriority : "Medium",
    description: String(item.description ?? "No description provided."),
    status: STATUSES.includes(savedStatus)
      ? savedStatus : "Open"
  };
}

// ==========================================
// 4. LOCAL STORAGE MIGRATION
// ==========================================

function readStorageKey(key) {
  try {
    const saved = localStorage.getItem(key);

    if (!saved) return [];

    const parsed = JSON.parse(saved);

    if (!Array.isArray(parsed)) {
      console.warn("Invalid ticket data in:", key);
      return [];
    }

    return parsed
      .map(normalizeTicket)
      .filter(ticket => ticket !== null);

  } catch (error) {
    console.error("Storage reading error:", key, error);
    return [];
  }
}

function migrateTickets() {
  const merged = [];
  const seenIds = new Set();

  for (const key of OLD_STORAGE_KEYS) {
    const records = readStorageKey(key);

    for (const ticket of records) {
      if (!seenIds.has(ticket.id)) {
        seenIds.add(ticket.id);
        merged.push(ticket);
      }
    }
  }

  return merged;
}

function saveTickets() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(tickets)
    );

    return true;

  } catch (error) {
    console.error("Unable to save tickets:", error);
    alert("Unable to save tickets. Please check browser storage.");
    return false;
  }
}

function loadTickets() {
  tickets = migrateTickets();

  if (!saveTickets()) {
    console.warn("Migration could not be saved. Original data remains untouched.");
  }

  console.log("Tickets loaded:", tickets.length);
  console.log("Storage migration checked successfully.");
}

// ==========================================
// 5. UNIQUE TICKET ID
// ==========================================

function generateTicketId() {
  let highest = 0;

  for (const ticket of tickets) {
    const match = ticket.id.match(/^TKT-(\d+)$/);

    if (match) {
      highest = Math.max(highest, Number(match[1]));
    }
  }

  return "TKT-" + String(highest + 1).padStart(4, "0");
}

// ==========================================
// 6. VALIDATION
// ==========================================

function validateTicket(
  employee,
  issue,
  selectedCategory,
  selectedPriority,
  ticketDescription,
  editingId = null
) {
  if (employee.trim().length < 2) {
    return "Employee name must contain at least 2 characters.";
  }

  if (issue.trim().length < 5) {
    return "Issue title must contain at least 5 characters.";
  }

  if (!CATEGORIES.includes(selectedCategory)) {
    return "Please select a valid category.";
  }

  if (!PRIORITIES.includes(selectedPriority)) {
    return "Please select a valid priority.";
  }

  if (ticketDescription.trim().length < 10) {
    return "Description must contain at least 10 characters.";
  }

  const duplicate = tickets.some(ticket =>
    ticket.id !== editingId &&
    ticket.employee.trim().toLowerCase() === employee.trim().toLowerCase() &&
    ticket.issue.trim().toLowerCase() === issue.trim().toLowerCase()
  );

  if (duplicate) {
    return "A ticket with this employee and issue already exists.";
  }

  return "";
}

// ==========================================
// 7. DASHBOARD STATISTICS
// ==========================================

function countTicketsByStatus(status) {
  return tickets.filter(ticket => ticket.status === status).length;
}

function updateStatistics() {
  totalCount.textContent = String(tickets.length);
  openCount.textContent = String(countTicketsByStatus("Open"));
  progressCount.textContent = String(countTicketsByStatus("In Progress"));
  resolvedCount.textContent = String(countTicketsByStatus("Resolved"));
  closedCount.textContent = String(countTicketsByStatus("Closed"));

  updatePriorityAnalytics();
  updateCompletionAnalytics();
  displayRecentTickets();
}

// ==========================================
// 8. BADGE CLASSES
// ==========================================

function getBadgeClass(value, type) {
  return type + "-" + value.toLowerCase().replace(/\s+/g, "-");
}

function createBadge(value, type) {
  const badge = document.createElement("span");

  badge.className = "badge " + getBadgeClass(value, type);
  badge.textContent = value;

  return badge;
}

// ==========================================
// 9. EDITABLE DROPDOWNS
// ==========================================

function createTicketSelect(value, options, field, ticketId) {
  const select = document.createElement("select");

  select.className = "ticket-select";
  select.dataset.ticketId = ticketId;
  select.dataset.field = field;

  options.forEach(option => {
    const optionElement = document.createElement("option");

    optionElement.value = option;
    optionElement.textContent = option;
    optionElement.selected = option === value;

    select.appendChild(optionElement);
  });

  return select;
}

// ==========================================
// 10. SEARCH AND FILTER
// ==========================================

function getFilteredTickets() {
  const term = searchInput.value.trim().toLowerCase();
  const selectedStatus = filterStatus.value;

  return tickets.filter(ticket => {
    const matchesSearch =
      ticket.id.toLowerCase().includes(term) ||
      ticket.employee.toLowerCase().includes(term) ||
      ticket.issue.toLowerCase().includes(term) ||
      ticket.category.toLowerCase().includes(term);

    const matchesStatus =
      selectedStatus === "All" ||
      ticket.status === selectedStatus;

    return matchesSearch && matchesStatus;
  });
}

// ==========================================
// 11. ACTION BUTTONS
// ==========================================

function createActionButton(label, action, ticketId) {
  const button = document.createElement("button");

  button.type = "button";
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = ticketId;
  button.className = "action-btn " + action + "-btn";

  return button;
}

// ==========================================
// 12. DISPLAY TICKETS
// ==========================================

function displayTickets() {
  ticketList.replaceChildren();

  const filtered = getFilteredTickets();

  if (ticketSummary) {
    ticketSummary.textContent =
      "Showing " + filtered.length + " of " + tickets.length + " tickets";
  }

  if (filtered.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 7;
    cell.className = "empty-message";
    cell.textContent = tickets.length === 0
      ? "No tickets available. Create your first ticket."
      : "No matching tickets found.";

    row.appendChild(cell);
    ticketList.appendChild(row);
    return;
  }

  filtered.forEach(ticket => {
    const row = document.createElement("tr");

    const idCell = document.createElement("td");
    idCell.textContent = ticket.id;

    const employeeCell = document.createElement("td");
    employeeCell.textContent = ticket.employee;

    const issueCell = document.createElement("td");
    issueCell.textContent = ticket.issue;

    const categoryCell = document.createElement("td");
    categoryCell.textContent = ticket.category;

    const priorityCell = document.createElement("td");
    priorityCell.appendChild(
      createTicketSelect(ticket.priority, PRIORITIES, "priority", ticket.id)
    );

    const statusCell = document.createElement("td");
    statusCell.appendChild(
      createTicketSelect(ticket.status, STATUSES, "status", ticket.id)
    );

    const actionsCell = document.createElement("td");

    actionsCell.append(
      createActionButton("View", "view", ticket.id),
      createActionButton("Edit", "edit", ticket.id),
      createActionButton("Delete", "delete", ticket.id)
    );

    row.append(
      idCell,
      employeeCell,
      issueCell,
      categoryCell,
      priorityCell,
      statusCell,
      actionsCell
    );

    ticketList.appendChild(row);
  });
}

// ==========================================
// LESSON 21. ACTIVITY LOG & AUDIT TRAIL
// ==========================================

function loadActivities() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(ACTIVITY_STORAGE_KEY) || "[]"
    );

    activities = Array.isArray(saved)
      ? saved.filter(item =>
          item && typeof item === "object" &&
          item.id && item.type && item.message && item.timestamp
        ).slice(0, MAX_ACTIVITY_ITEMS)
      : [];

  } catch (error) {
    console.warn("Activity history could not be loaded:", error);
    activities = [];
  }
}

function saveActivities() {
  try {
    localStorage.setItem(
      ACTIVITY_STORAGE_KEY,
      JSON.stringify(activities.slice(0, MAX_ACTIVITY_ITEMS))
    );
  } catch (error) {
    console.error("Activity history could not be saved:", error);
  }
}

function addActivity(type, ticket, message) {
  const entry = {
    id: (window.crypto && crypto.randomUUID)
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random().toString(16).slice(2),
    type,
    ticketId: ticket.id,
    employee: ticket.employee,
    message,
    timestamp: new Date().toISOString()
  };

  activities.unshift(entry);
  activities = activities.slice(0, MAX_ACTIVITY_ITEMS);

  saveActivities();
  displayActivities();
}

function displayActivities() {
  if (!activityList) return;

  const term = activitySearch
    ? activitySearch.value.trim().toLowerCase()
    : "";

  const type = activityFilter
    ? activityFilter.value
    : "All";

  const filtered = activities.filter(item => {
    const matchesType = type === "All" || item.type === type;

    const searchable = [
      item.ticketId,
      item.employee,
      item.message,
      item.type
    ].join(" ").toLowerCase();

    return matchesType && searchable.includes(term);
  });

  activityList.replaceChildren();

  if (activitySummary) {
    activitySummary.textContent =
      "Showing " + filtered.length + " of " + activities.length + " activities";
  }

  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = activities.length
      ? "No matching activities found."
      : "No activity recorded yet.";

    activityList.appendChild(empty);
    return;
  }

  filtered.forEach(item => {
    const card = document.createElement("article");
    card.className = "activity-item";

    const icon = document.createElement("div");
    icon.className = "activity-icon";

    icon.textContent =
      item.type === "Created" ? "+" :
      item.type === "Deleted" ? "×" :
      item.type === "Status Changed" ? "↻" : "✎";

    const details = document.createElement("div");
    details.className = "activity-details";

    const heading = document.createElement("h4");
    heading.textContent = item.message;

    const meta = document.createElement("p");
    meta.textContent =
      "Ticket: " + item.ticketId + " · Employee: " + item.employee;

    const tag = document.createElement("span");
    tag.className = "activity-type";
    tag.textContent = item.type;

    const time = document.createElement("time");
    time.className = "activity-time";

    const date = new Date(item.timestamp);
    time.dateTime = item.timestamp;
    time.textContent = Number.isNaN(date.getTime())
      ? "Date unavailable"
      : date.toLocaleString();

    details.append(heading, meta, tag, time);
    card.append(icon, details);
    activityList.appendChild(card);
  });
}

if (activitySearch) {
  activitySearch.addEventListener("input", displayActivities);
}

if (activityFilter) {
  activityFilter.addEventListener("change", displayActivities);
}

// ==========================================
// 13. CREATE TICKET
// ==========================================

ticketForm.addEventListener("submit", function(event) {
  event.preventDefault();

  const employee = employeeName.value.trim();
  const issue = issueTitle.value.trim();
  const selectedCategory = category.value;
  const selectedPriority = priority.value;
  const ticketDescription = description.value.trim();

  const error = validateTicket(
    employee,
    issue,
    selectedCategory,
    selectedPriority,
    ticketDescription
  );

  if (error) {
    alert(error);
    return;
  }

  const newTicket = {
    id: generateTicketId(),
    employee,
    issue,
    category: selectedCategory,
    priority: selectedPriority,
    description: ticketDescription,
    status: "Open"
  };

  tickets.push(newTicket);

  if (!saveTickets()) {
    tickets.pop();
    return;
  }

  addActivity("Created", newTicket, "Ticket created successfully");

  ticketForm.reset();

  displayTickets();
  updateStatistics();

  alert("Support ticket created successfully!");
});
// ==========================================
// 14. EDIT TICKET
// ==========================================

function editTicket(ticketId) {
  const ticket = tickets.find(item => item.id === ticketId);

  if (!ticket) {
    alert("Ticket not found.");
    return;
  }

  const oldTicket = { ...ticket };

  const newEmployee = prompt("Employee name:", ticket.employee);
  if (newEmployee === null) return;

  const newIssue = prompt("Issue title:", ticket.issue);
  if (newIssue === null) return;

  const newCategory = prompt(
    "Category (Hardware, Software, Network, Account):",
    ticket.category
  );
  if (newCategory === null) return;

  const newPriority = prompt(
    "Priority (Low, Medium, High, Critical):",
    ticket.priority
  );
  if (newPriority === null) return;

  const newDescription = prompt("Description:", ticket.description);
  if (newDescription === null) return;

  const error = validateTicket(
    newEmployee,
    newIssue,
    newCategory,
    newPriority,
    newDescription,
    ticketId
  );

  if (error) {
    alert(error);
    return;
  }

  ticket.employee = newEmployee.trim();
  ticket.issue = newIssue.trim();
  ticket.category = newCategory;
  ticket.priority = newPriority;
  ticket.description = newDescription.trim();

  if (!saveTickets()) {
    Object.assign(ticket, oldTicket);
    return;
  }

  addActivity("Updated", ticket, "Ticket information updated");

  displayTickets();
  updateStatistics();

  alert("Ticket updated successfully!");
}

// ==========================================
// 15. DELETE TICKET
// ==========================================

function deleteTicket(ticketId) {
  const index = tickets.findIndex(item => item.id === ticketId);

  if (index === -1) {
    alert("Ticket not found.");
    return;
  }

  if (!confirm("Delete ticket " + ticketId + "?")) {
    return;
  }

  const removed = tickets.splice(index, 1)[0];

  if (!saveTickets()) {
    tickets.splice(index, 0, removed);
    return;
  }

  addActivity("Deleted", removed, "Ticket deleted");

  closeTicketModal();
  displayTickets();
  updateStatistics();

  alert("Ticket deleted successfully!");
}

// ==========================================
// 16. VIEW TICKET DETAILS
// ==========================================

function addDetail(label, value) {
  const item = document.createElement("div");
  item.className = "detail-item";

  const title = document.createElement("strong");
  title.textContent = label;

  const content = document.createElement("span");
  content.textContent = value;

  item.append(title, content);
  ticketDetails.appendChild(item);
}

function viewTicket(ticketId) {
  const ticket = tickets.find(item => item.id === ticketId);

  if (!ticket) return;

  ticketDetails.replaceChildren();
  modalTitle.textContent = "Ticket " + ticket.id;

  addDetail("Ticket ID", ticket.id);
  addDetail("Employee", ticket.employee);
  addDetail("Issue", ticket.issue);
  addDetail("Category", ticket.category);
  addDetail("Priority", ticket.priority);
  addDetail("Status", ticket.status);
  addDetail("Description", ticket.description);

  ticketModal.classList.add("show");
  ticketModal.setAttribute("aria-hidden", "false");
}

function closeTicketModal() {
  ticketModal.classList.remove("show");
  ticketModal.setAttribute("aria-hidden", "true");
}

closeModalButton.addEventListener("click", closeTicketModal);

ticketModal.addEventListener("click", function(event) {
  if (event.target === ticketModal) {
    closeTicketModal();
  }
});

document.addEventListener("keydown", function(event) {
  if (event.key === "Escape") {
    closeTicketModal();
  }
});

// ==========================================
// 17. TABLE EVENTS
// ==========================================

ticketList.addEventListener("click", function(event) {
  const target = event.target;

  if (!(target instanceof Element)) return;

  const button = target.closest("button[data-action]");

  if (!(button instanceof HTMLButtonElement)) return;

  const action = button.dataset.action;
  const ticketId = button.dataset.id;

  if (!ticketId) return;

  if (action === "view") {
    viewTicket(ticketId);
  } else if (action === "edit") {
    editTicket(ticketId);
  } else if (action === "delete") {
    deleteTicket(ticketId);
  }
});

ticketList.addEventListener("change", function(event) {
  const target = event.target;

  if (!(target instanceof HTMLSelectElement)) return;

  const ticketId = target.dataset.ticketId;
  const field = target.dataset.field;

  if (!ticketId) return;

  const ticket = tickets.find(item => item.id === ticketId);

  if (!ticket) return;

  const oldValue = field === "priority"
    ? ticket.priority
    : ticket.status;

  if (field === "priority" && PRIORITIES.includes(target.value)) {
    ticket.priority = target.value;
  } else if (field === "status" && STATUSES.includes(target.value)) {
    ticket.status = target.value;
  } else {
    return;
  }

  if (!saveTickets()) {
    if (field === "priority") {
      ticket.priority = oldValue;
    } else {
      ticket.status = oldValue;
    }

    displayTickets();
    return;
  }

  if (field === "status") {
    addActivity(
      "Status Changed",
      ticket,
      "Status changed from " + oldValue + " to " + ticket.status
    );
  } else {
    addActivity(
      "Updated",
      ticket,
      "Priority changed from " + oldValue + " to " + ticket.priority
    );
  }

  updateStatistics();
  displayTickets();
});

// ==========================================
// 18. SEARCH AND FILTER
// ==========================================

searchInput.addEventListener("input", displayTickets);
filterStatus.addEventListener("change", displayTickets);

// ==========================================
// 19. PRIORITY ANALYTICS
// ==========================================

function updatePriorityAnalytics() {
  const total = tickets.length;

  const counts = {
    Critical: tickets.filter(t => t.priority === "Critical").length,
    High: tickets.filter(t => t.priority === "High").length,
    Medium: tickets.filter(t => t.priority === "Medium").length,
    Low: tickets.filter(t => t.priority === "Low").length
  };

  criticalCount.textContent = String(counts.Critical);
  highCount.textContent = String(counts.High);
  mediumCount.textContent = String(counts.Medium);
  lowCount.textContent = String(counts.Low);

  function setBar(bar, count) {
    bar.style.width = total > 0
      ? (count / total * 100) + "%"
      : "0%";
  }

  setBar(criticalBar, counts.Critical);
  setBar(highBar, counts.High);
  setBar(mediumBar, counts.Medium);
  setBar(lowBar, counts.Low);
}

// ==========================================
// 20. COMPLETION ANALYTICS
// ==========================================

function updateCompletionAnalytics() {
  const completed =
    countTicketsByStatus("Resolved") +
    countTicketsByStatus("Closed");

  const percentage = tickets.length > 0
    ? Math.round(completed / tickets.length * 100)
    : 0;

  completionRate.textContent = percentage + "%";
  completionBar.style.width = percentage + "%";

  completionText.textContent =
    completed + " of " + tickets.length + " tickets completed";
}

// ==========================================
// 21. RECENT TICKETS
// ==========================================

function displayRecentTickets() {
  recentTickets.replaceChildren();

  if (tickets.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "No recent tickets available.";

    recentTickets.appendChild(empty);
    return;
  }

  tickets.slice(-5).reverse().forEach(ticket => {
    const item = document.createElement("div");
    item.className = "recent-ticket";

    const info = document.createElement("div");

    const heading = document.createElement("h4");
    heading.textContent = ticket.id + " — " + ticket.issue;

    const employee = document.createElement("p");
    employee.textContent = ticket.employee;

    info.append(heading, employee);

    item.append(
      info,
      createBadge(ticket.status, "status")
    );

    recentTickets.appendChild(item);
  });
}

// ==========================================
// 22. CSV EXPORT
// ==========================================

function escapeCSV(value) {
  let text = String(value ?? "");

  if (/^[\s]*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return '"' + text.replace(/"/g, '""') + '"';
}

function exportTicketsToCSV() {
  if (tickets.length === 0) {
    alert("No tickets available to export.");
    return;
  }

  const headers = [
    "Ticket ID",
    "Employee",
    "Issue",
    "Category",
    "Priority",
    "Status",
    "Description"
  ];

  const rows = tickets.map(ticket => [
    ticket.id,
    ticket.employee,
    ticket.issue,
    ticket.category,
    ticket.priority,
    ticket.status,
    ticket.description
  ]);

  const csv = [
    headers.map(escapeCSV).join(","),
    ...rows.map(row => row.map(escapeCSV).join(","))
  ].join("\r\n");

  const blob = new Blob(
    ["\uFEFF" + csv],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  const date = new Date().toISOString().slice(0, 10);

  link.href = url;
  link.download = "IT-Help-Desk-Report-" + date + ".csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  alert("CSV report downloaded successfully!");
}

exportCsvBtn.addEventListener("click", exportTicketsToCSV);

// ==========================================
// 23. JSON BACKUP & RESTORE
// ==========================================

const BACKUP_FORMAT = "it-help-desk-backup";
const BACKUP_VERSION = 1;
const MAX_BACKUP_SIZE = 5 * 1024 * 1024;

function exportTicketsToJSON() {
  const backup = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    ticketCount: tickets.length,
    tickets: tickets
  };

  try {
    const blob = new Blob(
      [JSON.stringify(backup, null, 2)],
      { type: "application/json;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);

    link.href = url;
    link.download = "IT-Help-Desk-Backup-" + date + ".json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    backupStatus.textContent =
      "JSON backup downloaded (" + tickets.length + " tickets).";

  } catch (error) {
    console.error("JSON backup failed:", error);
    backupStatus.textContent = "Backup failed. Please try again.";
  }
}

function validateJSONBackup(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("The selected file is not a valid backup object.");
  }

  if (data.format !== BACKUP_FORMAT || data.version !== BACKUP_VERSION) {
    throw new Error("Unsupported backup format or version.");
  }

  if (!Array.isArray(data.tickets)) {
    throw new Error("The backup does not contain a valid tickets list.");
  }

  const normalized = data.tickets.map(normalizeTicket);

  if (normalized.some(ticket => ticket === null)) {
    throw new Error("Backup contains an invalid ticket. No data was changed.");
  }

  const seen = new Set();

  for (const ticket of normalized) {
    if (seen.has(ticket.id)) {
      throw new Error("Backup contains duplicate ticket IDs. No data was changed.");
    }

    seen.add(ticket.id);
  }

  return normalized;
}

async function importTicketsFromJSON(file) {
  if (!file) return;

  if (file.size > MAX_BACKUP_SIZE) {
    backupStatus.textContent = "File is too large. Maximum backup size is 5 MB.";
    return;
  }

  try {
    const text = await file.text();
    const data = JSON.parse(text);
    const importedTickets = validateJSONBackup(data);

    const existingIds = new Set(tickets.map(ticket => ticket.id));
    const newTickets = importedTickets.filter(
      ticket => !existingIds.has(ticket.id)
    );

    const skipped = importedTickets.length - newTickets.length;

    if (newTickets.length === 0) {
      backupStatus.textContent =
        "No new tickets to restore. Existing tickets were left unchanged.";
      return;
    }

    if (!confirm(
      "Restore " + newTickets.length + " new ticket(s)?\n\n" +
      skipped + " matching ID(s) will be skipped. Existing tickets will not be overwritten."
    )) {
      backupStatus.textContent = "Restore cancelled. No data was changed.";
      return;
    }

    const previousTickets = tickets;
    tickets = [...tickets, ...newTickets];

    if (!saveTickets()) {
      tickets = previousTickets;
      return;
    }

    displayTickets();
    updateStatistics();

    backupStatus.textContent =
      "Restore complete: " + newTickets.length +
      " added, " + skipped + " skipped. Total tickets: " + tickets.length + ".";

  } catch (error) {
    console.error("JSON restore failed:", error);

    backupStatus.textContent = error instanceof SyntaxError
      ? "Invalid JSON file. No data was changed."
      : error.message;

  } finally {
    restoreJsonInput.value = "";
  }
}

backupJsonBtn.addEventListener("click", exportTicketsToJSON);

restoreJsonBtn.addEventListener("click", () => {
  restoreJsonInput.click();
});

restoreJsonInput.addEventListener("change", event => {
  const file = event.target.files && event.target.files[0];
  importTicketsFromJSON(file);
});

// ==========================================
// 24. SIDEBAR NAVIGATION
// ==========================================

document.querySelectorAll(".nav-link").forEach(link => {
  link.addEventListener("click", function() {
    document.querySelectorAll(".nav-link").forEach(item => {
      item.classList.remove("active");
    });

    this.classList.add("active");
  });
});

// ==========================================
// 25. APPLICATION INITIALIZATION
// ==========================================

function initializeApp() {
  loadTickets();
  loadActivities();

  displayTickets();
  updateStatistics();
  displayActivities();

  console.log("--------------------------------");
  console.log("IT HELP DESK SYSTEM");
  console.log("Application loaded successfully.");
  console.log("Tickets:", tickets.length);
  console.log("Primary storage:", STORAGE_KEY);
  console.log("--------------------------------");
}

initializeApp();
