
"use strict";

/* ==========================================
   IT HELP DESK MANAGEMENT SYSTEM
   Corporate Blue Edition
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
let activeTicketId = null;
let reportData = [];
let toastTimer = null;

const $ = id => document.getElementById(id);
const STATUSES = ["Open", "In Progress", "Resolved", "Closed"];
const PRIORITIES = ["Critical", "High", "Medium", "Low"];

/* STORAGE */

function readStorage(key, fallback = []) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch (error) {
    console.error("Storage read error:", key, error);
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("Storage write error:", error);
    showToast("Unable to save data. Browser storage may be full.");
    return false;
  }
}

function loadData() {
  tickets = readStorage(TICKET_KEY);
  activities = readStorage(ACTIVITY_KEY);
  users = readStorage(USERS_KEY);
  notifications = readStorage(NOTIFICATION_KEY);

  if (!Array.isArray(tickets)) tickets = [];
  if (!Array.isArray(activities)) activities = [];
  if (!Array.isArray(users)) users = [];
  if (!Array.isArray(notifications)) notifications = [];

  tickets.forEach(ticket => {
    ticket.comments = Array.isArray(ticket.comments) ? ticket.comments : [];
    ticket.status = STATUSES.includes(ticket.status) ? ticket.status : "Open";
    ticket.priority = PRIORITIES.includes(ticket.priority) ? ticket.priority : "Low";
    ticket.assignedTo = ticket.assignedTo || "";
  });
}

function saveTickets() { return writeStorage(TICKET_KEY, tickets); }
function saveActivities() { return writeStorage(ACTIVITY_KEY, activities); }
function saveUsers() { return writeStorage(USERS_KEY, users); }
function saveNotifications() { return writeStorage(NOTIFICATION_KEY, notifications); }

/* HELPERS */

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

function nowISO() {
  return new Date().toISOString();
}

function formatDate(value) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString();
}

function getTicket(id) {
  return tickets.find(ticket => String(ticket.id) === String(id));
}

function getUser(username) {
  return users.find(user => user.username === username);
}

function roleLabel(role) {
  return ({
    admin: "Administrator",
    employee: "Employee",
    technician: "Technician"
  })[role] || "Unknown";
}

function isAdmin() { return currentUser?.role === "admin"; }
function isEmployee() { return currentUser?.role === "employee"; }
function isTechnician() { return currentUser?.role === "technician"; }

function canAccessTicket(ticket) {
  if (!ticket || !currentUser) return false;
  if (isAdmin()) return true;
  if (isEmployee()) return ticket.createdBy === currentUser.username;
  if (isTechnician()) return ticket.assignedTo === currentUser.username;
  return false;
}

function visibleTickets() {
  return tickets.filter(canAccessTicket);
}

function canEditTicket(ticket) {
  return isAdmin() || (isEmployee() && ticket.createdBy === currentUser.username);
}

function canChangeStatus(ticket) {
  return isAdmin() || (isTechnician() && ticket.assignedTo === currentUser.username);
}

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

/* INITIAL USERS */

function initializeUsers() {
  const defaults = [
    { id: "default-admin", username: "admin", password: "admin123", role: "admin" },
    { id: "default-employee", username: "employee", password: "employee123", role: "employee" },
    { id: "default-technician", username: "technician", password: "tech123", role: "technician" }
  ];

  defaults.forEach(defaultUser => {
    if (!users.some(user =>
      String(user.username).toLowerCase() === defaultUser.username
    )) {
      users.push(defaultUser);
    }
  });

  saveUsers();
}

/* ACTIVITY LOG */

function logActivity(action, details) {
  if (!currentUser) return;

  activities.unshift({
    id: createId(),
    username: currentUser.username,
    role: currentUser.role,
    action,
    details,
    date: nowISO()
  });

  activities = activities.slice(0, 2000);
  saveActivities();
}

/* NOTIFICATIONS */

function addNotification(username, title, message, ticketId = null) {
  if (!username || !getUser(username)) return;

  notifications.unshift({
    id: createId(),
    username,
    title,
    message,
    ticketId,
    date: nowISO(),
    read: false
  });

  notifications = notifications.slice(0, 5000);
  saveNotifications();

  if (currentUser?.username === username) {
    renderNotifications();
  }
}

