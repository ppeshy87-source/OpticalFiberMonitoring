
const db = require("../config/db");

// =====================================================
// GET ALL SITES WITH ASSOCIATED CLIENTS
// =====================================================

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
            return res.status(500).json({
                error: err.message
            });
        }

        res.json(results);

    });
};


// =====================================================
// GET ONE SITE
// =====================================================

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
            return res.status(500).json({
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Site not found"
            });
        }

        res.json(results[0]);

    });
};


// =====================================================
// CREATE NEW SITE AND ASSIGN INITIAL CLIENT
// =====================================================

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

    // Confirm that the client exists
    db.query(
        "SELECT id FROM clients WHERE id = ?",
        [client_id],
        (clientErr, clientResults) => {

            if (clientErr) {
                return res.status(500).json({
                    error: clientErr.message
                });
            }

            if (clientResults.length === 0) {
                return res.status(404).json({
                    message: "Selected client was not found"
                });
            }

            // Start transaction
            db.beginTransaction((transactionErr) => {

                if (transactionErr) {
                    return res.status(500).json({
                        message: "Could not start site creation",
                        error: transactionErr.message
                    });
                }

                const siteSql = `
                    INSERT INTO sites
                    (
                        client_id,
                        site_name,
                        location,
                        latitude,
                        longitude,
                        fibre_length_km
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                `;

                db.query(
                    siteSql,
                    [
                        client_id,
                        site_name,
                        location,
                        latitude || null,
                        longitude || null,
                        fibre_length_km || null
                    ],
                    (siteErr, siteResult) => {

                        if (siteErr) {

                            return db.rollback(() => {
                                res.status(500).json({
                                    message: "Failed to create site",
                                    error: siteErr.message
                                });
                            });

                        }

                        const siteId = siteResult.insertId;

                        // Link the initial client to the new site
                        const assignmentSql = `
                            INSERT INTO client_sites
                            (client_id, site_id)
                            VALUES (?, ?)
                        `;

                        db.query(
                            assignmentSql,
                            [client_id, siteId],
                            (assignmentErr) => {

                                if (assignmentErr) {

                                    return db.rollback(() => {
                                        res.status(500).json({
                                            message: "Site creation failed while assigning client",
                                            error: assignmentErr.message
                                        });
                                    });

                                }

                                db.commit((commitErr) => {

                                    if (commitErr) {

                                        return db.rollback(() => {
                                            res.status(500).json({
                                                message: "Could not complete site creation",
                                                error: commitErr.message
                                            });
                                        });

                                    }

                                    res.status(201).json({
                                        message: "Site created and client assigned successfully",
                                        siteId: siteId,
                                        clientId: client_id
                                    });

                                });

                            }
                        );

                    }
                );

            });

        }
    );

};


// =====================================================
// ASSIGN AN EXISTING CLIENT TO AN EXISTING SITE
// =====================================================

exports.assignClientToSite = (req, res) => {

    const { id } = req.params;
    const { client_id } = req.body;

    if (!client_id) {
        return res.status(400).json({
            message: "Client ID is required"
        });
    }

    // Check that the site exists
    db.query(
        "SELECT id FROM sites WHERE id = ?",
        [id],
        (siteErr, siteResults) => {

            if (siteErr) {
                return res.status(500).json({
                    error: siteErr.message
                });
            }

            if (siteResults.length === 0) {
                return res.status(404).json({
                    message: "Site not found"
                });
            }

            // Check that the client exists
            db.query(
                "SELECT id FROM clients WHERE id = ?",
                [client_id],
                (clientErr, clientResults) => {

                    if (clientErr) {
                        return res.status(500).json({
                            error: clientErr.message
                        });
                    }

                    if (clientResults.length === 0) {
                        return res.status(404).json({
                            message: "Client not found"
                        });
                    }

                    // INSERT IGNORE prevents duplicate assignments
                    const sql = `
                        INSERT IGNORE INTO client_sites
                        (client_id, site_id)
                        VALUES (?, ?)
                    `;

                    db.query(
                        sql,
                        [client_id, id],
                        (insertErr, result) => {

                            if (insertErr) {
                                return res.status(500).json({
                                    message: "Client assignment failed",
                                    error: insertErr.message
                                });
                            }

                            if (result.affectedRows === 0) {
                                return res.status(200).json({
                                    message: "This client is already assigned to this site",
                                    siteId: Number(id),
                                    clientId: Number(client_id)
                                });
                            }

                            res.status(201).json({
                                message: "Existing client assigned to site successfully",
                                siteId: Number(id),
                                clientId: Number(client_id)
                            });

                        }
                    );

                }
            );

        }
    );

};


// =====================================================
// UPDATE SITE DETAILS
// =====================================================

exports.updateSite = (req, res) => {

    const { id } = req.params;

    const {
        site_name,
        location,
        latitude,
        longitude,
        fibre_length_km
    } = req.body;

    if (!site_name || !location) {
        return res.status(400).json({
            message: "Site name and location are required"
        });
    }

    const sql = `
        UPDATE sites
        SET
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
            site_name,
            location,
            latitude || null,
            longitude || null,
            fibre_length_km || null,
            id
        ],
        (err, result) => {

            if (err) {
                return res.status(500).json({
                    error: err.message
                });
            }

            if (result.affectedRows === 0) {

                // Check whether the site exists even if no values changed
                return db.query(
                    "SELECT id FROM sites WHERE id = ?",
                    [id],
                    (checkErr, rows) => {

                        if (checkErr) {
                            return res.status(500).json({
                                error: checkErr.message
                            });
                        }

                        if (rows.length === 0) {
                            return res.status(404).json({
                                message: "Site not found"
                            });
                        }

                        res.json({
                            message: "Site details are unchanged"
                        });

                    }
                );

            }

            res.json({
                message: "Site details updated successfully"
            });

        }
    );

};


// =====================================================
// DELETE SITE
// =====================================================

exports.deleteSite = (req, res) => {

    const { id } = req.params;

    // Remove client assignments first
    db.query(
        "DELETE FROM client_sites WHERE site_id = ?",
        [id],
        (assignmentErr) => {

            if (assignmentErr) {
                return res.status(500).json({
                    message: "Could not remove site client assignments",
                    error: assignmentErr.message
                });
            }

            db.query(
                "DELETE FROM sites WHERE id = ?",
                [id],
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
                        message: "Site and its client assignments deleted successfully"
                    });

                }
            );

        }
    );

};
