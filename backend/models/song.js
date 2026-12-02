
import mongoose from "mongoose";

const songSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true
        },

        artist: {
            type: String,
            required: true
        },

        genre: {
            type: String,
            default: "Other"
        },

        album: {
            type: String,
            default: ""
        },

        audioUrl: {
            type: String,
            required: true
        },

        coverImage: {
            type: String,
            default: ""
        },

        playCount: {
            type: Number,
            default: 0,
            min: 0
        },

        listeners: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        }],

        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

const Song = mongoose.model("Song", songSchema);

export default Song;
