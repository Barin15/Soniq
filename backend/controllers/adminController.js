
import User from "../models/user.js";
import Song from "../models/song.js";


// GET ALL USERS
export const getAllUsers = async (req, res) => {
    try {
        const users = await User.find()
            .select("-password")
            .sort({ createdAt: -1 });

        res.status(200).json({
            total: users.length,
            users
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// GET ONE USER
export const getUserById = async (req, res) => {
    try {
        const user = await User.findById(req.params.id)
            .select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        res.status(200).json(user);

    } catch (error) {
        res.status(400).json({
            message: "Invalid user ID."
        });
    }
};

// CHANGE A MEMBER BETWEEN LISTENER AND ARTIST.
export const updateUserRole = async (req, res) => {
    try {
        const { role } = req.body;

        if (!["user", "artist"].includes(role)) {
            return res.status(400).json({
                message: "Role must be either user or artist."
            });
        }

        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        if (user.role === "admin") {
            return res.status(403).json({
                message: "Administrator roles cannot be changed here."
            });
        }

        user.role = role;
        await user.save();

        res.status(200).json({
            message: role === "artist"
                ? "User role changed to artist."
                : "User role changed to listener.",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isSuspended: user.isSuspended
            }
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
};


// SUSPEND USER
export const suspendUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        if (user.role === "admin") {
            return res.status(403).json({
                message: "You cannot suspend an administrator."
            });
        }

        user.isSuspended = true;
        await user.save();

        res.status(200).json({
            message: "User suspended successfully."
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// ACTIVATE USER
export const activateUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        user.isSuspended = false;
        await user.save();

        res.status(200).json({
            message: "User account reactivated."
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// DELETE USER
export const deleteUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        if (user.role === "admin") {
            return res.status(403).json({
                message: "You cannot delete an administrator."
            });
        }

        // Remove songs uploaded by this user
        await Song.deleteMany({
            uploadedBy: user._id
        });

        await user.deleteOne();

        res.status(200).json({
            message: "User and their uploaded songs deleted."
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};


// ADMIN DASHBOARD STATISTICS
export const getDashboardStats = async (req, res) => {
    try {
        const totalUsers = await User.countDocuments();
        const totalMusicians = await User.countDocuments({
            role: "artist"
        });

        const totalNormalUsers = await User.countDocuments({
            role: "user"
        });

        const suspendedUsers = await User.countDocuments({
            isSuspended: true
        });

        const totalSongs = await Song.countDocuments();

        res.status(200).json({
            totalUsers,
            totalMusicians,
            totalNormalUsers,
            suspendedUsers,
            totalSongs
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};
