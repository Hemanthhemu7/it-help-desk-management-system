
/* ==========================================
   IT HELP DESK MANAGEMENT SYSTEM
========================================== */

const TICKET_KEY = "itHelpDeskTickets";
const ACTIVITY_KEY = "itHelpDeskActivityLog";
const USERS_KEY = "itHelpDeskUsers";
const NOTIFICATION_KEY = "itHelpDeskNotifications";
const SESSION_KEY = "itHelpDeskCurrentUser";

let tickets = [];
let activities = [];
let users = [];
let notifications = [];
let currentUser = null;
let selectedTicketId = null;

/* ==========================================
   STORAGE
========================================== */

function loadData() {
  try {
    tickets = JSON.parse(localStorage.getItem(TICKET_KEY)) || [];
    activities = JSON.parse(localStorage.getItem(ACTIVITY_KEY)) || [];
    users = JSON.parse(localStorage.getItem(USERS_KEY)) || [];
    notifications = JSON.parse(localStorage.getItem(NOTIFICATION_KEY)) || [];
  } catch (error) {
    console.error("Could not load saved data:", error);
    tickets = [];
    activities = [];
    users = [];
    notifications = [];
  }

  tickets = Array.isArray(tickets) ? tickets : [];
  activities = Array.isArray(activities) ? activities : [];
  users = Array.isArray(users) ? users : [];
  notifications = Array.isArray(notifications) ? notifications : [];

  tickets.forEach(ticket => {
    if (!Array.isArray(ticket.comments)) ticket.comments = [];
    if (!ticket.status) ticket.status = "Open";
    if (!ticket.assignedTo) ticket.assignedTo = "";
  });
}

function saveTickets() {
  localStorage.setItem(TICKET_KEY, JSON.stringify(tickets));
}

function saveActivities() {
  localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activities));
}

