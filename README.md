# IT Help Desk Management System

A responsive, role-based IT Help Desk web application built with **HTML5, CSS3, JavaScript, and Browser Local Storage**. Create, assign, track, comment on, export, and analyze IT support tickets with no backend required.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-14264b?style=for-the-badge)](https://hemanthhemu7.github.io/it-help-desk-management-system/)
[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](#technology-stack)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](#technology-stack)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](#technology-stack)

## Demo Accounts

| Role | Username | Password | Access Level |
| :--- | :--- | :--- | :--- |
| Administrator | `admin` | `admin123` | Full workspace, user management, ticket assignment, backup/restore, reports |
| Employee | `employee` | `employee123` | Create & manage own tickets, comment, view own activity |
| Technician | `technician` | `tech123` | View & update status of assigned tickets, comment |

> **Note:** This is a client-side demo application. Do not use it to store real passwords or confidential production data.

## Key Features

- **Dashboard Overview** — Total, Open, In Progress, Resolved, Closed, and Unread Alert stats, priority breakdown bars, resolution percentage, technician workload, and recent tickets
- **Ticket Management** — Create, edit, delete (admin), assign technicians (admin), search, and filter by status and priority
- **Ticket Details & Comments** — Modal view with metadata, role-gated status updates, and threaded conversation comments
- **Priority & Status Tracking** — Priorities (`Critical`, `High`, `Medium`, `Low`) and statuses (`Open`, `In Progress`, `Resolved`, `Closed`)
- **Notifications & Activity Log** — Unread alerts badge, mark-all-read / clear actions, and searchable audit trail
- **Reports & Analytics** — Date-range filtering, monthly ticket trends, priority/status analysis, employee & technician tables, printable report view, and CSV export
- **User Management (Admin)** — Add, edit, and delete employee, technician, and admin accounts
- **CSV Export & Admin JSON Backup / Restore** — Download tickets/reports as CSV and back up or restore full workspace state

## Enterprise v2.0 Upgrades

- **ITIL SLA Engine** — Automatic priority-based SLA deadlines (`Critical: 4h`, `High: 8h`, `Medium: 24h`, `Low: 72h`), live status badges (`On Track`, `Due Soon`, `SLA Breached`, `SLA Met`), and Dashboard SLA Compliance % KPI cards
- **Drag-and-Drop Kanban Board** — Toggle between **Table** and **Kanban** views on the Tickets page with drag-and-drop status transitions synced to Local Storage
- **Self-Service Knowledge Base** — Searchable IT troubleshooting guides with ticket-deflection **Solved** counters and one-click **Create Ticket** pre-fill
- **Command Palette (`Ctrl + K` / `⌘ + K`)** — Quick keyboard navigation across pages, theme toggle, and live ticket search
- **Dark Mode Toggle** — Persistent corporate slate/navy dark theme
- **One-Click Demo Role Auto-Fill** — Instant **Use Admin / Use Employee / Use Tech** buttons on the login screen

## Technology Stack

| Technology | Purpose |
| :--- | :--- |
| HTML5 | Semantic UI markup & accessible modals |
| CSS3 | Corporate dashboard theme & responsive layout |
| JavaScript (ES6+) | Role-based workflows, analytics, CSV export, backup/restore |
| Local Storage / Session Storage | Client-side data persistence and demo session state |
| GitHub Pages | Live hosting |

## Project Structure

```text
it-help-desk-management-system/
├── index.html
├── style.css
├── script.js
├── LICENSE
└── README.md
```

## Run Locally

```bash
git clone https://github.com/Hemanthhemu7/it-help-desk-management-system.git
cd it-help-desk-management-system
```

Open `index.html` in any modern web browser.

## Live Demo

https://hemanthhemu7.github.io/it-help-desk-management-system/

## Limitations

- Data is stored locally in the browser and does not sync across devices.
- Clearing browser storage deletes saved tickets and users.
- Authentication is simulated on the client side for demonstration purposes.

## Author

**Hemanth M** — Final-year BCA Student, University of Mysore

- GitHub: [github.com/Hemanthhemu7](https://github.com/Hemanthhemu7)
- Portfolio: [hemanthhemu7.github.io](https://hemanthhemu7.github.io)

## License

This project is licensed under the [MIT License](LICENSE).
