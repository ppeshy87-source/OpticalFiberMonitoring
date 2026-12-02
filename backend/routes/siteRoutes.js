const express = require("express");

const router = express.Router();

const {
    getSites,
    getSiteById,
    createSite,
    updateSite,
    deleteSite
} = require("../controllers/siteController");

router.get("/", getSites);

router.get("/:id", getSiteById);

router.post("/", createSite);

router.put("/:id", updateSite);

router.delete("/:id", deleteSite);

module.exports = router;