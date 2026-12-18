const express = require("express");
const multer = require("multer");
const path = require("path");
const router = express.Router();
const Content = require("../models/content");
const { requireAuth, requireRole } = require("../middleware/auth");
const { classifyContent } = require("../utils/aiSorter");

const ALLOWED_EXTS = [".pdf", ".doc", ".docx", ".ppt", ".pptx"];

// Keep file in memory so we can save it directly into MongoDB (10 MB max)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTS.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF, DOC, DOCX, PPT, and PPTX files are allowed."));
    }
  },
});

// PUBLIC: Anyone visiting the website can view Approved content
router.get("/approved", async (req, res) => {
  try {
    const items = await Content.find({ status: "Approved" }).sort({ updatedAt: -1 });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUBLIC: Serve permanently stored file from MongoDB
router.get("/:id/file", async (req, res) => {
  try {
    const item = await Content.findById(req.params.id).select("+fileData");
    if (!item || !item.fileData) {
      return res.status(404).json({ error: "File not found." });
    }
    res.set("Content-Type", item.fileMimeType || "application/octet-stream");
    res.set(
      "Content-Disposition",
      `inline; filename="${(item.fileName || "resource").replace(/"/g, "")}"`
    );
    await Content.updateOne({ _id: item._id }, { $inc: { downloads: 1 } });
    res.send(item.fileData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// PUBLIC: Increment Helpful upvote count on an approved resource
router.post("/:id/helpful", async (req, res) => {
  try {
    const updated = await Content.findByIdAndUpdate(
      req.params.id,
      { $inc: { helpfulCount: 1 } },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: "Content not found." });
    res.json({ helpfulCount: updated.helpfulCount });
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
        fileBuffer: req.file ? req.file.buffer : null,
      });

      const newItem = new Content({
        title,
        subject,
        description,
        resourceUrl,
        fileName: req.file ? req.file.originalname : "",
        fileMimeType: req.file ? req.file.mimetype : "",
        fileData: req.file ? req.file.buffer : undefined,
        authorName: req.user.name,
        aiCategory: aiResult.aiCategory,
        aiLevel: aiResult.aiLevel,
        aiTags: aiResult.aiTags,
        aiSummary: aiResult.aiSummary,
      });

      if (req.file) {
        newItem.fileUrl = `/api/contents/${newItem._id}/file`;
      }

      const saved = await newItem.save();
      const responseObj = saved.toObject();
      delete responseObj.fileData;
      res.status(201).json(responseObj);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });
});

// Admin-only: Re-sort all existing submissions using Gemini AI
router.post("/ai-sort-all", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const allItems = await Content.find().select("+fileData");
    for (const item of allItems) {
      const aiResult = await classifyContent({
        title: item.title,
        subject: item.subject,
        description: item.description,
        fileBuffer: item.fileData || null,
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
