
const db = require("../config/db");
const emailService = require("../services/emailService");
const emailBudget = require("../services/emailBudget");

// Get all alerts
exports.getAlerts = (req, res) => {

    const sql = `
        SELECT
            alerts.*,
            signal_records.snr,
            signal_records.reflectance,
            signal_records.loss,
            sites.site_name,
            sites.location,
            GROUP_CONCAT(
                DISTINCT clients.company
                ORDER BY clients.company
                SEPARATOR ', '
            ) AS company,
            COUNT(DISTINCT clients.id) AS client_count
        FROM alerts
        JOIN signal_records
            ON alerts.signal_id = signal_records.id
        JOIN sites
            ON alerts.site_id = sites.id
        LEFT JOIN client_sites
            ON sites.id = client_sites.site_id
        LEFT JOIN clients
            ON client_sites.client_id = clients.id
        GROUP BY alerts.id
        ORDER BY alerts.id DESC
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


// Get one alert
exports.getAlertById = (req, res) => {

    const { id } = req.params;

    const sql = `
        SELECT
            alerts.*,
            signal_records.snr,
            signal_records.reflectance,
            signal_records.loss,
            sites.site_name,
            sites.location,
            GROUP_CONCAT(
                DISTINCT clients.company
                ORDER BY clients.company
                SEPARATOR ', '
            ) AS company,
            COUNT(DISTINCT clients.id) AS client_count
        FROM alerts
        JOIN signal_records
            ON alerts.signal_id = signal_records.id
        JOIN sites
            ON alerts.site_id = sites.id
        LEFT JOIN client_sites
            ON sites.id = client_sites.site_id
        LEFT JOIN clients
            ON client_sites.client_id = clients.id
        WHERE alerts.id = ?
        GROUP BY alerts.id
    `;

    db.query(sql, [id], (err, results) => {

        if (err) {
            return res.status(500).json({
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Alert not found"
            });
        }

        res.json(results[0]);
    });
};


// Update alert response status
exports.updateAlert = (req, res) => {

    const { id } = req.params;
    const { status, response_notes } = req.body;

    db.query(
        "SELECT status, resolution_email_sent_at FROM alerts WHERE id = ?",
        [id],
        (err, results) => {

            if (err) {
                return res.status(500).json({ error: err.message });
            }

            if (results.length === 0) {
                return res.status(404).json({
                    message: "Alert not found"
                });
            }

            const previousStatus = results[0].status;
            const emailAlreadySent = results[0].resolution_email_sent_at;

            const sql = `
                UPDATE alerts
                SET status = ?, response_notes = ?
                WHERE id = ?
            `;

            db.query(sql, [status, response_notes, id], (err) => {

                if (err) {
                    return res.status(500).json({
                        error: err.message
                    });
                }

                if (
                    status === "Resolved" &&
                    previousStatus !== "Resolved" &&
                    !emailAlreadySent
                ) {

                    const emailSql = `
                        SELECT
                            alerts.*,
                            sites.site_name,
                            sites.location,
                            clients.name AS client_name,
                            clients.email
                        FROM alerts
                        JOIN sites
                            ON alerts.site_id = sites.id
                        JOIN client_sites
                            ON sites.id = client_sites.site_id
                        JOIN clients
                            ON client_sites.client_id = clients.id
                        WHERE alerts.id = ?
                        ORDER BY clients.id
                        LIMIT 1
                    `;

                    db.query(emailSql, [id], async (err, alertResults) => {

                        if (err) {
                            console.error("Could not retrieve alert:", err.message);
                            return res.json({
                                message: "Alert resolved, but email details could not be retrieved."
                            });
                        }

                        if (alertResults.length === 0) {
                            return res.json({
                                message: "Alert resolved, but no associated client was found."
                            });
                        }

                        const alert = alertResults[0];

                        if (!alert.email || alert.email.endsWith(".test")) {
                            return res.json({
                                message: "Alert resolved. No deliverable client email address is configured."
                            });
                        }

                        try {

                            const budgetAvailable = await emailBudget.canSendEmail();

                            if (!budgetAvailable) {
                                return res.json({
                                    message: "Alert resolved, but notification email skipped because the monthly email budget has been reached."
                                });
                            }

                            await emailService.sendFaultResolvedEmail(alert);

                            db.query(
                                "UPDATE alerts SET resolution_email_sent_at = NOW() WHERE id = ?",
                                [id],
                                (updateErr) => {

                                    if (updateErr) {
                                        console.error("Email tracking update failed:", updateErr.message);
                                    }

                                    return res.json({
                                        message: "Alert resolved and notification email sent."
                                    });
                                }
                            );

                        } catch (emailError) {

                            console.error("Resolution email failed:", emailError.message);

                            return res.json({
                                message: "Alert resolved, but notification email failed."
                            });

                        }
                    });

                } else {

                    res.json({
                        message: "Alert updated successfully"
                    });

                }
            });
        }
    );
};
