
const express = require("express");

const router = express.Router();

const {
    getAlerts,
    getAlertById,
    updateAlert,
    reviewAlert
} = require("../controllers/alertController");

router.get("/", getAlerts);

router.get("/:id", getAlertById);

router.put("/:id", updateAlert);

// Provider reviews a machine-generated prediction
router.put("/:id/review", reviewAlert);

module.exports = router;
