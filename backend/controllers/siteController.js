const db = require("../config/db");

// Get all sites
// Get all sites with their associated clients
exports.getSites = (req, res) => {
    const sql = `
        SELECT
            sites.*,
            GROUP_CONCAT(
                DISTINCT clients.name
                ORDER BY clients.name
                SEPARATOR ', '
            ) AS client_name,
            GROUP_CONCAT(
                DISTINCT clients.company
                ORDER BY clients.company
                SEPARATOR ', '
            ) AS company,
            COUNT(DISTINCT clients.id) AS client_count
        FROM sites
        LEFT JOIN client_sites
            ON sites.id = client_sites.site_id
        LEFT JOIN clients
            ON client_sites.client_id = clients.id
        GROUP BY sites.id
        ORDER BY sites.id DESC
    `;

    db.query(sql, (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }

        res.json(results);
    });
};

// Get one site with its associated clients
exports.getSiteById = (req, res) => {
    const { id } = req.params;

    const sql = `
        SELECT
            sites.*,
            GROUP_CONCAT(
                DISTINCT clients.name
                ORDER BY clients.name
                SEPARATOR ', '
            ) AS client_name,
            GROUP_CONCAT(
                DISTINCT clients.company
                ORDER BY clients.company
                SEPARATOR ', '
            ) AS company,
            COUNT(DISTINCT clients.id) AS client_count
        FROM sites
        LEFT JOIN client_sites
            ON sites.id = client_sites.site_id
        LEFT JOIN clients
            ON client_sites.client_id = clients.id
        WHERE sites.id = ?
        GROUP BY sites.id
    `;

    db.query(sql, [id], (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Site not found"
            });
        }

        res.json(results[0]);
    });
};
// Add a site
exports.createSite = (req, res) => {
    const {
        client_id,
        site_name,
        location,
        latitude,
        longitude,
        fibre_length_km
    } = req.body;

    if (!client_id || !site_name || !location) {
        return res.status(400).json({
            message: "Client ID, site name and location are required"
        });
    }

    const sql = `
        INSERT INTO sites
        (client_id, site_name, location, latitude, longitude, fibre_length_km)
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [
            client_id,
            site_name,
            location,
            latitude,
            longitude,
            fibre_length_km
        ],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: err.message
                });
            }

            res.status(201).json({
                message: "Site created successfully",
                siteId: result.insertId
            });
        }
    );
};

// Update a site
exports.updateSite = (req, res) => {
    const { id } = req.params;

    const {
        client_id,
        site_name,
        location,
        latitude,
        longitude,
        fibre_length_km
    } = req.body;

    const sql = `
        UPDATE sites
        SET client_id = ?,
            site_name = ?,
            location = ?,
            latitude = ?,
            longitude = ?,
            fibre_length_km = ?
        WHERE id = ?
    `;

    db.query(
        sql,
        [
            client_id,
            site_name,
            location,
            latitude,
            longitude,
            fibre_length_km,
            id
        ],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: err.message
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Site not found"
                });
            }

            res.json({
                message: "Site updated successfully"
            });
        }
    );
};

// Delete a site
exports.deleteSite = (req, res) => {
    const { id } = req.params;

    const sql = "DELETE FROM sites WHERE id = ?";

    db.query(sql, [id], (err, result) => {
        if (err) {
            return res.status(500).json({
                error: err.message
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Site not found"
            });
        }

        res.json({
            message: "Site deleted successfully"
        });
    });
};