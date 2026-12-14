import { Router } from "express";
import {
  acceptAlert,
  createAlert,
  deleteAlert,
  getAlert,
  getManagerStats,
  getMemberPoints,
  listAlerts,
  listPendingClosures,
  listPendingModeration,
  moderateAlert,
  reassignPendingAlert,
  reassignAlert,
  releaseAlert,
  resolveAlert,
  reviewClosure,
} from "../controllers/alertController.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireApprovedProfile } from "../middleware/requireApprovedProfile.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();
router.use(authenticate, requireApprovedProfile);

router.get("/", listAlerts);
router.post("/", requireRole("member"), createAlert);
router.get("/moderation/pending", requireRole("admin"), listPendingModeration);
router.get("/closures/pending", requireRole("admin"), listPendingClosures);
router.get("/points/:userId", getMemberPoints);
router.get("/stats/manager", requireRole("manager"), getManagerStats);
router.post("/:id/accept", requireRole("manager"), acceptAlert);
router.post("/:id/reassign", requireRole("manager"), reassignAlert);
router.post("/:id/release", requireRole("manager"), releaseAlert);
router.post("/:id/resolve", requireRole("manager"), resolveAlert);
router.post("/:id/moderation", requireRole("admin"), moderateAlert);
router.post("/:id/reassign-pending", requireRole("admin"), reassignPendingAlert);
router.post("/:id/review", requireRole("admin"), reviewClosure);
router.get("/:id", getAlert);
router.delete("/:id", requireRole("member"), deleteAlert);

export default router;
