import bountyModel from "../models/bountyModel.js";
import userModel from "../models/userModel.js";
import recipeModel from "../models/recipeModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { notify } from "../utils/notify.js";
import { getPagination, paginationMeta } from "../utils/paginate.js";

// Create a new bounty. The reward is taken from the requester's points up front (escrow)
// and refunded if the bounty is cancelled.
const createBounty = asyncHandler(async (req, res) => {
    const { title, description, rewardPoints } = req.body;

    const requester = await userModel.findOneAndUpdate(
        { _id: req.user._id, points: { $gte: rewardPoints } },
        { $inc: { points: -rewardPoints } },
        { returnDocument: 'after' }
    );
    if (!requester) throw new HttpError(400, "You don't have enough points for this reward");

    try {
        const bounty = await bountyModel.create({ requester: req.user._id, title, description, rewardPoints });
        res.status(201).json({ success: true, message: "Bounty created successfully", bounty, points: requester.points });
    } catch (error) {
        await userModel.findByIdAndUpdate(req.user._id, { $inc: { points: rewardPoints } });
        throw error;
    }
});

// Get all bounties
const getBounties = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const filter = req.query.status ? { status: String(req.query.status) } : {};

    const [bounties, total] = await Promise.all([
        bountyModel.find(filter)
            .populate('requester', 'name')
            .populate({ path: 'submissions.recipe', select: 'title titleBn images' })
            .populate({ path: 'submissions.submittedBy', select: 'name' })
            .sort({ createdAt: -1 })
            .skip(pagination.skip)
            .limit(pagination.limit),
        bountyModel.countDocuments(filter),
    ]);

    res.json({ success: true, bounties, pagination: paginationMeta(total, pagination) });
});

// Submit one of your own approved recipes to a bounty
const submitRecipe = asyncHandler(async (req, res) => {
    const { bountyId, recipeId } = req.body;
    const bounty = await bountyModel.findById(bountyId);

    if (!bounty) throw new HttpError(404, "Bounty not found");
    if (bounty.status !== 'Open') throw new HttpError(400, "This bounty is no longer open");
    if (bounty.requester.toString() === req.user._id.toString()) throw new HttpError(400, "You can't submit to your own bounty");

    const recipe = await recipeModel.exists({ _id: recipeId, author: req.user._id, status: 'Approved' });
    if (!recipe) throw new HttpError(400, "You can only submit your own approved recipes");

    const hasSubmitted = bounty.submissions.some(sub => sub.submittedBy.toString() === req.user._id.toString());
    if (hasSubmitted) throw new HttpError(400, "You have already submitted a recipe");

    bounty.submissions.push({ recipe: recipeId, submittedBy: req.user._id, status: 'Pending' });
    await bounty.save();

    await notify(req, bounty.requester, `Someone submitted a recipe to your bounty "${bounty.title}".`, 'bounty');
    res.json({ success: true, message: "Recipe submitted to bounty successfully" });
});

// Accept a submission and pay the escrowed reward to its author
const acceptSubmission = asyncHandler(async (req, res) => {
    const { bountyId, submissionId } = req.body;

    // Atomic status change so the reward can only ever be paid once
    const bounty = await bountyModel.findOneAndUpdate(
        { _id: bountyId, requester: req.user._id, status: 'Open', 'submissions._id': submissionId },
        { $set: { status: 'Fulfilled', 'submissions.$.status': 'Accepted' } },
        { returnDocument: 'after' }
    );
    if (!bounty) throw new HttpError(400, "This submission can't be accepted (bounty not found, not yours, or already fulfilled)");

    const submission = bounty.submissions.id(submissionId);
    await userModel.findByIdAndUpdate(submission.submittedBy, { $inc: { points: bounty.rewardPoints } });
    await notify(req, submission.submittedBy, `Your submission to "${bounty.title}" was accepted! You earned ${bounty.rewardPoints} points.`, 'bounty');

    res.json({ success: true, message: "Submission accepted. Points transferred!" });
});

// Cancel an open bounty and refund the escrowed points
const cancelBounty = asyncHandler(async (req, res) => {
    const bounty = await bountyModel.findOneAndUpdate(
        { _id: req.body.bountyId, requester: req.user._id, status: 'Open' },
        { status: 'Cancelled' },
        { returnDocument: 'after' }
    );
    if (!bounty) throw new HttpError(400, "Only your own open bounties can be cancelled");

    await userModel.findByIdAndUpdate(req.user._id, { $inc: { points: bounty.rewardPoints } });
    res.json({ success: true, message: `Bounty cancelled, ${bounty.rewardPoints} points refunded` });
});

export { createBounty, getBounties, submitRecipe, acceptSubmission, cancelBounty };