function myNotifications() {
  if (!currentUser) return [];
  return notifications
    .filter(item => item.username === currentUser.username)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

function updateUnreadCount() {
  const unread = myNotifications().filter(item => !item.read).length;

  if ($("notificationCount")) {
    $("notificationCount").textContent = unread > 99 ? "99+" : unread;
    $("notificationCount").classList.toggle("hidden", unread === 0);
  }

  if ($("dashboardUnreadCount")) {
    $("dashboardUnreadCount").textContent = unread;
  }
}

function renderNotifications() {
  const list = $("notificationList");
  if (!list) return;

  const mine = myNotifications();
  const unread = mine.filter(item => !item.read).length;

  $("notificationSummary").textContent = `${unread} unread notifications`;

  list.innerHTML = mine.length ? mine.map(item => `
    <div class="notification-item ${item.read ? "" : "unread"}">
      <strong>${escapeHTML(item.title)}</strong>
      <p>${escapeHTML(item.message)}</p>
      <small>${escapeHTML(formatDate(item.date))}</small>
      ${item.ticketId
        ? `<button class="text-btn" data-action="open-notification" data-id="${escapeHTML(item.ticketId)}">View ticket</button>`
        : ""}
    </div>
  `).join("") : '<p class="empty-state">No notifications yet.</p>';

  updateUnreadCount();
}

function markAllNotificationsRead() {
  if (!currentUser) return;

  notifications.forEach(item => {
    if (item.username === currentUser.username) item.read = true;
  });

  saveNotifications();
  renderNotifications();
}

/* BADGES */

function statusBadge(status) {
  const value = STATUSES.includes(status) ? status : "Open";
  const className = value.toLowerCase().replace(/\s+/g, "-");
  return `<span class="status-badge status-${className}">${escapeHTML(value)}</span>`;
}

function priorityBadge(priority) {
  const value = PRIORITIES.includes(priority) ? priority : "Low";
  return `<span class="priority-badge priority-${value.toLowerCase()}">${escapeHTML(value)}</span>`;
}

function roleBadge(role) {
  return `<span class="role-badge role-${escapeHTML(role)}">${escapeHTML(roleLabel(role))}</span>`;
}

/* LOGIN AND SESSION */

function login(event) {
  event.preventDefault();

  const username = $("loginUsername").value.trim();
  const password = $("loginPassword").value;

  const user = users.find(item =>
    item.username.toLowerCase() === username.toLowerCase() &&
    item.password === password
  );

  if (!user) {
    $("loginError").textContent = "Incorrect username or password.";
    return;
  }

  currentUser = {
    id: user.id,
    username: user.username,
    role: user.role
  };

  sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
  $("loginError").textContent = "";
  $("loginPassword").value = "";

  logActivity("Login", "User logged into the system.");
  showApplication();
}

function restoreSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    if (!session) return false;

    const user = getUser(session.username);
    if (!user || user.role !== session.role) return false;

    currentUser = {
      id: user.id,
      username: user.username,
      role: user.role
    };

    return true;
  } catch {
    return false;
  }
}

function logout() {
  if (currentUser) logActivity("Logout", "User logged out.");

  currentUser = null;
  sessionStorage.removeItem(SESSION_KEY);

  $("appScreen").classList.add("hidden");
  $("loginScreen").classList.remove("hidden");
  $("notificationPanel").classList.add("hidden");
  $("loginUsername").value = "";
  $("loginPassword").value = "";
  $("loginError").textContent = "";
}

/* NAVIGATION */

const pageTitles = {
  dashboardPage: "Dashboard",
  ticketsPage: "Tickets",
  usersPage: "User Management",
  activityPage: "Activity Log",
  reportsPage: "Reports & Analytics"
};

function navigateTo(pageId) {
  if (pageId === "usersPage" && !isAdmin()) {
    showToast("Only administrators can access user management.");
    return;
  }

  if (!pageTitles[pageId]) return;

  document.querySelectorAll(".page-section").forEach(section => {
    section.classList.toggle("hidden", section.id !== pageId);
  });

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.page === pageId);
  });

  $("pageHeading").textContent = pageTitles[pageId];
  $("notificationPanel").classList.add("hidden");

  if (pageId === "dashboardPage") renderDashboard();
  if (pageId === "ticketsPage") renderTickets();
  if (pageId === "usersPage") renderUsers();
  if (pageId === "activityPage") renderActivities();
  if (pageId === "reportsPage") generateReports();
}

function showApplication() {
  $("loginScreen").classList.add("hidden");
  $("appScreen").classList.remove("hidden");

  $("currentUsername").textContent = currentUser.username;
  $("currentRole").textContent = roleLabel(currentUser.role);
  $("userAvatar").textContent = currentUser.username.charAt(0).toUpperCase();
  $("welcomeText").textContent = `Welcome back, ${currentUser.username}`;

  document.querySelectorAll(".admin-only").forEach(element => {
    element.classList.toggle("hidden", !isAdmin());
  });

  fillTechnicianOptions();
  resetTicketForm();
  resetUserForm();
  renderNotifications();
  navigateTo("dashboardPage");
}

/* TECHNICIAN OPTIONS */

function fillTechnicianOptions(selected = "") {
  const select = $("ticketAssignee");
  if (!select) return;

  const technicians = users.filter(user => user.role === "technician");

  select.innerHTML = '<option value="">Unassigned</option>' +
    technicians.map(user =>
      `<option value="${escapeHTML(user.username)}">${escapeHTML(user.username)}</option>`
    ).join("");

  select.value = selected;
}

/* DASHBOARD */

