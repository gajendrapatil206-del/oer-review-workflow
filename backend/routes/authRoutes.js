const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// Login for Admin, Contributor, and Reviewer
router.post("/login", async (req, res) => {
  try {
    const { userId, password } = req.body;
    if (!userId || !password) {
      return res.status(400).json({ error: "User ID and password are required." });
    }

    const user = await User.findOne({ userId: userId.trim() });
    if (!user) {
      return res.status(401).json({ error: "Invalid User ID or password." });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid User ID or password." });
    }

    const payload = {
      id: user._id,
      userId: user.userId,
      name: user.name,
      role: user.role,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: payload });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin-only: Create permanent Contributor or Reviewer account
router.post("/users", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const { name, userId, password, role } = req.body;
    if (!name || !userId || !password || !role) {
      return res.status(400).json({ error: "All fields are required." });
    }

    if (!["contributor", "reviewer"].includes(role)) {
      return res.status(400).json({ error: "Role must be contributor or reviewer." });
    }

    const existing = await User.findOne({ userId: userId.trim() });
    if (existing) {
      return res.status(400).json({ error: "That User ID already exists." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      name: name.trim(),
      userId: userId.trim(),
      password: hashedPassword,
      role,
    });

    res.status(201).json({
      _id: newUser._id,
      name: newUser.name,
      userId: newUser.userId,
      role: newUser.role,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin-only: View all accounts (passwords hidden)
router.get("/users", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const users = await User.find().select("-password").sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin-only: Delete a Contributor or Reviewer account
router.delete("/users/:id", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: "You cannot delete your own admin account." });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: "User deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
