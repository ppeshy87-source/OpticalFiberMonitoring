
const db = require("../config/db");
const { spawn } = require("child_process");
const path = require("path");
const emailService = require("../services/emailService");
const emailBudget = require("../services/emailBudget");


// =====================================================
// GET ALL SIGNAL RECORDS
// =====================================================

exports.getSignals = (req, res) => {

    const sql = `
        SELECT
            signal_records.*,
            sites.site_name,
            sites.location,
            GROUP_CONCAT(
                DISTINCT clients.company
                ORDER BY clients.company
                SEPARATOR ', '
            ) AS company,
            COUNT(DISTINCT clients.id) AS client_count
        FROM signal_records
        JOIN sites
            ON signal_records.site_id = sites.id
        LEFT JOIN client_sites
            ON sites.id = client_sites.site_id
        LEFT JOIN clients
            ON client_sites.client_id = clients.id
        GROUP BY signal_records.id
        ORDER BY signal_records.id DESC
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
// GET ONE SIGNAL RECORD
// =====================================================

exports.getSignalById = (req, res) => {

    const { id } = req.params;

    const sql = `
        SELECT
            signal_records.*,
            sites.site_name,
            sites.location,
            GROUP_CONCAT(
                DISTINCT clients.company
                ORDER BY clients.company
                SEPARATOR ', '
            ) AS company,
            COUNT(DISTINCT clients.id) AS client_count
        FROM signal_records
        JOIN sites
            ON signal_records.site_id = sites.id
        LEFT JOIN client_sites
            ON sites.id = client_sites.site_id
        LEFT JOIN clients
            ON client_sites.client_id = clients.id
        WHERE signal_records.id = ?
        GROUP BY signal_records.id
    `;

    db.query(sql, [id], (err, results) => {

        if (err) {
            return res.status(500).json({
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Signal record not found"
            });
        }

        res.json(results[0]);
    });
};


// =====================================================
// CREATE SIGNAL + ML PREDICTION + LOCATION + ALERT
// =====================================================

exports.createSignal = (req, res) => {

    const requestData = req.body;

    // Support both wrapped and direct signal submissions
    const signalData = requestData.signalData
        ? {
            ...requestData.signalData,
            site_id: requestData.site_id,
            client_id: requestData.client_id || requestData.signalData.client_id
        }
        : requestData;


    // =================================================
    // CHECK SITE ID
    // =================================================

    if (!signalData.site_id) {

        return res.status(400).json({
            message: "Site ID is required"
        });

    }


    // =================================================
    // PYTHON PATH
    // =================================================

    const pythonPath = process.env.PYTHON_PATH ||
    (process.platform === "win32"
        ? path.join(__dirname, "../../venv/Scripts/python.exe")
        : "python3");


    // =================================================
    // PYTHON SCRIPTS
    // =================================================

    const predictionScript = path.join(
        __dirname,
        "../../ml/predict_single.py"
    );

    const locationScript = path.join(
        __dirname,
        "../../ml/predict_location.py"
    );


    // =================================================
    // RUN ML PREDICTION
    // =================================================

    const pythonProcess = spawn(
        pythonPath,
        [predictionScript]
    );


    let output = "";
    let errorOutput = "";


    // Send signal data to Python
    pythonProcess.stdin.write(
        JSON.stringify(signalData)
    );

    pythonProcess.stdin.end();


    // Receive prediction
    pythonProcess.stdout.on("data", (data) => {

        output += data.toString();

    });


    // Receive Python errors
    pythonProcess.stderr.on("data", (data) => {

        errorOutput += data.toString();

    });


    // Handle Python process errors
    pythonProcess.on("error", (err) => {

        console.error("Python process error:", err);

        return res.status(500).json({
            message: "Unable to start Python prediction",
            error: err.message
        });

    });


    // =================================================
    // PREDICTION COMPLETED
    // =================================================

    pythonProcess.on("close", (code) => {

        if (code !== 0) {

            console.error("Python prediction error:", errorOutput);

            return res.status(500).json({
                message: "Prediction failed",
                error: errorOutput
            });

        }


        try {

            const prediction = JSON.parse(output);


            // Check prediction error
            if (prediction.error) {

                return res.status(400).json({
                    message: "Prediction error",
                    error: prediction.error
                });

            }


            // =================================================
            // RUN FAULT LOCATION
            // =================================================

            const locationProcess = spawn(
                pythonPath,
                [locationScript]
            );


            let locationOutput = "";
            let locationError = "";


            // Send prediction + loss to location script
            locationProcess.stdin.write(
                JSON.stringify({
                    predicted_class: prediction.predicted_class,
                    loss: signalData.loss
                })
            );

            locationProcess.stdin.end();


            // Receive location result
            locationProcess.stdout.on("data", (data) => {

                locationOutput += data.toString();

            });


            // Receive location errors
            locationProcess.stderr.on("data", (data) => {

                locationError += data.toString();

            });


            // Handle location process error
            locationProcess.on("error", (err) => {

                console.error("Location process error:", err);

                return res.status(500).json({
                    message: "Unable to start fault location process",
                    error: err.message
                });

            });


            // =================================================
            // LOCATION COMPLETED
            // =================================================

            locationProcess.on("close", (locationCode) => {

                if (locationCode !== 0) {

                    console.error(
                        "Fault location error:",
                        locationError
                    );

                    return res.status(500).json({
                        message: "Fault location estimation failed",
                        error: locationError
                    });

                }


                try {

                    const locationResult =
                        JSON.parse(locationOutput);


                    // Check location error
                    if (locationResult.error) {

                        return res.status(400).json({
                            message: "Fault location error",
                            error: locationResult.error
                        });

                    }


                    // =================================================
                    // SAVE SIGNAL TO MYSQL
                    // =================================================

                    const sql = `
                        INSERT INTO signal_records
                        (
                            site_id,
                            client_id,
                            snr,
                            reflectance,
                            loss,
                            predicted_class,
                            predicted_fault,
                            signal_status
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `;


                    db.query(
                        sql,
                        [
                            signalData.site_id,
                            signalData.client_id || null,
                            signalData.SNR,
                            signalData.Reflectance,
                            signalData.loss,
                            prediction.predicted_class,
                            prediction.predicted_fault,
                            prediction.signal_status
                        ],

                        (err, result) => {

                            if (err) {

                                return res.status(500).json({
                                    message: "Failed to save signal",
                                    error: err.message
                                });

                            }


                            const signalId = result.insertId;


                            // =================================================
                            // CREATE ALERT FOR FAULT
                            // =================================================

                            if (
                                prediction.signal_status === "FAULT"
                            ) {

                                let severity = "WARNING";


                                // Fibre Cut = Critical
                                if (
                                    prediction.predicted_fault ===
                                    "Fibre Cut"
                                ) {

                                    severity = "CRITICAL";

                                }


                                const alertSql = `
                                    INSERT INTO alerts
                                    (
                                        signal_id,
                                        site_id,
                                        fault_type,
                                        severity,
                                        fault_location,
                                        status
                                    )
                                    VALUES (?, ?, ?, ?, ?, ?)
                                `;


                                db.query(
                                    alertSql,
                                    [
                                        signalId,
                                        signalData.site_id,
                                        prediction.predicted_fault,
                                        severity,
                                        locationResult.fault_location,
                                        "Detected"
                                    ],

                                    (alertErr, alertResult) => {

                                        if (alertErr) {
                                            return res.status(500).json({
                                                message: "Signal saved but alert creation failed",
                                                signalId: signalId,
                                                error: alertErr.message
                                            });
                                        }

                                        const alertId = alertResult.insertId;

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
                                            JOIN signal_records
                                                ON alerts.signal_id = signal_records.id
                                            LEFT JOIN client_sites
                                                ON sites.id = client_sites.site_id
                                                AND signal_records.client_id IS NULL
                                            JOIN clients
                                                ON clients.id = COALESCE(
                                                    signal_records.client_id,
                                                    client_sites.client_id
                                                )
                                            WHERE alerts.id = ?
                                            ORDER BY clients.id
                                            LIMIT 1
                                        `;

                                        db.query(emailSql, [alertId], async (emailLookupErr, emailResults) => {

                                            let emailStatus = "not_sent";

                                            if (emailLookupErr) {
                                                console.error("Could not retrieve client email:", emailLookupErr.message);
                                                emailStatus = "lookup_failed";

                                            } else if (
                                                emailResults.length > 0 &&
                                                emailResults[0].email &&
                                                !emailResults[0].email.endsWith(".test")
                                            ) {
                                                try {

                                                    const budgetAvailable = await emailBudget.canSendEmail();

                                                    if (!budgetAvailable) {

                                                        emailStatus = "monthly_budget_exhausted";
                                                        console.log("Monthly email budget reached. Detection email skipped.");

                                                    } else {

                                                        await emailService.sendFaultDetectedEmail(emailResults[0]);

                                                        emailStatus = "sent";

                                                        db.query(
                                                            "UPDATE alerts SET detection_email_sent_at = NOW() WHERE id = ?",
                                                            [alertId],
                                                            (trackingErr) => {
                                                                if (trackingErr) {
                                                                    console.error("Detection email tracking failed:", trackingErr.message);
                                                                }
                                                            }
                                                        );

                                                    }

                                                } catch (emailError) {

                                                    console.error("Detection email failed:", emailError.message);
                                                    emailStatus = "failed";

                                                }

                                            } else {
                                                emailStatus = "no_deliverable_email";
                                            }

                                            return res.status(201).json({
                                                message: "Signal processed and alert created",
                                                signalId,
                                                alertId,
                                                prediction,
                                                fault_location: locationResult.fault_location,
                                                location_accuracy: locationResult.location_accuracy,
                                                email_status: emailStatus,

                                                alert: {
                                                    fault_type: prediction.predicted_fault,
                                                    severity,
                                                    fault_location: locationResult.fault_location,
                                                    location_accuracy: locationResult.location_accuracy,
                                                    status: "Detected"
                                                }
                                            });

                                        });
                                    }
                                );


                            } else {

                                // =================================================
                                // NORMAL SIGNAL
                                // =================================================

                                return res.status(201).json({

                                    message:
                                        "Signal processed successfully",

                                    signalId:
                                        signalId,

                                    prediction:
                                        prediction,

                                    fault_location:
                                        null,

                                    alert:
                                        null

                                });

                            }

                        }
                    );


                } catch (error) {

                    console.error(
                        "Invalid location output:",
                        locationOutput
                    );

                    return res.status(500).json({

                        message:
                            "Invalid fault location response",

                        error:
                            error.message,

                        locationOutput:
                            locationOutput

                    });

                }

            });

        } catch (error) {

            console.error(
                "Invalid Python prediction output:",
                output
            );

            return res.status(500).json({

                message:
                    "Invalid prediction response",

                error:
                    error.message,

                pythonOutput:
                    output

            });

        }

    });

};