function saveUsers() {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function saveNotifications() {
  localStorage.setItem(NOTIFICATION_KEY, JSON.stringify(notifications));
}

/* ==========================================
   BASIC HELPERS
========================================== */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function formatDate(date) {
  if (!date) return "Not available";

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "Not available";

  return parsed.toLocaleString();
}

function createId() {
  return Date.now() + "-" + Math.random().toString(36).slice(2, 9);
}

function getTicketById(id) {
  return tickets.find(ticket => String(ticket.id) === String(id));
}

function getUserRoleLabel(role) {
  const labels = {
    admin: "Administrator",
    employee: "Employee",
    technician: "Technician"
  };

  return labels[role] || role;
}

function getRoleBadge(role) {
  return `<span class="role-badge role-${escapeHTML(role)}">${escapeHTML(getUserRoleLabel(role))}</span>`;
}

function getStatusBadge(status) {
  const className = String(status || "Open")
    .toLowerCase()
    .replace(/\s+/g, "-");

  return `<span class="status-badge status-${escapeHTML(className)}">${escapeHTML(status || "Open")}</span>`;
}

function getPriorityBadge(priority) {
  const className = String(priority || "Low").toLowerCase();

  return `<span class="priority-badge priority-${escapeHTML(className)}">${escapeHTML(priority || "Low")}</span>`;
}

function getCurrentDate() {
  return new Date().toISOString();
}

/* ==========================================
   DEFAULT USERS
========================================== */

function initializeUsers() {
  const defaults = [
    {
      username: "admin",
      password: "admin123",
      role: "admin"
    },
    {
      username: "employee",
      password: "employee123",
      role: "employee"
    },
    {
      username: "technician",
      password: "tech123",
      role: "technician"
    }
  ];

  defaults.forEach(defaultUser => {
    const exists = users.some(
      user => user.username.toLowerCase() === defaultUser.username
    );

    if (!exists) users.push(defaultUser);
  });

  saveUsers();
}

/* ==========================================
   ROLE AND ACCESS CONTROL
========================================== */

function isAdmin() {
  return currentUser?.role === "admin";
}

function isEmployee() {
  return currentUser?.role === "employee";
}

function isTechnician() {
  return currentUser?.role === "technician";
}

function canAccessTicket(ticket) {
  if (!ticket || !currentUser) return false;

  if (isAdmin()) return true;

  if (isEmployee()) {
    return ticket.createdBy === currentUser.username;
  }

  if (isTechnician()) {
    return ticket.assignedTo === currentUser.username;
  }

  return false;
}

function visibleTickets() {
  return tickets.filter(ticket => canAccessTicket(ticket));
}

function getTechnicians() {
  return users.filter(user => user.role === "technician");
}

function canEditTicket() {
  return isAdmin();
}

function canChangeTicketStatus(ticket) {
  if (isAdmin()) return true;

  return isTechnician() &&
    ticket.assignedTo === currentUser.username;
}

/* ==========================================
   ACTIVITY LOG
========================================== */

function logActivity(action, details) {
  if (!currentUser) return;

  activities.unshift({
    id: createId(),
    username: currentUser.username,
    role: currentUser.role,
    action,
    details,
    date: getCurrentDate()
  });

  if (activities.length > 2000) {
    activities = activities.slice(0, 2000);
  }

  saveActivities();
}

/* ==========================================
   LESSON 26 - NOTIFICATION SYSTEM
========================================== */

function addNotification(username, title, message, ticketId = null) {
  if (!username) return;

  const accountExists = users.some(
    user => user.username === username
  );

  if (!accountExists) return;

  const notification = {
    id: createId(),
    username,
    title,
    message,
    ticketId,
    date: getCurrentDate(),
    read: false
  };

  notifications.unshift(notification);

  if (notifications.length > 5000) {
    notifications = notifications.slice(0, 5000);
  }

  saveNotifications();

  if (currentUser && currentUser.username === username) {
    renderNotifications();
    updateDashboardNotificationCount();
  }
}

function getMyNotifications() {
  if (!currentUser) return [];

  return notifications
    .filter(item => item.username === currentUser.username)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

function getUnreadCount() {
  return getMyNotifications().filter(item => !item.read).length;
}

function renderNotifications() {
  const list = document.getElementById("notificationList");
  const count = document.getElementById("notificationCount");
  const summary = document.getElementById("notificationSummary");

  if (!list || !count || !summary) return;

  const mine = getMyNotifications();
  const unread = mine.filter(item => !item.read).length;

  count.textContent = unread > 99 ? "99+" : unread;
  count.classList.toggle("hidden", unread === 0);

  summary.textContent = unread === 1
    ? "1 unread notification"
    : `${unread} unread notifications`;

  if (mine.length === 0) {
    list.innerHTML = `<p class="empty-state">No notifications yet.</p>`;
    return;
  }

  list.innerHTML = mine.map(item => `
    <div
      class="notification-item ${item.read ? "read" : "unread"}"
      data-notification-id="${escapeHTML(item.id)}"
      role="button"
      tabindex="0"
    >
      <span class="read-dot"></span>
      <h4>${escapeHTML(item.title)}</h4>
      <p>${escapeHTML(item.message)}</p>
      <small>${escapeHTML(formatDate(item.date))}</small>
    </div>
  `).join("");
}

function markNotificationRead(id) {
  const item = notifications.find(notification =>
    String(notification.id) === String(id) &&
    notification.username === currentUser?.username
  );

  if (!item) return;

  item.read = true;
  saveNotifications();
  renderNotifications();
  updateDashboardNotificationCount();
}

function markAllNotificationsRead() {
  if (!currentUser) return;

  notifications.forEach(item => {
    if (item.username === currentUser.username) {
      item.read = true;
    }
  });

  saveNotifications();
  renderNotifications();
  updateDashboardNotificationCount();
}

function clearMyNotifications() {
  if (!currentUser) return;

  const confirmed = confirm(
    "Are you sure you want to clear your notification history?"
  );

  if (!confirmed) return;

  notifications = notifications.filter(
    item => item.username !== currentUser.username
  );

  saveNotifications();
  renderNotifications();
  updateDashboardNotificationCount();
}

function updateDashboardNotificationCount() {
  const element = document.getElementById("dashboardUnreadCount");

  if (element) {
    element.textContent = getUnreadCount();
  }
}

function openNotificationTicket(notification) {
  if (!notification.ticketId) return;

  const ticket = getTicketById(notification.ticketId);

  if (!ticket || !canAccessTicket(ticket)) {
    alert("This ticket is no longer available to your account.");
    return;
  }

  document.getElementById("notificationPanel").classList.add("hidden");
  viewTicket(ticket.id);
}

function handleNotificationClick(id) {
  const item = notifications.find(notification =>
    String(notification.id) === String(id) &&
    notification.username === currentUser?.username
  );

  if (!item) return;

  markNotificationRead(id);

  if (item.ticketId) {
    openNotificationTicket(item);
  }
}

/* ==========================================
   LOGIN AND LOGOUT
========================================== */

document.getElementById("togglePassword").addEventListener("click", () => {
  const password = document.getElementById("loginPassword");
  const button = document.getElementById("togglePassword");

  if (password.type === "password") {
    password.type = "text";
    button.textContent = "Hide";
  } else {
    password.type = "password";
    button.textContent = "Show";
  }
});

document.getElementById("loginForm").addEventListener("submit", event => {
  event.preventDefault();

  const username = document.getElementById("loginUsername").value.trim();
  const password = document.getElementById("loginPassword").value;
  const error = document.getElementById("loginError");

  const user = users.find(account =>
    account.username.toLowerCase() === username.toLowerCase() &&
    account.password === password
  );

  if (!user) {
    error.textContent = "Invalid username or password.";
    return;
  }

  currentUser = {
    username: user.username,
    role: user.role
  };

  sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));

  error.textContent = "";
  document.getElementById("loginForm").reset();

  showApplication();
});

