
let faultChart = null;
let alertChart = null;

// ===============================
// LEAFLET FIBRE NETWORK MAP
// ===============================

let sitesMap = null;
let siteMarkers = [];


async function loadSitesMap() {
    const mapContainer = document.getElementById("sitesMap");

    if (!mapContainer) return;

    try {
        // Fetch fibre sites and alerts
        const [sitesResponse, alertsResponse] = await Promise.all([
            fetch("/api/sites"),
            fetch("/api/alerts")
        ]);

        if (!sitesResponse.ok || !alertsResponse.ok) {
            throw new Error("Failed to load map data");
        }

        const sites = await sitesResponse.json();
        const alerts = await alertsResponse.json();

        // Keep sites with valid coordinates
        const mappedSites = sites.filter(site =>
            site.latitude !== null &&
            site.longitude !== null &&
            site.latitude !== "" &&
            site.longitude !== "" &&
            Number.isFinite(Number(site.latitude)) &&
            Number.isFinite(Number(site.longitude))
        );

        if (mappedSites.length === 0) {

            // Remove existing markers if the map has already been created
            if (sitesMap) {
                siteMarkers.forEach(marker => {
                    sitesMap.removeLayer(marker);
                });

                siteMarkers = [];
            } else {
                mapContainer.textContent =
                    "No fibre sites with geographical coordinates available.";
            }

            return;
        }

        // Initialise map only once
        if (!sitesMap) {

            mapContainer.textContent = "";

            sitesMap = L.map("sitesMap");

            L.tileLayer(
                "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
                {
                    attribution:
                        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                }
            ).addTo(sitesMap);
        }

        // Remove old markers
        siteMarkers.forEach(marker => {
            sitesMap.removeLayer(marker);
        });

        siteMarkers = [];

        const coordinates = [];

        mappedSites.forEach(site => {

            const latitude = Number(site.latitude);
            const longitude = Number(site.longitude);

            // Get alerts belonging to this fibre site
            const siteAlerts = alerts.filter(alert =>
                Number(alert.site_id) === Number(site.id) &&
                alert.user_verdict !== "Rejected"
            );

            // Determine site status
            let siteStatus = "Normal";
            let markerColor = "#16a34a";

            if (siteAlerts.some(alert => alert.status === "Detected")) {
                siteStatus = "Fault Detected";
                markerColor = "#dc2626";
            }
            else if (siteAlerts.some(alert => alert.status === "In Progress")) {
                siteStatus = "Being Resolved";
                markerColor = "#eab308";
            }

            // Create coloured marker
            const marker = L.circleMarker(
                [latitude, longitude],
                {
                    radius: 10,
                    fillColor: markerColor,
                    color: "#ffffff",
                    weight: 2,
                    opacity: 1,
                    fillOpacity: 0.9
                }
            ).addTo(sitesMap);

            // Popup information
            const popup = `
                <strong>${site.site_name || "Unnamed Site"}</strong>
                <br><br>

                <strong>Location:</strong>
                ${site.location || "-"}
                <br>

                <strong>Network Status:</strong>
                <span style="color:${markerColor}; font-weight:bold;">
                    ${siteStatus}
                </span>
                <br>

                <strong>Clients:</strong>
                ${site.client_count || 0}
                <br>

                <strong>Fibre Length:</strong>
                ${site.fibre_length_km ?? "-"} km
                <br>

                <strong>Coordinates:</strong>
                ${latitude}, ${longitude}
                <br><br>

                <strong>Active Alerts:</strong>
                ${siteAlerts.filter(a =>
                    a.status !== "Resolved"
                ).length}
            `;

            marker.bindPopup(popup);

            siteMarkers.push(marker);
            coordinates.push([latitude, longitude]);
        });

        // Fit map to site locations
        const bounds = L.latLngBounds(coordinates);

        sitesMap.fitBounds(bounds, {
            padding: [40, 40],
            maxZoom: 12
        });

        setTimeout(() => {
            sitesMap.invalidateSize();
        }, 200);

    } catch (error) {
        console.error("Error loading fibre network map:", error);

        mapContainer.innerHTML =
            "<p>Unable to load fibre network map.</p>";
    }
}


// ===============================
// DASHBOARD STATISTICS
// ===============================

async function loadDashboardStats() {
    try {
        const response = await fetch("/api/dashboard/stats");

        if (!response.ok) {
            throw new Error("Failed to load dashboard statistics");
        }

        const data = await response.json();

        document.getElementById("totalClients").textContent =
            data.totalClients;

        document.getElementById("totalSites").textContent =
            data.totalSites;

        document.getElementById("totalSignals").textContent =
            data.totalSignals;

        document.getElementById("activeAlerts").textContent =
            data.activeAlerts;

    } catch (error) {
        console.error("Failed to load dashboard statistics:", error);
    }
}