// =====================================================
// GET REAL SAMPLE FROM OTDR DATASET
// =====================================================

exports.getSampleSignal = (req, res) => {

    const fs = require("fs");
    const readline = require("readline");

    const datasetPath = path.join(
        __dirname,
        "../../dataset/OTDR_data.csv"
    );

    const stream = fs.createReadStream(datasetPath);

    const rl = readline.createInterface({
        input: stream,
        crlfDelay: Infinity
    });

    let headers = null;
    let firstDataRow = null;

    rl.on("line", (line) => {

        // First line contains column names
        if (!headers) {

            headers = line.split(",");

            return;

        }

        // Get the first real data row
        if (!firstDataRow && line.trim()) {

            firstDataRow = line.split(",");

            rl.close();
            stream.destroy();

        }

    });

    rl.on("close", () => {

        if (!headers || !firstDataRow) {

            return res.status(500).json({
                error: "Unable to read dataset sample."
            });

        }

        const sample = {};

        headers.forEach((header, index) => {

            sample[header.trim()] =
                firstDataRow[index] !== undefined
                    ? Number(firstDataRow[index])
                    : null;

        });

        res.json(sample);

    });

    rl.on("error", (error) => {

        console.error(
            "Dataset reading error:",
            error
        );

        res.status(500).json({
            error: "Unable to read OTDR dataset."
        });

    });

};


