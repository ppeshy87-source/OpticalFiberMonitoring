const express = require("express");

const router = express.Router();

const {
    getAlerts,
    getAlertById,
    updateAlert
} = require("../controllers/alertController");

router.get("/", getAlerts);

router.get("/:id", getAlertById);

router.put("/:id", updateAlert);

module.exports = router;