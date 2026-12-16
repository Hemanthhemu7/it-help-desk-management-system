
// ==========================================
// IT HELP DESK MANAGEMENT SYSTEM
// DEMO LOGIN SETTINGS
// Do not use these browser-only credentials for a real deployed system.
const DEMO_USERNAME = "admin";
const DEMO_PASSWORD = "admin123";
const SESSION_KEY = "itHelpDeskLoggedIn";
const USER_KEY = "itHelpDeskCurrentUser";

// STORAGE SETTINGS
const STORAGE_KEY = "itHelpDeskTickets";
const ACTIVITY_KEY = "itHelpDeskActivityLog";
const BACKUP_FORMAT = "it-help-desk-backup";
const BACKUP_VERSION = 1;

const CATEGORIES = ["Hardware", "Software", "Network", "Account"];
const PRIORITIES = ["Low", "Medium", "High", "Critical"];
const STATUSES = ["Open", "In Progress", "Resolved", "Closed"];

let tickets = [];
let activities = [];

const $ = id => document.getElementById(id);

// ==========================================
// 1. LOGIN AND LOGOUT
// ==========================================

const loginPage = $("loginPage");
const appLayout = $("appLayout");
const loginForm = $("loginForm");
const loginUsername = $("loginUsername");
const loginPassword = $("loginPassword");
const loginMessage = $("loginMessage");
const togglePassword = $("togglePassword");

function showLogin() {
  loginPage.classList.remove("hidden");
  appLayout.classList.add("hidden");
  loginForm.reset();
  loginMessage.textContent = "";
}

function showDashboard() {
  loginPage.classList.add("hidden");
  appLayout.classList.remove("hidden");

  const username = sessionStorage.getItem(USER_KEY) || "admin";
  $("sidebarUsername").textContent = username;
  $("welcomeUser").textContent = "Welcome, " + username;

  initializeApp();
}

loginForm.addEventListener("submit", function(event) {
  event.preventDefault();

  const username = loginUsername.value.trim();
  const password = loginPassword.value;

  if (username === DEMO_USERNAME && password === DEMO_PASSWORD) {
    sessionStorage.setItem(SESSION_KEY, "true");
    sessionStorage.setItem(USER_KEY, username);

    loginMessage.textContent = "";
    showDashboard();
  } else {
    loginMessage.textContent = "Incorrect username or password.";
    loginPassword.value = "";
    loginPassword.focus();
  }
});

togglePassword.addEventListener("click", function() {
  const isPassword = loginPassword.type === "password";
  loginPassword.type = isPassword ? "text" : "password";
  togglePassword.textContent = isPassword ? "Hide" : "Show";
});

$("logoutBtn").addEventListener("click", function() {
  if (!confirm("Are you sure you want to logout?")) return;

  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(USER_KEY);
  showLogin();
});

function checkLogin() {
  if (sessionStorage.getItem(SESSION_KEY) === "true") {
    showDashboard();
  } else {
    showLogin();
  }
}

// ==========================================
// 2. STORAGE AND DATA
// ==========================================

function normalizeTicket(item) {
  if (!item || typeof item !== "object") return null;

  const id = String(item.id ?? item.ticketId ?? "").trim();
  if (!id) return null;

  const category = String(item.category ?? "Software");
  const priority = String(item.priority ?? "Medium");
  const status = String(item.status ?? "Open");

  return {
    id,
    employee: String(item.employee ?? item.employeeName ?? "Unknown Employee"),
    issue: String(item.issue ?? item.issueTitle ?? "Untitled Issue"),
    category: CATEGORIES.includes(category) ? category : "Software",
    priority: PRIORITIES.includes(priority) ? priority : "Medium",
    description: String(item.description ?? "No description provided."),
    status: STATUSES.includes(status) ? status : "Open"
  };
}

function loadTickets() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

    tickets = Array.isArray(saved)
      ? saved.map(normalizeTicket).filter(Boolean)
      : [];
  } catch (error) {
    console.error("Ticket loading error:", error);
    tickets = [];
  }
}

function saveTickets() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
    return true;
  } catch (error) {
    console.error("Ticket saving error:", error);
    alert("Unable to save tickets. Check browser storage.");
    return false;
  }
}

