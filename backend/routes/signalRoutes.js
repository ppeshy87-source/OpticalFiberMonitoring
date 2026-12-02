
const express = require("express");

const router = express.Router();

const {
    getSignals,
    getSignalById,
    createSignal,
    getSampleSignal,
    bulkImportSignals
} = require("../controllers/signalController");

router.get("/", getSignals);

router.get("/sample", getSampleSignal);

// Bulk import must be registered before /:id
router.post("/bulk-import", bulkImportSignals);

router.get("/:id", getSignalById);

router.post("/", createSignal);

module.exports = router;
