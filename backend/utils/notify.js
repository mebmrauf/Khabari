import notificationModel from "../models/notificationModel.js";
import { sendPush } from "./push.js";

// Stores a notification, pushes it to the user's socket room (app open) and to their devices (app closed)
export const notify = async (req, userId, message, type = 'system') => {
    if (!userId) return;
    const notification = await notificationModel.create({ user: userId, message, type });
    const io = req.app.get('io');
    if (io) io.to(userId.toString()).emit('newNotification', notification);
    sendPush(userId, message, type === 'order' ? '/orders' : '/');
    return notification;
};
