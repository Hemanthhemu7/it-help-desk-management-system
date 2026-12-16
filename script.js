
"use strict";

/* =====================================
   STORAGE
===================================== */

const TICKET_KEY = "itHelpDeskTickets";
const ACTIVITY_KEY = "itHelpDeskActivityLog";
const USER_KEY = "itHelpDeskUsers";

let tickets = [];
let activities = [];
let users = [];
let currentUser = null;

function readStorage(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return value === null ? fallback : value;
    } catch {
        return fallback;
    }
}

function saveTickets() {
    localStorage.setItem(TICKET_KEY, JSON.stringify(tickets));
}

function saveActivities() {
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activities));
}

function saveUsers() {
    localStorage.setItem(USER_KEY, JSON.stringify(users));
}

function initializeStorage() {
    tickets = readStorage(TICKET_KEY, []);
    activities = readStorage(ACTIVITY_KEY, []);
    users = readStorage(USER_KEY, null);

    if (!Array.isArray(tickets)) tickets = [];
    if (!Array.isArray(activities)) activities = [];

    if (!Array.isArray(users)) {
        users = [
            { username: "admin", password: "admin123", role: "admin" },
            { username: "employee", password: "employee123", role: "employee" },
            { username: "technician", password: "tech123", role: "technician" }
        ];
        saveUsers();
    }

    // Add the technician demo account if the previous lesson's
    // user list already exists.
    if (!users.some(user => user.username === "technician")) {
        users.push({
            username: "technician",
            password: "tech123",
            role: "technician"
        });
        saveUsers();
    }

    // Keep older ticket records compatible with the new version.
    tickets = tickets.map(ticket => ({
        ...ticket,
        assignedTo: ticket.assignedTo || ""
    }));

    saveTickets();
}

initializeStorage();

/* =====================================
   HELPERS
===================================== */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function makeId() {
    return "TKT-" + Date.now() + "-" +
        Math.floor(Math.random() * 1000);
}

function isAdmin() {
    return currentUser && currentUser.role === "admin";
}

function isEmployee() {
    return currentUser && currentUser.role === "employee";
}

function isTechnician() {
    return currentUser && currentUser.role === "technician";
}

function getTechnicians() {
    return users.filter(user => user.role === "technician");
}

function getTicketById(id) {
    return tickets.find(ticket => ticket.id === id);
}

function logActivity(action, details) {
    if (!currentUser) return;

    activities.unshift({
        id: Date.now() + Math.random(),
        date: new Date().toISOString(),
        username: currentUser.username,
        action,
        details
    });

    activities = activities.slice(0, 500);
    saveActivities();
    renderActivities();
}

function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();

    URL.revokeObjectURL(url);
}

/* =====================================
   LOGIN
===================================== */

const loginScreen = document.getElementById("loginScreen");
const appScreen = document.getElementById("appScreen");
const loginForm = document.getElementById("loginForm");

document.getElementById("togglePassword").addEventListener("click", () => {
    const password = document.getElementById("loginPassword");
    const button = document.getElementById("togglePassword");

    password.type = password.type === "password" ? "text" : "password";
    button.textContent = password.type === "password" ? "Show" : "Hide";
});

loginForm.addEventListener("submit", event => {
    event.preventDefault();

    const username = document.getElementById("loginUsername")
        .value.trim();

    const password = document.getElementById("loginPassword").value;

    const user = users.find(item =>
        item.username.toLowerCase() === username.toLowerCase() &&
        item.password === password
    );

    if (!user) {
        document.getElementById("loginError").textContent =
            "Invalid username or password.";
        return;
    }

    currentUser = {
        username: user.username,
        role: user.role
    };

    sessionStorage.setItem(
        "itHelpDeskCurrentUser",
        JSON.stringify(currentUser)
    );

    document.getElementById("loginError").textContent = "";
    showApplication();
});

function showApplication() {
    if (!currentUser) return;

    loginScreen.classList.add("hidden");
    appScreen.classList.remove("hidden");

    document.getElementById("currentUser").textContent =
        currentUser.username;

    document.getElementById("sidebarUser").textContent =
        "Logged in: " + currentUser.username;

    document.getElementById("currentRole").textContent =
        currentUser.role.toUpperCase();

    // Show admin-only areas only to Admin.
    document.querySelectorAll(".admin-only").forEach(element => {
        element.classList.toggle("hidden", !isAdmin());
    });

    // Employees and technicians do not create tickets in this lesson.
    document.querySelector(".create-ticket-section")
        .classList.toggle("hidden", isTechnician());

    document.getElementById("employeeName").readOnly = isEmployee();

    if (isEmployee()) {
        document.getElementById("employeeName").value =
            currentUser.username;
    }

    showPage("dashboardPage");
    renderAll();
}