function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  currentUser = null;

  document.getElementById("appScreen").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");
  document.getElementById("notificationPanel").classList.add("hidden");
}

document.getElementById("logoutBtn").addEventListener("click", logout);

function restoreSession() {
  const saved = sessionStorage.getItem(SESSION_KEY);

  if (!saved) return;

  try {
    const session = JSON.parse(saved);

    const user = users.find(account =>
      account.username === session.username &&
      account.role === session.role
    );

    if (user) {
      currentUser = {
        username: user.username,
        role: user.role
      };

      showApplication();
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  } catch (error) {
    sessionStorage.removeItem(SESSION_KEY);
  }
}

function showApplication() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("appScreen").classList.remove("hidden");

  document.getElementById("currentUsername").textContent = currentUser.username;
  document.getElementById("currentRole").textContent =
    getUserRoleLabel(currentUser.role);

  document.getElementById("userAvatar").textContent =
    currentUser.username.charAt(0).toUpperCase();

  document.getElementById("welcomeText").textContent =
    `Welcome back, ${currentUser.username}`;

  document.querySelectorAll(".admin-only").forEach(element => {
    element.classList.toggle("hidden", !isAdmin());
  });

  document.getElementById("createTicketPanel")
    .classList.toggle("hidden", isTechnician());

  renderAll();
  renderNotifications();
  updateDashboardNotificationCount();
}

/* ==========================================
   PAGE NAVIGATION
========================================== */

const pageNames = {
  dashboardPage: "Dashboard",
  ticketsPage: "Tickets",
  usersPage: "User Management",
  activityPage: "Activity Log"
};

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

function showPage(pageId) {
  if (pageId === "usersPage" && !isAdmin()) {
    alert("Only administrators can access User Management.");
    return;
  }

  document.querySelectorAll(".page-section").forEach(section => {
    section.classList.add("hidden");
  });

  document.getElementById(pageId).classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageId
    );
  });

  document.getElementById("pageHeading").textContent =
    pageNames[pageId] || "Dashboard";

  if (pageId === "ticketsPage") renderTickets();
  if (pageId === "usersPage") renderUsers();
  if (pageId === "activityPage") renderActivities();
}

/* ==========================================
   NOTIFICATION PANEL EVENTS
========================================== */

document.getElementById("notificationBtn").addEventListener("click", () => {
  document.getElementById("notificationPanel").classList.toggle("hidden");
});

document.getElementById("closeNotifications").addEventListener("click", () => {
  document.getElementById("notificationPanel").classList.add("hidden");
});

document.getElementById("markAllReadBtn").addEventListener(
  "click",
  markAllNotificationsRead
);

document.getElementById("clearNotificationsBtn").addEventListener(
  "click",
  clearMyNotifications
);

document.getElementById("notificationList").addEventListener("click", event => {
  const item = event.target.closest("[data-notification-id]");
  if (!item) return;

  handleNotificationClick(item.dataset.notificationId);
});

document.getElementById("notificationList").addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const item = event.target.closest("[data-notification-id]");
  if (!item) return;

  event.preventDefault();
  handleNotificationClick(item.dataset.notificationId);
});

/* ==========================================
   RENDER ALL
========================================== */

function renderAll() {
  renderDashboard();
  renderTickets();
  renderUsers();
  renderActivities();
  renderNotifications();
  updateDashboardNotificationCount();
}

/* ==========================================
   DASHBOARD
========================================== */

