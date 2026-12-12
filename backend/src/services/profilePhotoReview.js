import mongoose from "mongoose";
import { Alert } from "../models/Alert.js";
import { Upload } from "../models/Upload.js";
import { User } from "../models/User.js";
import { deleteUploadFile } from "../controllers/uploadController.js";

let isProcessingExpiredReviews = false;

async function anonymizeExpiredMember(user) {
  const anonymousId = new mongoose.Types.ObjectId();
  const alerts = await Alert.find({
    $or: [{ reporterId: user._id }, { "history.actorId": user._id }],
  });

  for (const alert of alerts) {
    if (alert.reporterId.equals(user._id)) {
      alert.reporterId = anonymousId;
      alert.reporterAnonymized = true;
    }
    for (const event of alert.history) {
      if (event.actorId.equals(user._id)) {
        event.actorId = anonymousId;
        event.actorName = "Usuario eliminado";
      }
    }
    await alert.save();
  }

  const uploads = await Upload.find({ uploadedBy: user._id });
  for (const upload of uploads) {
    const linkedAlert = await Alert.exists({
      $or: [{ photoMediaId: upload._id }, { evidenceMediaId: upload._id }],
    });
    if (upload.kind === "profile" || !linkedAlert) {
      await deleteUploadFile(upload._id);
      continue;
    }
    upload.uploadedBy = anonymousId;
    await upload.save();
  }

  const result = await User.deleteOne({
    _id: user._id,
    profilePhotoStatus: "deleting",
  });
  return result.deletedCount === 1;
}

export async function processExpiredProfilePhotoReviews(now = new Date()) {
  if (isProcessingExpiredReviews) return 0;
  isProcessingExpiredReviews = true;

  try {
    const expiredMembers = await User.find({
      role: "member",
      profilePhotoStatus: "rejected",
      profilePhotoReviewDeadline: { $lte: now },
    }).limit(50);

    let deletedCount = 0;
    for (const member of expiredMembers) {
      const claimedMember = await User.findOneAndUpdate(
        {
          _id: member._id,
          role: "member",
          profilePhotoStatus: "rejected",
          profilePhotoReviewDeadline: { $lte: now },
        },
        { $set: { profilePhotoStatus: "deleting" } },
        { new: true },
      );
      if (!claimedMember) continue;

      try {
        if (await anonymizeExpiredMember(claimedMember)) {
          deletedCount += 1;
        }
      } catch (error) {
        await User.updateOne(
          { _id: claimedMember._id, profilePhotoStatus: "deleting" },
          { $set: { profilePhotoStatus: "rejected" } },
        );
        throw error;
      }
    }
    return deletedCount;
  } finally {
    isProcessingExpiredReviews = false;
  }
}
