import { HttpError } from "../utils/HttpError.js";

export function requireApprovedProfile(request, _response, next) {
  if (
    request.user.role === "member" &&
    request.user.profilePhotoStatus !== "approved"
  ) {
    next(
      new HttpError(
        403,
        "Tu foto de perfil debe ser aprobada antes de usar el resto de la aplicación.",
      ),
    );
    return;
  }
  next();
}