function loadActivities() {
  try {
    const saved = JSON.parse(localStorage.getItem(ACTIVITY_KEY) || "[]");
    activities = Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error("Activity loading error:", error);
    activities = [];
  }
}

function saveActivities() {
  try {
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activities));
  } catch (error) {
    console.error("Activity saving error:", error);
    alert("Unable to save the activity log.");
  }
}

// ==========================================
// 3. ACTIVITY LOG
// ==========================================

function logActivity(action, ticketId, details) {
  const username = sessionStorage.getItem(USER_KEY) || "admin";

  activities.unshift({
    date: new Date().toISOString(),
    action,
    ticketId: ticketId || "-",
    details,
    user: username
  });

  // Keep the latest 500 activity records.
  activities = activities.slice(0, 500);

  saveActivities();
  displayActivities();
}

function displayActivities() {
  const list = $("activityList");
  const term = $("activitySearch").value.trim().toLowerCase();
  const filter = $("activityFilter").value;

  list.replaceChildren();

  const filtered = activities.filter(item => {
    const searchable = [
      item.action, item.ticketId, item.details, item.user
    ].join(" ").toLowerCase();

    return searchable.includes(term) &&
      (filter === "All" || item.action === filter);
  });

  $("activitySummary").textContent =
    "Showing " + filtered.length + " of " + activities.length + " activities";

  if (filtered.length === 0) {
    const row = list.insertRow();
    const cell = row.insertCell();
    cell.colSpan = 5;
    cell.className = "empty-message";
    cell.textContent = "No activity found.";
    return;
  }

  filtered.forEach(item => {
    const row = list.insertRow();
    const dateCell = row.insertCell();
    const actionCell = row.insertCell();
    const idCell = row.insertCell();
    const detailsCell = row.insertCell();
    const userCell = row.insertCell();

    const date = new Date(item.date);
    dateCell.textContent = isNaN(date.getTime())
      ? "Unknown date" : date.toLocaleString();

    actionCell.textContent = item.action;
    idCell.textContent = item.ticketId;
    detailsCell.textContent = item.details;
    userCell.textContent = item.user;
  });
}

$("activitySearch").addEventListener("input", displayActivities);
$("activityFilter").addEventListener("change", displayActivities);

$("clearActivityBtn").addEventListener("click", function() {
  if (!confirm("Clear all activity history?")) return;

  activities = [];
  saveActivities();
  displayActivities();
});

// ==========================================
// 4. TICKET ID AND VALIDATION
// ==========================================

function generateTicketId() {
  let highest = 0;

  tickets.forEach(ticket => {
    const match = ticket.id.match(/^TKT-(\d+)$/);
    if (match) highest = Math.max(highest, Number(match[1]));
  });

  return "TKT-" + String(highest + 1).padStart(4, "0");
}

