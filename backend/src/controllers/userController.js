import mongoose from "mongoose";
import { Alert } from "../models/Alert.js";
import { User } from "../models/User.js";
import { HttpError } from "../utils/HttpError.js";
import { parseInput } from "../utils/validate.js";
import { profilePhotoReviewSchema } from "../schemas/userSchemas.js";
import { createUploadDocument, deleteUploadFile } from "./uploadController.js";
import { dispatchPushNotification } from "../services/pushNotifications.js";
import { calculateMemberPoints } from "../domain/memberPoints.js";

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    ...(user.area ? { area: user.area } : {}),
  };
}

function serializeAdminUser(user) {
  return {
    ...serializeUser(user),
    profilePhotoUrl: user.profilePhotoMediaId
      ? `/api/uploads/${user.profilePhotoMediaId}`
      : undefined,
    profilePhotoStatus: user.profilePhotoStatus,
    profilePhotoReviewDeadline:
      user.profilePhotoReviewDeadline instanceof Date
        ? user.profilePhotoReviewDeadline.getTime()
        : user.profilePhotoReviewDeadline,
    profilePhotoRejectionReason: user.profilePhotoRejectionReason,
  };
}

export async function listUsers(_request, response) {
  const users = await User.find(
    {},
    "name email role area profilePhotoMediaId profilePhotoStatus profilePhotoReviewDeadline profilePhotoRejectionReason",
  )
    .sort({ role: 1, area: 1, name: 1 })
    .lean();
  response.json({ users: users.map(serializeAdminUser) });
}

export async function listManagers(_request, response) {
  const managers = await User.find(
    { role: "manager" },
    "name email role area",
  )
    .sort({ area: 1, name: 1 })
    .lean();
  response.json({ managers: managers.map(serializeUser) });
}

export async function listMemberLeaderboard(_request, response) {
  const [members, approvedClosures] = await Promise.all([
    User.find({ role: "member" }, "_id name").sort({ name: 1 }).lean(),
    Alert.aggregate([
      { $match: { status: "approved", reporterId: { $ne: null } } },
      {
        $group: {
          _id: "$reporterId",
          approvedClosures: { $sum: 1 },
        },
      },
    ]),
  ]);
  const closuresByMember = new Map(
    approvedClosures.map((entry) => [entry._id.toString(), entry.approvedClosures]),
  );
  const leaderboard = members
    .map((member) => ({
      id: member._id.toString(),
      name: member.name,
      approvedClosures: closuresByMember.get(member._id.toString()) ?? 0,
      points: calculateMemberPoints(closuresByMember.get(member._id.toString()) ?? 0),
    }))
    .sort((first, second) =>
      second.points - first.points || first.name.localeCompare(second.name, "es"),
    )
    .map((member, index) => ({ ...member, rank: index + 1 }));

  response.json({ members: leaderboard });
}

export async function updateProfilePhoto(request, response) {
  if (!request.file) {
    throw new HttpError(400, "Selecciona una nueva foto de perfil.");
  }
  if (request.user.profilePhotoStatus === "deleting") {
    throw new HttpError(410, "La cuenta está en proceso de eliminación.");
  }
  if (
    request.user.profilePhotoStatus === "rejected" &&
    request.user.profilePhotoReviewDeadline <= new Date()
  ) {
    throw new HttpError(
      410,
      "Venció el plazo para cambiar la foto. La cuenta está en proceso de eliminación.",
    );
  }

  const previousPhotoId = request.user.profilePhotoMediaId;
  const upload = await createUploadDocument(
    request.user.id,
    "profile",
    request.file,
  );
  request.user.profilePhotoMediaId = upload.id;
  request.user.profilePhotoStatus = "pending";
  request.user.profilePhotoReviewDeadline = undefined;
  request.user.profilePhotoRejectionReason = undefined;

  try {
    await request.user.save();
  } catch (error) {
    await deleteUploadFile(upload.id);
    throw error;
  }

  if (previousPhotoId) {
    await deleteUploadFile(previousPhotoId);
  }
  response.json({ user: request.user.toJSON() });
}

export async function reviewProfilePhoto(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    throw new HttpError(400, "El identificador de usuario no es válido.");
  }

  const input = parseInput(profilePhotoReviewSchema, request.body);
  const user = await User.findOne({
    _id: request.params.id,
    role: "member",
  });
  if (!user || !user.profilePhotoMediaId) {
    throw new HttpError(404, "No encontramos una cuenta de miembro con foto.");
  }
  if (user.profilePhotoStatus === "deleting") {
    throw new HttpError(409, "La cuenta está en proceso de eliminación.");
  }
  if (
    user.profilePhotoStatus === "rejected" &&
    user.profilePhotoReviewDeadline <= new Date()
  ) {
    throw new HttpError(409, "Venció el plazo de revisión para esta cuenta.");
  }
  if (!input.approved && user.profilePhotoStatus === "rejected") {
    throw new HttpError(409, "Esta foto ya fue rechazada y espera ser reemplazada.");
  }

  if (input.approved) {
    user.profilePhotoStatus = "approved";
    user.profilePhotoReviewDeadline = undefined;
    user.profilePhotoRejectionReason = undefined;
  } else {
    user.profilePhotoStatus = "rejected";
    user.profilePhotoReviewDeadline = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    );
    user.profilePhotoRejectionReason =
      "La foto debe mostrar tu rostro de forma clara y distinguible.";
  }
  await user.save();

  await dispatchPushNotification(
    { _id: user._id },
    {
      title: input.approved
        ? "Foto de perfil aprobada"
        : "Debes cambiar tu foto de perfil",
      body: input.approved
        ? "Tu foto fue aprobada y ya puedes usar Fixly."
        : "La foto no permite distinguir tu rostro. Cámbiala antes de 7 días; de lo contrario, se eliminará tu cuenta.",
      data: { destination: "member", type: "profile-photo-review" },
    },
  );

  response.json({ user: serializeAdminUser(user) });
}
