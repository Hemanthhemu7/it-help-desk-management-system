
/* =========================================
   IT HELP DESK MANAGEMENT SYSTEM
========================================= */

const TICKET_KEY = "itHelpDeskTickets";
const ACTIVITY_KEY = "itHelpDeskActivityLog";
const USERS_KEY = "itHelpDeskUsers";
const SESSION_KEY = "itHelpDeskCurrentUser";

let tickets = loadData(TICKET_KEY, []);
let activities = loadData(ACTIVITY_KEY, []);
let users = loadData(USERS_KEY, []);
let currentUser = null;
let activeTicketId = null;
let editingTicketId = null;


/* =========================================
   STORAGE
========================================= */

function loadData(key, fallback) {
    try {
        const saved = localStorage.getItem(key);
        return saved ? JSON.parse(saved) : fallback;
    } catch (error) {
        console.error("Storage loading error:", error);
        return fallback;
    }
}

function saveData() {
    localStorage.setItem(TICKET_KEY, JSON.stringify(tickets));
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activities));
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? "Unknown date"
        : date.toLocaleString();
}


/* =========================================
   DEFAULT ACCOUNTS
========================================= */

function initializeUsers() {
    if (!Array.isArray(users)) users = [];

    const defaults = [
        {
            fullName: "Administrator",
            username: "admin",
            password: "admin123",
            role: "Admin"
        },
        {
            fullName: "Demo Employee",
            username: "employee",
            password: "employee123",
            role: "Employee"
        },
        {
            fullName: "Demo Technician",
            username: "technician",
            password: "tech123",
            role: "Technician"
        }
    ];

    defaults.forEach(defaultUser => {
        const exists = users.some(
            user => user.username === defaultUser.username
        );

        if (!exists) users.push(defaultUser);
    });

    if (!Array.isArray(tickets)) tickets = [];

    tickets = tickets.map(ticket => ({
        ...ticket,
        comments: Array.isArray(ticket.comments)
            ? ticket.comments
            : [],
        assignedTo: ticket.assignedTo || "",
        createdBy: ticket.createdBy || ""
    }));

    saveData();
}

initializeUsers();


/* =========================================
   ROLE HELPERS
========================================= */

function isAdmin() {
    return currentUser?.role === "Admin";
}

function isEmployee() {
    return currentUser?.role === "Employee";
}

function isTechnician() {
    return currentUser?.role === "Technician";
}

function canAccessTicket(ticket) {
    if (!currentUser) return false;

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

function getTechnicians() {
    return users.filter(user => user.role === "Technician");
}


/* =========================================
   ACTIVITY LOG
========================================= */

function logActivity(action, details) {
    if (!currentUser) return;

    activities.unshift({
        id: Date.now() + Math.random(),
        username: currentUser.username,
        role: currentUser.role,
        action,
        details,
        date: new Date().toISOString()
    });

    activities = activities.slice(0, 500);
    saveData();
}


/* =========================================
   LOGIN AND LOGOUT
========================================= */

const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const username = document.getElementById("loginUsername")
        .value.trim();

    const password = document.getElementById("loginPassword")
        .value;

    const foundUser = users.find(user =>
        user.username.toLowerCase() === username.toLowerCase() &&
        user.password === password
    );

    if (!foundUser) {
        document.getElementById("loginError").textContent =
            "Invalid username or password.";
        return;
    }

    currentUser = {
        username: foundUser.username,
        fullName: foundUser.fullName,
        role: foundUser.role
    };

    sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify(currentUser)
    );

    document.getElementById("loginError").textContent = "";
    showApplication();
});

document.getElementById("togglePassword").addEventListener(
    "click",
    function() {
        const input = document.getElementById("loginPassword");
        const visible = input.type === "password";

        input.type = visible ? "text" : "password";
        this.textContent = visible ? "Hide" : "Show";
    }
);

document.getElementById("logoutBtn").addEventListener("click", function() {
    sessionStorage.removeItem(SESSION_KEY);
    currentUser = null;
    activeTicketId = null;

    document.getElementById("appScreen").classList.add("hidden");
    document.getElementById("loginScreen").classList.remove("hidden");

    document.getElementById("loginForm").reset();
    document.getElementById("loginError").textContent = "";
    closeTicketModal();
});