function renderDashboard() {
  const list = visibleTickets();

  const total = list.length;
  const open = list.filter(ticket => ticket.status === "Open").length;
  const progress = list.filter(ticket => ticket.status === "In Progress").length;
  const resolved = list.filter(ticket => ticket.status === "Resolved").length;
  const closed = list.filter(ticket => ticket.status === "Closed").length;

  document.getElementById("totalCount").textContent = total;
  document.getElementById("openCount").textContent = open;
  document.getElementById("progressCount").textContent = progress;
  document.getElementById("resolvedCount").textContent = resolved;
  document.getElementById("closedCount").textContent = closed;

  const priorities = ["Critical", "High", "Medium", "Low"];

  priorities.forEach(priority => {
    const amount = list.filter(ticket => ticket.priority === priority).length;
    const id = priority.toLowerCase();

    document.getElementById(`${id}Count`).textContent = amount;

    const percentage = total ? (amount / total) * 100 : 0;
    document.getElementById(`${id}Bar`).style.width = `${percentage}%`;
  });

  const completed = resolved + closed;
  const rate = total ? Math.round((completed / total) * 100) : 0;

  document.getElementById("completionRate").textContent = `${rate}%`;
  document.getElementById("completionBar").style.width = `${rate}%`;

  document.getElementById("completionText").textContent = total
    ? `${completed} out of ${total} tickets completed.`
    : "No tickets available.";

  renderRecentTickets();
  renderWorkload();
  updateDashboardNotificationCount();
}