// =====================================================
// BULK IMPORT OTDR SIGNALS
// =====================================================

exports.bulkImportSignals = (req, res) => {

    const count = Number(req.body.count || 2000);
    const randomState = Number(req.body.random_state || 42);
    const dryRun = req.body.dry_run === true;

    // Validate requested number of records
    if (!Number.isInteger(count) || count < 1 || count > 2000) {
        return res.status(400).json({
            message: "Count must be between 1 and 2000"
        });
    }

    // Python script paths
    const pythonPath = process.env.PYTHON_PATH ||
    (process.platform === "win32"
        ? path.join(__dirname, "../../venv/Scripts/python.exe")
        : "python3");

    const predictionScript = path.join(
        __dirname,
        "../../ml/bulk_predict.py"
    );

    // Run bulk ML prediction
    const pythonProcess = spawn(
        pythonPath,
        [predictionScript]
    );

    let output = "";
    let errorOutput = "";

    pythonProcess.stdin.write(JSON.stringify({
        count: count,
        random_state: randomState
    }));

    pythonProcess.stdin.end();

    pythonProcess.stdout.on("data", (data) => {
        output += data.toString();
    });

    pythonProcess.stderr.on("data", (data) => {
        errorOutput += data.toString();
    });

    pythonProcess.on("error", (error) => {
        return res.status(500).json({
            message: "Unable to start bulk prediction",
            error: error.message
        });
    });

    pythonProcess.on("close", (code) => {

        if (code !== 0) {
            return res.status(500).json({
                message: "Bulk prediction failed",
                error: errorOutput
            });
        }

        let predictionData;

        try {
            predictionData = JSON.parse(output);
        } catch (error) {
            return res.status(500).json({
                message: "Invalid Python output",
                error: error.message
            });
        }

        if (
            !predictionData.success ||
            !Array.isArray(predictionData.records) ||
            predictionData.records.length !== count
        ) {
            return res.status(500).json({
                message: "Bulk prediction returned invalid records",
                error: predictionData.error || "Record count mismatch"
            });
        }

        // Get available sites
        db.query(
            `
                SELECT
                    cs.site_id AS id,
                    cs.client_id
                FROM client_sites cs
                JOIN clients c
                    ON cs.client_id = c.id
                ORDER BY cs.site_id, cs.client_id
            `,
            (siteError, sites) => {

                if (siteError) {
                    return res.status(500).json({
                        message: "Unable to retrieve sites",
                        error: siteError.message
                    });
                }

                if (sites.length === 0) {
                    return res.status(400).json({
                        message: "No sites found. Add sites before importing."
                    });
                }

                // Distribute records across available sites
                const signalRows = [];
                const alertRows = [];

                const summary = {};

                predictionData.records.forEach((record, index) => {

                    const assignment = sites[index % sites.length];
                    const siteId = assignment.id;
                    const clientId = assignment.client_id;
                    const predictedClass = record.predicted_class;
                    const fault = record.predicted_fault;
                    const loss = Number(record.loss);

                    signalRows.push([
                        siteId,
                        clientId,
                        record.SNR,
                        record.Reflectance,
                        record.loss,
                        predictedClass,
                        fault,
                        record.signal_status
                    ]);

                    summary[fault] = (summary[fault] || 0) + 1;

                    // Create alert information for fault records
                    if (record.signal_status === "FAULT") {

                        let faultLocation = null;

                        // Match the existing fault-location rules
                        switch (predictedClass) {
                            case 1:
                                faultLocation = loss >= 0.1 ? 8.0 : 5.0;
                                break;
                            case 2:
                                faultLocation = loss >= 0.5 ? 20.0 : 12.0;
                                break;
                            case 3:
                                faultLocation = loss >= 0.5 ? 20.0 : 15.0;
                                break;
                            case 4:
                                faultLocation = 3.0;
                                break;
                            case 5:
                                faultLocation = 5.0;
                                break;
                            case 6:
                                faultLocation = 2.0;
                                break;
                            case 7:
                                faultLocation = 25.0;
                                break;
                        }

                        const severity =
                            fault === "Fibre Cut"
                                ? "CRITICAL"
                                : "WARNING";

                        alertRows.push({
                            signalIndex: index,
                            siteId: siteId,
                            faultType: fault,
                            severity: severity,
                            faultLocation: faultLocation
                        });
                    }
                });

                // Dry run: do not insert anything into MySQL
                if (dryRun) {
                    return res.json({
                        message: "Dry run successful. No database records were created.",
                        totalRecords: signalRows.length,
                        totalFaults: alertRows.length,
                        totalNormal: signalRows.length - alertRows.length,
                        sitesUsed: sites.length,
                        faultSummary: summary
                    });
                }

                // Prepare bulk signal insertion
                const signalSql = `
                    INSERT INTO signal_records
                    (
                        site_id,
                        client_id,
                        snr,
                        reflectance,
                        loss,
                        predicted_class,
                        predicted_fault,
                        signal_status
                    )
                    VALUES ?
                `;

                // Start transaction
                db.beginTransaction((transactionError) => {

                    if (transactionError) {
                        return res.status(500).json({
                            message: "Unable to start database transaction",
                            error: transactionError.message
                        });
                    }

                    db.query(signalSql, [signalRows], (insertError, result) => {

                        if (insertError) {
                            return db.rollback(() => {
                                res.status(500).json({
                                    message: "Signal insertion failed",
                                    error: insertError.message
                                });
                            });
                        }

                        const firstSignalId = result.insertId;

                        // Prepare alerts using the inserted signal IDs
                        const alertValues = alertRows.map((alert) => [
                            firstSignalId + alert.signalIndex,
                            alert.siteId,
                            alert.faultType,
                            alert.severity,
                            alert.faultLocation,
                            "Detected"
                        ]);

                        const finishImport = () => {

                            db.commit((commitError) => {

                                if (commitError) {
                                    return db.rollback(() => {
                                        res.status(500).json({
                                            message: "Database commit failed",
                                            error: commitError.message
                                        });
                                    });
                                }

                                return res.status(201).json({
                                    message: "Bulk import completed successfully",
                                    totalSignalsInserted: signalRows.length,
                                    totalAlertsCreated: alertRows.length,
                                    totalNormalSignals:
                                        signalRows.length - alertRows.length,
                                    sitesUsed: sites.length,
                                    faultSummary: summary
                                });
                            });
                        };

                        // If there are no faults, only commit signals
                        if (alertValues.length === 0) {
                            return finishImport();
                        }

                        const alertSql = `
                            INSERT INTO alerts
                            (
                                signal_id,
                                site_id,
                                fault_type,
                                severity,
                                fault_location,
                                status
                            )
                            VALUES ?
                        `;

                        db.query(
                            alertSql,
                            [alertValues],
                            (alertError) => {

                                if (alertError) {
                                    return db.rollback(() => {
                                        res.status(500).json({
                                            message: "Alert insertion failed",
                                            error: alertError.message
                                        });
                                    });
                                }

                                finishImport();
                            }
                        );
                    });
                });
            }
        );
    });
};


// =====================================================
// EXPORT FUNCTIONS
// =====================================================

module.exports = {
    getSignals: exports.getSignals,
    getSignalById: exports.getSignalById,
    createSignal: exports.createSignal,
    getSampleSignal: exports.getSampleSignal,
    bulkImportSignals: exports.bulkImportSignals
};