function restoreSession() {
    try {
        const saved = sessionStorage.getItem(SESSION_KEY);

        if (!saved) return;

        const sessionUser = JSON.parse(saved);
        const exists = users.find(
            user => user.username === sessionUser.username &&
                    user.role === sessionUser.role
        );

        if (exists) {
            currentUser = {
                username: exists.username,
                fullName: exists.fullName,
                role: exists.role
            };
            showApplication();
        } else {
            sessionStorage.removeItem(SESSION_KEY);
        }
    } catch (error) {
        sessionStorage.removeItem(SESSION_KEY);
    }
}


/* =========================================
   APPLICATION DISPLAY
========================================= */

function showApplication() {
    document.getElementById("loginScreen").classList.add("hidden");
    document.getElementById("appScreen").classList.remove("hidden");

    document.getElementById("sidebarUser").innerHTML =
        `<strong>${escapeHTML(currentUser.fullName)}</strong><br>
         ${escapeHTML(currentUser.role)}`;

    document.getElementById("userBadge").textContent =
        currentUser.role;

    document.querySelectorAll(".admin-only").forEach(element => {
        element.classList.toggle("hidden", !isAdmin());
    });

    const employeeName = document.getElementById("employeeName");

    if (isEmployee()) {
        employeeName.value = currentUser.fullName;
        employeeName.readOnly = true;
    } else {
        employeeName.readOnly = false;
        employeeName.value = "";
    }

    document.querySelector(".employee-form-area")
        .classList.toggle("hidden", isTechnician());

    showPage("dashboardPage");
    renderAll();
}


/* =========================================
   PAGE NAVIGATION
========================================= */

document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", function() {
        const pageId = this.dataset.page;

        if (pageId === "usersPage" && !isAdmin()) return;

        showPage(pageId);
    });
});

function showPage(pageId) {
    if (pageId === "usersPage" && !isAdmin()) {
        pageId = "dashboardPage";
    }

    document.querySelectorAll(".page").forEach(page => {
        page.classList.add("hidden");
    });

    document.getElementById(pageId).classList.remove("hidden");

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageId
        );
    });

    const headings = {
        dashboardPage: "Dashboard",
        ticketsPage: "Ticket Management",
        usersPage: "User Management",
        activityPage: "Activity Log"
    };

    document.getElementById("pageHeading").textContent =
        headings[pageId] || "Dashboard";

    renderAll();
}


/* =========================================
   RENDER EVERYTHING
========================================= */

function renderAll() {
    if (!currentUser) return;

    renderDashboard();
    renderTickets();
    renderUsers();
    renderActivities();
}


/* =========================================
   DASHBOARD
========================================= */

function renderDashboard() {
    const data = visibleTickets();

    const countStatus = status =>
        data.filter(ticket => ticket.status === status).length;

    document.getElementById("totalCount").textContent = data.length;
    document.getElementById("openCount").textContent =
        countStatus("Open");
    document.getElementById("progressCount").textContent =
        countStatus("In Progress");
    document.getElementById("resolvedCount").textContent =
        countStatus("Resolved");
    document.getElementById("closedCount").textContent =
        countStatus("Closed");

    const priorities = ["Critical", "High", "Medium", "Low"];

    priorities.forEach(priority => {
        const count = data.filter(
            ticket => ticket.priority === priority
        ).length;

        const key = priority.toLowerCase();

        document.getElementById(key + "Count").textContent = count;

        const percentage = data.length
            ? (count / data.length) * 100
            : 0;

        document.getElementById(key + "Bar").style.width =
            percentage + "%";
    });

    const completed = data.filter(ticket =>
        ["Resolved", "Closed"].includes(ticket.status)
    ).length;

    const completion = data.length
        ? Math.round((completed / data.length) * 100)
        : 0;

    document.getElementById("completionRate").textContent =
        completion + "%";

    document.getElementById("completionBar").style.width =
        completion + "%";

    document.getElementById("completionText").textContent =
        data.length
            ? `${completed} of ${data.length} tickets completed.`
            : "No tickets yet.";

    renderWorkload();
    renderRecentTickets();
}

