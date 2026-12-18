const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema({
  reviewerName: { type: String, required: true },
  comment: { type: String, required: true },
  decision: {
    type: String,
    enum: ["Approved", "Revision Requested", "Under Review"],
    required: true,
  },
  reviewedAt: { type: Date, default: Date.now },
});

const contentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    subject: { type: String, required: true },
    authorName: { type: String, required: true },
    description: { type: String, required: true },
    resourceUrl: { type: String },
    fileUrl: { type: String },
    fileName: { type: String },
    fileMimeType: { type: String },
    fileData: { type: Buffer, select: false },
        aiCategory: { type: String, default: "General" },
    aiLevel: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced"],
      default: "Intermediate",
    },
    aiTags: [{ type: String }],
    aiSummary: { type: String, default: "" },
    helpfulCount: { type: Number, default: 0 },
    downloads: { type: Number, default: 0 },



    status: {
      type: String,
      enum: ["Pending", "Under Review", "Approved", "Revision Requested"],
      default: "Pending",
    },
    reviews: [reviewSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Content", contentSchema);
