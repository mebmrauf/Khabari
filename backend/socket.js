import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { socketRedis, watchRedis } from './config/redis.js';
import mongoose from 'mongoose';
import { corsOrigins } from './config/cors.js';
import { resolveUser } from './middleware/auth.js';
import orderModel from './models/orderModel.js';
import storeModel from './models/storeModel.js';

// Every socket must present a valid user token; it is then placed in a room named after its user id,
// which is where notifications and live driver locations are sent.
const setupSocket = (server) => {
    const io = new Server(server, {
        cors: { origin: corsOrigins, methods: ["GET", "POST"] }
    });

    // With several API servers, a user's socket may be on another server: Redis passes room messages
    // between them. Clients connect with WebSocket only, so no sticky sessions are needed.
    const pub = socketRedis();
    if (pub) io.adapter(createAdapter(pub, watchRedis(pub.duplicate(), 'socket-sub')));

    io.use(async (socket, next) => {
        try {
            const user = await resolveUser(socket.handshake.auth?.token);
            if (!user || user.suspended) return next(new Error('Unauthorized'));
            socket.data.user = user;
            next();
        } catch (error) {
            next(error);
        }
    });

    io.on('connection', (socket) => {
        const user = socket.data.user;
        socket.join(user._id.toString());

        // Whoever is delivering an order (its rider, or the shopkeeper when there is no rider)
        // shares their location; it only reaches that order's customer.
        // One update every 3 s per connection is plenty for a map, and who may send for an order is
        // remembered for a minute, so thousands of riders don't cost 1-2 database queries per GPS fix.
        let lastUpdateAt = 0;
        const recipients = new Map(); // orderId -> { customer, until }
        socket.on('driverLocationUpdate', async (data) => {
            try {
                const now = Date.now();
                if (now - lastUpdateAt < 3000) return;
                const { orderId, lat, lng } = data || {};
                if (!['delivery', 'shopkeeper'].includes(user.role) || !mongoose.isValidObjectId(orderId)) return;
                if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
                lastUpdateAt = now;

                let recipient = recipients.get(orderId);
                if (!recipient || recipient.until < now) {
                    const order = await orderModel.findOne({ _id: orderId, status: 'Out for Delivery' }).select('user rider store');
                    if (!order) return recipients.delete(orderId);
                    const isRider = order.rider && order.rider.equals(user._id);
                    const isShopkeeperDelivering = !order.rider && await storeModel.exists({ _id: order.store, shopkeeper: user._id });
                    if (!isRider && !isShopkeeperDelivering) return recipients.delete(orderId);
                    recipient = { customer: order.user.toString(), until: now + 60_000 };
                    recipients.set(orderId, recipient);
                }

                io.to(recipient.customer).emit('locationUpdate', { orderId, lat, lng });
            } catch (error) {
                console.error('driverLocationUpdate failed:', error.message);
            }
        });
    });

    return io;
};

export default setupSocket;