function renderWorkload() {
    const container = document.getElementById("technicianWorkload");

    if (!isAdmin()) {
        container.innerHTML =
            "<p class='muted'>Technician workload is available to Admin only.</p>";
        return;
    }

    const technicians = getTechnicians();

    if (!technicians.length) {
        container.innerHTML =
            "<p class='muted'>No technicians registered.</p>";
        return;
    }

    container.innerHTML = technicians.map(technician => {
        const assigned = tickets.filter(ticket =>
            ticket.assignedTo === technician.username
        );

        const active = assigned.filter(ticket =>
            !["Resolved", "Closed"].includes(ticket.status)
        ).length;

        return `
            <div class="workload-card">
                <strong>${escapeHTML(technician.fullName)}</strong>
                <p>Assigned: ${assigned.length}</p>
                <p>Active: ${active}</p>
            </div>
        `;
    }).join("");
}

function renderRecentTickets() {
    const container = document.getElementById("recentTickets");

    const recent = [...visibleTickets()]
        .sort((a, b) =>
            new Date(b.createdAt || 0) -
            new Date(a.createdAt || 0)
        )
        .slice(0, 5);

    if (!recent.length) {
        container.innerHTML =
            "<p class='muted'>No tickets available.</p>";
        return;
    }

    container.innerHTML = recent.map(ticket => `
        <div class="recent-item">
            <div>
                <strong>${escapeHTML(ticket.title)}</strong>
                <p>${escapeHTML(ticket.id)} · ${escapeHTML(ticket.employee)}</p>
            </div>
            ${statusBadge(ticket.status)}
        </div>
    `).join("");
}


/* =========================================
   TICKET CREATION
========================================= */

document.getElementById("ticketForm").addEventListener(
    "submit",
    function(event) {
        event.preventDefault();

        if (isTechnician()) return;

        const employee = isEmployee()
            ? currentUser.fullName
            : document.getElementById("employeeName").value.trim();

        const title = document.getElementById("issueTitle")
            .value.trim();

        const selectedCategory =
            document.getElementById("category").value;

        const selectedPriority =
            document.getElementById("priority").value;

        const description =
            document.getElementById("description").value.trim();

        if (!employee || !title || !description) {
            alert("Please complete all required fields.");
            return;
        }

        const ticket = {
            id: "TKT-" + Date.now(),
            employee,
            title,
            category: selectedCategory,
            priority: selectedPriority,
            description,
            status: "Open",
            assignedTo: "",
            createdBy: currentUser.username,
            createdAt: new Date().toISOString(),
            comments: []
        };

        tickets.unshift(ticket);

        logActivity(
            "Ticket Created",
            `Created ticket ${ticket.id}: ${ticket.title}`
        );

        saveData();
        this.reset();

        if (isEmployee()) {
            document.getElementById("employeeName").value =
                currentUser.fullName;
        }

        renderAll();
        alert("Ticket created successfully!");
    }
);


/* =========================================
   TICKET BADGES
========================================= */

function statusBadge(status) {
    const css = {
        "Open": "status-open",
        "In Progress": "status-in-progress",
        "Resolved": "status-resolved",
        "Closed": "status-closed"
    };

    return `<span class="status-badge ${css[status] || ""}">
        ${escapeHTML(status)}
    </span>`;
}

function priorityBadge(priority) {
    const css = {
        "Critical": "priority-critical",
        "High": "priority-high",
        "Medium": "priority-medium",
        "Low": "priority-low"
    };

    return `<span class="priority-badge ${css[priority] || ""}">
        ${escapeHTML(priority)}
    </span>`;
}


/* =========================================
   TICKET TABLE
========================================= */

