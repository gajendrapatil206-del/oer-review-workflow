const express = require("express");
const router = express.Router();
const AccessRequest = require("../models/accessRequest");
const { requireAuth, requireRole } = require("../middleware/auth");

// PUBLIC: Anyone can request a Contributor or Reviewer account
router.post("/", async (req, res) => {
  try {
    const { name, email, requestedRole, department, reason } = req.body;
    if (!name || !email || !requestedRole) {
      return res
        .status(400)
        .json({ error: "Name, email, and requested role are required." });
    }
    const created = await AccessRequest.create({
      name,
      email,
      requestedRole,
      department: department || "",
      reason: reason || "",
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ADMIN ONLY: List all access requests (newest first)
router.get("/", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const requests = await AccessRequest.find().sort({ createdAt: -1 });
    res.json(requests);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ADMIN ONLY: Update request status (Approved or Dismissed)
router.patch("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const { status } = req.body;
    const updated = await AccessRequest.findByIdAndUpdate(
      req.params.id,
      { status },
      { returnDocument: "after", runValidators: true }
    );
    if (!updated) {
      return res.status(404).json({ error: "Request not found." });
    }
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ADMIN ONLY: Delete a request
router.delete("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    await AccessRequest.findByIdAndDelete(req.params.id);
    res.json({ message: "Request deleted." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
