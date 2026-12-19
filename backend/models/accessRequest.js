const mongoose = require("mongoose");

const accessRequestSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    requestedRole: {
      type: String,
      enum: ["contributor", "reviewer"],
      required: true,
    },
    department: { type: String, default: "", trim: true },
    reason: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Dismissed"],
      default: "Pending",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AccessRequest", accessRequestSchema);