function setBar(id, value, total) {
  const bar = $(id);
  if (!bar) return;
  bar.style.width = total ? `${value / total * 100}%` : "0%";
}

function renderDashboard() {
  const data = visibleTickets();
  const count = status => data.filter(ticket => ticket.status === status).length;
  const total = data.length;

  $("totalCount").textContent = total;
  $("openCount").textContent = count("Open");
  $("progressCount").textContent = count("In Progress");
  $("resolvedCount").textContent = count("Resolved");
  $("closedCount").textContent = count("Closed");

  ["Critical", "High", "Medium", "Low"].forEach((priority, index) => {
    const key = priority.toLowerCase();
    const amount = data.filter(ticket => ticket.priority === priority).length;
    $(`${key}Count`).textContent = amount;
    setBar(`${key}Bar`, amount, total);
  });

  const completed = count("Resolved") + count("Closed");
  const percentage = total ? Math.round(completed / total * 100) : 0;

  $("completionRate").textContent = `${percentage}%`;
  $("completionBar").style.width = `${percentage}%`;
  $("completionText").textContent = `${completed} of ${total} tickets completed.`;

  renderTechnicianWorkload(data);
  renderRecentTickets(data);
  updateUnreadCount();
}

function renderTechnicianWorkload(data) {
  const container = $("technicianWorkload");
  const technicians = users.filter(user => user.role === "technician");

  if (!technicians.length) {
    container.innerHTML = '<p class="empty-state">No technicians registered.</p>';
    return;
  }

  container.innerHTML = technicians.map(user => {
    const assigned = data.filter(ticket => ticket.assignedTo === user.username);
    const active = assigned.filter(ticket =>
      ticket.status === "Open" || ticket.status === "In Progress"
    ).length;

    const percentage = assigned.length ? active / assigned.length * 100 : 0;

    return `
      <div class="analytics-row">
        <div class="analytics-label">
          <span>${escapeHTML(user.username)}</span>
          <strong>${active} active / ${assigned.length} assigned</strong>
        </div>
        <div class="progress-track">
          <div class="progress-fill completion-fill" style="width:${percentage}%"></div>
        </div>
      </div>
    `;
  }).join("");
}

function renderRecentTickets(data) {
  const recent = [...data].sort((a, b) =>
    new Date(b.createdAt) - new Date(a.createdAt)
  ).slice(0, 5);

  $("recentTickets").innerHTML = recent.length ? recent.map(ticket => `
    <tr>
      <td>${escapeHTML(ticket.id)}</td>
      <td>${escapeHTML(ticket.title)}</td>
      <td>${priorityBadge(ticket.priority)}</td>
      <td>${statusBadge(ticket.status)}</td>
      <td>${escapeHTML(formatDate(ticket.createdAt))}</td>
    </tr>
  `).join("") : '<tr><td colspan="5">No tickets available.</td></tr>';
}

/* TICKET FORM */

function resetTicketForm() {
  $("ticketForm").reset();
  $("editTicketId").value = "";
  $("ticketFormHeading").textContent = "Create New Ticket";
  $("saveTicketBtn").textContent = "Create Ticket";
  $("cancelEditBtn").classList.add("hidden");
  $("ticketStatus").disabled = !isAdmin();
  $("ticketAssignee").disabled = !isAdmin();
  fillTechnicianOptions();
}

function saveTicket(event) {
  event.preventDefault();

  const editId = $("editTicketId").value;
  const title = $("ticketTitle").value.trim();
  const description = $("ticketDescription").value.trim();
  const category = $("ticketCategory").value;
  const priority = $("ticketPriority").value;

  if (!title || !description || !category || !PRIORITIES.includes(priority)) {
    showToast("Please complete all required fields.");
    return;
  }

  if (editId) {
    const ticket = getTicket(editId);

    if (!ticket || !canEditTicket(ticket)) {
      showToast("You cannot edit this ticket.");
      return;
    }

    const previousAssignee = ticket.assignedTo;

    ticket.title = title;
    ticket.description = description;
    ticket.category = category;
    ticket.priority = priority;
    ticket.updatedAt = nowISO();

    if (isAdmin()) {
      ticket.status = $("ticketStatus").value;
      ticket.assignedTo = $("ticketAssignee").value;
    }

    saveTickets();
    logActivity("Ticket Updated", `Updated ticket ${ticket.id}: ${title}`);

    if (ticket.assignedTo && ticket.assignedTo !== previousAssignee) {
      addNotification(ticket.assignedTo, "New ticket assigned",
        `Ticket ${ticket.id}: ${title}`, ticket.id);
    }

    showToast("Ticket updated successfully.");
  } else {
    const status = isAdmin() ? $("ticketStatus").value : "Open";
    const assignedTo = isAdmin() ? $("ticketAssignee").value : "";

    const ticket = {
      id: createId(),
      title,
      description,
      category,
      priority,
      status: STATUSES.includes(status) ? status : "Open",
      createdBy: currentUser.username,
      assignedTo,
      createdAt: nowISO(),
      updatedAt: nowISO(),
      comments: []
    };

    tickets.unshift(ticket);
    saveTickets();
    logActivity("Ticket Created", `Created ticket ${ticket.id}: ${title}`);

    if (assignedTo) {
      addNotification(assignedTo, "New ticket assigned",
        `Ticket ${ticket.id}: ${title}`, ticket.id);
    }

    showToast("Ticket created successfully.");
  }

  resetTicketForm();
  renderAll();
}