function renderTickets() {
    const tbody = document.getElementById("ticketList");

    const search = document.getElementById("searchInput")
        .value.toLowerCase().trim();

    const filter = document.getElementById("filterStatus").value;

    const filtered = visibleTickets().filter(ticket => {
        const searchable = [
            ticket.id,
            ticket.employee,
            ticket.title,
            ticket.category,
            ticket.priority,
            ticket.status,
            ticket.assignedTo
        ].join(" ").toLowerCase();

        const matchesSearch = searchable.includes(search);
        const matchesStatus =
            filter === "All" || ticket.status === filter;

        return matchesSearch && matchesStatus;
    });

    document.getElementById("ticketSummary").textContent =
        `Showing ${filtered.length} of ${visibleTickets().length} tickets.`;

    if (!filtered.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7">No tickets found.</td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map(ticket => {
        const technician = users.find(user =>
            user.username === ticket.assignedTo
        );

        let actions = `
            <button class="small-btn view-btn"
                    data-action="view"
                    data-id="${escapeHTML(ticket.id)}">
                View
            </button>
        `;

        if (isAdmin()) {
            actions += `
                <button class="small-btn edit-btn"
                        data-action="edit"
                        data-id="${escapeHTML(ticket.id)}">
                    Edit
                </button>
                <button class="small-btn delete-btn"
                        data-action="delete"
                        data-id="${escapeHTML(ticket.id)}">
                    Delete
                </button>
            `;
        }

        let statusCell = statusBadge(ticket.status);

        if (isAdmin() || isTechnician()) {
            statusCell = `
                <select class="status-select"
                        data-action="status"
                        data-id="${escapeHTML(ticket.id)}">
                    ${["Open", "In Progress", "Resolved", "Closed"]
                        .map(status => `
                            <option value="${status}"
                                ${ticket.status === status ? "selected" : ""}>
                                ${status}
                            </option>
                        `).join("")}
                </select>
            `;
        }

        let assignedCell = escapeHTML(
            technician ? technician.fullName : "Not assigned"
        );

        if (isAdmin()) {
            assignedCell = `
                <select class="status-select"
                        data-action="assign"
                        data-id="${escapeHTML(ticket.id)}">
                    <option value="">Unassigned</option>
                    ${getTechnicians().map(tech => `
                        <option value="${escapeHTML(tech.username)}"
                            ${ticket.assignedTo === tech.username ? "selected" : ""}>
                            ${escapeHTML(tech.fullName)}
                        </option>
                    `).join("")}
                </select>
            `;
        }

        return `
            <tr>
                <td>${escapeHTML(ticket.id)}</td>
                <td>${escapeHTML(ticket.employee)}</td>
                <td>${escapeHTML(ticket.title)}</td>
                <td>${priorityBadge(ticket.priority)}</td>
                <td>${statusCell}</td>
                <td>${assignedCell}</td>
                <td><div class="action-group">${actions}</div></td>
            </tr>
        `;
    }).join("");
}

document.getElementById("searchInput").addEventListener(
    "input", renderTickets
);

document.getElementById("filterStatus").addEventListener(
    "change", renderTickets
);


/* =========================================
   TICKET ACTIONS
========================================= */

document.getElementById("ticketList").addEventListener(
    "click",
    function(event) {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const id = button.dataset.id;
        const action = button.dataset.action;

        if (action === "view") viewTicket(id);
        if (action === "edit" && isAdmin()) editTicket(id);
        if (action === "delete" && isAdmin()) deleteTicket(id);
    }
);

document.getElementById("ticketList").addEventListener(
    "change",
    function(event) {
        const element = event.target;
        const action = element.dataset.action;
        const id = element.dataset.id;

        if (!id) return;

        if (action === "status") {
            changeTicketStatus(id, element.value);
        }

        if (action === "assign" && isAdmin()) {
            assignTechnician(id, element.value);
        }
    }
);

function findAccessibleTicket(id) {
    return visibleTickets().find(ticket => ticket.id === id);
}

function editTicket(id) {
    if (!isAdmin()) return;

    const ticket = tickets.find(item => item.id === id);
    if (!ticket) return;

    const title = prompt("Enter updated issue title:", ticket.title);
    if (title === null) return;

    const description = prompt(
        "Enter updated description:",
        ticket.description
    );

    if (description === null) return;

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();

    if (!cleanTitle || !cleanDescription) {
        alert("Title and description cannot be empty.");
        return;
    }

    ticket.title = cleanTitle;
    ticket.description = cleanDescription;

    logActivity(
        "Ticket Updated",
        `Updated ticket ${ticket.id}`
    );

    saveData();
    renderAll();
}

