const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();
const User = require("./models/user");

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const existing = await User.findOne({ userId: "admin01" });
    if (existing) {
      console.log("Admin account already exists.");
      process.exit(0);
    }

    const hashedPassword = await bcrypt.hash("Admin123", 10);
    await User.create({
      name: "System Admin",
      userId: "admin01",
      password: hashedPassword,
      role: "admin",
    });

    console.log("Admin created! User ID: admin01 | Password: Admin123");
    process.exit(0);
  } catch (err) {
    console.error("Error creating admin:", err.message);
    process.exit(1);
  }
}

createAdmin();
