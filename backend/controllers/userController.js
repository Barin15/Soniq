
export const getMyProfile = async (req, res) => {
    try {
        res.status(200).json({
            message: "Profile fetched successfully.",
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                role: req.user.role,
                isSuspended: req.user.isSuspended
            }
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};