async function loadDashboardCharts() {
    try {
        const response = await fetch("/api/alerts");

        if (!response.ok) {
            throw new Error("Failed to load alert data");
        }

        const alerts = await response.json();

        const faultCounts = {};

        alerts.forEach(alert => {
            const fault = alert.fault_type || "Unknown";
            faultCounts[fault] = (faultCounts[fault] || 0) + 1;
        });

        const statusCounts = {
            "Detected": 0,
            "In Progress": 0,
            "Resolved": 0
        };

        alerts.forEach(alert => {
            const status = alert.status || "Detected";

            if (statusCounts[status] !== undefined) {
                statusCounts[status]++;
            }
        });

        if (faultChart) {
            faultChart.destroy();
        }

        if (alertChart) {
            alertChart.destroy();
        }

        const faultCanvas = document.getElementById("faultChart");

        if (faultCanvas) {
            faultChart = new Chart(faultCanvas, {
                type: "bar",
                data: {
                    labels: Object.keys(faultCounts),
                    datasets: [{
                        label: "Number of Alerts",
                        data: Object.values(faultCounts),
                        backgroundColor: "#2e8b57",
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                precision: 0
                            }
                        }
                    },
                    plugins: {
                        legend: {
                            display: false
                        }
                    }
                }
            });
        }

        const alertCanvas = document.getElementById("alertChart");

        if (alertCanvas) {
            alertChart = new Chart(alertCanvas, {
                type: "doughnut",
                data: {
                    labels: Object.keys(statusCounts),
                    datasets: [{
                        data: Object.values(statusCounts),
                        backgroundColor: ["#dc3545", "#f0ad4e", "#28a745"]
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: {
                            position: "bottom"
                        }
                    }
                }
            });
        }

    } catch (error) {
        console.error("Dashboard charts error:", error);
    }
}

// ===============================
// PAGE NAVIGATION
// ===============================

function showSection(sectionId) {
    const sections = document.querySelectorAll(".content-section");

    sections.forEach(section => {
        section.classList.add("hidden");
    });

    const selectedSection = document.getElementById(sectionId);

    if (selectedSection) {
        selectedSection.classList.remove("hidden");
    }

    if (sectionId === "clients") {
        loadClients();
    }

    if (sectionId === "sites") {
        loadSites();
        loadSitesMap();
        loadAssignmentSites();
    }

    if (sectionId === "signals") {
        loadSignalSites();
        loadSignals();
    }

    if (sectionId === "alerts") {
        loadAlerts();
    }
}

// ===============================
// START
// ===============================

loadDashboardStats();
loadDashboardCharts();

// ===============================
// LOAD CLIENTS
// ===============================

async function loadClients() {
    try {
        const response = await fetch("/api/clients");

        if (!response.ok) {
            throw new Error("Failed to load clients");
        }

        const clients = await response.json();

        const container = document.getElementById("clientsTable");

        if (!clients.length) {
            container.innerHTML = "<p>No clients found.</p>";
            return;
        }

        let table = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Client Name</th>
                        <th>Company</th>
                        <th>Phone</th>
                        <th>Email</th>
                        <th>Location</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
        `;

        clients.forEach(client => {
            table += `
                <tr>
                    <td>${client.id}</td>
                    <td>${client.name}</td>
                    <td>${client.company}</td>
                    <td>${client.phone || "-"}</td>
                    <td>${client.email || "-"}</td>
                    <td>${client.location || "-"}</td>
                    <td>
                        <button
                            class="edit-button"
                            onclick="editClient(${client.id})">
                            Edit
                        </button>

                        <button
                            class="delete-button"
                            onclick="deleteClient(${client.id})">
                            Delete
                        </button>
                    </td>
                </tr>
            `;
        });

        table += `
                </tbody>
            </table>
        `;

        container.innerHTML = table;

    } catch (error) {
        console.error("Failed to load clients:", error);

        document.getElementById("clientsTable").innerHTML =
            "<p>Unable to load clients.</p>";
    }
}

async function deleteClient(id) {
    const confirmDelete = confirm(
        "Are you sure you want to delete this client?"
    );

    if (!confirmDelete) return;

    try {
        const response = await fetch(`/api/clients/${id}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Failed to delete client.");
            return;
        }

        alert("Client deleted successfully.");

        loadClients();
        loadDashboardStats();

    } catch (error) {
        console.error("Error deleting client:", error);
        alert("Unable to connect to the server.");
    }
}

