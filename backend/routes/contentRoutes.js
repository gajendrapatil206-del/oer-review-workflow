const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const router = express.Router();
const Content = require("../models/content");
const { requireAuth, requireRole } = require("../middleware/auth");
const { classifyContent } = require("../utils/aiSorter");

// Ensure uploads folder exists automatically
const uploadDir = path.join(__dirname, "..", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname.replace(/\s+/g, "_")}`;
    cb(null, uniqueName);
  },
});

const ALLOWED_EXTS = [".pdf", ".doc", ".docx", ".ppt", ".pptx"];

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB max
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTS.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF, DOC, DOCX, PPT, and PPTX files are allowed."));
    }
  },
});

// PUBLIC: Anyone visiting the website can view Approved content (no login needed)
router.get("/approved", async (req, res) => {
  try {
    const items = await Content.find({ status: "Approved" }).sort({ updatedAt: -1 });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// All logged-in roles can view all submissions
router.get("/", requireAuth, async (req, res) => {
  try {
    const items = await Content.find().sort({ createdAt: -1 });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Only Contributors can submit new educational content (auto-sorted by Gemini AI)
router.post("/", requireAuth, requireRole("contributor"), (req, res) => {
  upload.single("file")(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message });
    }
    try {
      const { title, subject, description, resourceUrl } = req.body;
      const aiResult = await classifyContent({
        title,
        subject,
        description,
        filePath: req.file ? req.file.path : null,
      });

      const newItem = new Content({
        title,
        subject,
        description,
        resourceUrl,
        fileUrl: req.file ? `/uploads/${req.file.filename}` : "",
        fileName: req.file ? req.file.originalname : "",
        authorName: req.user.name,
        aiCategory: aiResult.aiCategory,
        aiLevel: aiResult.aiLevel,
        aiTags: aiResult.aiTags,
        aiSummary: aiResult.aiSummary,
      });
      const saved = await newItem.save();
      res.status(201).json(saved);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
});

// Admin-only: Re-sort all existing submissions using Gemini AI
router.post("/ai-sort-all", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const allItems = await Content.find();
    for (const item of allItems) {
      const localPath = item.fileUrl
        ? path.join(__dirname, "..", item.fileUrl)
        : null;
      const aiResult = await classifyContent({
        title: item.title,
        subject: item.subject,
        description: item.description,
        filePath: localPath,
      });
      item.aiCategory = aiResult.aiCategory;
      item.aiLevel = aiResult.aiLevel;
      item.aiTags = aiResult.aiTags;
      item.aiSummary = aiResult.aiSummary;
      await item.save();
    }
    res.json({ message: `Sorted ${allItems.length} item(s) with Gemini AI.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Only Reviewers can add a review and update status
router.post("/:id/review", requireAuth, requireRole("reviewer"), async (req, res) => {
  try {
    const { comment, decision } = req.body;
    const item = await Content.findById(req.params.id);
    if (!item) return res.status(404).json({ error: "Content not found" });

    item.reviews.push({
      reviewerName: req.user.name,
      comment,
      decision,
    });
    item.status = decision;
    const updated = await item.save();
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Only Admin can delete a submission
router.delete("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    await Content.findByIdAndDelete(req.params.id);
    res.json({ message: "Deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
