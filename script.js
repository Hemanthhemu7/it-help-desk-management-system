/* ==========================================
   IT HELP DESK MANAGEMENT SYSTEM
   LESSON 22–27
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
    console.error("Storage loading error:", error);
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
   HELPERS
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

function createId() {
  return Date.now() + "-" + Math.random().toString(36).slice(2, 9);
}

function getCurrentDate() {
  return new Date().toISOString();
}

function formatDate(date) {
  if (!date) return "Not available";

  const parsed = new Date(date);

  return Number.isNaN(parsed.getTime())
    ? "Not available"
    : parsed.toLocaleString();
}

function getTicketById(id) {
  return tickets.find(ticket => String(ticket.id) === String(id));
}

function getUserRoleLabel(role) {
  const roles = {
    admin: "Administrator",
    employee: "Employee",
    technician: "Technician"
  };

  return roles[role] || role;
}

function getRoleBadge(role) {
  return `<span class="role-badge role-${escapeHTML(role)}">${escapeHTML(getUserRoleLabel(role))}</span>`;
}

function getStatusBadge(status) {
  const value = status || "Open";
  const className = value.toLowerCase().replace(/\s+/g, "-");

  return `<span class="status-badge status-${escapeHTML(className)}">${escapeHTML(value)}</span>`;
}

function getPriorityBadge(priority) {
  const value = priority || "Low";

  return `<span class="priority-badge priority-${escapeHTML(value.toLowerCase())}">${escapeHTML(value)}</span>`;
}

/* ==========================================
   DEFAULT USERS
========================================== */