function validateTicket(employee, issue, selectedCategory,
  selectedPriority, ticketDescription, editingId = null) {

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
// 5. DASHBOARD STATISTICS
// ==========================================

function countByStatus(status) {
  return tickets.filter(ticket => ticket.status === status).length;
}

function updateStatistics() {
  $("totalCount").textContent = tickets.length;
  $("openCount").textContent = countByStatus("Open");
  $("progressCount").textContent = countByStatus("In Progress");
  $("resolvedCount").textContent = countByStatus("Resolved");
  $("closedCount").textContent = countByStatus("Closed");

  updatePriorityAnalytics();
  updateCompletionAnalytics();
  displayRecentTickets();
}

function updatePriorityAnalytics() {
  const total = tickets.length;
  const levels = ["Critical", "High", "Medium", "Low"];

  levels.forEach(level => {
    const count = tickets.filter(t => t.priority === level).length;
    const id = level.toLowerCase();

    $(id + "Count").textContent = count;
    $(id + "Bar").style.width =
      total ? (count / total * 100) + "%" : "0%";
  });
}

function updateCompletionAnalytics() {
  const completed = countByStatus("Resolved") + countByStatus("Closed");
  const percentage = tickets.length
    ? Math.round(completed / tickets.length * 100) : 0;

  $("completionRate").textContent = percentage + "%";
  $("completionBar").style.width = percentage + "%";
  $("completionText").textContent =
    completed + " of " + tickets.length + " tickets completed";
}

// ==========================================
// 6. BADGES AND TICKET DROPDOWNS
// ==========================================

function createBadge(value) {
  const badge = document.createElement("span");
  badge.className = "badge status-" + value.toLowerCase().replace(/\s+/g, "-");
  badge.textContent = value;
  return badge;
}

function createTicketSelect(value, options, field, ticketId) {
  const select = document.createElement("select");
  select.className = "ticket-select";
  select.dataset.ticketId = ticketId;
  select.dataset.field = field;

  options.forEach(option => {
    const element = document.createElement("option");
    element.value = option;
    element.textContent = option;
    element.selected = option === value;
    select.appendChild(element);
  });

  return select;
}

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
// 7. SEARCH AND DISPLAY TICKETS
// ==========================================

function getFilteredTickets() {
  const term = $("searchInput").value.trim().toLowerCase();
  const status = $("filterStatus").value;

  return tickets.filter(ticket => {
    const matchesSearch = [
      ticket.id, ticket.employee, ticket.issue,
      ticket.category, ticket.description
    ].join(" ").toLowerCase().includes(term);

    const matchesStatus = status === "All" || ticket.status === status;
    return matchesSearch && matchesStatus;
  });
}

function displayTickets() {
  const list = $("ticketList");
  list.replaceChildren();

  const filtered = getFilteredTickets();

  $("ticketSummary").textContent =
    "Showing " + filtered.length + " of " + tickets.length + " tickets";

  if (filtered.length === 0) {
    const row = list.insertRow();
    const cell = row.insertCell();
    cell.colSpan = 7;
    cell.className = "empty-message";
    cell.textContent = tickets.length
      ? "No matching tickets found." : "No tickets available. Create your first ticket.";
    return;
  }

  filtered.forEach(ticket => {
    const row = list.insertRow();

    [
      ticket.id,
      ticket.employee,
      ticket.issue,
      ticket.category
    ].forEach(value => {
      row.insertCell().textContent = value;
    });

    row.insertCell().appendChild(
      createTicketSelect(ticket.priority, PRIORITIES, "priority", ticket.id)
    );

    row.insertCell().appendChild(
      createTicketSelect(ticket.status, STATUSES, "status", ticket.id)
    );

    const actions = row.insertCell();
    actions.append(
      createActionButton("View", "view", ticket.id),
      createActionButton("Edit", "edit", ticket.id),
      createActionButton("Delete", "delete", ticket.id)
    );
  });
}

function displayRecentTickets() {
  const container = $("recentTickets");
  container.replaceChildren();

  if (tickets.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "No recent tickets available.";
    container.appendChild(empty);
    return;
  }

  tickets.slice(-5).reverse().forEach(ticket => {
    const item = document.createElement("div");
    item.className = "recent-ticket";

    const info = document.createElement("div");
    const heading = document.createElement("h4");
    const employee = document.createElement("p");

    heading.textContent = ticket.id + " — " + ticket.issue;
    employee.textContent = ticket.employee;

    info.append(heading, employee);
    item.append(info, createBadge(ticket.status));
    container.appendChild(item);
  });
}

// ==========================================
// 8. CREATE TICKET
// ==========================================

$("ticketForm").addEventListener("submit", function(event) {
  event.preventDefault();

  const employee = $("employeeName").value.trim();
  const issue = $("issueTitle").value.trim();
  const selectedCategory = $("category").value;
  const selectedPriority = $("priority").value;
  const ticketDescription = $("description").value.trim();

  const error = validateTicket(
    employee, issue, selectedCategory,
    selectedPriority, ticketDescription
  );

  if (error) {
    alert(error);
    return;
  }

  const ticket = {
    id: generateTicketId(),
    employee,
    issue,
    category: selectedCategory,
    priority: selectedPriority,
    description: ticketDescription,
    status: "Open"
  };

  tickets.push(ticket);

  if (!saveTickets()) {
    tickets.pop();
    return;
  }

  logActivity("Created", ticket.id, "New support ticket created.");
  this.reset();
  refreshDashboard();
  alert("Support ticket created successfully!");
});

// ==========================================
// 9. EDIT TICKET
// ==========================================

function editTicket(ticketId) {
  const ticket = tickets.find(item => item.id === ticketId);
  if (!ticket) return;

  const oldTicket = { ...ticket };

  const employee = prompt("Employee name:", ticket.employee);
  if (employee === null) return;

  const issue = prompt("Issue title:", ticket.issue);
  if (issue === null) return;

  const category = prompt(
    "Category (Hardware, Software, Network, Account):",
    ticket.category
  );
  if (category === null) return;

  const priority = prompt(
    "Priority (Low, Medium, High, Critical):",
    ticket.priority
  );
  if (priority === null) return;

  const description = prompt("Description:", ticket.description);
  if (description === null) return;

  const error = validateTicket(
    employee, issue, category, priority, description, ticketId
  );

  if (error) {
    alert(error);
    return;
  }

  ticket.employee = employee.trim();
  ticket.issue = issue.trim();
  ticket.category = category;
  ticket.priority = priority;
  ticket.description = description.trim();

  if (!saveTickets()) {
    Object.assign(ticket, oldTicket);
    return;
  }

  logActivity("Updated", ticketId, "Ticket information updated.");
  refreshDashboard();
  alert("Ticket updated successfully!");
}

// ==========================================
// 10. DELETE TICKET
// ==========================================

function deleteTicket(ticketId) {
  const index = tickets.findIndex(item => item.id === ticketId);
  if (index === -1) return;

  if (!confirm("Delete ticket " + ticketId + "?")) return;

  const removed = tickets.splice(index, 1)[0];

  if (!saveTickets()) {
    tickets.splice(index, 0, removed);
    return;
  }

  closeTicketModal();
  logActivity("Deleted", ticketId, "Ticket deleted: " + removed.issue);
  refreshDashboard();
  alert("Ticket deleted successfully!");
}

// ==========================================
// 11. VIEW TICKET DETAILS
// ==========================================

function addDetail(label, value) {
  const item = document.createElement("div");
  item.className = "detail-item";

  const title = document.createElement("strong");
  title.textContent = label;

  const content = document.createElement("span");
  content.textContent = value;

  item.append(title, content);
  $("ticketDetails").appendChild(item);
}

function viewTicket(ticketId) {
  const ticket = tickets.find(item => item.id === ticketId);
  if (!ticket) return;

  $("ticketDetails").replaceChildren();
  $("modalTitle").textContent = "Ticket " + ticket.id;

  addDetail("Ticket ID", ticket.id);
  addDetail("Employee", ticket.employee);
  addDetail("Issue", ticket.issue);
  addDetail("Category", ticket.category);
  addDetail("Priority", ticket.priority);
  addDetail("Status", ticket.status);
  addDetail("Description", ticket.description);

  $("ticketModal").classList.add("show");
  $("ticketModal").setAttribute("aria-hidden", "false");
}

function closeTicketModal() {
  $("ticketModal").classList.remove("show");
  $("ticketModal").setAttribute("aria-hidden", "true");
}

$("closeModal").addEventListener("click", closeTicketModal);

$("ticketModal").addEventListener("click", function(event) {
  if (event.target === this) closeTicketModal();
});

document.addEventListener("keydown", function(event) {
  if (event.key === "Escape") closeTicketModal();
});

// ==========================================
// 12. TABLE ACTIONS AND STATUS UPDATES
// ==========================================

$("ticketList").addEventListener("click", function(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === "view") viewTicket(id);
  if (action === "edit") editTicket(id);
  if (action === "delete") deleteTicket(id);
});

