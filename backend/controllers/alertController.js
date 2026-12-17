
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
            clients.company AS company,
            clients.name AS client_name,
            CASE
                WHEN clients.id IS NULL THEN 0
                ELSE 1
            END AS client_count
        FROM alerts
        JOIN signal_records
            ON alerts.signal_id = signal_records.id
        JOIN sites
            ON alerts.site_id = sites.id
        LEFT JOIN clients
            ON signal_records.client_id = clients.id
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
                clients.company AS company,
                clients.name AS client_name,
                CASE
                    WHEN clients.id IS NULL THEN 0
                    ELSE 1
                END AS client_count
            FROM alerts
            JOIN signal_records
                ON alerts.signal_id = signal_records.id
            JOIN sites
                ON alerts.site_id = sites.id
            LEFT JOIN clients
                ON signal_records.client_id = clients.id
            WHERE alerts.id = ?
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
                                clients.company,
                                clients.email
                            FROM alerts
                            JOIN sites
                                ON alerts.site_id = sites.id
                            JOIN signal_records
                                ON alerts.signal_id = signal_records.id
                            JOIN clients
                                ON signal_records.client_id = clients.id
                            WHERE alerts.id = ?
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

// Review a machine-generated fault prediction
exports.reviewAlert = (req, res) => {

    const { id } = req.params;

    const {
        user_verdict,
        reviewed_by,
        review_remarks,
        confirmed_fault_type
    } = req.body;

    // Validate provider decision
    if (!["Confirmed", "Rejected"].includes(user_verdict)) {
        return res.status(400).json({
            message: "Verdict must be Confirmed or Rejected"
        });
    }

    if (!reviewed_by || !reviewed_by.trim()) {
        return res.status(400).json({
            message: "Provider name is required"
        });
    }

    // Check whether alert exists and is still pending
    const checkSql = `
        SELECT id, fault_type, user_verdict
        FROM alerts
        WHERE id = ?
    `;

    db.query(checkSql, [id], (err, results) => {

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

        if (results[0].user_verdict !== "Pending") {
            return res.status(400).json({
                message: "This alert has already been reviewed"
            });
        }

        const sql = `
            UPDATE alerts
            SET
                user_verdict = ?,
                reviewed_by = ?,
                reviewed_at = NOW(),
                review_remarks = ?,
                confirmed_fault_type = ?
            WHERE id = ?
              AND user_verdict = 'Pending'
        `;

        db.query(
            sql,
            [
                user_verdict,
                reviewed_by.trim(),
                review_remarks || null,
                user_verdict === "Confirmed"
                    ? (confirmed_fault_type || results[0].fault_type)
                    : null,
                id
            ],
            (updateErr, updateResult) => {

                if (updateErr) {
                    return res.status(500).json({
                        error: updateErr.message
                    });
                }

                if (updateResult.affectedRows === 0) {
                    return res.status(409).json({
                        message: "This alert has already been reviewed"
                    });
                }

                return res.json({
                    message: `Alert ${user_verdict.toLowerCase()} successfully`,
                    machine_verdict: results[0].fault_type,
                    user_verdict: user_verdict
                });
            }
        );
    });
};

