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

/** @type {Ticket[]} */
let tickets = [];

// ==========================================
// 2. HTML ELEMENTS
// ==========================================

/**
 * Get an HTML element by its ID.
 * @param {string} id
 * @returns {HTMLElement | null}
 */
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

const ticketModal = $("ticketModal");
const closeModalButton = $("closeModal");
const ticketDetails = $("ticketDetails");
const modalTitle = $("modalTitle");

// ==========================================
// 3. DATA NORMALIZATION
// ==========================================

/**
 * Convert a saved record to the current ticket format.
 * Supports older field names without discarding records.
 * @param {unknown} record
 * @returns {Ticket|null}
 */
function normalizeTicket(record) {
  if (!record || typeof record !== "object") {
    return null;
  }

  const item = /** @type {Record<string, unknown>} */ (record);

  const id = String(item.id ?? item.ticketId ?? "").trim();

  if (!id) {
    return null;
  }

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

/**
 * Read a storage key safely.
 * @param {string} key
 * @returns {Ticket[]}
 */
function readStorageKey(key) {
  try {
    const saved = localStorage.getItem(key);

    if (!saved) {
      return [];
    }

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

/**
 * Merge records from both known storage keys.
 * Existing IDs are not duplicated.
 * @returns {Ticket[]}
 */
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

/**
 * Save current tickets.
 * The original storage key remains the primary key.
 * @returns {boolean}
 */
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

/**
 * Load and migrate existing data.
 * @returns {void}
 */
function loadTickets() {
  tickets = migrateTickets();

  // Save merged data to the original key.
  // Do not remove the old source key.
  if (!saveTickets()) {
    console.warn("Migration could not be saved. Original data remains untouched.");
  }

  console.log("Tickets loaded:", tickets.length);
  console.log("Storage migration checked successfully.");
}

// ==========================================
// 5. UNIQUE TICKET ID
// ==========================================

/**
 * Generate the next ticket number.
 * @returns {string}
 */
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

/**
 * Validate ticket details.
 * @param {string} employee
 * @param {string} issue
 * @param {string} selectedCategory
 * @param {string} selectedPriority
 * @param {string} ticketDescription
 * @param {string|null} editingId
 * @returns {string}
 */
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

/**
 * Count tickets by status.
 * @param {string} status
 * @returns {number}
 */
function countTicketsByStatus(status) {
  return tickets.filter(ticket => ticket.status === status).length;
}

/**
 * Update dashboard statistics.
 * @returns {void}
 */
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

/**
 * Return a CSS badge class.
 * @param {string} value
 * @param {"priority"|"status"} type
 * @returns {string}
 */
function getBadgeClass(value, type) {
  return type + "-" + value.toLowerCase().replace(/\s+/g, "-");
}

/**
 * Create a badge safely.
 * @param {string} value
 * @param {"priority"|"status"} type
 * @returns {HTMLSpanElement}
 */
function createBadge(value, type) {
  const badge = document.createElement("span");

  badge.className = "badge " + getBadgeClass(value, type);
  badge.textContent = value;

  return badge;
}

// ==========================================
// 9. EDITABLE DROPDOWNS
// ==========================================

/**
 * Create a ticket dropdown.
 * @param {string} value
 * @param {string[]} options
 * @param {"priority"|"status"} field
 * @param {string} ticketId
 * @returns {HTMLSelectElement}
 */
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

/**
 * Return matching tickets.
 * @returns {Ticket[]}
 */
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

/**
 * Create a table action button.
 * @param {string} label
 * @param {string} action
 * @param {string} ticketId
 * @returns {HTMLButtonElement}
 */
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

/**
 * Render the ticket table.
 * @returns {void}
 */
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
      createTicketSelect(
        ticket.priority,
        PRIORITIES,
        "priority",
        ticket.id
      )
    );

    const statusCell = document.createElement("td");
    statusCell.appendChild(
      createTicketSelect(
        ticket.status,
        STATUSES,
        "status",
        ticket.id
      )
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

  /** @type {Ticket} */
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

  ticketForm.reset();

  displayTickets();
  updateStatistics();

  alert("Support ticket created successfully!");
});

// ==========================================
// 14. EDIT TICKET
// ==========================================

/**
 * Edit ticket information.
 * @param {string} ticketId
 * @returns {void}
 */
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

  displayTickets();
  updateStatistics();

  alert("Ticket updated successfully!");
}

// ==========================================
// 15. DELETE TICKET
// ==========================================

/**
 * Delete ticket.
 * @param {string} ticketId
 * @returns {void}
 */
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

  closeTicketModal();
  displayTickets();
  updateStatistics();

  alert("Ticket deleted successfully!");
}

// ==========================================
// 16. VIEW TICKET DETAILS
// ==========================================

/**
 * Add a modal detail.
 * @param {string} label
 * @param {string} value
 * @returns {void}
 */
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

/**
 * Show ticket information.
 * @param {string} ticketId
 * @returns {void}
 */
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

/**
 * Close modal.
 * @returns {void}
 */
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

/**
 * Update priority chart.
 * @returns {void}
 */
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

  /**
   * Set bar width.
   * @param {HTMLElement} bar
   * @param {number} count
   */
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

/**
 * Update completion percentage.
 * @returns {void}
 */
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

/**
 * Display the five most recent tickets.
 * @returns {void}
 */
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

/**
 * Escape spreadsheet cell values.
 * @param {unknown} value
 * @returns {string}
 */
function escapeCSV(value) {
  let text = String(value ?? "");

  if (/^[\s]*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return '"' + text.replace(/"/g, '""') + '"';
}

/**
 * Export ticket records.
 * @returns {void}
 */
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

/** Download all current tickets as a versioned JSON backup. */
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

    backupStatus.textContent = "JSON backup downloaded (" + tickets.length + " tickets).";
  } catch (error) {
    console.error("JSON backup failed:", error);
    backupStatus.textContent = "Backup failed. Please try again.";
  }
}

/** Validate a backup and return normalized tickets, or throw an error. */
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

/** Restore by merging new IDs; existing tickets are never overwritten. */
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
    const newTickets = importedTickets.filter(ticket => !existingIds.has(ticket.id));
    const skipped = importedTickets.length - newTickets.length;

    if (newTickets.length === 0) {
      backupStatus.textContent = "No new tickets to restore. Existing tickets were left unchanged.";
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
    backupStatus.textContent = "Restore complete: " + newTickets.length +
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
restoreJsonBtn.addEventListener("click", () => restoreJsonInput.click());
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

/**
 * Start the application.
 * @returns {void}
 */
function initializeApp() {
  loadTickets();
  displayTickets();
  updateStatistics();

  console.log("--------------------------------");
  console.log("IT HELP DESK SYSTEM");
  console.log("Application loaded successfully.");
  console.log("Tickets:", tickets.length);
  console.log("Primary storage:", STORAGE_KEY);
  console.log("--------------------------------");
}

initializeApp();
