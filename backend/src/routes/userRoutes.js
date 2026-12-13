import { Router } from "express";
import {
  listMemberLeaderboard,
  listManagers,
  listUsers,
  reviewProfilePhoto,
  updateProfilePhoto,
} from "../controllers/userController.js";
import { authenticate } from "../middleware/authenticate.js";
import { imageUpload } from "../middleware/imageUpload.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();
router.use(authenticate);

router.post(
  "/me/profile-photo",
  requireRole("member"),
  imageUpload.single("file"),
  updateProfilePhoto,
);
router.post(
  "/:id/profile-photo-review",
  requireRole("admin"),
  reviewProfilePhoto,
);
router.get(
  "/members/leaderboard",
  requireRole("admin", "manager", "member"),
  listMemberLeaderboard,
);
router.get("/managers", requireRole("manager", "admin"), listManagers);
router.get("/", requireRole("admin"), listUsers);

export default router;