function editTicket(id) {
  const ticket = getTicket(id);

  if (!ticket || !canEditTicket(ticket)) {
    showToast("You cannot edit this ticket.");
    return;
  }

  $("editTicketId").value = ticket.id;
  $("ticketTitle").value = ticket.title;
  $("ticketDescription").value = ticket.description;
  $("ticketCategory").value = ticket.category;
  $("ticketPriority").value = ticket.priority;
  $("ticketStatus").value = ticket.status;

  fillTechnicianOptions(ticket.assignedTo);

  $("ticketStatus").disabled = !isAdmin();
  $("ticketAssignee").disabled = !isAdmin();

  $("ticketFormHeading").textContent = "Edit Ticket";
  $("saveTicketBtn").textContent = "Update Ticket";
  $("cancelEditBtn").classList.remove("hidden");

  navigateTo("ticketsPage");
  $("ticketTitle").focus();
}

function deleteTicket(id) {
  const ticket = getTicket(id);

  if (!ticket || !isAdmin()) {
    showToast("Only administrators can delete tickets.");
    return;
  }

  if (!confirm(`Delete ticket ${ticket.id}? This cannot be undone.`)) return;

  tickets = tickets.filter(item => String(item.id) !== String(id));
  if (String($("editTicketId").value) === String(id)) resetTicketForm();
  saveTickets();
  logActivity("Ticket Deleted", `Deleted ticket ${id}`);
  showToast("Ticket deleted.");
  renderAll();
}

/* TICKET TABLE */

function renderTickets() {
  const search = $("ticketSearch").value.trim().toLowerCase();
  const status = $("statusFilter").value;
  const priority = $("priorityFilter").value;

  const filtered = visibleTickets().filter(ticket => {
    const searchable = [
      ticket.id, ticket.title, ticket.description, ticket.category,
      ticket.createdBy, ticket.assignedTo
    ].join(" ").toLowerCase();

    return searchable.includes(search) &&
      (!status || ticket.status === status) &&
      (!priority || ticket.priority === priority);
  });

  $("ticketTableBody").innerHTML = filtered.map(ticket => `
    <tr>
      <td>${escapeHTML(ticket.id)}</td>
      <td>${escapeHTML(ticket.title)}</td>
      <td>${escapeHTML(ticket.category)}</td>
      <td>${priorityBadge(ticket.priority)}</td>
      <td>${statusBadge(ticket.status)}</td>
      <td>${escapeHTML(ticket.createdBy)}</td>
      <td>${escapeHTML(ticket.assignedTo || "Unassigned")}</td>
      <td>${escapeHTML(formatDate(ticket.createdAt))}</td>
      <td><div class="table-action">
        <button class="view-btn" data-action="view-ticket" data-id="${escapeHTML(ticket.id)}">View</button>
        ${canEditTicket(ticket)
          ? `<button class="edit-btn" data-action="edit-ticket" data-id="${escapeHTML(ticket.id)}">Edit</button>`
          : ""}
        ${isAdmin()
          ? `<button class="delete-btn" data-action="delete-ticket" data-id="${escapeHTML(ticket.id)}">Delete</button>`
          : ""}
      </div></td>
    </tr>
  `).join("");

  $("ticketEmpty").classList.toggle("hidden", filtered.length > 0);
}

/* TICKET DETAILS AND COMMENTS */

function openTicket(id) {
  const ticket = getTicket(id);

  if (!ticket || !canAccessTicket(ticket)) {
    showToast("You cannot access this ticket.");
    return;
  }

  activeTicketId = ticket.id;
  $("modalTicketTitle").textContent = ticket.title;

  $("ticketModalBody").innerHTML = `
    <div class="ticket-detail-grid">
      <div class="detail-item"><strong>Ticket ID</strong>${escapeHTML(ticket.id)}</div>
      <div class="detail-item"><strong>Subject</strong>${escapeHTML(ticket.title)}</div>
      <div class="detail-item"><strong>Category</strong>${escapeHTML(ticket.category)}</div>
      <div class="detail-item"><strong>Priority</strong>${priorityBadge(ticket.priority)}</div>
      <div class="detail-item"><strong>Status</strong>${statusBadge(ticket.status)}</div>
      <div class="detail-item"><strong>Created By</strong>${escapeHTML(ticket.createdBy)}</div>
      <div class="detail-item"><strong>Assigned To</strong>${escapeHTML(ticket.assignedTo || "Unassigned")}</div>
      <div class="detail-item"><strong>Created</strong>${escapeHTML(formatDate(ticket.createdAt))}</div>
    </div>
    <div class="detail-item"><strong>Description</strong><p>${escapeHTML(ticket.description)}</p></div>
  `;

  const statusControl = $("ticketStatusControl");
  statusControl.classList.toggle("hidden", !canChangeStatus(ticket));

  $("modalStatusSelect").value = ticket.status;

  renderComments(ticket);
  $("ticketModal").classList.remove("hidden");
}