function initializeUsers() {
  const defaults = [
    { username: "admin", password: "admin123", role: "admin" },
    { username: "employee", password: "employee123", role: "employee" },
    { username: "technician", password: "tech123", role: "technician" }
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
   ROLE ACCESS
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

function getTechnicians() {
  return users.filter(user => user.role === "technician");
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
  return tickets.filter(canAccessTicket);
}

function canChangeTicketStatus(ticket) {
  return isAdmin() ||
    (isTechnician() && ticket.assignedTo === currentUser.username);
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

  activities = activities.slice(0, 2000);
  saveActivities();
}

/* ==========================================
   NOTIFICATIONS
========================================== */

function addNotification(username, title, message, ticketId = null) {
  if (!username) return;

  if (!users.some(user => user.username === username)) return;

  notifications.unshift({
    id: createId(),
    username,
    title,
    message,
    ticketId,
    date: getCurrentDate(),
    read: false
  });

  notifications = notifications.slice(0, 5000);

  saveNotifications();

  renderNotifications();
  updateDashboardNotificationCount();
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

  summary.textContent = `${unread} unread notifications`;

  if (!mine.length) {
    list.innerHTML = `<p class="empty-state">No notifications yet.</p>`;
    return;
  }

  list.innerHTML = mine.map(item => `
    <div class="notification-item ${item.read ? "read" : "unread"}"
         data-notification-id="${escapeHTML(item.id)}"
         role="button" tabindex="0">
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

  if (!confirm("Clear all your notifications?")) return;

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

function handleNotificationClick(id) {
  const item = notifications.find(notification =>
    String(notification.id) === String(id) &&
    notification.username === currentUser?.username
  );

  if (!item) return;

  markNotificationRead(id);

  if (!item.ticketId) return;

  const ticket = getTicketById(item.ticketId);

  if (!ticket || !canAccessTicket(ticket)) {
    alert("This ticket is not available to your account.");
    return;
  }

  document.getElementById("notificationPanel").classList.add("hidden");
  viewTicket(ticket.id);
}

/* ==========================================
   LOGIN
========================================== */

const loginForm = document.getElementById("loginForm");

document.getElementById("togglePassword").addEventListener("click", () => {
  const password = document.getElementById("loginPassword");
  const button = document.getElementById("togglePassword");

  password.type = password.type === "password" ? "text" : "password";
  button.textContent = password.type === "password" ? "Show" : "Hide";
});

loginForm.addEventListener("submit", event => {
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
  loginForm.reset();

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
  } catch {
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
}

/* ==========================================
   PAGE NAVIGATION
========================================== */

const pageNames = {
  dashboardPage: "Dashboard",
  ticketsPage: "Tickets",
  usersPage: "User Management",
  activityPage: "Activity Log",
  reportsPage: "Reports & Analytics"
};

document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

function showPage(pageId) {
  if (
    (pageId === "usersPage" || pageId === "reportsPage") &&
    !isAdmin()
  ) {
    alert("Only administrators can access this page.");
    return;
  }

  const page = document.getElementById(pageId);

  if (!page) return;

  document.querySelectorAll(".page-section").forEach(section => {
    section.classList.add("hidden");
  });

  page.classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.page === pageId);
  });

  document.getElementById("pageHeading").textContent =
    pageNames[pageId] || "Dashboard";

  if (pageId === "dashboardPage") renderDashboard();
  if (pageId === "ticketsPage") renderTickets();
  if (pageId === "usersPage") renderUsers();
  if (pageId === "activityPage") renderActivities();
  if (pageId === "reportsPage") generateReports();
}

/* ==========================================
   NOTIFICATION EVENTS
========================================== */

document.getElementById("notificationBtn").addEventListener("click", () => {
  document.getElementById("notificationPanel").classList.toggle("hidden");
});

document.getElementById("closeNotifications").addEventListener("click", () => {
  document.getElementById("notificationPanel").classList.add("hidden");
});

document.getElementById("markAllReadBtn")
  .addEventListener("click", markAllNotificationsRead);

document.getElementById("clearNotificationsBtn")
  .addEventListener("click", clearMyNotifications);

document.getElementById("notificationList").addEventListener("click", event => {
  const item = event.target.closest("[data-notification-id]");
  if (item) handleNotificationClick(item.dataset.notificationId);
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

  ["Critical", "High", "Medium", "Low"].forEach(priority => {
    const amount = list.filter(ticket => ticket.priority === priority).length;
    const id = priority.toLowerCase();

    document.getElementById(`${id}Count`).textContent = amount;

    document.getElementById(`${id}Bar`).style.width =
      `${total ? amount / total * 100 : 0}%`;
  });

  const completed = resolved + closed;
  const rate = total ? Math.round(completed / total * 100) : 0;

  document.getElementById("completionRate").textContent = `${rate}%`;
  document.getElementById("completionBar").style.width = `${rate}%`;

  document.getElementById("completionText").textContent = total
    ? `${completed} out of ${total} tickets completed.`
    : "No tickets available.";

  renderRecentTickets();
  renderWorkload();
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
      !["Resolved", "Closed"].includes(ticket.status)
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

  logActivity("Ticket Created", `Created ticket ${ticket.id}: ${ticket.title}`);

  addNotification(
    ticket.createdBy,
    "Ticket Created",
    `Your ticket ${ticket.id} has been created successfully.`,
    ticket.id
  );

  event.target.reset();
  renderAll();

  alert("Ticket created successfully!");
});

/* ==========================================
   TICKETS
========================================== */

function renderTickets() {
  const container = document.getElementById("ticketList");
  if (!container) return;

  const search = document.getElementById("ticketSearch")?.value.toLowerCase() || "";
  const statusFilter = document.getElementById("statusFilter")?.value || "All";

  const list = visibleTickets().filter(ticket => {
    const matchesSearch =
      String(ticket.id).toLowerCase().includes(search) ||
      String(ticket.title).toLowerCase().includes(search) ||
      String(ticket.employeeName).toLowerCase().includes(search);

    const matchesStatus =
      statusFilter === "All" || ticket.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  if (!list.length) {
    container.innerHTML = `<p class="empty-state">No tickets found.</p>`;
    return;
  }

  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Employee</th>
          <th>Title</th>
          <th>Priority</th>
          <th>Status</th>
          <th>Technician</th>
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
            <td>${getStatusBadge(ticket.status)}</td>
            <td>${escapeHTML(ticket.assignedTo || "Unassigned")}</td>
            <td>
              <button class="btn btn-secondary" onclick="viewTicket('${escapeHTML(ticket.id)}')">View</button>
              ${isAdmin() ? `
                <button class="btn btn-primary" onclick="editTicket('${escapeHTML(ticket.id)}')">Edit</button>
                <button class="btn btn-danger" onclick="deleteTicket('${escapeHTML(ticket.id)}')">Delete</button>
                <button class="btn btn-secondary" onclick="assignTechnician('${escapeHTML(ticket.id)}')">Assign</button>
              ` : ""}
              ${canChangeTicketStatus(ticket) ? `
                <button class="btn btn-secondary" onclick="changeTicketStatus('${escapeHTML(ticket.id)}')">Status</button>
              ` : ""}
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

document.getElementById("ticketSearch")?.addEventListener("input", renderTickets);
document.getElementById("statusFilter")?.addEventListener("change", renderTickets);

/* ==========================================
   VIEW TICKET AND COMMENTS
========================================== */

function viewTicket(id) {
  const ticket = getTicketById(id);

  if (!ticket || !canAccessTicket(ticket)) {
    alert("Ticket not available.");
    return;
  }

  document.getElementById("ticketModal").classList.remove("hidden");
  document.getElementById("modalTitle").textContent = ticket.title;

  renderTicketDetails(ticket);
}

function renderTicketDetails(ticket) {
  const container = document.getElementById("ticketDetails");

  container.innerHTML = `
    <p><strong>Ticket ID:</strong> ${escapeHTML(ticket.id)}</p>
    <p><strong>Employee:</strong> ${escapeHTML(ticket.employeeName)}</p>
    <p><strong>Category:</strong> ${escapeHTML(ticket.category)}</p>
    <p><strong>Priority:</strong> ${getPriorityBadge(ticket.priority)}</p>
    <p><strong>Status:</strong> ${getStatusBadge(ticket.status)}</p>
    <p><strong>Assigned Technician:</strong> ${escapeHTML(ticket.assignedTo || "Unassigned")}</p>
    <p><strong>Description:</strong> ${escapeHTML(ticket.description)}</p>
    <p><strong>Created:</strong> ${escapeHTML(formatDate(ticket.createdAt))}</p>

    <hr>

    <h3>Conversation History</h3>
    <div id="commentsList">
      ${ticket.comments.length
        ? ticket.comments.map(comment => `
          <div class="comment-item">
            <strong>${escapeHTML(comment.username)}</strong>
            ${getRoleBadge(comment.role)}
            <p>${escapeHTML(comment.text)}</p>
            <small>${escapeHTML(formatDate(comment.date))}</small>
          </div>
        `).join("")
        : `<p class="empty-state">No comments yet.</p>`
      }
    </div>

    <form id="commentForm">
      <label for="commentInput">Add Comment</label>
      <textarea id="commentInput" required placeholder="Write your message..."></textarea>
      <button class="btn btn-primary" type="submit">Send Comment</button>
    </form>
  `;

  document.getElementById("commentForm").addEventListener("submit", event => {
    event.preventDefault();

    const text = document.getElementById("commentInput").value.trim();

    if (!text) return;

    addComment(ticket.id, text);
  });
}

function addComment(ticketId, text) {
  const ticket = getTicketById(ticketId);

  if (!ticket || !canAccessTicket(ticket)) return;

  ticket.comments.push({
    id: createId(),
    username: currentUser.username,
    role: currentUser.role,
    text,
    date: getCurrentDate()
  });

  saveTickets();

  logActivity("Comment Added", `Comment added to ${ticket.id}`);

  const participants = new Set([
    ticket.createdBy,
    ticket.assignedTo
  ].filter(Boolean));

  participants.forEach(username => {
    if (username !== currentUser.username) {
      addNotification(
        username,
        "New Ticket Comment",
        `${currentUser.username} commented on ticket ${ticket.id}.`,
        ticket.id
      );
    }
  });

  renderTicketDetails(ticket);
  renderAll();
}

/* ==========================================
   EDIT TICKET
========================================== */

function editTicket(id) {
  if (!isAdmin()) return;

  const ticket = getTicketById(id);
  if (!ticket) return;

  const title = prompt("Enter ticket title:", ticket.title);
  if (title === null || !title.trim()) return;

  const description = prompt("Enter description:", ticket.description);
  if (description === null || !description.trim()) return;

  ticket.title = title.trim();
  ticket.description = description.trim();
  ticket.updatedAt = getCurrentDate();

  saveTickets();

  logActivity("Ticket Updated", `Updated ticket ${ticket.id}`);

  renderAll();
}

/* ==========================================
   DELETE TICKET
========================================== */

function deleteTicket(id) {
  if (!isAdmin()) return;

  const ticket = getTicketById(id);
  if (!ticket) return;

  if (!confirm(`Delete ticket ${ticket.id}?`)) return;

  tickets = tickets.filter(item => String(item.id) !== String(id));

  saveTickets();

  logActivity("Ticket Deleted", `Deleted ticket ${ticket.id}`);

  renderAll();
}

/* ==========================================
   ASSIGN TECHNICIAN
========================================== */

function assignTechnician(id) {
  if (!isAdmin()) return;

  const ticket = getTicketById(id);
  if (!ticket) return;

  const technicians = getTechnicians();

  if (!technicians.length) {
    alert("No technicians available.");
    return;
  }

  const names = technicians.map(user => user.username);

  const selected = prompt(
    "Enter technician username:\n" + names.join("\n"),
    ticket.assignedTo || ""
  );

  if (selected === null) return;

  const technician = technicians.find(
    user => user.username.toLowerCase() === selected.trim().toLowerCase()
  );

  if (!technician) {
    alert("Technician not found.");
    return;
  }

  const previous = ticket.assignedTo;

  ticket.assignedTo = technician.username;
  ticket.updatedAt = getCurrentDate();

  saveTickets();

  logActivity(
    "Technician Assigned",
    `Assigned ${ticket.id} to ${technician.username}`
  );

  if (previous && previous !== technician.username) {
    addNotification(
      previous,
      "Ticket Reassigned",
      `Ticket ${ticket.id} has been reassigned.`,
      ticket.id
    );
  }

  addNotification(
    technician.username,
    "New Ticket Assigned",
    `Ticket ${ticket.id} has been assigned to you.`,
    ticket.id
  );

  renderAll();
}

/* ==========================================
   CHANGE STATUS
========================================== */

function changeTicketStatus(id) {
  const ticket = getTicketById(id);

  if (!ticket || !canChangeTicketStatus(ticket)) return;

  const statuses = ["Open", "In Progress", "Resolved", "Closed"];

  const selected = prompt(
    "Choose status:\n1. Open\n2. In Progress\n3. Resolved\n4. Closed",
    ticket.status
  );

  if (selected === null) return;

  let status = selected.trim();

  if (/^[1-4]$/.test(status)) {
    status = statuses[Number(status) - 1];
  }

  if (!statuses.includes(status)) {
    alert("Invalid status.");
    return;
  }

  const oldStatus = ticket.status;

  ticket.status = status;
  ticket.updatedAt = getCurrentDate();

  saveTickets();

  logActivity(
    "Status Changed",
    `${ticket.id}: ${oldStatus} → ${status}`
  );

  if (ticket.createdBy !== currentUser.username) {
    addNotification(
      ticket.createdBy,
      "Ticket Status Updated",
      `${ticket.id} status changed to ${status}.`,
      ticket.id
    );
  }

  renderAll();
}

/* ==========================================
   USER MANAGEMENT
========================================== */

function renderUsers() {
  const container = document.getElementById("userList");

  if (!container || !isAdmin()) return;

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
              ${user.username !== "admin" ? `
                <button class="btn btn-danger"
                  onclick="deleteUser('${escapeHTML(user.username)}')">
                  Delete
                </button>
              ` : "Protected"}
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

document.getElementById("userForm")?.addEventListener("submit", event => {
  event.preventDefault();

  if (!isAdmin()) return;

  const username = document.getElementById("newUsername").value.trim();
  const password = document.getElementById("newPassword").value;
  const role = document.getElementById("newRole").value;

  if (!username || !password) {
    alert("Complete all user fields.");
    return;
  }

  if (users.some(user =>
    user.username.toLowerCase() === username.toLowerCase()
  )) {
    alert("Username already exists.");
    return;
  }

  if (!["employee", "technician"].includes(role)) {
    alert("Choose a valid role.");
    return;
  }

  users.push({ username, password, role });

  saveUsers();

  logActivity("User Created", `Created ${role} account: ${username}`);

  event.target.reset();
  renderUsers();
});

function deleteUser(username) {
  if (!isAdmin() || username === "admin") return;

  if (!confirm(`Delete user ${username}?`)) return;

  users = users.filter(user => user.username !== username);

  saveUsers();

  logActivity("User Deleted", `Deleted user ${username}`);

  renderUsers();
}

/* ==========================================
   ACTIVITY LOG
========================================== */

function renderActivities() {
  const container = document.getElementById("activityList");

  if (!container) return;

  const search = document.getElementById("activitySearch")?.value.toLowerCase() || "";

  const list = activities.filter(item => {
    if (!isAdmin() && item.username !== currentUser?.username) {
      return false;
    }

    return (
      String(item.username).toLowerCase().includes(search) ||
      String(item.action).toLowerCase().includes(search) ||
      String(item.details).toLowerCase().includes(search)
    );
  });

  if (!list.length) {
    container.innerHTML = `<p class="empty-state">No activity found.</p>`;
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
        ${list.map(item => `
          <tr>
            <td>${escapeHTML(item.username)}</td>
            <td>${getRoleBadge(item.role)}</td>
            <td>${escapeHTML(item.action)}</td>
            <td>${escapeHTML(item.details)}</td>
            <td>${escapeHTML(formatDate(item.date))}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

document.getElementById("activitySearch")
  ?.addEventListener("input", renderActivities);

/* ==========================================
   LESSON 27 - REPORTS & ANALYTICS
========================================== */

function getReportTickets() {
  const startValue = document.getElementById("reportStartDate")?.value;
  const endValue = document.getElementById("reportEndDate")?.value;

  let start = null;
  let end = null;

  if (startValue) {
    start = new Date(startValue + "T00:00:00");
  }

  if (endValue) {
    end = new Date(endValue + "T23:59:59.999");
  }

  return visibleTickets().filter(ticket => {
    const date = new Date(ticket.createdAt);

    if (Number.isNaN(date.getTime())) return false;
    if (start && date < start) return false;
    if (end && date > end) return false;

    return true;
  });
}

function generateReports() {
  if (!isAdmin()) return;

  const list = getReportTickets();

  const total = list.length;
  const open = list.filter(t => t.status === "Open").length;
  const progress = list.filter(t => t.status === "In Progress").length;
  const resolved = list.filter(t => t.status === "Resolved").length;
  const closed = list.filter(t => t.status === "Closed").length;

  document.getElementById("reportTotal").textContent = total;
  document.getElementById("reportOpen").textContent = open;
  document.getElementById("reportProgress").textContent = progress;
  document.getElementById("reportResolved").textContent = resolved;
  document.getElementById("reportClosed").textContent = closed;

  renderMonthlyReport(list);
  renderPriorityReport(list);
  renderStatusReport(list);
  renderEmployeeReport(list);
  renderTechnicianReport(list);
}

function renderMonthlyReport(list) {
  const container = document.getElementById("monthlyReport");
  if (!container) return;

  const months = [];

  for (let i = 5; i >= 0; i--) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - i);

    months.push({
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: date.toLocaleString("default", { month: "short", year: "numeric" }),
      count: 0
    });
  }

  list.forEach(ticket => {
    const date = new Date(ticket.createdAt);
    const key = `${date.getFullYear()}-${date.getMonth()}`;

    const month = months.find(item => item.key === key);
    if (month) month.count++;
  });

  const max = Math.max(1, ...months.map(item => item.count));

  container.innerHTML = months.map(month => `
    <div class="report-bar-item">
      <span>${escapeHTML(month.label)}</span>
      <div class="report-bar-track">
        <div class="report-bar-fill"
             style="width:${month.count / max * 100}%"></div>
      </div>
      <strong>${month.count}</strong>
    </div>
  `).join("");
}

function renderPriorityReport(list) {
  const container = document.getElementById("priorityReport");
  if (!container) return;

  const priorities = ["Critical", "High", "Medium", "Low"];

  container.innerHTML = `
    <table>
      <thead><tr><th>Priority</th><th>Tickets</th><th>Percentage</th></tr></thead>
      <tbody>
        ${priorities.map(priority => {
          const count = list.filter(t => t.priority === priority).length;
          const percentage = list.length
            ? Math.round(count / list.length * 100)
            : 0;

          return `
            <tr>
              <td>${getPriorityBadge(priority)}</td>
              <td>${count}</td>
              <td>${percentage}%</td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

function renderStatusReport(list) {
  const container = document.getElementById("statusReport");
  if (!container) return;

  const statuses = ["Open", "In Progress", "Resolved", "Closed"];

  container.innerHTML = `
    <table>
      <thead><tr><th>Status</th><th>Tickets</th></tr></thead>
      <tbody>
        ${statuses.map(status => `
          <tr>
            <td>${getStatusBadge(status)}</td>
            <td>${list.filter(t => t.status === status).length}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function renderEmployeeReport(list) {
  const container = document.getElementById("employeeReport");
  if (!container) return;

  const employees = users.filter(user => user.role === "employee");

  container.innerHTML = `
    <table>
      <thead><tr><th>Employee</th><th>Tickets Created</th><th>Resolved</th></tr></thead>
      <tbody>
        ${employees.map(employee => {
          const employeeTickets = list.filter(
            ticket => ticket.createdBy === employee.username
          );

          const completed = employeeTickets.filter(
            ticket => ["Resolved", "Closed"].includes(ticket.status)
          ).length;

          return `
            <tr>
              <td>${escapeHTML(employee.username)}</td>
              <td>${employeeTickets.length}</td>
              <td>${completed}</td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

function renderTechnicianReport(list) {
  const container = document.getElementById("technicianReport");
  if (!container) return;

  const technicians = getTechnicians();

  container.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Technician</th>
          <th>Assigned</th>
          <th>Completed</th>
          <th>Active</th>
        </tr>
      </thead>
      <tbody>
        ${technicians.map(technician => {
          const assigned = list.filter(
            ticket => ticket.assignedTo === technician.username
          );

          const completed = assigned.filter(
            ticket => ["Resolved", "Closed"].includes(ticket.status)
          ).length;

          const active = assigned.length - completed;

          return `
            <tr>
              <td>${escapeHTML(technician.username)}</td>
              <td>${assigned.length}</td>
              <td>${completed}</td>
              <td>${active}</td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

/* ==========================================
   REPORT FILTERS
========================================== */

document.getElementById("generateReportBtn")
  ?.addEventListener("click", generateReports);

/* ==========================================
   EXPORT REPORT CSV
========================================== */

function exportReportsCSV() {
  if (!isAdmin()) return;

  const list = getReportTickets();

  const rows = [
    ["Ticket ID", "Employee", "Title", "Category", "Priority", "Status", "Technician", "Created Date"]
  ];

  list.forEach(ticket => {
    rows.push([
      ticket.id,
      ticket.employeeName,
      ticket.title,
      ticket.category,
      ticket.priority,
      ticket.status,
      ticket.assignedTo || "Unassigned",
      formatDate(ticket.createdAt)
    ]);
  });

  const csv = rows.map(row =>
    row.map(value =>
      `"${String(value ?? "").replace(/"/g, '""')}"`
    ).join(",")
  ).join("\n");

  downloadFile(
    csv,
    "IT-Help-Desk-Reports.csv",
    "text/csv;charset=utf-8;"
  );
}

document.getElementById("exportReportBtn")
  ?.addEventListener("click", exportReportsCSV);

/* ==========================================
   PRINT REPORT
========================================== */

document.getElementById("printReportBtn")
  ?.addEventListener("click", () => {
    if (!isAdmin()) return;
    window.print();
  });

/* ==========================================
   CSV EXPORT - TICKETS
========================================== */

function exportTicketsCSV() {
  const list = visibleTickets();

  const rows = [
    ["Ticket ID", "Employee", "Title", "Category", "Priority", "Status", "Technician", "Created"]
  ];

  list.forEach(ticket => {
    rows.push([
      ticket.id,
      ticket.employeeName,
      ticket.title,
      ticket.category,
      ticket.priority,
      ticket.status,
      ticket.assignedTo || "Unassigned",
      formatDate(ticket.createdAt)
    ]);
  });

  const csv = rows.map(row =>
    row.map(value =>
      `"${String(value ?? "").replace(/"/g, '""')}"`
    ).join(",")
  ).join("\n");

  downloadFile(csv, "IT-Help-Desk-Tickets.csv", "text/csv;charset=utf-8;");
}

document.getElementById("exportBtn")
  ?.addEventListener("click", exportTicketsCSV);

/* ==========================================
   BACKUP AND RESTORE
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

function backupData() {
  const backup = {
    tickets,
    activities,
    users,
    notifications,
    backupDate: getCurrentDate()
  };

  downloadFile(
    JSON.stringify(backup, null, 2),
    "IT-Help-Desk-Backup.json",
    "application/json"
  );
}

function restoreData(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);

      if (
        !Array.isArray(data.tickets) ||
        !Array.isArray(data.users)
      ) {
        throw new Error("Invalid backup file.");
      }

      if (!confirm("Restore this backup? Current saved data will be replaced.")) {
        event.target.value = "";
        return;
      }

      tickets = data.tickets;
      activities = Array.isArray(data.activities) ? data.activities : [];
      users = data.users;
      notifications = Array.isArray(data.notifications)
        ? data.notifications
        : [];

      tickets.forEach(ticket => {
        if (!Array.isArray(ticket.comments)) ticket.comments = [];
        if (!ticket.status) ticket.status = "Open";
        if (!ticket.assignedTo) ticket.assignedTo = "";
      });

      initializeUsers();

      saveTickets();
      saveActivities();
      saveUsers();
      saveNotifications();

      const sessionUser = users.find(user =>
        user.username === currentUser?.username &&
        user.role === currentUser?.role
      );

      if (!sessionUser) {
        logout();
        alert("Backup restored. Please log in again.");
        return;
      }

      renderAll();
      alert("Backup restored successfully!");
    } catch (error) {
      alert("Could not restore backup: " + error.message);
    }

    event.target.value = "";
  };

  reader.readAsText(file);
}

document.getElementById("backupBtn")
  ?.addEventListener("click", backupData);

document.getElementById("restoreInput")
  ?.addEventListener("change", restoreData);

/* ==========================================
   MODAL EVENTS
========================================== */

document.getElementById("closeModal")?.addEventListener("click", () => {
  document.getElementById("ticketModal").classList.add("hidden");
});

document.getElementById("ticketModal")?.addEventListener("click", event => {
  if (event.target.id === "ticketModal") {
    event.currentTarget.classList.add("hidden");
  }
});

/* ==========================================
   INITIALIZE APPLICATION
========================================== */

function initializeApplication() {
  loadData();
  initializeUsers();

  document.getElementById("appScreen").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");

  restoreSession();
}

initializeApplication();