function deleteTicket(id) {
    if (!isAdmin()) return;

    const ticket = tickets.find(item => item.id === id);
    if (!ticket) return;

    if (!confirm(`Delete ticket ${ticket.id}?`)) return;

    tickets = tickets.filter(item => item.id !== id);

    logActivity(
        "Ticket Deleted",
        `Deleted ticket ${ticket.id}`
    );

    saveData();
    renderAll();
}

function changeTicketStatus(id, newStatus) {
    const ticket = findAccessibleTicket(id);
    if (!ticket) return;

    if (!["Open", "In Progress", "Resolved", "Closed"].includes(newStatus)) {
        return;
    }

    if (!isAdmin() &&
        !(isTechnician() && ticket.assignedTo === currentUser.username)) {
        return;
    }

    const oldStatus = ticket.status;
    if (oldStatus === newStatus) return;

    ticket.status = newStatus;

    logActivity(
        "Status Changed",
        `Ticket ${ticket.id}: ${oldStatus} → ${newStatus}`
    );

    saveData();
    renderAll();
}

function assignTechnician(id, username) {
    if (!isAdmin()) return;

    const ticket = tickets.find(item => item.id === id);
    if (!ticket) return;

    if (username && !getTechnicians().some(
        tech => tech.username === username
    )) {
        alert("Invalid technician.");
        renderTickets();
        return;
    }

    const oldUsername = ticket.assignedTo;
    if (oldUsername === username) return;

    ticket.assignedTo = username;

    const technician = users.find(
        user => user.username === username
    );

    logActivity(
        "Technician Assigned",
        username
            ? `Assigned ${ticket.id} to ${technician.fullName}`
            : `Removed technician assignment from ${ticket.id}`
    );

    saveData();
    renderAll();
}


/* =========================================
   TICKET DETAILS AND COMMENTS
========================================= */

function viewTicket(id) {
    const ticket = findAccessibleTicket(id);
    if (!ticket) {
        alert("You do not have permission to view this ticket.");
        return;
    }

    activeTicketId = id;

    document.getElementById("modalTitle").textContent =
        "Ticket Details - " + ticket.id;

    const technician = users.find(
        user => user.username === ticket.assignedTo
    );

    document.getElementById("ticketDetails").innerHTML = `
        <div class="ticket-detail-grid">
            <div class="detail-item">
                <strong>Ticket ID</strong>
                ${escapeHTML(ticket.id)}
            </div>
            <div class="detail-item">
                <strong>Employee</strong>
                ${escapeHTML(ticket.employee)}
            </div>
            <div class="detail-item">
                <strong>Issue Title</strong>
                ${escapeHTML(ticket.title)}
            </div>
            <div class="detail-item">
                <strong>Category</strong>
                ${escapeHTML(ticket.category)}
            </div>
            <div class="detail-item">
                <strong>Priority</strong>
                ${priorityBadge(ticket.priority)}
            </div>
            <div class="detail-item">
                <strong>Status</strong>
                ${statusBadge(ticket.status)}
            </div>
            <div class="detail-item">
                <strong>Assigned Technician</strong>
                ${escapeHTML(technician?.fullName || "Not assigned")}
            </div>
            <div class="detail-item">
                <strong>Created Date</strong>
                ${escapeHTML(formatDate(ticket.createdAt))}
            </div>
        </div>

        <div class="detail-description">
            <strong>Description</strong>
            <p>${escapeHTML(ticket.description)}</p>
        </div>
    `;

    renderComments(ticket);

    document.getElementById("ticketModal").classList.remove("hidden");
}

function renderComments(ticket) {
    const container = document.getElementById("commentsList");

    if (!Array.isArray(ticket.comments)) {
        ticket.comments = [];
    }

    if (!ticket.comments.length) {
        container.innerHTML =
            "<p class='muted'>No comments yet. Start the conversation.</p>";
    } else {
        container.innerHTML = ticket.comments.map(comment => `
            <div class="comment-card">
                <div class="comment-meta">
                    <span>
                        <strong>${escapeHTML(comment.username)}</strong>
                        <span class="role-badge role-${String(comment.role || "").toLowerCase()}">
                            ${escapeHTML(comment.role)}
                        </span>
                    </span>
                    <span>${escapeHTML(formatDate(comment.date))}</span>
                </div>
                <p class="comment-text">${escapeHTML(comment.text)}</p>
            </div>
        `).join("");
    }
}