function closeTicketModal() {
  $("ticketModal").classList.add("hidden");
  activeTicketId = null;
  $("commentForm").reset();
}

function renderComments(ticket) {
  const comments = ticket.comments || [];

  $("commentList").innerHTML = comments.length ? comments.map(comment => `
    <div class="comment-item">
      <strong>${escapeHTML(comment.username)}</strong>
      <small> · ${escapeHTML(formatDate(comment.date))}</small>
      <p>${escapeHTML(comment.text)}</p>
    </div>
  `).join("") : '<p class="empty-state">No comments yet.</p>';
}

function addComment(event) {
  event.preventDefault();

  const ticket = getTicket(activeTicketId);
  const text = $("commentText").value.trim();

  if (!ticket || !canAccessTicket(ticket) || !text) return;

  ticket.comments = Array.isArray(ticket.comments) ? ticket.comments : [];
  ticket.comments.push({
    id: createId(),
    username: currentUser.username,
    text,
    date: nowISO()
  });

  ticket.updatedAt = nowISO();
  saveTickets();
  logActivity("Comment Added", `Comment added to ticket ${ticket.id}`);

  const recipient = isEmployee() ? ticket.assignedTo :
    (isTechnician() ? ticket.createdBy : "");

  if (recipient && recipient !== currentUser.username) {
    addNotification(recipient, "New ticket comment",
      `New comment on ticket ${ticket.id}`, ticket.id);
  }

  $("commentText").value = "";
  renderComments(ticket);
  showToast("Comment added.");
}

/* STATUS UPDATE */

function updateTicketStatus(id, status) {
  const ticket = getTicket(id);

  if (!ticket || !canChangeStatus(ticket)) {
    showToast("You cannot update this ticket status.");
    return;
  }

  if (!STATUSES.includes(status)) {
    showToast("Invalid ticket status.");
    return;
  }

  const previousStatus = ticket.status;
  if (previousStatus === status) {
    showToast("Ticket already has this status.");
    return;
  }

  ticket.status = status;
  ticket.updatedAt = nowISO();
  saveTickets();

  logActivity("Status Updated",
    `Ticket ${id} status changed from ${previousStatus} to ${status}`);

  if (ticket.createdBy !== currentUser.username) {
    addNotification(ticket.createdBy, "Ticket status updated",
      `Ticket ${id} is now ${status}.`, id);
  }

  openTicket(id);
  renderAll();
  showToast("Ticket status updated.");
}

/* USER MANAGEMENT */

function resetUserForm() {
  $("userForm").reset();
  $("editUserId").value = "";
  $("userFormHeading").textContent = "Add New User";
  $("saveUserBtn").textContent = "Add User";
  $("newPassword").required = true;
  $("newPassword").placeholder = "Enter password";
  $("cancelUserEditBtn").classList.add("hidden");
}

function saveUser(event) {
  event.preventDefault();

  if (!isAdmin()) return;

  const editId = $("editUserId").value;
  const username = $("newUsername").value.trim();
  const password = $("newPassword").value;
  const role = $("newRole").value;

  if (!username || (!editId && password.length < 4)) {
    showToast("Enter a username and a password of at least 4 characters.");
    return;
  }

  if (!["admin", "employee", "technician"].includes(role)) {
    showToast("Please select a valid role.");
    return;
  }

  const duplicate = users.some(user =>
    user.username.toLowerCase() === username.toLowerCase() &&
    String(user.id) !== String(editId)
  );

  if (duplicate) {
    showToast("That username already exists.");
    return;
  }

  let pageToKeep = "usersPage";

  if (editId) {
    const user = users.find(item => String(item.id) === String(editId));
    if (!user) return;

    if (user.username === currentUser.username && role !== "admin") {
      showToast("You cannot remove your own administrator role.");
      return;
    }

    const oldUsername = user.username;

    user.username = username;
    user.role = role;
    if (password) user.password = password;

    tickets.forEach(ticket => {
      if (ticket.createdBy === oldUsername) ticket.createdBy = username;
      if (ticket.assignedTo === oldUsername) ticket.assignedTo = username;
    });

    notifications.forEach(item => {
      if (item.username === oldUsername) item.username = username;
    });

    if (currentUser.username === oldUsername) {
      currentUser.username = username;
      currentUser.role = role;
      currentUser.id = user.id;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));
    }

    logActivity("User Updated", `Updated user ${username}`);
    showToast("User updated successfully.");
  } else {
    users.push({
      id: createId(),
      username,
      password,
      role
    });

    logActivity("User Created", `Created ${role} account: ${username}`);
    showToast("User created successfully.");
  }

  saveUsers();
  saveTickets();
  saveNotifications();

  resetUserForm();
  renderAll();
  showApplication();
  navigateTo(pageToKeep);
}