async function editClient(id) {
    try {
        const response = await fetch(`/api/clients/${id}`);
        const client = await response.json();

        if (!response.ok) {
            alert(client.error || "Unable to load client.");
            return;
        }

        document.getElementById("clientName").value = client.name;
        document.getElementById("clientCompany").value = client.company;
        document.getElementById("clientPhone").value = client.phone || "";
        document.getElementById("clientEmail").value = client.email || "";
        document.getElementById("clientLocation").value = client.location || "";

        document.getElementById("clientForm").classList.remove("hidden");
        document.getElementById("clientForm").dataset.editingId = id;

        document.querySelector("#clientForm h3").textContent =
            "Edit Client";

        document.querySelector(".save-button").textContent =
            "Update Client";

        document.querySelector(".save-button").onclick =
            updateClient;

    } catch (error) {
        console.error("Error loading client:", error);
        alert("Unable to connect to the server.");
    }
}

async function updateClient() {
    const id = document.getElementById("clientForm").dataset.editingId;

    const client = {
        name: document.getElementById("clientName").value,
        company: document.getElementById("clientCompany").value,
        phone: document.getElementById("clientPhone").value,
        email: document.getElementById("clientEmail").value,
        location: document.getElementById("clientLocation").value
    };

    if (!client.name || !client.company) {
        alert("Client name and company are required.");
        return;
    }

    try {
        const response = await fetch(`/api/clients/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(client)
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Failed to update client.");
            return;
        }

        alert("Client updated successfully.");

        resetClientForm();
        loadClients();
        loadDashboardStats();

    } catch (error) {
        console.error("Error updating client:", error);
        alert("Unable to connect to the server.");
    }
}

function resetClientForm() {
    document.getElementById("clientForm").classList.add("hidden");

    document.getElementById("clientForm").removeAttribute("data-editing-id");

    document.querySelector("#clientForm h3").textContent =
        "Add New Client";

    document.querySelector(".save-button").textContent =
        "Save Client";

    document.querySelector(".save-button").onclick =
        addClient;

    document.getElementById("clientName").value = "";
    document.getElementById("clientCompany").value = "";
    document.getElementById("clientPhone").value = "";
    document.getElementById("clientEmail").value = "";
    document.getElementById("clientLocation").value = "";
}

// ===============================
// CLIENT FORM
// ===============================

function showClientForm() {
    document.getElementById("clientForm").classList.remove("hidden");
}

function hideClientForm() {
    resetClientForm();
}

// ===============================
// ADD CLIENT
// ===============================

async function addClient() {
    const client = {
        name: document.getElementById("clientName").value,
        company: document.getElementById("clientCompany").value,
        phone: document.getElementById("clientPhone").value,
        email: document.getElementById("clientEmail").value,
        location: document.getElementById("clientLocation").value
    };

    if (!client.name || !client.company) {
        alert("Client name and company are required.");
        return;
    }

    try {
        const response = await fetch("/api/clients", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(client)
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Failed to add client.");
            return;
        }

        alert("Client added successfully.");

        hideClientForm();

        document.getElementById("clientName").value = "";
        document.getElementById("clientCompany").value = "";
        document.getElementById("clientPhone").value = "";
        document.getElementById("clientEmail").value = "";
        document.getElementById("clientLocation").value = "";

        loadClients();
        loadDashboardStats();

    } catch (error) {
        console.error("Error adding client:", error);
        alert("Unable to connect to the server.");
    }
}

// ===============================
// FIBRE SITE FORM - CLIENT SEARCH
// ===============================

let siteClientSearchTimer = null;
let siteClientSearchRequest = 0;

function showSiteForm() {
    document.getElementById("siteForm").classList.remove("hidden");

    document.getElementById("siteClientSearch").value = "";
    document.getElementById("siteClient").value = "";
    document.getElementById("siteClientResults").innerHTML = "";
    document.getElementById("selectedSiteClient").textContent = "";
}

function hideSiteForm() {
    document.getElementById("siteForm").classList.add("hidden");

    clearTimeout(siteClientSearchTimer);
    siteClientSearchRequest++;
}

// Search clients as the user types
function searchSiteClients() {
    const searchInput = document.getElementById("siteClientSearch");
    const resultsDiv = document.getElementById("siteClientResults");
    const hiddenInput = document.getElementById("siteClient");
    const selectedLabel = document.getElementById("selectedSiteClient");

    const query = searchInput.value.trim();

    const requestNumber = ++siteClientSearchRequest;

    clearTimeout(siteClientSearchTimer);

    // Clear any previous selection when the search changes
    hiddenInput.value = "";
    selectedLabel.textContent = "";

    if (query.length < 2) {
        resultsDiv.innerHTML = "";
        return;
    }

    resultsDiv.textContent = "Searching clients...";

    siteClientSearchTimer = setTimeout(async () => {
        try {
            const response = await fetch(
                `/api/clients/search?q=${encodeURIComponent(query)}`
            );

            if (!response.ok) {
                throw new Error("Client search failed");
            }

            const clients = await response.json();

            // Ignore results from an older search
            if (requestNumber !== siteClientSearchRequest) {
                return;
            }

            resultsDiv.innerHTML = "";

            if (!clients.length) {
                resultsDiv.textContent = "No matching clients found.";
                return;
            }

            clients.forEach(client => {
                const option = document.createElement("button");

                option.type = "button";
                option.textContent =
                    `${client.company} - ${client.name}`;

                option.style.display = "block";
                option.style.width = "100%";
                option.style.padding = "10px";
                option.style.textAlign = "left";
                option.style.background = "white";
                option.style.color = "#222";
                option.style.border = "1px solid #ddd";
                option.style.cursor = "pointer";

                option.addEventListener("click", () => {
                    hiddenInput.value = client.id;

                    searchInput.value =
                        `${client.company} - ${client.name}`;

                    selectedLabel.textContent =
                        "Selected client: " + client.company;

                    resultsDiv.innerHTML = "";
                });

                resultsDiv.appendChild(option);
            });

        } catch (error) {
            if (requestNumber !== siteClientSearchRequest) {
                return;
            }

            console.error("Client search error:", error);
            resultsDiv.textContent = "Unable to search clients.";
        }
    }, 350);
}

// ===============================
// ADD FIBRE SITE
// ===============================

async function addSite() {
    const site = {
        client_id: document.getElementById("siteClient").value,
        site_name: document.getElementById("siteName").value,
        location: document.getElementById("siteLocation").value,
        latitude: document.getElementById("siteLatitude").value,
        longitude: document.getElementById("siteLongitude").value,
        fibre_length_km: document.getElementById("siteLength").value
    };

    if (!site.client_id || !site.site_name || !site.location) {
        alert("Client, site name and location are required.");
        return;
    }

    try {
        const response = await fetch("/api/sites", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(site)
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Failed to add fibre site.");
            return;
        }

        alert("Fibre site added successfully.");

        hideSiteForm();

        // Clear the client search and selected client
        document.getElementById("siteClient").value = "";
        document.getElementById("siteClientSearch").value = "";
        document.getElementById("siteClientResults").innerHTML = "";
        document.getElementById("selectedSiteClient").textContent = "";

        // Clear the remaining site fields
        document.getElementById("siteName").value = "";
        document.getElementById("siteLocation").value = "";
        document.getElementById("siteLatitude").value = "";
        document.getElementById("siteLongitude").value = "";
        document.getElementById("siteLength").value = "";

        loadSites();
        loadSitesMap();
        loadDashboardStats();

    } catch (error) {
        console.error("Error adding fibre site:", error);
        alert("Unable to connect to the server.");
    }
}

// ===============================
// LOAD FIBRE SITES
// ===============================

async function loadSites() {
    try {
        const response = await fetch("/api/sites");

        if (!response.ok) {
            throw new Error("Failed to load sites");
        }

        const sites = await response.json();

        const container = document.getElementById("sitesTable");

        if (!Array.isArray(sites) || sites.length === 0) {
            container.innerHTML = "<p>No fibre sites found.</p>";
            return;
        }

        let table = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Site Name</th>
                        <th>Location</th>
                        <th>Clients</th>
                        <th>Fibre Length</th>
                        <th>Latitude</th>
                        <th>Longitude</th>
                    </tr>
                </thead>
                <tbody>
        `;

        sites.forEach(site => {
            table += `
                <tr>
                    <td>${site.id}</td>
                    <td>${site.site_name}</td>
                    <td>${site.location || "-"}</td>
                    <td>${site.client_count || 0}</td>
                    <td>${site.fibre_length_km || "-"} km</td>
                    <td>${site.latitude ?? "-"}</td>
                    <td>${site.longitude ?? "-"}</td>
                </tr>
            `;
        });

        table += `
                </tbody>
            </table>
        `;

        container.innerHTML = table;

    } catch (error) {
        console.error("Failed to load fibre sites:", error);

        document.getElementById("sitesTable").innerHTML =
            "<p>Unable to load fibre sites.</p>";
    }
}


// =====================================================
// ASSIGN EXISTING CLIENT TO EXISTING FIBRE SITE
// =====================================================

let assignmentSearchTimer = null;
let assignmentSearchRequest = 0;


// Load existing sites into the dropdown
async function loadAssignmentSites() {

    const select = document.getElementById("assignSiteId");

    if (!select) return;

    try {

        select.innerHTML =
            '<option value="">Loading fibre sites...</option>';

        const response = await fetch("/api/sites");

        if (!response.ok) {
            throw new Error("Failed to load fibre sites");
        }

        const sites = await response.json();

        select.innerHTML =
            '<option value="">Select Existing Fibre Site</option>';

        sites.forEach(site => {

            const option = document.createElement("option");

            option.value = site.id;

            option.textContent =
                `${site.site_name} - ${site.location}`;

            select.appendChild(option);

        });

        if (sites.length === 0) {
            select.innerHTML =
                '<option value="">No fibre sites available</option>';
        }

    } catch (error) {

        console.error("Error loading assignment sites:", error);

        select.innerHTML =
            '<option value="">Unable to load fibre sites</option>';

    }

}


// Search existing clients
function searchAssignmentClients() {

    const searchInput =
        document.getElementById("assignClientSearch");

    const resultsDiv =
        document.getElementById("assignClientResults");

    const hiddenInput =
        document.getElementById("assignClientId");

    const selectedLabel =
        document.getElementById("selectedAssignmentClient");

    const query = searchInput.value.trim();

    const requestNumber = ++assignmentSearchRequest;

    clearTimeout(assignmentSearchTimer);

    hiddenInput.value = "";
    selectedLabel.textContent = "";

    if (query.length < 2) {

        resultsDiv.innerHTML = "";
        return;

    }

    resultsDiv.textContent = "Searching clients...";

    assignmentSearchTimer = setTimeout(async () => {

        try {

            const response = await fetch(
                `/api/clients/search?q=${encodeURIComponent(query)}`
            );

            if (!response.ok) {
                throw new Error("Client search failed");
            }

            const clients = await response.json();

            if (requestNumber !== assignmentSearchRequest) {
                return;
            }

            resultsDiv.innerHTML = "";

            if (!clients.length) {

                resultsDiv.textContent =
                    "No matching clients found.";

                return;

            }

            clients.forEach(client => {

                const option = document.createElement("button");

                option.type = "button";

                option.textContent =
                    `${client.company} - ${client.name}`;

                option.style.display = "block";
                option.style.width = "100%";
                option.style.padding = "10px";
                option.style.textAlign = "left";
                option.style.background = "white";
                option.style.color = "#222";
                option.style.border = "1px solid #ddd";
                option.style.cursor = "pointer";

                option.addEventListener("click", () => {

                    hiddenInput.value = client.id;

                    searchInput.value =
                        `${client.company} - ${client.name}`;

                    selectedLabel.textContent =
                        `Selected client: ${client.name}`;

                    resultsDiv.innerHTML = "";

                });

                resultsDiv.appendChild(option);

            });

        } catch (error) {

            if (requestNumber !== assignmentSearchRequest) {
                return;
            }

            console.error("Assignment client search error:", error);

            resultsDiv.textContent =
                "Unable to search clients.";

        }

    }, 350);

}


// Assign selected client to selected existing site
async function assignExistingClient() {

    const clientId =
        document.getElementById("assignClientId").value;

    const siteId =
        document.getElementById("assignSiteId").value;

    if (!clientId) {

        alert("Please search for and select a client.");
        return;

    }

    if (!siteId) {

        alert("Please select an existing fibre site.");
        return;

    }

    try {

        const response = await fetch(
            `/api/sites/${siteId}/clients`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    client_id: Number(clientId)
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {

            alert(
                result.message ||
                result.error ||
                "Client assignment failed."
            );

            return;

        }

        alert(result.message);

        resetAssignmentForm();

        // Refresh site information
        await loadSites();
        await loadAssignmentSites();
        await loadSitesMap();
        await loadDashboardStats();

    } catch (error) {

        console.error("Client assignment error:", error);

        alert("Unable to connect to the server.");

    }

}


// Clear assignment form
function resetAssignmentForm() {

    clearTimeout(assignmentSearchTimer);

    assignmentSearchRequest++;

    document.getElementById("assignClientSearch").value = "";

    document.getElementById("assignClientId").value = "";

    document.getElementById("assignClientResults").innerHTML = "";

    document.getElementById("selectedAssignmentClient").textContent = "";

    document.getElementById("assignSiteId").value = "";

}


// =====================================================
// SIGNAL MONITORING
// =====================================================

async function loadSignalSites() {
    try {
        const response = await fetch("/api/sites");

        if (!response.ok) {
            throw new Error("Failed to load sites");
        }

        const sites = await response.json();

        const select = document.getElementById("signalSite");

        if (!select) return;

        select.innerHTML =
            '<option value="">Select Fibre Site</option>';

        sites.forEach(site => {
            const option = document.createElement("option");

            option.value = site.id;
            option.textContent =
                `${site.site_name} - ${site.company || site.location || ""}`;

            select.appendChild(option);
        });

    } catch (error) {
        console.error("Error loading signal sites:", error);
    }
}

// =====================================================
// RUN SIGNAL PREDICTION
// =====================================================

async function runSignalPrediction() {
    const siteId =
        document.getElementById("signalSite").value;

    if (!siteId) {
        alert("Please select a fibre site.");
        return;
    }

    const signalData = {
        site_id: Number(siteId),

        SNR: Number(document.getElementById("signalSNR").value),

        P1: Number(document.getElementById("P1").value),
        P2: Number(document.getElementById("P2").value),
        P3: Number(document.getElementById("P3").value),
        P4: Number(document.getElementById("P4").value),
        P5: Number(document.getElementById("P5").value),
        P6: Number(document.getElementById("P6").value),
        P7: Number(document.getElementById("P7").value),
        P8: Number(document.getElementById("P8").value),
        P9: Number(document.getElementById("P9").value),
        P10: Number(document.getElementById("P10").value),

        P11: Number(document.getElementById("P11").value),
        P12: Number(document.getElementById("P12").value),
        P13: Number(document.getElementById("P13").value),
        P14: Number(document.getElementById("P14").value),
        P15: Number(document.getElementById("P15").value),
        P16: Number(document.getElementById("P16").value),
        P17: Number(document.getElementById("P17").value),
        P18: Number(document.getElementById("P18").value),
        P19: Number(document.getElementById("P19").value),
        P20: Number(document.getElementById("P20").value),

        P21: Number(document.getElementById("P21").value),
        P22: Number(document.getElementById("P22").value),
        P23: Number(document.getElementById("P23").value),
        P24: Number(document.getElementById("P24").value),
        P25: Number(document.getElementById("P25").value),
        P26: Number(document.getElementById("P26").value),
        P27: Number(document.getElementById("P27").value),
        P28: Number(document.getElementById("P28").value),
        P29: Number(document.getElementById("P29").value),
        P30: Number(document.getElementById("P30").value),

        Position: Number(document.getElementById("signalPosition").value),

        Reflectance: Number(
            document.getElementById("signalReflectance").value
        ),

        loss: Number(document.getElementById("signalLoss").value)
    };

    const values = Object.entries(signalData);

    for (const [key, value] of values) {
        if (key !== "site_id" && Number.isNaN(value)) {
            alert(`Please enter a value for ${key}.`);
            return;
        }
    }

    const resultBox =
        document.getElementById("predictionResult");

    const resultContent =
        document.getElementById("predictionContent");

    resultBox.classList.remove("hidden");
    resultContent.innerHTML =
        "<p>Analysing signal data...</p>";

    try {
        const response = await fetch("/api/signals", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(signalData)
        });

        const result = await response.json();

        if (!response.ok) {
            resultContent.innerHTML = `
                <p>
                    <strong>Prediction failed:</strong>
                    ${result.error || result.message}
                </p>
            `;
            return;
        }

        const prediction = result.prediction;

        let html = `
            <p>
                <strong>Predicted Fault:</strong>
                ${prediction.predicted_fault}
            </p>

            <p>
                <strong>Class:</strong>
                ${prediction.predicted_class}
            </p>

            <p>
                <strong>Signal Status:</strong>
                ${prediction.signal_status}
            </p>
        `;

        if (prediction.signal_status === "FAULT") {
            html += `
                <p>
                    <strong>Estimated Fault Location:</strong>
                    ${result.fault_location} km
                </p>

                <p>
                    <strong>Location Accuracy:</strong>
                    ${result.location_accuracy}
                </p>

                <p>
                    <strong>Alert:</strong>
                    Created
                </p>

                <p>
                    <strong>Severity:</strong>
                    ${result.alert.severity}
                </p>
            `;
        } else {
            html += `
                <p>
                    <strong>Fault Location:</strong>
                    No fault detected
                </p>

                <p>
                    <strong>Alert:</strong>
                    No alert required
                </p>
            `;
        }

        resultContent.innerHTML = html;

        loadSignals();
        loadDashboardStats();
        loadDashboardCharts();
        await loadSitesMap();

        alert("Signal prediction completed successfully.");

    } catch (error) {
        console.error("Error running signal prediction:", error);

        resultContent.innerHTML = `
            <p>
                Unable to connect to the monitoring server.
            </p>
        `;
    }
}

// =====================================================
// LOAD SIGNAL RECORDS
// =====================================================

async function loadSignals() {
    try {
        const response = await fetch("/api/signals");

        if (!response.ok) {
            throw new Error("Failed to load signals");
        }

        const signals = await response.json();

        const container = document.getElementById("signalsTable");

        if (!signals.length) {
            container.innerHTML = "<p>No signal records found.</p>";
            return;
        }

        let table = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Site</th>
                        <th>Clients</th>
                        <th>SNR</th>
                        <th>Loss</th>
                        <th>Fault</th>
                        <th>Status</th>
                        <th>Date</th>
                    </tr>
                </thead>
                <tbody>
        `;

        signals.forEach(signal => {
            table += `
                <tr>
                    <td>${signal.id}</td>
                    <td>${signal.site_name || "-"}</td>
                    <td>${signal.client_count || 0}</td>
                    <td>${signal.snr ?? "-"}</td>
                    <td>${signal.loss ?? "-"}</td>
                    <td>${signal.predicted_fault || "-"}</td>
                    <td>${signal.signal_status || "-"}</td>
                    <td>
                        ${signal.created_at
                            ? new Date(signal.created_at).toLocaleString()
                            : "-"}
                    </td>
                </tr>
            `;
        });

        table += `
                </tbody>
            </table>
        `;

        container.innerHTML = table;

    } catch (error) {
        console.error("Error loading signal records:", error);

        document.getElementById("signalsTable").innerHTML =
            "<p>Unable to load signal records.</p>";
    }
}

// =====================================================
// CLEAR SIGNAL FORM
// =====================================================

function clearSignalForm() {
    const fields = [
        "signalSNR",

        "P1", "P2", "P3", "P4", "P5",
        "P6", "P7", "P8", "P9", "P10",

        "P11", "P12", "P13", "P14", "P15",
        "P16", "P17", "P18", "P19", "P20",

        "P21", "P22", "P23", "P24", "P25",
        "P26", "P27", "P28", "P29", "P30",

        "signalPosition",
        "signalReflectance",
        "signalLoss"
    ];

    fields.forEach(id => {
        const element = document.getElementById(id);

        if (element) {
            element.value = "";
        }
    });

    const siteSelect = document.getElementById("signalSite");

    if (siteSelect) {
        siteSelect.value = "";
    }

    const predictionResult =
        document.getElementById("predictionResult");

    if (predictionResult) {
        predictionResult.classList.add("hidden");
    }
}

// =====================================================
// LOAD REAL DATASET SAMPLE
// =====================================================

async function loadRealSample() {
    try {
        const response = await fetch("/api/signals/sample");

        if (!response.ok) {
            throw new Error("Failed to load sample");
        }

        const sample = await response.json();

        document.getElementById("signalSNR").value =
            sample.SNR;

        for (let i = 1; i <= 30; i++) {
            const field = document.getElementById(`P${i}`);

            if (field) {
                field.value = sample[`P${i}`];
            }
        }

        document.getElementById("signalPosition").value =
            sample.Position;

        document.getElementById("signalReflectance").value =
            sample.Reflectance;

        document.getElementById("signalLoss").value =
            sample.loss;

        alert("Real OTDR dataset sample loaded successfully.");

    } catch (error) {
        console.error("Error loading real sample:", error);

        alert("Unable to load real dataset sample.");
    }
}

// =====================================================
// LOAD ALL ALERTS
// =====================================================

async function loadAlerts() {
    const alertsTable = document.getElementById("alertsTable");

    alertsTable.innerHTML = "Loading alerts...";

    try {
        const response = await fetch("/api/alerts");

        if (!response.ok) {
            throw new Error("Failed to load alerts");
        }

        const alerts = await response.json();

        document.getElementById("totalAlerts").textContent =
            alerts.length;

        document.getElementById("detectedAlerts").textContent =
            alerts.filter(alert => alert.status === "Detected").length;

        document.getElementById("progressAlerts").textContent =
            alerts.filter(alert => alert.status === "In Progress").length;

        document.getElementById("resolvedAlerts").textContent =
            alerts.filter(alert => alert.status === "Resolved").length;

        if (alerts.length === 0) {
            alertsTable.innerHTML = "<p>No alerts found.</p>";
            return;
        }

        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Alert ID</th>
                        <th>Company</th>
                        <th>Fibre Site</th>
                        <th>Machine Verdict</th>
                        <th>Provider Verdict</th>
                        <th>Reviewed By</th>
                        <th>Severity</th>
                        <th>Location</th>
                        <th>Date Detected</th>
                        <th>Status</th>
                        <th>Response Notes</th>
                        <th>Provider Review</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
        `;

        alerts.forEach(alert => {
            const verdict = alert.user_verdict || "Pending";

            let reviewButtons = "-";

            if (verdict === "Pending") {
                reviewButtons = `
                    <button
                        class="edit-button"
                        onclick="reviewAlert(${alert.id}, 'Confirmed')">
                        Confirm
                    </button>

                    <button
                        class="delete-button"
                        onclick="reviewAlert(${alert.id}, 'Rejected')">
                        Reject
                    </button>
                `;
            }

            tableHTML += `
                <tr>
                    <td>${alert.id}</td>
                    <td>${alert.company || "-"}</td>
                    <td>${alert.site_name || "-"}</td>
                    <td>${alert.fault_type || "-"}</td>
                    <td>${verdict}</td>
                    <td>${alert.reviewed_by || "-"}</td>
                    <td>${alert.severity || "-"}</td>
                    <td>${alert.fault_location != null
                        ? alert.fault_location + " km"
                        : "-"}</td>
                    <td>${alert.created_at
                        ? new Date(alert.created_at).toLocaleString()
                        : "-"}</td>
                    <td>${alert.status || "-"}</td>
                    <td>${alert.response_notes || "-"}</td>
                    <td>${reviewButtons}</td>
                    <td>
                        <button onclick="editAlert(${alert.id})">
                            Update
                        </button>
                    </td>
                </tr>
            `;
        });

        tableHTML += `
                </tbody>
            </table>
        `;

        alertsTable.innerHTML = tableHTML;

    } catch (error) {
        console.error("Error loading alerts:", error);

        alertsTable.innerHTML =
            "<p>Unable to load alerts. Check whether the backend is running.</p>";
    }
}

// =====================================================
// UPDATE ALERT STATUS AND RESPONSE NOTES
// =====================================================

async function editAlert(alertId) {
    const status = prompt(
        "Enter new status:\nDetected\nIn Progress\nResolved"
    );

    if (!status) return;

    const validStatuses = ["Detected", "In Progress", "Resolved"];

    if (!validStatuses.includes(status)) {
        alert("Invalid status. Please enter Detected, In Progress, or Resolved.");
        return;
    }

    const response_notes = prompt("Enter response notes:");

    if (response_notes === null) return;

    try {
        const response = await fetch(
            `/api/alerts/${alertId}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    status,
                    response_notes
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || result.error || "Update failed"
            );
        }

        alert("Alert updated successfully!");

        loadAlerts();
        loadDashboardCharts();
        loadDashboardStats();
        await loadSitesMap();

    } catch (error) {
        console.error("Error updating alert:", error);

        alert("Failed to update alert. Please try again.");
    }
}

// ===============================
// MANUAL SIGNAL TEST FORM
// ===============================

function generateManualSignalFields() {
    const container = document.getElementById("manualSignalFields");

    if (!container || container.children.length > 0) return;

    container.innerHTML = `
        <div class="form-group">
            <label for="signalSite">Fibre Site</label>
            <select id="signalSite" required>
                <option value="">Select Site</option>
            </select>
        </div>

        <div class="form-group">
            <label for="signalSNR">SNR</label>
            <input type="number" step="any" id="signalSNR">
        </div>
    `;

    for (let i = 1; i <= 30; i++) {
        container.innerHTML += `
            <div class="form-group">
                <label for="P${i}">P${i}</label>
                <input type="number" step="any" id="P${i}">
            </div>
        `;
    }

    container.innerHTML += `
        <div class="form-group">
            <label for="signalPosition">Position</label>
            <input type="number" step="any" id="signalPosition">
        </div>

        <div class="form-group">
            <label for="signalReflectance">Reflectance</label>
            <input type="number" step="any" id="signalReflectance">
        </div>

        <div class="form-group">
            <label for="signalLoss">Loss</label>
            <input type="number" step="any" id="signalLoss">
        </div>
    `;

    loadSignalSites();
}

// Open and close manual testing
function toggleManualTest() {
    const form = document.getElementById("manualTestForm");

    if (form.classList.contains("hidden")) {
        generateManualSignalFields();
        form.classList.remove("hidden");
    } else {
        form.classList.add("hidden");

        clearSignalForm();

        document.getElementById("predictionResult")
            .classList.add("hidden");
    }
}

// =======================================
// PROVIDER REVIEW OF MACHINE PREDICTIONS
// =======================================

async function reviewAlert(alertId, verdict) {

    try {
        // Retrieve the original machine prediction
        const alertResponse = await fetch(`/api/alerts/${alertId}`);
        const alertData = await alertResponse.json();

        if (!alertResponse.ok) {
            throw new Error("Unable to retrieve alert details.");
        }

        const reviewedBy = prompt(
            "Enter the network provider's name:"
        );

        if (!reviewedBy || !reviewedBy.trim()) {
            return;
        }

        const remarks = prompt(
            "Enter review remarks:"
        );

        if (remarks === null) {
            return;
        }

        let confirmedFaultType = null;

        if (verdict === "Confirmed") {
            confirmedFaultType = prompt(
                "Enter the confirmed fault type:",
                alertData.fault_type || ""
            );

            if (
                confirmedFaultType === null ||
                !confirmedFaultType.trim()
            ) {
                return;
            }
        }

        const response = await fetch(
            `/api/alerts/${alertId}/review`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    user_verdict: verdict,
                    reviewed_by: reviewedBy.trim(),
                    review_remarks: remarks,
                    confirmed_fault_type: confirmedFaultType
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || "Provider review failed."
            );
        }

        alert(result.message);

        await loadAlerts();
        await loadDashboardCharts();
        await loadSitesMap();

    } catch (error) {
        console.error("Provider review error:", error);
        alert(error.message || "Unable to complete provider review.");
    }
}
