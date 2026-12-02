
import Song from "../models/song.js";
import fs from "fs";
import path from "path";

const removeAudioFile = (audioUrl) => {
    if (!audioUrl || !audioUrl.startsWith("/uploads/")) {
        return;
    }

    const filename = path.basename(audioUrl);

    const filePath = path.join(
        process.cwd(),
        "backend",
        "uploads",
        filename
    );

    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
};


// FETCH ALL SONGS
export const getAllSongs = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

        const { search, genre } = req.query;

        const filter = {};

        if (search) {
            filter.$or = [
                { title: { $regex: search, $options: "i" } },
                { artist: { $regex: search, $options: "i" } }
            ];
        }

        if (genre) {
            filter.genre = { $regex: `^${genre}$`, $options: "i" };
        }

        const songs = await Song.find(filter)
            .select("-listeners")
            .populate("uploadedBy", "name")
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        const total = await Song.countDocuments(filter);

        res.status(200).json({
            total,
            page,
            totalPages: Math.ceil(total / limit),
            songs
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// FETCH ONE SONG
export const getSongById = async (req, res) => {
    try {
        const song = await Song.findById(req.params.id)
            .select("-listeners")
            .populate("uploadedBy", "name");

        if (!song) {
            return res.status(404).json({
                message: "Song not found."
            });
        }

        res.status(200).json(song);

    } catch (error) {
        res.status(400).json({
            message: "Invalid song ID."
        });
    }
};


// UPLOAD SONG
export const uploadSong = async (req, res) => {
    try {
        const { title, artist, genre, album, coverImage } = req.body;

        if (!title || !artist || !req.file) {
            return res.status(400).json({
                message: "Title, artist and audio file are required."
            });
        }

        const song = await Song.create({
            title,
            artist,
            genre,
            album,
            coverImage: coverImage?.trim() || "",
            audioUrl: `/uploads/${req.file.filename}`,
            uploadedBy: req.user._id
        });

        res.status(201).json({
            message: "Song uploaded successfully.",
            song
        });

    } catch (error) {
        if (req.file) {
            fs.unlinkSync(req.file.path);
        }

        res.status(500).json({
            message: error.message
        });
    }
};


// UPDATE SONG
export const updateSong = async (req, res) => {
    try {
        const song = await Song.findById(req.params.id);

        if (!song) {
            if (req.file) fs.unlinkSync(req.file.path);

            return res.status(404).json({
                message: "Song not found."
            });
        }

        const isAdmin = req.user.role === "admin";

        const isOwner =
            song.uploadedBy.toString() === req.user._id.toString();

        if (!isAdmin && !isOwner) {
            if (req.file) fs.unlinkSync(req.file.path);

            return res.status(403).json({
                message: "You can only update your own songs."
            });
        }

        const allowedFields = ["title", "artist", "genre", "album", "coverImage"];

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                song[field] = req.body[field];
            }
        });

        if (req.file) {
            removeAudioFile(song.audioUrl);
            song.audioUrl = `/uploads/${req.file.filename}`;
        }

        await song.save();

        res.status(200).json({
            message: "Song updated successfully.",
            song
        });

    } catch (error) {
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }

        res.status(500).json({
            message: error.message
        });
    }
};


// DELETE SONG
export const deleteSong = async (req, res) => {
    try {
        const song = await Song.findById(req.params.id);

        if (!song) {
            return res.status(404).json({
                message: "Song not found."
            });
        }

        const isAdmin = req.user.role === "admin";

        const isOwner =
            song.uploadedBy.toString() === req.user._id.toString();

        if (!isAdmin && !isOwner) {
            return res.status(403).json({
                message: "You can only delete your own songs."
            });
        }

        removeAudioFile(song.audioUrl);

        await song.deleteOne();

        res.status(200).json({
            message: "Song deleted successfully."
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// FETCH MY SONGS
export const getMySongs = async (req, res) => {
    try {
        const songs = await Song.find({
            uploadedBy: req.user._id
        }).sort({ createdAt: -1 });

        const uniqueListeners = new Set();
        let totalPlays = 0;
        const artistSongs = songs.map((song) => {
            const songData = song.toObject();
            const songListeners = songData.listeners || [];

            songListeners.forEach((listenerId) => {
                uniqueListeners.add(listenerId.toString());
            });
            totalPlays += songData.playCount || 0;
            delete songData.listeners;

            return {
                ...songData,
                listenerCount: songListeners.length,
                playCount: songData.playCount || 0
            };
        });

        res.status(200).json({
            total: songs.length,
            totalSongs: songs.length,
            totalPlays,
            totalListeners: uniqueListeners.size,
            songs: artistSongs
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};

// RECORD A PLAY AND COUNT DISTINCT SIGNED-IN LISTENERS.
export const recordSongPlay = async (req, res) => {
    try {
        const song = await Song.findById(req.params.id).select("uploadedBy");

        if (!song) {
            return res.status(404).json({
                message: "Song not found."
            });
        }

        const update = { $inc: { playCount: 1 } };
        const isArtistListening =
            song.uploadedBy.toString() === req.user._id.toString();

        if (!isArtistListening) {
            update.$addToSet = { listeners: req.user._id };
        }

        await Song.updateOne({ _id: song._id }, update);
        const updatedSong = await Song.findById(song._id).select("playCount");

        res.status(200).json({
            message: "Play recorded.",
            playCount: updatedSong?.playCount || 0
        });
    } catch (error) {
        res.status(400).json({
            message: "Could not record this play."
        });
    }
};