function editUser(id) {
  if (!isAdmin()) return;

  const user = users.find(item => String(item.id) === String(id));
  if (!user) return;

  $("editUserId").value = user.id;
  $("newUsername").value = user.username;
  $("newPassword").value = "";
  $("newPassword").required = false;
  $("newPassword").placeholder = "Leave blank to keep current password";
  $("newRole").value = user.role;

  $("userFormHeading").textContent = "Edit User";
  $("saveUserBtn").textContent = "Update User";
  $("cancelUserEditBtn").classList.remove("hidden");

  navigateTo("usersPage");
}

function deleteUser(id) {
  if (!isAdmin()) return;

  const user = users.find(item => String(item.id) === String(id));
  if (!user) return;

  if (user.username === currentUser.username) {
    showToast("You cannot delete your own account.");
    return;
  }

  if (user.username === "admin") {
    showToast("The default admin account cannot be deleted.");
    return;
  }

  if (!confirm(`Delete user ${user.username}?`)) return;

  users = users.filter(item => String(item.id) !== String(id));
  if (String($("editUserId").value) === String(id)) resetUserForm();

  tickets.forEach(ticket => {
    if (ticket.assignedTo === user.username) ticket.assignedTo = "";
  });

  notifications = notifications.filter(item => item.username !== user.username);

  saveUsers();
  saveTickets();
  saveNotifications();

  logActivity("User Deleted", `Deleted user ${user.username}`);
  showToast("User deleted.");
  renderAll();
}

function renderUsers() {
  if (!isAdmin()) return;

  $("userTableBody").innerHTML = users.map(user => `
    <tr>
      <td>${escapeHTML(user.username)}</td>
      <td>${roleBadge(user.role)}</td>
      <td><div class="table-action">
        <button class="edit-btn" data-action="edit-user" data-id="${escapeHTML(user.id)}">Edit</button>
        ${user.username !== "admin"
          ? `<button class="delete-btn" data-action="delete-user" data-id="${escapeHTML(user.id)}">Delete</button>`
          : ""}
      </div></td>
    </tr>
  `).join("");
}

/* ACTIVITY LOG */

function renderActivities() {
  const search = $("activitySearch").value.trim().toLowerCase();

  const filtered = activities.filter(item => {
    if (!isAdmin() && item.username !== currentUser.username) return false;

    const content = [
      item.username, item.role, item.action, item.details
    ].join(" ").toLowerCase();

    return content.includes(search);
  });

  $("activityTableBody").innerHTML = filtered.map(item => `
    <tr>
      <td>${escapeHTML(item.username)}</td>
      <td>${roleBadge(item.role)}</td>
      <td>${escapeHTML(item.action)}</td>
      <td>${escapeHTML(item.details)}</td>
      <td>${escapeHTML(formatDate(item.date))}</td>
    </tr>
  `).join("");

  $("activityEmpty").classList.toggle("hidden", filtered.length > 0);
}

/* REPORTS */

function getReportTickets() {
  const startValue = $("reportStartDate").value;
  const endValue = $("reportEndDate").value;

  if (startValue && endValue && startValue > endValue) {
    showToast("Start date cannot be after end date.");
    return null;
  }

  const start = startValue ? new Date(`${startValue}T00:00:00`) : null;
  const end = endValue ? new Date(`${endValue}T23:59:59.999`) : null;

  return visibleTickets().filter(ticket => {
    const date = new Date(ticket.createdAt);
    if (Number.isNaN(date.getTime())) return false;
    return (!start || date >= start) && (!end || date <= end);
  });
}

function renderReportBreakdown(containerId, values, total) {
  $(containerId).innerHTML = values.map(item => {
    const percent = total ? Math.round(item.count / total * 100) : 0;

    return `
      <div class="report-line">
        <div class="report-line-head">
          <span>${escapeHTML(item.label)}</span>
          <strong>${item.count} (${percent}%)</strong>
        </div>
        <div class="progress-track">
          <div class="progress-fill completion-fill" style="width:${percent}%"></div>
        </div>
      </div>
    `;
  }).join("");
}

function generateReports() {
  const data = getReportTickets();
  if (!data) return;

  reportData = data;

  const count = status => data.filter(ticket => ticket.status === status).length;

  $("reportTotal").textContent = data.length;
  $("reportOpen").textContent = count("Open");
  $("reportProgress").textContent = count("In Progress");
  $("reportResolved").textContent = count("Resolved");
  $("reportClosed").textContent = count("Closed");

  renderReportBreakdown(
    "reportPriority",
    PRIORITIES.map(label => ({
      label,
      count: data.filter(ticket => ticket.priority === label).length
    })),
    data.length
  );

  renderReportBreakdown(
    "reportStatus",
    STATUSES.map(label => ({
      label,
      count: data.filter(ticket => ticket.status === label).length
    })),
    data.length
  );

  renderMonthlyReport(data);
  renderEmployeeReport(data);
  renderTechnicianReport(data);
}