document.getElementById("logoutBtn").addEventListener("click", () => {
    sessionStorage.removeItem("itHelpDeskCurrentUser");
    currentUser = null;

    appScreen.classList.add("hidden");
    loginScreen.classList.remove("hidden");
    loginForm.reset();

    document.getElementById("loginError").textContent = "";
});

/* Restore existing browser session */
try {
    const savedUser = JSON.parse(
        sessionStorage.getItem("itHelpDeskCurrentUser")
    );

    if (savedUser) {
        const validUser = users.find(user =>
            user.username === savedUser.username &&
            user.role === savedUser.role
        );

        if (validUser) {
            currentUser = {
                username: validUser.username,
                role: validUser.role
            };
            showApplication();
        }
    }
} catch {
    sessionStorage.removeItem("itHelpDeskCurrentUser");
}

/* =====================================
   NAVIGATION
===================================== */

const pageNames = {
    dashboardPage: "Dashboard",
    ticketsPage: "Ticket Management",
    usersPage: "Manage Users",
    activityPage: "Activity Log"
};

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

    document.getElementById("pageHeading").textContent =
        pageNames[pageId] || "Dashboard";

    if (pageId === "usersPage") renderUsers();
    if (pageId === "activityPage") renderActivities();
}

document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.page);
    });
});

/* =====================================
   ROLE-BASED TICKET VISIBILITY
===================================== */

function visibleTickets() {
    if (isAdmin()) {
        return tickets;
    }

    if (isEmployee()) {
        return tickets.filter(ticket =>
            ticket.createdBy === currentUser.username
        );
    }

    if (isTechnician()) {
        return tickets.filter(ticket =>
            ticket.assignedTo === currentUser.username
        );
    }

    return [];
}

/* =====================================
   CREATE AND EDIT TICKETS
===================================== */

const ticketForm = document.getElementById("ticketForm");

ticketForm.addEventListener("submit", event => {
    event.preventDefault();

    if (isTechnician()) {
        alert("Technicians cannot create tickets.");
        return;
    }

    const editingId =
        document.getElementById("editingTicketId").value;

    if (editingId && !isAdmin()) {
        alert("Only administrators can edit tickets.");
        return;
    }

    const employee = document.getElementById("employeeName")
        .value.trim();

    const title = document.getElementById("issueTitle")
        .value.trim();

    const category = document.getElementById("category").value;
    const priority = document.getElementById("priority").value;

    const description = document.getElementById("description")
        .value.trim();

    if (!employee || !title || !category || !priority || !description) {
        alert("Please complete all ticket fields.");
        return;
    }

    if (editingId) {
        const ticket = getTicketById(editingId);
        if (!ticket) return;

        ticket.employee = employee;
        ticket.title = title;
        ticket.category = category;
        ticket.priority = priority;
        ticket.description = description;
        ticket.updatedAt = new Date().toISOString();

        saveTickets();
        logActivity("Updated", "Updated ticket " + ticket.id);
        alert("Ticket updated successfully.");

    } else {
        const ticket = {
            id: makeId(),
            employee,
            title,
            category,
            priority,
            description,
            status: "Open",
            createdBy: currentUser.username,
            createdByRole: currentUser.role,
            assignedTo: "",
            createdAt: new Date().toISOString()
        };

        tickets.unshift(ticket);
        saveTickets();

        logActivity("Created", "Created ticket " + ticket.id);
        alert("Ticket created successfully.");
    }

    resetTicketForm();
    renderAll();
});

function resetTicketForm() {
    ticketForm.reset();
    document.getElementById("editingTicketId").value = "";

    document.getElementById("ticketSubmitBtn").textContent =
        "Create Ticket";

    document.getElementById("cancelEditBtn")
        .classList.add("hidden");

    if (isEmployee()) {
        document.getElementById("employeeName").value =
            currentUser.username;
    }
}

document.getElementById("cancelEditBtn").addEventListener("click", () => {
    resetTicketForm();
});

