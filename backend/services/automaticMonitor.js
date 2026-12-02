const fs = require("fs");
const path = require("path");
const readline = require("readline");
const db = require("../config/db");

// =====================================================
// AUTOMATIC SIGNAL MONITOR
// =====================================================

const API_URL = `http://localhost:${process.env.PORT || 5000}/api/signals`;
const DATASET_PATH = path.join(__dirname, "../../dataset/OTDR_data.csv");

// Monitor interval: 120 seconds
const INTERVAL_MS = 2 * 60 * 1000;

let monitoringTimer = null;
let monitoringBusy = false;
let datasetHeaders = [];
let datasetRows = [];

// =====================================================
// LOAD DATASET
// =====================================================

async function loadDataset() {

    const stream = fs.createReadStream(DATASET_PATH);

    const rl = readline.createInterface({
        input: stream,
        crlfDelay: Infinity
    });

    let firstLine = true;

    for await (const line of rl) {

        if (!line.trim()) continue;

        if (firstLine) {
            datasetHeaders = line.split(",").map(h => h.trim());
            firstLine = false;
            continue;
        }

        const values = line.split(",");

        if (values.length !== datasetHeaders.length) continue;

        const record = {};

        datasetHeaders.forEach((header, index) => {

            if (
                header !== "" &&
                header !== "Class" &&
                header !== "Unnamed: 0"
            ) {
                record[header] = Number(values[index]);
            }

        });

        datasetRows.push(record);
    }

    console.log(
        `Automatic monitor dataset loaded: ${datasetRows.length} records`
    );
}

// =====================================================
// GET RANDOM SIGNAL
// =====================================================

function getRandomSignal() {

    if (datasetRows.length === 0) {
        throw new Error("Dataset is empty.");
    }

    const index = Math.floor(Math.random() * datasetRows.length);

    return datasetRows[index];
}

// =====================================================
// GET AVAILABLE SITES
// =====================================================

function getSites() {

    return new Promise((resolve, reject) => {

        db.query(
            "SELECT id FROM sites ORDER BY id ASC",
            (err, results) => {

                if (err) return reject(err);

                if (!results || results.length === 0) {
                    return reject(new Error("No sites available."));
                }

                resolve(results);
            }
        );

    });
}

// =====================================================
// SUBMIT AUTOMATIC SIGNAL
// =====================================================

async function processAutomaticSignal() {

    if (monitoringBusy) {
        console.log("Previous monitoring cycle is still running.");
        return;
    }

    monitoringBusy = true;

    try {

        const sites = await getSites();

        const site = sites[
            Math.floor(Math.random() * sites.length)
        ];

        const signal = getRandomSignal();

        const payload = {
            ...signal,
            site_id: site.id
        };

        const response = await fetch(API_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(payload)

        });

        const result = await response.json();

        if (!response.ok) {

            throw new Error(
                result.message || "Signal processing failed."
            );

        }

        console.log("--------------------------------------");
        console.log("AUTOMATIC SIGNAL MONITOR");
        console.log("Site ID:", site.id);
        console.log("Signal ID:", result.signalId);
        console.log(
            "Fault:",
            result.prediction?.predicted_fault ||
            result.predicted_fault ||
            "Processed"
        );
        console.log("Status:", result.message);
        console.log("--------------------------------------");

    } catch (error) {

        console.error(
            "Automatic monitoring error:",
            error.message
        );

    } finally {

        monitoringBusy = false;

    }
}

// =====================================================
// START MONITORING
// =====================================================

async function startMonitoring() {

    if (monitoringTimer) {
        console.log("Automatic monitoring is already running.");
        return;
    }

    try {

        await loadDataset();

        console.log("Automatic signal monitoring started.");
        console.log("Monitoring interval: 2 minutes.");

        // Process the first reading
        await processAutomaticSignal();

        // Continue monitoring periodically
        monitoringTimer = setInterval(
            processAutomaticSignal,
            INTERVAL_MS
        );

    } catch (error) {

        console.error(
            "Unable to start automatic monitoring:",
            error.message
        );

    }
}

// =====================================================
// STOP MONITORING
// =====================================================

function stopMonitoring() {

    if (monitoringTimer) {

        clearInterval(monitoringTimer);
        monitoringTimer = null;

        console.log("Automatic monitoring stopped.");

    }
}

// =====================================================
// EXPORT
// =====================================================

module.exports = {
    startMonitoring,
    stopMonitoring
};