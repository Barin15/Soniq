
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import path from "path";

import connectDB from "./config/db.js";

import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import songRoutes from "./routes/songRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";

dotenv.config();

const app = express();

// Middleware
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded audio files
app.use(
    "/uploads",
    express.static(path.join(process.cwd(), "backend", "uploads"))
);

// Connect database
await connectDB();

// Main route
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to the Music Application API",
        status: "Running"
    });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/songs", songRoutes);
app.use("/api/admin", adminRoutes);

// Handle unknown routes
app.use((req, res) => {
    res.status(404).json({
        message: "Route not found."
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error(err.message);

    res.status(err instanceof Error && err.message.includes("Only") ? 400 : 500)
        .json({
            message: err.message || "Internal server error."
        });
});

const PORT = process.env.PORT || 8081;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
