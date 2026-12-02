const express = require("express");

const router = express.Router();

const {
    getClients,
    getClientById,
    createClient,
    updateClient,
    deleteClient
} = require("../controllers/clientController");

// Get all clients
router.get("/", getClients);

// Get one client
router.get("/:id", getClientById);

// Add client
router.post("/", createClient);

// Update client
router.put("/:id", updateClient);

// Delete client
router.delete("/:id", deleteClient);

module.exports = router;