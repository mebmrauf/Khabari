import notificationModel from "../models/notificationModel.js";

// Stores a notification and pushes it to the user's socket room
export const notify = async (req, userId, message, type = 'system') => {
    if (!userId) return;
    const notification = await notificationModel.create({ user: userId, message, type });
    const io = req.app.get('io');
    if (io) io.to(userId.toString()).emit('newNotification', notification);
    return notification;
};
