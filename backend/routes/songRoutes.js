import express from "express";

import {
  getAllSongs,
  getSongById,
  uploadSong,
  updateSong,
  deleteSong,
  getMySongs,
  recordSongPlay
} from "../controllers/songController.js";

import { protect } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/roleMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Only signed-in users can browse songs.
router.get("/", protect, getAllSongs);
router.get("/my-songs", protect, authorize("artist"), getMySongs);
router.get("/:id", protect, getSongById);
router.post("/:id/play", protect, recordSongPlay);

// Artists can upload songs.
router.post(
  "/",
  protect,
  authorize("artist"),
  upload.single("audio"),
  uploadSong
);

// Artists can update their own songs; admins can update any song.
router.put(
  "/:id",
  protect,
  authorize("artist", "admin"),
  upload.single("audio"),
  updateSong
);

// Artists can delete their own songs; admins can delete any song.
router.delete(
  "/:id",
  protect,
  authorize("artist", "admin"),
  deleteSong
);

export default router;