function editTicket(id) {
    if (!isAdmin()) {
        alert("Only administrators can edit tickets.");
        return;
    }

    const ticket = getTicketById(id);
    if (!ticket) return;

    document.getElementById("editingTicketId").value = ticket.id;
    document.getElementById("employeeName").value = ticket.employee;
    document.getElementById("issueTitle").value = ticket.title;
    document.getElementById("category").value = ticket.category;
    document.getElementById("priority").value = ticket.priority;
    document.getElementById("description").value = ticket.description;

    document.getElementById("ticketSubmitBtn").textContent =
        "Update Ticket";

    document.getElementById("cancelEditBtn")
        .classList.remove("hidden");

    showPage("ticketsPage");
}

function viewTicket(id) {
    const ticket = getTicketById(id);
    if (!ticket) return;

    if (!visibleTickets().some(item => item.id === id)) {
        alert("You cannot view this ticket.");
        return;
    }

    alert(
        "Ticket ID: " + ticket.id +
        "\nEmployee: " + ticket.employee +
        "\nIssue: " + ticket.title +
        "\nCategory: " + ticket.category +
        "\nPriority: " + ticket.priority +
        "\nStatus: " + ticket.status +
        "\nAssigned Technician: " + (ticket.assignedTo || "Unassigned") +
        "\nCreated By: " + (ticket.createdBy || "Legacy ticket") +
        "\nDescription: " + ticket.description
    );
}

function deleteTicket(id) {
    if (!isAdmin()) {
        alert("Only administrators can delete tickets.");
        return;
    }

    const ticket = getTicketById(id);
    if (!ticket) return;

    if (!confirm("Are you sure you want to delete " + id + "?")) {
        return;
    }

    tickets = tickets.filter(item => item.id !== id);
    saveTickets();

    logActivity("Deleted", "Deleted ticket " + id);
    renderAll();
}

/* =====================================
   TECHNICIAN ASSIGNMENT
===================================== */

function assignTechnician(ticketId, technicianUsername) {
    if (!isAdmin()) {
        alert("Only administrators can assign tickets.");
        renderTickets();
        return;
    }

    const ticket = getTicketById(ticketId);
    if (!ticket) return;

    const oldTechnician = ticket.assignedTo || "Unassigned";

    if (technicianUsername &&
        !users.some(user =>
            user.username === technicianUsername &&
            user.role === "technician"
        )) {
        alert("Selected technician account was not found.");
        renderTickets();
        return;
    }

    ticket.assignedTo = technicianUsername;
    ticket.updatedAt = new Date().toISOString();

    saveTickets();

    const newTechnician = technicianUsername || "Unassigned";

    logActivity(
        "Ticket Assigned",
        ticket.id + ": " + oldTechnician + " → " + newTechnician
    );

    renderAll();
}

function changeTicketStatus(id, newStatus) {
    const allowedStatuses = [
        "Open", "In Progress", "Resolved", "Closed"
    ];

    if (!allowedStatuses.includes(newStatus)) {
        renderTickets();
        return;
    }

    const ticket = getTicketById(id);
    if (!ticket) return;

    // Admin can update any ticket.
    // Technician can update only a ticket assigned to them.
    if (!isAdmin() &&
        !(isTechnician() && ticket.assignedTo === currentUser.username)) {
        alert("You do not have permission to change this ticket.");
        renderTickets();
        return;
    }

    const oldStatus = ticket.status;
    if (oldStatus === newStatus) return;

    ticket.status = newStatus;
    ticket.updatedAt = new Date().toISOString();

    saveTickets();

    logActivity(
        "Status Changed",
        ticket.id + ": " + oldStatus + " → " + newStatus
    );

    renderAll();
}

/* =====================================
   TICKET TABLE
===================================== */

function statusClass(status) {
    return "status-" + String(status)
        .toLowerCase().replace(/\s+/g, "-");
}