document.getElementById("commentForm").addEventListener(
    "submit",
    function(event) {
        event.preventDefault();

        const ticket = findAccessibleTicket(activeTicketId);

        if (!ticket) {
            alert("You do not have permission to comment on this ticket.");
            closeTicketModal();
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

        ticket.comments.push({
            id: Date.now() + Math.random(),
            username: currentUser.username,
            role: currentUser.role,
            text,
            date: new Date().toISOString()
        });

        logActivity(
            "Comment Added",
            `Added a comment to ticket ${ticket.id}`
        );

        saveData();
        input.value = "";

        renderComments(ticket);
        renderAll();
    }
);

function closeTicketModal() {
    document.getElementById("ticketModal").classList.add("hidden");
    activeTicketId = null;
    document.getElementById("commentForm").reset();
}

document.getElementById("closeModal").addEventListener(
    "click", closeTicketModal
);

document.getElementById("ticketModal").addEventListener(
    "click",
    function(event) {
        if (event.target === this) closeTicketModal();
    }
);


/* =========================================
   USER MANAGEMENT
========================================= */

document.getElementById("userForm").addEventListener(
    "submit",
    function(event) {
        event.preventDefault();

        if (!isAdmin()) return;

        const fullName = document.getElementById("newFullName")
            .value.trim();

        const username = document.getElementById("newUsername")
            .value.trim();

        const password = document.getElementById("newPassword").value;
        const role = document.getElementById("newRole").value;

        if (!fullName || !username || !password || !role) {
            alert("Please complete all fields.");
            return;
        }

        if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
            alert("Username can contain letters, numbers, dots, underscores and hyphens.");
            return;
        }

        if (password.length < 6) {
            alert("Password must contain at least 6 characters.");
            return;
        }

        const exists = users.some(user =>
            user.username.toLowerCase() === username.toLowerCase()
        );

        if (exists) {
            alert("Username already exists.");
            return;
        }

        users.push({
            fullName,
            username,
            password,
            role
        });

        logActivity(
            "User Created",
            `Created ${role} account: ${username}`
        );

        saveData();
        this.reset();
        renderAll();

        alert("User account created successfully!");
    }
);

function renderUsers() {
    const tbody = document.getElementById("usersList");

    if (!isAdmin()) {
        tbody.innerHTML = "";
        return;
    }

    tbody.innerHTML = users.map(user => {
        const canDelete = user.username !== "admin" &&
                          user.username !== currentUser.username;

        return `
            <tr>
                <td>${escapeHTML(user.fullName)}</td>
                <td>${escapeHTML(user.username)}</td>
                <td>
                    <span class="role-badge role-${user.role.toLowerCase()}">
                        ${escapeHTML(user.role)}
                    </span>
                </td>
                <td>
                    ${canDelete ? `
                        <button class="small-btn delete-btn"
                                data-delete-user="${escapeHTML(user.username)}">
                            Delete
                        </button>
                    ` : "Protected"}
                </td>
            </tr>
        `;
    }).join("");
}

document.getElementById("usersList").addEventListener(
    "click",
    function(event) {
        const button = event.target.closest("[data-delete-user]");
        if (!button || !isAdmin()) return;

        const username = button.dataset.deleteUser;

        if (username === "admin" || username === currentUser.username) {
            return;
        }

        if (!confirm(`Delete user ${username}?`)) return;

        const user = users.find(item => item.username === username);

        users = users.filter(item => item.username !== username);

        if (user?.role === "Technician") {
            tickets.forEach(ticket => {
                if (ticket.assignedTo === username) {
                    ticket.assignedTo = "";
                }
            });
        }

        logActivity(
            "User Deleted",
            `Deleted user account: ${username}`
        );

        saveData();
        renderAll();
    }
);


/* =========================================
   ACTIVITY LOG
========================================= */