function renderMonthlyReport(data) {
  const months = [];

  for (let i = 5; i >= 0; i--) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - i);

    const year = date.getFullYear();
    const month = date.getMonth();
    const label = date.toLocaleString(undefined, { month: "short" });

    const count = data.filter(ticket => {
      const created = new Date(ticket.createdAt);
      return created.getFullYear() === year && created.getMonth() === month;
    }).length;

    months.push({ label, count });
  }

  const max = Math.max(1, ...months.map(item => item.count));

  $("monthlyReport").innerHTML = months.map(item => `
    <div class="month-row">
      <span>${escapeHTML(item.label)}</span>
      <div class="month-track">
        <div class="month-bar" style="width:${item.count / max * 100}%"></div>
      </div>
      <strong>${item.count}</strong>
    </div>
  `).join("");
}

function renderEmployeeReport(data) {
  if (!isAdmin()) return;

  const employees = users.filter(user => user.role === "employee");

  $("employeeReport").innerHTML = employees.map(user => {
    const own = data.filter(ticket => ticket.createdBy === user.username);

    return `
      <tr>
        <td>${escapeHTML(user.username)}</td>
        <td>${own.length}</td>
        <td>${own.filter(ticket => ticket.status === "Open").length}</td>
        <td>${own.filter(ticket =>
          ticket.status === "Resolved" || ticket.status === "Closed"
        ).length}</td>
      </tr>
    `;
  }).join("") || '<tr><td colspan="4">No employee data.</td></tr>';
}

function renderTechnicianReport(data) {
  if (!isAdmin()) return;

  const technicians = users.filter(user => user.role === "technician");

  $("technicianReport").innerHTML = technicians.map(user => {
    const assigned = data.filter(ticket => ticket.assignedTo === user.username);

    const active = assigned.filter(ticket =>
      ticket.status === "Open" || ticket.status === "In Progress"
    ).length;

    const completed = assigned.filter(ticket =>
      ticket.status === "Resolved" || ticket.status === "Closed"
    ).length;

    return `
      <tr>
        <td>${escapeHTML(user.username)}</td>
        <td>${assigned.length}</td>
        <td>${active}</td>
        <td>${completed}</td>
      </tr>
    `;
  }).join("") || '<tr><td colspan="4">No technician data.</td></tr>';
}

/* CSV EXPORT */

function downloadCSV(filename, rows) {
  if (!rows.length) {
    showToast("There is no data to export.");
    return;
  }

  const csv = rows.map(row =>
    row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
  ).join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportTickets() {
  const rows = [
    ["ID", "Subject", "Description", "Category", "Priority", "Status", "Created By", "Assigned To", "Created At"],
    ...visibleTickets().map(ticket => [
      ticket.id, ticket.title, ticket.description, ticket.category,
      ticket.priority, ticket.status, ticket.createdBy,
      ticket.assignedTo, ticket.createdAt
    ])
  ];

  downloadCSV("it-help-desk-tickets.csv", rows);
}

function exportReports() {
  const rows = [
    ["ID", "Subject", "Category", "Priority", "Status", "Created By", "Assigned To", "Created At"],
    ...reportData.map(ticket => [
      ticket.id, ticket.title, ticket.category, ticket.priority,
      ticket.status, ticket.createdBy, ticket.assignedTo, ticket.createdAt
    ])
  ];

  downloadCSV("it-help-desk-report.csv", rows);
}

/* BACKUP AND RESTORE */

function backupData() {
  if (!isAdmin()) {
    showToast("Only administrators can export full system backups.");
    return;
  }

  const backup = {
    application: "IT Help Desk Management System",
    version: 1,
    exportedAt: nowISO(),
    tickets,
    activities,
    users,
    notifications
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "it-help-desk-backup.json";
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("Backup downloaded.");
}

function restoreData(event) {
  if (!isAdmin()) {
    showToast("Only administrators can restore backups.");
    event.target.value = "";
    return;
  }

  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const backup = JSON.parse(reader.result);

      if (!backup ||
          !Array.isArray(backup.tickets) ||
          !Array.isArray(backup.users)) {
        throw new Error("Invalid backup format.");
      }

      const validUsers = backup.users.every(user =>
        user && typeof user.username === "string" &&
        typeof user.password === "string" &&
        ["admin", "employee", "technician"].includes(user.role)
      );

      if (!validUsers) throw new Error("Invalid user records.");

      if (!confirm("Restore this backup? Current browser data will be replaced.")) {
        event.target.value = "";
        return;
      }

      tickets = backup.tickets;
      users = backup.users;
      activities = Array.isArray(backup.activities) ? backup.activities : [];
      notifications = Array.isArray(backup.notifications) ? backup.notifications : [];

      tickets.forEach(ticket => {
        ticket.comments = Array.isArray(ticket.comments) ? ticket.comments : [];
        ticket.status = STATUSES.includes(ticket.status) ? ticket.status : "Open";
        ticket.priority = PRIORITIES.includes(ticket.priority) ? ticket.priority : "Low";
        ticket.assignedTo = ticket.assignedTo || "";
      });

      saveTickets();
      saveUsers();
      saveActivities();
      saveNotifications();

      const restoredUser = getUser(currentUser.username);

      if (!restoredUser) {
        logout();
        showToast("Your account is not in this backup. Please log in again.");
        return;
      }

      currentUser.role = restoredUser.role;
      currentUser.id = restoredUser.id;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(currentUser));

      showApplication();
      renderAll();
      showToast("Backup restored successfully.");
    } catch (error) {
      console.error(error);
      showToast("Invalid backup file.");
    }

    event.target.value = "";
  };

  reader.readAsText(file);
}

