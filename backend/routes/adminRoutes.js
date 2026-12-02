
import express from "express";

import {
    getAllUsers,
    getUserById,
    suspendUser,
    activateUser,
    deleteUser,
    getDashboardStats,
    updateUserRole
} from "../controllers/adminController.js";

import { protect } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";

const router = express.Router();

router.use(protect, authorize("admin"));

// Dashboard
router.get("/stats", getDashboardStats);

// User management
router.get("/users", getAllUsers);
router.get("/users/:id", getUserById);
router.patch("/users/:id/role", updateUserRole);
router.patch("/users/:id/suspend", suspendUser);
router.patch("/users/:id/activate", activateUser);
router.delete("/users/:id", deleteUser);

export default router;
