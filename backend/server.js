require("dotenv").config();

const express = require("express");
const path = require("path");
const db = require("./config/db");
const automaticMonitor = require("./services/automaticMonitor");

const clientRoutes = require("./routes/clientRoutes");
const siteRoutes = require("./routes/siteRoutes");
const signalRoutes = require("./routes/signalRoutes");
const alertRoutes = require("./routes/alertRoutes");
const reviewRoutes = require("./routes/reviewRoutes");

const app = express();
const PORT = process.env.PORT || 5000;


// ===============================
// MIDDLEWARE
// ===============================

app.use(express.json());


// ===============================
// API ROUTES
// ===============================

app.use("/api/clients", clientRoutes);
app.use("/api/sites", siteRoutes);
app.use("/api/signals", signalRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/reviews", reviewRoutes);


// ===============================
// DASHBOARD STATISTICS
// ===============================

app.get("/api/dashboard/stats", (req, res) => {

    const sql = `
        SELECT
            (SELECT COUNT(*) FROM clients) AS totalClients,
            (SELECT COUNT(*) FROM sites) AS totalSites,
            (SELECT COUNT(*) FROM signal_records) AS totalSignals,
            (SELECT COUNT(*) FROM alerts WHERE status != 'Resolved') AS activeAlerts
    `;

    db.query(sql, (err, results) => {

        if (err) {
            return res.status(500).json({
                error: err.message
            });
        }

        res.json(results[0]);
    });
});


// ===============================
// SERVE FRONTEND
// ===============================

app.use(express.static(path.join(__dirname, "../frontend")));

app.get("/", (req, res) => {
    res.sendFile(
        path.join(__dirname, "../frontend/index.html")
    );
});


// ===============================
// START SERVER
// ===============================

app.listen(PORT, () => {

    console.log(`Backend server running on port ${PORT}`);

    automaticMonitor.startMonitoring();

});