function renderRecentTickets() {
  const recent = [...visibleTickets()]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  const container = document.getElementById("recentTickets");

  if (!recent.length) {
    container.innerHTML = `<p class="empty-state">No tickets available.</p>`;
    return;
  }

  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Ticket ID</th>
          <th>Title</th>
          <th>Status</th>
          <th>Priority</th>
        </tr>
      </thead>
      <tbody>
        ${recent.map(ticket => `
          <tr>
            <td>${escapeHTML(ticket.id)}</td>
            <td>${escapeHTML(ticket.title)}</td>
            <td>${getStatusBadge(ticket.status)}</td>
            <td>${getPriorityBadge(ticket.priority)}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function renderWorkload() {
  const container = document.getElementById("technicianWorkload");

  if (!isAdmin()) {
    container.innerHTML = `<p class="empty-state">Technician workload is available to administrators.</p>`;
    return;
  }

  const technicians = getTechnicians();

  if (!technicians.length) {
    container.innerHTML = `<p class="empty-state">No technicians registered.</p>`;
    return;
  }

  container.innerHTML = technicians.map(technician => {
    const count = tickets.filter(ticket =>
      ticket.assignedTo === technician.username &&
      ticket.status !== "Resolved" &&
      ticket.status !== "Closed"
    ).length;

    return `
      <div class="workload-item">
        <span>🧑‍💻 ${escapeHTML(technician.username)}</span>
        <strong>${count} active tickets</strong>
      </div>
    `;
  }).join("");
}

/* ==========================================
   CREATE TICKET
========================================== */

document.getElementById("ticketForm").addEventListener("submit", event => {
  event.preventDefault();

  if (isTechnician()) {
    alert("Technicians cannot create tickets.");
    return;
  }

  const employeeName = document.getElementById("employeeName").value.trim();
  const title = document.getElementById("issueTitle").value.trim();
  const category = document.getElementById("category").value;
  const priority = document.getElementById("priority").value;
  const description = document.getElementById("description").value.trim();

  if (!employeeName || !title || !category || !priority || !description) {
    alert("Please complete all ticket fields.");
    return;
  }

  const ticket = {
    id: "TKT-" + Date.now().toString().slice(-8),
    employeeName,
    title,
    category,
    priority,
    description,
    status: "Open",
    createdBy: currentUser.username,
    assignedTo: "",
    createdAt: getCurrentDate(),
    updatedAt: getCurrentDate(),
    comments: []
  };

  tickets.unshift(ticket);
  saveTickets();

  logActivity(
    "Ticket Created",
    `Created ticket ${ticket.id}: ${ticket.title}`
  );

  addNotification(
    ticket.createdBy,
    "Ticket Created",
    `Your ticket ${ticket.id} has been created successfully.`,
    ticket.id
  );

  document.getElementById("ticketForm").reset();

  renderAll();
  alert(`Ticket ${ticket.id} created successfully.`);
});

/* ==========================================
   RENDER TICKETS
========================================== */

function renderTickets() {
  const container = document.getElementById("ticketList");
  const search = document.getElementById("searchInput").value.toLowerCase();
  const statusFilter = document.getElementById("filterStatus").value;

  let list = visibleTickets();

  list = list.filter(ticket => {
    const text = [
      ticket.id,
      ticket.employeeName,
      ticket.title,
      ticket.category,
      ticket.priority,
      ticket.status,
      ticket.assignedTo
    ].join(" ").toLowerCase();

    const matchesSearch = text.includes(search);
    const matchesStatus = !statusFilter || ticket.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  document.getElementById("ticketSummary").textContent =
    `Showing ${list.length} ticket(s).`;

  if (!list.length) {
    container.innerHTML = `<p class="empty-state">No matching tickets found.</p>`;
    return;
  }

  const technicianOptions = getTechnicians().map(technician => `
    <option value="${escapeHTML(technician.username)}">
      ${escapeHTML(technician.username)}
    </option>
  `).join("");

  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Employee</th>
          <th>Issue</th>
          <th>Priority</th>
          <th>Status</th>
          <th>Assigned To</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${list.map(ticket => `
          <tr>
            <td>${escapeHTML(ticket.id)}</td>
            <td>${escapeHTML(ticket.employeeName)}</td>
            <td>${escapeHTML(ticket.title)}</td>
            <td>${getPriorityBadge(ticket.priority)}</td>
            <td>
              ${isAdmin() || (
                isTechnician() &&
                ticket.assignedTo === currentUser.username
              ) ? `
                <select class="status-select" data-ticket-id="${escapeHTML(ticket.id)}">
                  ${["Open", "In Progress", "Resolved", "Closed"].map(status => `
                    <option value="${status}" ${ticket.status === status ? "selected" : ""}>
                      ${status}
                    </option>
                  `).join("")}
                </select>
              ` : getStatusBadge(ticket.status)}
            </td>
            <td>${escapeHTML(ticket.assignedTo || "Unassigned")}</td>
            <td>
              <button class="action-btn" data-action="view" data-id="${escapeHTML(ticket.id)}">View</button>

              ${isAdmin() ? `
                <button class="action-btn" data-action="assign" data-id="${escapeHTML(ticket.id)}">Assign</button>
                <button class="action-btn" data-action="edit" data-id="${escapeHTML(ticket.id)}">Edit</button>
                <button class="action-btn delete" data-action="delete" data-id="${escapeHTML(ticket.id)}">Delete</button>
              ` : ""}
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

/* ==========================================
   TICKET SEARCH AND FILTER
========================================== */

document.getElementById("searchInput").addEventListener("input", renderTickets);
document.getElementById("filterStatus").addEventListener("change", renderTickets);

/* ==========================================
   TICKET ACTIONS
========================================== */

document.getElementById("ticketList").addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  const action = button.dataset.action;
  const ticket = getTicketById(id);

  if (!ticket || !canAccessTicket(ticket)) return;

  if (action === "view") viewTicket(id);
  if (action === "assign" && isAdmin()) assignTicket(ticket);
  if (action === "edit" && isAdmin()) editTicket(ticket);
  if (action === "delete" && isAdmin()) deleteTicket(ticket);
});

document.getElementById("ticketList").addEventListener("change", event => {
  if (!event.target.matches(".status-select")) return;

  const ticket = getTicketById(event.target.dataset.ticketId);
  if (!ticket || !canChangeTicketStatus(ticket)) return;

  updateTicketStatus(ticket, event.target.value);
});

function updateTicketStatus(ticket, newStatus) {
  const allowed = ["Open", "In Progress", "Resolved", "Closed"];

  if (!allowed.includes(newStatus)) return;

  const oldStatus = ticket.status;
  if (oldStatus === newStatus) return;

  ticket.status = newStatus;
  ticket.updatedAt = getCurrentDate();

  saveTickets();

  logActivity(
    "Status Changed",
    `${ticket.id}: ${oldStatus} → ${newStatus}`
  );

  if (ticket.createdBy !== currentUser.username) {
    addNotification(
      ticket.createdBy,
      "Ticket Status Updated",
      `Your ticket ${ticket.id} is now ${newStatus}.`,
      ticket.id
    );
  }

  renderAll();
}

/* ==========================================
   ASSIGN TECHNICIAN
========================================== */

function assignTicket(ticket) {
  const technicians = getTechnicians();

  if (!technicians.length) {
    alert("Create a technician account first.");
    return;
  }

  const options = technicians
    .map(technician => technician.username)
    .join("\n");

  const selected = prompt(
    `Enter technician username:\n\n${options}\n\nLeave blank to unassign.`
  );

  if (selected === null) return;

  const username = selected.trim();

  if (username && !technicians.some(user => user.username === username)) {
    alert("Technician account not found.");
    return;
  }

  const previousTechnician = ticket.assignedTo;

  if (previousTechnician === username) return;

  ticket.assignedTo = username;
  ticket.updatedAt = getCurrentDate();

  saveTickets();

  logActivity(
    "Technician Assigned",
    `${ticket.id} assigned to ${username || "Nobody"}`
  );

  if (previousTechnician && previousTechnician !== username) {
    addNotification(
      previousTechnician,
      "Ticket Reassigned",
      `Ticket ${ticket.id} has been reassigned to another technician.`,
      ticket.id
    );
  }

  if (username) {
    addNotification(
      username,
      "New Ticket Assigned",
      `Ticket ${ticket.id} has been assigned to you: ${ticket.title}`,
      ticket.id
    );
  }

  renderAll();
  alert(username ? `Ticket assigned to ${username}.` : "Ticket unassigned.");
}

/* ==========================================
   EDIT TICKET
========================================== */

function editTicket(ticket) {
  if (!isAdmin()) return;

  const newTitle = prompt("Enter new issue title:", ticket.title);
  if (newTitle === null) return;

  const cleanTitle = newTitle.trim();

  if (!cleanTitle) {
    alert("Title cannot be empty.");
    return;
  }

  const newDescription = prompt(
    "Enter new description:",
    ticket.description
  );

  if (newDescription === null) return;

  const cleanDescription = newDescription.trim();

  if (!cleanDescription) {
    alert("Description cannot be empty.");
    return;
  }

  const oldTitle = ticket.title;

  ticket.title = cleanTitle;
  ticket.description = cleanDescription;
  ticket.updatedAt = getCurrentDate();

  saveTickets();

  logActivity(
    "Ticket Updated",
    `${ticket.id}: ${oldTitle} updated`
  );

  if (ticket.createdBy !== currentUser.username) {
    addNotification(
      ticket.createdBy,
      "Ticket Updated",
      `Your ticket ${ticket.id} has been updated.`,
      ticket.id
    );
  }

  renderAll();
}

/* ==========================================
   DELETE TICKET
========================================== */

function deleteTicket(ticket) {
  if (!isAdmin()) return;

  const confirmed = confirm(
    `Delete ticket ${ticket.id}? This action cannot be undone.`
  );

  if (!confirmed) return;

  if (ticket.createdBy !== currentUser.username) {
    addNotification(
      ticket.createdBy,
      "Ticket Deleted",
      `Your ticket ${ticket.id} has been deleted by an administrator.`
    );
  }

  tickets = tickets.filter(item => item.id !== ticket.id);
  saveTickets();

  logActivity(
    "Ticket Deleted",
    `Deleted ticket ${ticket.id}`
  );

  renderAll();
}

/* ==========================================
   TICKET DETAILS MODAL
========================================== */

function viewTicket(id) {
  const ticket = getTicketById(id);

  if (!ticket || !canAccessTicket(ticket)) {
    alert("You do not have permission to view this ticket.");
    return;
  }

  selectedTicketId = ticket.id;

  document.getElementById("modalTitle").textContent =
    `Ticket ${ticket.id}`;

  document.getElementById("ticketDetails").innerHTML = `
    <div class="ticket-detail-grid">
      <div class="detail-box">
        <small>Employee</small>
        <strong>${escapeHTML(ticket.employeeName)}</strong>
      </div>
      <div class="detail-box">
        <small>Issue Title</small>
        <strong>${escapeHTML(ticket.title)}</strong>
      </div>
      <div class="detail-box">
        <small>Category</small>
        <strong>${escapeHTML(ticket.category)}</strong>
      </div>
      <div class="detail-box">
        <small>Priority</small>
        ${getPriorityBadge(ticket.priority)}
      </div>
      <div class="detail-box">
        <small>Status</small>
        ${getStatusBadge(ticket.status)}
      </div>
      <div class="detail-box">
        <small>Assigned Technician</small>
        <strong>${escapeHTML(ticket.assignedTo || "Unassigned")}</strong>
      </div>
      <div class="detail-box">
        <small>Created By</small>
        <strong>${escapeHTML(ticket.createdBy)}</strong>
      </div>
      <div class="detail-box">
        <small>Created Date</small>
        <strong>${escapeHTML(formatDate(ticket.createdAt))}</strong>
      </div>
    </div>

    <div class="detail-box">
      <small>Description</small>
      <p>${escapeHTML(ticket.description)}</p>
    </div>
  `;

  renderComments(ticket);

  document.getElementById("ticketModal").classList.remove("hidden");
}

document.getElementById("closeModal").addEventListener("click", closeTicketModal);

document.getElementById("ticketModal").addEventListener("click", event => {
  if (event.target.id === "ticketModal") {
    closeTicketModal();
  }
});

function closeTicketModal() {
  document.getElementById("ticketModal").classList.add("hidden");
  selectedTicketId = null;
  document.getElementById("commentForm").reset();
}

/* ==========================================
   COMMENTS AND COMMUNICATION
========================================== */

function renderComments(ticket) {
  const container = document.getElementById("commentsList");

  if (!ticket.comments || ticket.comments.length === 0) {
    container.innerHTML = `<p class="empty-state">No comments yet.</p>`;
    return;
  }

  container.innerHTML = ticket.comments.map(comment => `
    <div class="comment-card">
      <div class="comment-meta">
        <strong>
          ${escapeHTML(comment.username)}
          ${getRoleBadge(comment.role)}
        </strong>
        <span>${escapeHTML(formatDate(comment.date))}</span>
      </div>
      <p>${escapeHTML(comment.text)}</p>
    </div>
  `).join("");
}

document.getElementById("commentForm").addEventListener("submit", event => {
  event.preventDefault();

  const ticket = getTicketById(selectedTicketId);

  if (!ticket || !canAccessTicket(ticket)) {
    alert("You cannot comment on this ticket.");
    return;
  }

  const input = document.getElementById("commentInput");
  const text = input.value.trim();

  if (!text) {
    alert("Please enter a comment.");
    return;
  }

  if (text.length > 1000) {
    alert("Comment cannot exceed 1000 characters.");
    return;
  }

  if (!Array.isArray(ticket.comments)) {
    ticket.comments = [];
  }

  const comment = {
    id: createId(),
    username: currentUser.username,
    role: currentUser.role,
    text,
    date: getCurrentDate()
  };

  ticket.comments.push(comment);
  ticket.updatedAt = getCurrentDate();

  saveTickets();

  logActivity(
    "Comment Added",
    `New comment added to ticket ${ticket.id}`
  );

  const recipients = new Set([
    ticket.createdBy,
    ticket.assignedTo
  ]);

  recipients.delete(currentUser.username);
  recipients.delete("");

  recipients.forEach(username => {
    addNotification(
      username,
      "New Ticket Comment",
      `${currentUser.username} added a comment to ticket ${ticket.id}.`,
      ticket.id
    );
  });

  input.value = "";
  renderComments(ticket);
  renderAll();
});

/* ==========================================
   USER MANAGEMENT
========================================== */

document.getElementById("userForm").addEventListener("submit", event => {
  event.preventDefault();

  if (!isAdmin()) return;

  const username = document.getElementById("newUsername").value.trim();
  const password = document.getElementById("newPassword").value;
  const role = document.getElementById("newRole").value;

  if (username.length < 3) {
    alert("Username must contain at least 3 characters.");
    return;
  }

  if (password.length < 4) {
    alert("Password must contain at least 4 characters.");
    return;
  }

  if (!["employee", "technician"].includes(role)) {
    alert("Invalid role.");
    return;
  }

  const exists = users.some(user =>
    user.username.toLowerCase() === username.toLowerCase()
  );

  if (exists) {
    alert("Username already exists.");
    return;
  }

  users.push({ username, password, role });
  saveUsers();

  logActivity(
    "User Created",
    `Created ${role} account: ${username}`
  );

  document.getElementById("userForm").reset();

  renderUsers();
  renderWorkload();

  alert("User created successfully.");
});

function renderUsers() {
  const container = document.getElementById("usersList");

  if (!isAdmin()) {
    container.innerHTML = "";
    return;
  }

  if (!users.length) {
    container.innerHTML = `<p class="empty-state">No users found.</p>`;
    return;
  }

  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Username</th>
          <th>Role</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        ${users.map(user => `
          <tr>
            <td>${escapeHTML(user.username)}</td>
            <td>${getRoleBadge(user.role)}</td>
            <td>
              ${user.username !== currentUser.username &&
                user.role !== "admin" ? `
                <button
                  class="action-btn delete"
                  data-delete-user="${escapeHTML(user.username)}"
                >Delete</button>
              ` : "—"}
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

document.getElementById("usersList").addEventListener("click", event => {
  const button = event.target.closest("[data-delete-user]");
  if (!button || !isAdmin()) return;

  const username = button.dataset.deleteUser;

  if (username === currentUser.username) {
    alert("You cannot delete your own account.");
    return;
  }

  const confirmed = confirm(`Delete user ${username}?`);
  if (!confirmed) return;

  users = users.filter(user => user.username !== username);

  // Remove deleted user's notifications.
  notifications = notifications.filter(
    item => item.username !== username
  );

  // Unassign tickets assigned to the deleted technician.
  tickets.forEach(ticket => {
    if (ticket.assignedTo === username) {
      ticket.assignedTo = "";
    }
  });

  saveUsers();
  saveNotifications();
  saveTickets();

  logActivity("User Deleted", `Deleted account: ${username}`);

  renderAll();
});

/* ==========================================
   ACTIVITY LOG
========================================== */

function renderActivities() {
  const container = document.getElementById("activityList");

  const search = document.getElementById("activitySearch")
    .value.toLowerCase();

  let list = activities;

  if (!isAdmin()) {
    list = activities.filter(activity =>
      activity.username === currentUser.username
    );
  }

  list = list.filter(activity => {
    const content = [
      activity.username,
      activity.action,
      activity.details,
      activity.role
    ].join(" ").toLowerCase();

    return content.includes(search);
  });

  if (!list.length) {
    container.innerHTML = `<p class="empty-state">No activity records found.</p>`;
    return;
  }

  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>User</th>
          <th>Role</th>
          <th>Action</th>
          <th>Details</th>
          <th>Date</th>
        </tr>
      </thead>
      <tbody>
        ${list.map(activity => `
          <tr>
            <td>${escapeHTML(activity.username)}</td>
            <td>${getRoleBadge(activity.role)}</td>
            <td>${escapeHTML(activity.action)}</td>
            <td>${escapeHTML(activity.details)}</td>
            <td>${escapeHTML(formatDate(activity.date))}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

document.getElementById("activitySearch").addEventListener(
  "input",
  renderActivities
);

/* ==========================================
   CSV EXPORT
========================================== */

document.getElementById("exportCsvBtn").addEventListener("click", () => {
  const list = visibleTickets();

  if (!list.length) {
    alert("There are no tickets to export.");
    return;
  }

  const headers = [
    "Ticket ID",
    "Employee",
    "Title",
    "Category",
    "Priority",
    "Status",
    "Assigned To",
    "Created By",
    "Created Date"
  ];

  const rows = list.map(ticket => [
    ticket.id,
    ticket.employeeName,
    ticket.title,
    ticket.category,
    ticket.priority,
    ticket.status,
    ticket.assignedTo,
    ticket.createdBy,
    ticket.createdAt
  ]);

  const csv = [headers, ...rows]
    .map(row => row.map(value =>
      `"${String(value ?? "").replace(/"/g, '""')}"`
    ).join(","))
    .join("\n");

  downloadFile(
    "\uFEFF" + csv,
    "it-help-desk-tickets.csv",
    "text/csv;charset=utf-8;"
  );
});

/* ==========================================
   JSON BACKUP
========================================== */

document.getElementById("backupJsonBtn").addEventListener("click", () => {
  const backup = {
    application: "IT Help Desk Management System",
    version: 26,
    backupDate: getCurrentDate(),
    tickets,
    activities,
    users,
    notifications
  };

  downloadFile(
    JSON.stringify(backup, null, 2),
    "it-help-desk-backup.json",
    "application/json"
  );

  document.getElementById("backupStatus").textContent =
    "Backup created successfully.";
});

/* ==========================================
   JSON RESTORE
========================================== */

document.getElementById("restoreJsonBtn").addEventListener("click", () => {
  document.getElementById("restoreJsonInput").click();
});

document.getElementById("restoreJsonInput").addEventListener("change", event => {
  const file = event.target.files[0];

  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const backup = JSON.parse(reader.result);

      if (!backup || !Array.isArray(backup.tickets)) {
        throw new Error("Invalid backup file.");
      }

      const confirmed = confirm(
        "Restore this backup? Current tickets, users, activities and notifications will be replaced."
      );

      if (!confirmed) {
        event.target.value = "";
        return;
      }

      tickets = backup.tickets.map(ticket => ({
        ...ticket,
        comments: Array.isArray(ticket.comments) ? ticket.comments : [],
        assignedTo: ticket.assignedTo || "",
        status: ticket.status || "Open"
      }));

      activities = Array.isArray(backup.activities)
        ? backup.activities
        : [];

      users = Array.isArray(backup.users)
        ? backup.users
        : [];

      notifications = Array.isArray(backup.notifications)
        ? backup.notifications
        : [];

      // Ensure default demo accounts remain available.
      initializeUsers();

      saveTickets();
      saveActivities();
      saveUsers();
      saveNotifications();

      // Refresh current session if the account still exists.
      const activeAccount = users.find(user =>
        user.username === currentUser.username &&
        user.role === currentUser.role
      );

      if (!activeAccount) {
        logout();
        alert("Backup restored. Please log in again.");
        return;
      }

      document.getElementById("backupStatus").textContent =
        "Backup restored successfully.";

      renderAll();
      alert("Backup restored successfully.");

    } catch (error) {
      alert("Could not restore backup: " + error.message);
    }

    event.target.value = "";
  };

  reader.onerror = () => {
    alert("Could not read the selected file.");
    event.target.value = "";
  };

  reader.readAsText(file);
});

/* ==========================================
   DOWNLOAD HELPER
========================================== */

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

/* ==========================================
   INITIALIZE APPLICATION
========================================== */

function initializeApplication() {
  loadData();
  initializeUsers();
  restoreSession();
}

initializeApplication();