function renderTickets() {
    const search = document.getElementById("searchInput")
        .value.toLowerCase();

    const filter = document.getElementById("filterStatus").value;

    const filtered = visibleTickets().filter(ticket => {
        const matchesSearch = [
            ticket.id,
            ticket.employee,
            ticket.title,
            ticket.category,
            ticket.priority,
            ticket.status,
            ticket.assignedTo,
            ticket.createdBy
        ].join(" ").toLowerCase().includes(search);

        const matchesStatus =
            filter === "All" || ticket.status === filter;

        return matchesSearch && matchesStatus;
    });

    document.getElementById("ticketSummary").textContent =
        "Showing " + filtered.length + " of " +
        visibleTickets().length + " tickets";

    const list = document.getElementById("ticketList");

    if (!filtered.length) {
        list.innerHTML =
            '<tr><td colspan="9" class="empty-message">No tickets found.</td></tr>';
        return;
    }

    const technicians = getTechnicians();

    list.innerHTML = filtered.map(ticket => {
        let statusControl;

        if (isAdmin() || isTechnician()) {
            statusControl = `
                <select class="assign-select"
                    onchange="changeTicketStatus('${escapeHTML(ticket.id)}', this.value)">
                    ${["Open", "In Progress", "Resolved", "Closed"].map(status =>
                        `<option value="${status}"
                            ${ticket.status === status ? "selected" : ""}>
                            ${status}
                        </option>`
                    ).join("")}
                </select>
            `;
        } else {
            statusControl = `
                <span class="status ${statusClass(ticket.status)}">
                    ${escapeHTML(ticket.status)}
                </span>
            `;
        }

        let assignmentControl;

        if (isAdmin()) {
            assignmentControl = `
                <select class="assign-select"
                    onchange="assignTechnician('${escapeHTML(ticket.id)}', this.value)">
                    <option value="">Unassigned</option>
                    ${technicians.map(technician => `
                        <option value="${escapeHTML(technician.username)}"
                            ${ticket.assignedTo === technician.username ? "selected" : ""}>
                            ${escapeHTML(technician.username)}
                        </option>
                    `).join("")}
                </select>
            `;
        } else {
            assignmentControl =
                escapeHTML(ticket.assignedTo || "Unassigned");
        }

        const adminActions = isAdmin()
            ? `
                <button class="action-btn edit-btn"
                    onclick="editTicket('${escapeHTML(ticket.id)}')">
                    Edit
                </button>
                <button class="action-btn delete-btn"
                    onclick="deleteTicket('${escapeHTML(ticket.id)}')">
                    Delete
                </button>
            `
            : "";

        return `
            <tr>
                <td>${escapeHTML(ticket.id)}</td>
                <td>${escapeHTML(ticket.employee)}</td>
                <td>${escapeHTML(ticket.title)}</td>
                <td>${escapeHTML(ticket.category)}</td>
                <td>${escapeHTML(ticket.priority)}</td>
                <td>${statusControl}</td>
                <td>${assignmentControl}</td>
                <td>${escapeHTML(ticket.createdBy || "Legacy")}</td>
                <td>
                    <button class="action-btn view-btn"
                        onclick="viewTicket('${escapeHTML(ticket.id)}')">
                        View
                    </button>
                    ${adminActions}
                </td>
            </tr>
        `;
    }).join("");
}

document.getElementById("searchInput")
    .addEventListener("input", renderTickets);

document.getElementById("filterStatus")
    .addEventListener("change", renderTickets);

/* =====================================
   DASHBOARD
===================================== */

function renderDashboard() {
    const list = visibleTickets();

    const count = status =>
        list.filter(ticket => ticket.status === status).length;

    document.getElementById("totalCount").textContent = list.length;
    document.getElementById("openCount").textContent = count("Open");
    document.getElementById("progressCount").textContent =
        count("In Progress");
    document.getElementById("resolvedCount").textContent =
        count("Resolved");
    document.getElementById("closedCount").textContent =
        count("Closed");

    ["Critical", "High", "Medium", "Low"].forEach(priority => {
        const total = list.filter(ticket =>
            ticket.priority === priority
        ).length;

        const key = priority.toLowerCase();

        document.getElementById(key + "Count").textContent = total;
        document.getElementById(key + "Bar").style.width =
            (list.length ? total / list.length * 100 : 0) + "%";
    });

    const completed = count("Resolved") + count("Closed");
    const rate = list.length
        ? Math.round(completed / list.length * 100)
        : 0;

    document.getElementById("completionBar").style.width = rate + "%";
    document.getElementById("completionText").textContent =
        rate + "% completed";

    const recent = list.slice(0, 5);

    document.getElementById("recentTickets").innerHTML =
        recent.length
            ? recent.map(ticket => `
                <tr>
                    <td>${escapeHTML(ticket.id)}</td>
                    <td>${escapeHTML(ticket.employee)}</td>
                    <td>${escapeHTML(ticket.title)}</td>
                    <td>
                        <span class="status ${statusClass(ticket.status)}">
                            ${escapeHTML(ticket.status)}
                        </span>
                    </td>
                    <td>${escapeHTML(ticket.assignedTo || "Unassigned")}</td>
                </tr>
            `).join("")
            : '<tr><td colspan="5" class="empty-message">No tickets yet.</td></tr>';

    if (isAdmin()) {
        const technicians = getTechnicians();

        document.getElementById("technicianCount").textContent =
            technicians.length;

        document.getElementById("assignedCount").textContent =
            tickets.filter(ticket => ticket.assignedTo).length;

        document.getElementById("unassignedCount").textContent =
            tickets.filter(ticket => !ticket.assignedTo).length;

        const workload = document.getElementById("technicianWorkload");

        workload.innerHTML = technicians.length
            ? technicians.map(technician => {
                const assigned = tickets.filter(ticket =>
                    ticket.assignedTo === technician.username
                );

                return `
                    <tr>
                        <td>${escapeHTML(technician.username)}</td>
                        <td>${assigned.length}</td>
                        <td>${assigned.filter(ticket =>
                            ticket.status === "In Progress"
                        ).length}</td>
                        <td>${assigned.filter(ticket =>
                            ticket.status === "Resolved" ||
                            ticket.status === "Closed"
                        ).length}</td>
                    </tr>
                `;
            }).join("")
            : '<tr><td colspan="4" class="empty-message">No technicians created yet.</td></tr>';
    } else {
        document.getElementById("technicianWorkload").innerHTML =
            '<tr><td colspan="4" class="empty-message">Admin-only information.</td></tr>';
    }
}