$("ticketList").addEventListener("change", function(event) {
  const select = event.target.closest("select[data-ticket-id]");
  if (!select) return;

  const ticket = tickets.find(item => item.id === select.dataset.ticketId);
  if (!ticket) return;

  const field = select.dataset.field;
  const newValue = select.value;
  const oldValue = ticket[field];

  if (field === "priority" && !PRIORITIES.includes(newValue)) return;
  if (field === "status" && !STATUSES.includes(newValue)) return;

  if (oldValue === newValue) return;

  ticket[field] = newValue;

  if (!saveTickets()) {
    ticket[field] = oldValue;
    displayTickets();
    return;
  }

  if (field === "status") {
    logActivity(
      "Status Changed", ticket.id,
      "Status changed from " + oldValue + " to " + newValue + "."
    );
  } else {
    logActivity(
      "Updated", ticket.id,
      "Priority changed from " + oldValue + " to " + newValue + "."
    );
  }

  refreshDashboard();
});

// ==========================================
// 13. SEARCH AND FILTER EVENTS
// ==========================================

$("searchInput").addEventListener("input", displayTickets);
$("filterStatus").addEventListener("change", displayTickets);

// ==========================================
// 14. CSV EXPORT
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
    "Ticket ID", "Employee", "Issue", "Category",
    "Priority", "Status", "Description"
  ];

  const rows = tickets.map(ticket => [
    ticket.id, ticket.employee, ticket.issue,
    ticket.category, ticket.priority,
    ticket.status, ticket.description
  ]);

  const csv = [
    headers.map(escapeCSV).join(","),
    ...rows.map(row => row.map(escapeCSV).join(","))
  ].join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "IT-Help-Desk-Report-" +
    new Date().toISOString().slice(0, 10) + ".csv";

  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

