
const express = require("express");

const router = express.Router();

const {
    getSites,
    getSiteById,
    createSite,
    assignClientToSite,
    updateSite,
    deleteSite
} = require("../controllers/siteController");

router.get("/", getSites);

router.post("/", createSite);

// Assign an existing client to an existing site
router.post("/:id/clients", assignClientToSite);

router.get("/:id", getSiteById);

router.put("/:id", updateSite);

router.delete("/:id", deleteSite);

module.exports = router;