/* RENDER ALL */

function renderAll() {
  renderDashboard();
  renderTickets();

  if (isAdmin()) renderUsers();

  renderActivities();
  generateReports();
  renderNotifications();
}

/* EVENT LISTENERS */

function setupEvents() {
  $("loginForm").addEventListener("submit", login);

  $("togglePassword").addEventListener("click", () => {
    const input = $("loginPassword");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    $("togglePassword").textContent = show ? "Hide" : "Show";
  });

  $("logoutBtn").addEventListener("click", logout);

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => navigateTo(button.dataset.page));
  });

  document.querySelectorAll("[data-page-jump]").forEach(button => {
    button.addEventListener("click", () => navigateTo(button.dataset.pageJump));
  });

  $("ticketForm").addEventListener("submit", saveTicket);
  $("cancelEditBtn").addEventListener("click", resetTicketForm);

  $("ticketSearch").addEventListener("input", renderTickets);
  $("statusFilter").addEventListener("change", renderTickets);
  $("priorityFilter").addEventListener("change", renderTickets);

  $("ticketTableBody").addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const { action, id } = button.dataset;

    if (action === "view-ticket") openTicket(id);
    if (action === "edit-ticket") editTicket(id);
    if (action === "delete-ticket") deleteTicket(id);
  });

  $("closeTicketModal").addEventListener("click", closeTicketModal);

  $("ticketModal").addEventListener("click", event => {
    if (event.target === $("ticketModal")) closeTicketModal();
  });

  $("commentForm").addEventListener("submit", addComment);

  $("updateStatusBtn").addEventListener("click", () => {
    if (!activeTicketId) return;
    updateTicketStatus(activeTicketId, $("modalStatusSelect").value);
  });

  $("userForm").addEventListener("submit", saveUser);
  $("cancelUserEditBtn").addEventListener("click", resetUserForm);

  $("userTableBody").addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    if (button.dataset.action === "edit-user") editUser(button.dataset.id);
    if (button.dataset.action === "delete-user") deleteUser(button.dataset.id);
  });

  $("activitySearch").addEventListener("input", renderActivities);

  $("notificationBtn").addEventListener("click", () => {
    $("notificationPanel").classList.toggle("hidden");
    renderNotifications();
  });

  $("closeNotifications").addEventListener("click", () => {
    $("notificationPanel").classList.add("hidden");
  });

  $("markAllReadBtn").addEventListener("click", markAllNotificationsRead);

  $("clearNotificationsBtn").addEventListener("click", () => {
    if (!confirm("Clear all your notifications?")) return;

    notifications = notifications.filter(item =>
      item.username !== currentUser.username
    );

    saveNotifications();
    renderNotifications();
    showToast("Notifications cleared.");
  });

  $("notificationList").addEventListener("click", event => {
    const button = event.target.closest("[data-action='open-notification']");
    if (!button) return;

    $("notificationPanel").classList.add("hidden");
    openTicket(button.dataset.id);
  });

  $("exportTicketsBtn").addEventListener("click", exportTickets);
  $("backupBtn").addEventListener("click", backupData);
  $("restoreBtn").addEventListener("click", () => $("restoreFile").click());
  $("restoreFile").addEventListener("change", restoreData);

  $("generateReportBtn").addEventListener("click", generateReports);
  $("exportReportBtn").addEventListener("click", exportReports);

  $("printReportBtn").addEventListener("click", () => {
    navigateTo("reportsPage");
    window.print();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (!$("ticketModal").classList.contains("hidden")) closeTicketModal();
      $("notificationPanel").classList.add("hidden");
    }
  });
}

/* INITIALIZATION */

function initializeApplication() {
  loadData();
  initializeUsers();
  setupEvents();

  if (restoreSession()) {
    showApplication();
  } else {
    $("loginScreen").classList.remove("hidden");
    $("appScreen").classList.add("hidden");
  }
}

document.addEventListener("DOMContentLoaded", initializeApplication);