function renderActivities() {
    const tbody = document.getElementById("activityList");
    const filter = document.getElementById("activityFilter").value;

    let data = activities;

    if (!isAdmin()) {
        data = data.filter(
            activity => activity.username === currentUser.username
        );
    }

    if (filter !== "All") {
        data = data.filter(
            activity => activity.action === filter
        );
    }

    if (!data.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4">No activity records found.</td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = data.map(activity => `
        <tr>
            <td>${escapeHTML(activity.username)}</td>
            <td>${escapeHTML(activity.action)}</td>
            <td>${escapeHTML(activity.details)}</td>
            <td>${escapeHTML(formatDate(activity.date))}</td>
        </tr>
    `).join("");
}

document.getElementById("activityFilter").addEventListener(
    "change", renderActivities
);


/* =========================================
   CSV EXPORT
========================================= */

document.getElementById("exportCsvBtn").addEventListener(
    "click",
    function() {
        if (!isAdmin()) return;

        const headers = [
            "Ticket ID",
            "Employee",
            "Title",
            "Category",
            "Priority",
            "Status",
            "Assigned To",
            "Description"
        ];

        const rows = tickets.map(ticket => [
            ticket.id,
            ticket.employee,
            ticket.title,
            ticket.category,
            ticket.priority,
            ticket.status,
            ticket.assignedTo,
            ticket.description
        ]);

        const escapeCsv = value =>
            `"${String(value ?? "").replace(/"/g, '""')}"`;

        const csv = [
            headers.map(escapeCsv).join(","),
            ...rows.map(row => row.map(escapeCsv).join(","))
        ].join("\n");

        downloadFile(
            "\uFEFF" + csv,
            "it-help-desk-tickets.csv",
            "text/csv;charset=utf-8;"
        );
    }
);


/* =========================================
   JSON BACKUP
========================================= */

document.getElementById("backupJsonBtn").addEventListener(
    "click",
    function() {
        if (!isAdmin()) return;

        const backup = {
            application: "IT Help Desk Management System",
            version: 25,
            exportedAt: new Date().toISOString(),
            tickets,
            activities
        };

        downloadFile(
            JSON.stringify(backup, null, 2),
            "it-help-desk-backup.json",
            "application/json"
        );

        document.getElementById("backupStatus").textContent =
            "Backup created successfully.";
    }
);

document.getElementById("restoreJsonBtn").addEventListener(
    "click",
    function() {
        if (isAdmin()) {
            document.getElementById("restoreJsonInput").click();
        }
    }
);

document.getElementById("restoreJsonInput").addEventListener(
    "change",
    async function() {
        if (!isAdmin()) return;

        const file = this.files[0];
        if (!file) return;

        try {
            const content = await file.text();
            const backup = JSON.parse(content);

            if (!backup || !Array.isArray(backup.tickets)) {
                throw new Error("Invalid backup format.");
            }

            const validTickets = backup.tickets.every(ticket =>
                ticket &&
                typeof ticket.id === "string" &&
                typeof ticket.title === "string" &&
                typeof ticket.employee === "string" &&
                typeof ticket.description === "string" &&
                ["Open", "In Progress", "Resolved", "Closed"]
                    .includes(ticket.status) &&
                ["Critical", "High", "Medium", "Low"]
                    .includes(ticket.priority)
            );

            if (!validTickets) {
                throw new Error("Backup contains invalid ticket data.");
            }

            const confirmed = confirm(
                "Restore this backup? Current tickets and activity records will be replaced."
            );

            if (!confirmed) return;

            tickets = backup.tickets.map(ticket => ({
                ...ticket,
                comments: Array.isArray(ticket.comments)
                    ? ticket.comments.filter(comment =>
                        comment &&
                        typeof comment.text === "string" &&
                        typeof comment.username === "string"
                    ).map(comment => ({
                        ...comment,
                        text: comment.text.slice(0, 1000)
                    }))
                    : [],
                assignedTo: typeof ticket.assignedTo === "string"
                    ? ticket.assignedTo
                    : "",
                createdBy: typeof ticket.createdBy === "string"
                    ? ticket.createdBy
                    : ""
            }));

            activities = Array.isArray(backup.activities)
                ? backup.activities
                : [];

            saveData();
            renderAll();

            document.getElementById("backupStatus").textContent =
                "Backup restored successfully.";

        } catch (error) {
            alert("Unable to restore backup: " + error.message);
        } finally {
            this.value = "";
        }
    }
);


/* =========================================
   DOWNLOAD HELPER
========================================= */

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


/* =========================================
   START APPLICATION
========================================= */

restoreSession();
