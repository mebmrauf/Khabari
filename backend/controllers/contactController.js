import contactModel from "../models/contactModel.js";
import asyncHandler from "../utils/asyncHandler.js";

const sendMessage = asyncHandler(async (req, res) => {
    await contactModel.create(req.body);
    res.status(201).json({ success: true, message: "Thanks! Your message has been sent. We'll get back to you soon." });
});

export { sendMessage };