/* =====================================
   USER MANAGEMENT
===================================== */

document.getElementById("userForm").addEventListener("submit", event => {
    event.preventDefault();

    if (!isAdmin()) return;

    const username = document.getElementById("newUsername")
        .value.trim();

    const password = document.getElementById("newUserPassword").value;
    const role = document.getElementById("newUserRole").value;

    if (username.length < 3 || password.length < 6) {
        alert("Username must have at least 3 characters and password at least 6.");
        return;
    }

    if (!["admin", "employee", "technician"].includes(role)) {
        alert("Invalid user role.");
        return;
    }

    if (users.some(user =>
        user.username.toLowerCase() === username.toLowerCase()
    )) {
        alert("This username already exists.");
        return;
    }

    users.push({ username, password, role });
    saveUsers();

    logActivity(
        "User Created",
        "Created " + role + " account: " + username
    );

    event.target.reset();
    renderUsers();
    renderDashboard();

    alert("User account created successfully.");
});

function renderUsers() {
    if (!isAdmin()) return;

    const list = document.getElementById("userList");

    list.innerHTML = users.map(user => {
        const protectedUser =
            user.username === currentUser.username ||
            (user.username === "admin" && user.role === "admin");

        const action = protectedUser
            ? "<span>Protected</span>"
            : `<button class="action-btn delete-btn"
                onclick="deleteUser('${escapeHTML(user.username)}')">
                Delete
               </button>`;

        return `
            <tr>
                <td>${escapeHTML(user.username)}</td>
                <td>${escapeHTML(user.role.toUpperCase())}</td>
                <td>${action}</td>
            </tr>
        `;
    }).join("");
}

function deleteUser(username) {
    if (!isAdmin()) return;

    if (username === currentUser.username || username === "admin") {
        alert("This account cannot be deleted.");
        return;
    }

    const user = users.find(item => item.username === username);
    if (!user) return;

    if (!confirm("Delete account " + username + "?")) return;

    users = users.filter(item => item.username !== username);

    // Remove assignments belonging to the deleted technician.
    if (user.role === "technician") {
        tickets.forEach(ticket => {
            if (ticket.assignedTo === username) {
                ticket.assignedTo = "";
            }
        });
        saveTickets();
    }

    saveUsers();

    logActivity("User Deleted", "Deleted account: " + username);

    renderUsers();
    renderAll();
}

/* =====================================
   ACTIVITY LOG
===================================== */

function renderActivities() {
    if (!currentUser) return;

    const search = document.getElementById("activitySearch")
        .value.toLowerCase();

    const filter = document.getElementById("activityFilter").value;

    const visible = isAdmin()
        ? activities
        : activities.filter(item =>
            item.username === currentUser.username
        );

    const filtered = visible.filter(item => {
        const matchesSearch = [
            item.username,
            item.action,
            item.details
        ].join(" ").toLowerCase().includes(search);

        const matchesFilter =
            filter === "All" || item.action === filter;

        return matchesSearch && matchesFilter;
    });

    document.getElementById("activityList").innerHTML =
        filtered.length
            ? filtered.map(item => `
                <tr>
                    <td>${escapeHTML(new Date(item.date).toLocaleString())}</td>
                    <td>${escapeHTML(item.username)}</td>
                    <td>${escapeHTML(item.action)}</td>
                    <td>${escapeHTML(item.details)}</td>
                </tr>
            `).join("")
            : '<tr><td colspan="4" class="empty-message">No activity found.</td></tr>';
}