$("exportCsvBtn").addEventListener("click", exportTicketsToCSV);

// ==========================================
// 15. JSON BACKUP
// ==========================================

function exportTicketsToJSON() {
  const backup = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    ticketCount: tickets.length,
    tickets,
    activities
  };

  const blob = new Blob(
    [JSON.stringify(backup, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "IT-Help-Desk-Backup-" +
    new Date().toISOString().slice(0, 10) + ".json";

  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  $("backupStatus").textContent = "Backup downloaded.";
}

$("backupJsonBtn").addEventListener("click", exportTicketsToJSON);

// ==========================================
// 16. JSON RESTORE
// ==========================================

$("restoreJsonBtn").addEventListener("click", function() {
  $("restoreJsonInput").click();
});

$("restoreJsonInput").addEventListener("change", async function() {
  const file = this.files[0];
  if (!file) return;

  try {
    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Backup file is too large. Maximum size is 5 MB.");
    }

    const content = await file.text();
    const backup = JSON.parse(content);

    const backupTickets = Array.isArray(backup)
      ? backup
      : backup.tickets;

    if (!Array.isArray(backupTickets)) {
      throw new Error("Invalid backup file: ticket data is missing.");
    }

    if (!Array.isArray(backup) && backup.format !== BACKUP_FORMAT) {
      throw new Error("This is not an IT Help Desk backup file.");
    }

    const restored = backupTickets.map(normalizeTicket);

    if (restored.some(ticket => ticket === null)) {
      throw new Error("Backup contains an invalid ticket record.");
    }

    const ids = restored.map(ticket => ticket.id);
    if (new Set(ids).size !== ids.length) {
      throw new Error("Backup contains duplicate ticket IDs.");
    }

    if (!confirm("Restore " + restored.length +
      " tickets? This will replace your current ticket list.")) {
      this.value = "";
      return;
    }

    const oldTickets = tickets;
    tickets = restored;

    if (!saveTickets()) {
      tickets = oldTickets;
      this.value = "";
      return;
    }

    if (!Array.isArray(backup) && Array.isArray(backup.activities)) {
      activities = backup.activities.slice(0, 500);
      saveActivities();
    }

    logActivity(
      "Backup Restored", "-",
      "Restored " + tickets.length + " tickets from JSON backup."
    );

    refreshDashboard();
    $("backupStatus").textContent = "Backup restored successfully.";
    alert("Backup restored successfully!");

  } catch (error) {
    alert(error.message || "Unable to restore backup.");
    $("backupStatus").textContent = "Restore failed.";
  }

  this.value = "";
});

// ==========================================
// 17. SIDEBAR NAVIGATION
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
// 18. REFRESH AND INITIALIZE
// ==========================================

function refreshDashboard() {
  displayTickets();
  updateStatistics();
  displayActivities();
}

function initializeApp() {
  loadTickets();
  loadActivities();
  refreshDashboard();

  console.log("IT Help Desk loaded.");
  console.log("Tickets:", tickets.length);
  console.log("Activities:", activities.length);
}

// Start by checking whether an admin session exists.
checkLogin();
