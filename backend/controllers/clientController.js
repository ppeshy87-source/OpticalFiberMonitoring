const db = require("../config/db");

// Get all clients with their assigned fibre sites
exports.getClients = (req, res) => {
    const sql = `
        SELECT
            clients.*,
            GROUP_CONCAT(
                DISTINCT sites.site_name
                ORDER BY sites.site_name
                SEPARATOR ', '
            ) AS site_names,
            COUNT(DISTINCT sites.id) AS site_count
        FROM clients
        LEFT JOIN client_sites
            ON clients.id = client_sites.client_id
        LEFT JOIN sites
            ON client_sites.site_id = sites.id
        GROUP BY clients.id
        ORDER BY clients.id DESC
    `;

    db.query(sql, (err, results) => {
        if (err) {
            return res.status(500).json({
                error: err.message
            });
        }

        res.json(results);
    });
};

// Search clients for the Add Fibre Site form
exports.searchClients = (req, res) => {
    const search = (req.query.q || "").trim();

    if (search.length < 2) {
        return res.json([]);
    }

    const sql = `
        SELECT id, name, company
        FROM clients
        WHERE name LIKE ?
           OR company LIKE ?
        ORDER BY id DESC
        LIMIT 20
    `;

    const searchTerm = `%${search}%`;

    db.query(sql, [searchTerm, searchTerm], (err, results) => {
        if (err) {
            return res.status(500).json({
                error: err.message
            });
        }

        res.json(results);
    });
};


// Get one client with their assigned fibre sites
exports.getClientById = (req, res) => {
    const { id } = req.params;

    const sql = `
        SELECT
            clients.*,
            GROUP_CONCAT(
                DISTINCT sites.site_name
                ORDER BY sites.site_name
                SEPARATOR ', '
            ) AS site_names,
            COUNT(DISTINCT sites.id) AS site_count
        FROM clients
        LEFT JOIN client_sites
            ON clients.id = client_sites.client_id
        LEFT JOIN sites
            ON client_sites.site_id = sites.id
        WHERE clients.id = ?
        GROUP BY clients.id
    `;

    db.query(sql, [id], (err, results) => {
        if (err) {
            return res.status(500).json({
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Client not found"
            });
        }

        res.json(results[0]);
    });
};

// Add a client
exports.createClient = (req, res) => {
    const {
        name,
        company,
        phone,
        email,
        location
    } = req.body;

    if (!name || !company) {
        return res.status(400).json({
            message: "Name and company are required"
        });
    }

    const sql = `
        INSERT INTO clients
        (name, company, phone, email, location)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(
        sql,
        [name, company, phone, email, location],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: err.message
                });
            }

            res.status(201).json({
                message: "Client created successfully",
                clientId: result.insertId
            });
        }
    );
};

// Update a client
exports.updateClient = (req, res) => {
    const { id } = req.params;

    const {
        name,
        company,
        phone,
        email,
        location
    } = req.body;

    const sql = `
        UPDATE clients
        SET name = ?,
            company = ?,
            phone = ?,
            email = ?,
            location = ?
        WHERE id = ?
    `;

    db.query(
        sql,
        [name, company, phone, email, location, id],
        (err, result) => {
            if (err) {
                return res.status(500).json({
                    error: err.message
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Client not found"
                });
            }

            res.json({
                message: "Client updated successfully"
            });
        }
    );
};

// Delete a client
exports.deleteClient = (req, res) => {
    const { id } = req.params;

    const sql = "DELETE FROM clients WHERE id = ?";

    db.query(sql, [id], (err, result) => {
        if (err) {
            return res.status(500).json({
                error: err.message
            });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Client not found"
            });
        }

        res.json({
            message: "Client deleted successfully"
        });
    });
};