document.getElementById("activitySearch")
    .addEventListener("input", renderActivities);

document.getElementById("activityFilter")
    .addEventListener("change", renderActivities);

/* =====================================
   CSV EXPORT
===================================== */

document.getElementById("exportCsvBtn").addEventListener("click", () => {
    if (!isAdmin()) return;

    const headers = [
        "Ticket ID", "Employee", "Issue", "Category",
        "Priority", "Status", "Assigned Technician",
        "Created By", "Description"
    ];

    function csvValue(value) {
        let text = String(value ?? "");

        if (/^[=+\-@\t\r]/.test(text)) {
            text = "'" + text;
        }

        return '"' + text.replace(/"/g, '""') + '"';
    }

    const rows = tickets.map(ticket => [
        ticket.id,
        ticket.employee,
        ticket.title,
        ticket.category,
        ticket.priority,
        ticket.status,
        ticket.assignedTo || "",
        ticket.createdBy || "",
        ticket.description
    ]);

    const csv = [headers, ...rows]
        .map(row => row.map(csvValue).join(","))
        .join("\n");

    downloadFile(
        csv,
        "it-helpdesk-tickets.csv",
        "text/csv;charset=utf-8;"
    );
});

/* =====================================
   JSON BACKUP AND RESTORE
===================================== */

document.getElementById("backupJsonBtn").addEventListener("click", () => {
    if (!isAdmin()) return;

    const backup = {
        version: 2,
        exportedAt: new Date().toISOString(),
        tickets,
        activities
    };

    downloadFile(
        JSON.stringify(backup, null, 2),
        "it-helpdesk-backup.json",
        "application/json"
    );

    document.getElementById("backupStatus").textContent =
        "Backup downloaded successfully.";
});

document.getElementById("restoreJsonBtn").addEventListener("click", () => {
    if (isAdmin()) {
        document.getElementById("restoreJsonInput").click();
    }
});

document.getElementById("restoreJsonInput")
    .addEventListener("change", async event => {
        if (!isAdmin()) return;

        const file = event.target.files[0];
        if (!file) return;

        try {
            const backup = JSON.parse(await file.text());

            const restoredTickets = Array.isArray(backup)
                ? backup
                : backup.tickets;

            const restoredActivities = Array.isArray(backup.activities)
                ? backup.activities
                : [];

            if (!Array.isArray(restoredTickets)) {
                throw new Error("Invalid backup format.");
            }

            const validStatuses = [
                "Open", "In Progress", "Resolved", "Closed"
            ];

            const validPriorities = [
                "Critical", "High", "Medium", "Low"
            ];

            const validTickets = restoredTickets.filter(ticket =>
                ticket &&
                typeof ticket.id === "string" &&
                typeof ticket.employee === "string" &&
                typeof ticket.title === "string" &&
                typeof ticket.description === "string" &&
                validStatuses.includes(ticket.status) &&
                validPriorities.includes(ticket.priority)
            );

            if (validTickets.length !== restoredTickets.length) {
                throw new Error("Backup contains invalid ticket records.");
            }

            if (!confirm("Restore backup? Current ticket and activity data will be replaced.")) {
                event.target.value = "";
                return;
            }

            tickets = validTickets.map(ticket => ({
                ...ticket,
                assignedTo: ticket.assignedTo || ""
            }));

            activities = restoredActivities.filter(item =>
                item &&
                typeof item.username === "string" &&
                typeof item.action === "string" &&
                typeof item.details === "string"
            ).slice(0, 500);

            saveTickets();
            saveActivities();

            logActivity(
                "Backup Restored",
                "Restored ticket and activity backup."
            );

            renderAll();

            document.getElementById("backupStatus").textContent =
                "Backup restored successfully.";

            alert("Backup restored successfully.");

        } catch (error) {
            alert("Could not restore backup: " + error.message);
        }

        event.target.value = "";
    });

/* =====================================
   RENDER ALL
===================================== */

function renderAll() {
    if (!currentUser) return;

    renderDashboard();
    renderTickets();
    renderActivities();

    if (isAdmin()) {
        renderUsers();
    }
}

/* =====================================
   INITIAL SETUP
===================================== */

if (currentUser) {
    showApplication();
}
