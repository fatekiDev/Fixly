import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { after, before, test } from "node:test";
import { createApp } from "../src/app.js";
import { Alert } from "../src/models/Alert.js";
import { User } from "../src/models/User.js";
import { Upload } from "../src/models/Upload.js";
import { processExpiredProfilePhotoReviews } from "../src/services/profilePhotoReview.js";

const mongoUri =
  process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017/fixly_test";
const emailSuffix = randomBytes(8).toString("hex");
const createdUserIds = [];
const createdAlertIds = [];
const createdUploadIds = [];
let server;
let baseUrl;
let databaseConnected = false;

before(async () => {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  databaseConnected = true;

  const app = createApp({
    clientOrigins: [],
    jwtSecret: randomBytes(48).toString("hex"),
    jwtExpiresIn: "5m",
  });
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
  if (!databaseConnected) return;

  await Alert.deleteMany({ _id: { $in: createdAlertIds } });
  await Upload.deleteMany({ _id: { $in: createdUploadIds } });
  await User.deleteMany({ _id: { $in: createdUserIds } });
  await mongoose.disconnect();
});

async function api(path, { method = "GET", token, body } = {}) {
  const isFormData = body instanceof FormData;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body && !isFormData ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: isFormData ? body : JSON.stringify(body) } : {}),
  });
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : Buffer.from(await response.arrayBuffer());
  return { status: response.status, data, contentType };
}

async function createPrivilegedUser(role, area) {
  const user = await User.create({
    name: `Integration ${role}`,
    email: `${role}-${area?.toLowerCase() || "default"}-${emailSuffix}@fixly.test`,
    passwordHash: "Integration-password-123!",
    role,
    ...(area ? { area } : {}),
  });
  createdUserIds.push(user.id);
  return user;
}

async function signIn(email, password = "Integration-password-123!") {
  const response = await api("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
  assert.equal(response.status, 200);
  return response.data.token;
}

function imageFormData(filename) {
  const form = new FormData();
  form.append(
    "file",
    new Blob([
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=",
        "base64",
      ),
    ], { type: "image/png" }),
    filename,
  );
  return form;
}

test("MongoDB-backed auth, permissions, alert workflow, and points", async () => {
  const health = await api("/api/health");
  assert.equal(health.status, 200);
  assert.deepEqual(health.data, { status: "ok", database: "connected" });

  const memberEmail = `member-${emailSuffix}@fixly.test`;
  const missingProfilePhoto = await api("/api/auth/register", {
    method: "POST",
    body: {
      name: "Integration Member",
      email: memberEmail,
      password: "Integration-password-123!",
    },
  });
  assert.equal(missingProfilePhoto.status, 400);

  const registrationBody = imageFormData("profile.png");
  registrationBody.append("name", "Integration Member");
  registrationBody.append("email", memberEmail);
  registrationBody.append("password", "Integration-password-123!");
  registrationBody.append("role", "admin");
  const registration = await api("/api/auth/register", {
    method: "POST",
    body: registrationBody,
  });
  assert.equal(registration.status, 201);
  assert.equal(registration.data.user.role, "member");
  assert.equal(registration.data.user.profilePhotoStatus, "pending");
  assert.equal("passwordHash" in registration.data.user, false);

  const memberId = registration.data.user.id;
  createdUserIds.push(memberId);
  const memberToken = registration.data.token;
  const profilePhotoUrl = registration.data.user.profilePhotoUrl;
  assert.equal(typeof profilePhotoUrl, "string");
  const profilePhotoId = profilePhotoUrl.split("/").pop();
  createdUploadIds.push(profilePhotoId);
  const pendingAlerts = await api("/api/alerts", { token: memberToken });
  assert.equal(pendingAlerts.status, 403);
  const pendingReportUpload = await api("/api/uploads?kind=report", {
    method: "POST",
    token: memberToken,
    body: imageFormData("blocked-report.png"),
  });
  assert.equal(pendingReportUpload.status, 403);
  const ownPendingProfilePhoto = await api(profilePhotoUrl, { token: memberToken });
  assert.equal(ownPendingProfilePhoto.status, 200);

  const initialPoints = await api(`/api/alerts/points/${memberId}`, {
    token: memberToken,
  });
  assert.equal(initialPoints.status, 403);

  const expoPushToken = "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]";
  const unauthenticatedToken = await api("/api/push-tokens/register", {
    method: "POST",
    body: { token: expoPushToken },
  });
  assert.equal(unauthenticatedToken.status, 401);
  const invalidPushToken = await api("/api/push-tokens/register", {
    method: "POST",
    token: memberToken,
    body: { token: "not-an-expo-token" },
  });
  assert.equal(invalidPushToken.status, 400);
  const registeredPushToken = await api("/api/push-tokens/register", {
    method: "POST",
    token: memberToken,
    body: { token: expoPushToken },
  });
  assert.equal(registeredPushToken.status, 200);
  const registeredAgain = await api("/api/push-tokens/register", {
    method: "POST",
    token: memberToken,
    body: { token: expoPushToken },
  });
  assert.equal(registeredAgain.status, 200);
  const profileWithPushToken = await api("/api/auth/me", { token: memberToken });
  assert.equal("pushTokens" in profileWithPushToken.data.user, false);
  const unregisteredPushToken = await api("/api/push-tokens/unregister", {
    method: "POST",
    token: memberToken,
    body: { token: expoPushToken },
  });
  assert.equal(unregisteredPushToken.status, 200);

  const manager = await createPrivilegedUser("manager", "Mantenimiento");
  const otherAreaManager = await createPrivilegedUser("manager", "Aseo");
  const admin = await createPrivilegedUser("admin");
  const managerToken = await signIn(manager.email);
  const otherAreaToken = await signIn(otherAreaManager.email);
  const adminToken = await signIn(admin.email);

  const privateProfilePhoto = await api(profilePhotoUrl, { token: managerToken });
  assert.equal(privateProfilePhoto.status, 403);
  const managerReview = await api(
    `/api/users/${memberId}/profile-photo-review`,
    {
      method: "POST",
      token: managerToken,
      body: { approved: true },
    },
  );
  assert.equal(managerReview.status, 403);

  const reviewedProfilePhoto = await api(
    `/api/users/${memberId}/profile-photo-review`,
    {
      method: "POST",
      token: adminToken,
      body: { approved: true },
    },
  );
  assert.equal(reviewedProfilePhoto.status, 200);
  assert.equal(reviewedProfilePhoto.data.user.profilePhotoStatus, "approved");

  const approvedInitialPoints = await api(`/api/alerts/points/${memberId}`, {
    token: memberToken,
  });
  assert.equal(approvedInitialPoints.status, 200);
  assert.equal(approvedInitialPoints.data.points, 0);

  const usersForAdmin = await api("/api/users", { token: adminToken });
  assert.equal(usersForAdmin.status, 200);
  const listedManager = usersForAdmin.data.users.find(
    (user) => user.id === manager.id,
  );
  assert.deepEqual(
    { role: listedManager.role, area: listedManager.area },
    { role: "manager", area: "Mantenimiento" },
  );
  assert.equal("passwordHash" in listedManager, false);
  assert.equal("pushTokens" in listedManager, false);
  const listedMember = usersForAdmin.data.users.find(
    (user) => user.id === memberId,
  );
  assert.equal(listedMember.profilePhotoStatus, "approved");
  assert.equal(listedMember.profilePhotoUrl, profilePhotoUrl);

  const usersForManager = await api("/api/users", { token: managerToken });
  assert.equal(usersForManager.status, 403);
  const managersForAreaRouting = await api("/api/users/managers", {
    token: managerToken,
  });
  assert.equal(managersForAreaRouting.status, 200);
  assert.ok(
    managersForAreaRouting.data.managers.some(
      (user) => user.id === otherAreaManager.id && user.area === "Aseo",
    ),
  );

  const uploadedPhoto = await api("/api/uploads?kind=report", {
    method: "POST",
    token: memberToken,
    body: imageFormData("report.png"),
  });
  assert.equal(uploadedPhoto.status, 201);
  createdUploadIds.push(uploadedPhoto.data.id);
  const storedPhoto = await Upload.findById(uploadedPhoto.data.id).select("+data");
  assert.ok(Buffer.isBuffer(storedPhoto.data));
  assert.ok(storedPhoto.data.length > 0);

  const memberProfile = await api("/api/auth/me", { token: memberToken });
  assert.equal(memberProfile.status, 200);
  assert.equal(memberProfile.data.user.id, memberId);

  const createdAlert = await api("/api/alerts", {
    method: "POST",
    token: memberToken,
    body: {
      title: "Integration water leak",
      description: "Water is leaking under the sink in the laboratory.",
      area: "Mantenimiento",
      urgency: "high",
      location: "Laboratory 1",
      building: "Building A",
      photoId: uploadedPhoto.data.id,
    },
  });
  assert.equal(createdAlert.status, 201);
  assert.equal(createdAlert.data.alert.status, "new");
  assert.equal(createdAlert.data.alert.moderationStatus, "pending");
  assert.equal(createdAlert.data.alert.reporterId, memberId);
  assert.equal(createdAlert.data.alert.photoUrl, `/api/uploads/${uploadedPhoto.data.id}`);
  createdAlertIds.push(createdAlert.data.alert.id);
  const alertId = createdAlert.data.alert.id;

  const forbiddenAccept = await api(`/api/alerts/${alertId}/accept`, {
    method: "POST",
    token: memberToken,
  });
  assert.equal(forbiddenAccept.status, 403);

  const wrongAreaAccept = await api(`/api/alerts/${alertId}/accept`, {
    method: "POST",
    token: otherAreaToken,
  });
  assert.equal(wrongAreaAccept.status, 403);

  const pendingAccept = await api(`/api/alerts/${alertId}/accept`, {
    method: "POST",
    token: managerToken,
  });
  assert.equal(pendingAccept.status, 409);
  const inboxBeforeApproval = await api("/api/alerts", { token: managerToken });
  assert.equal(
    inboxBeforeApproval.data.alerts.some((alert) => alert.id === alertId),
    false,
  );

  const approvedPublication = await api(`/api/alerts/${alertId}/moderation`, {
    method: "POST",
    token: adminToken,
    body: { valid: true },
  });
  assert.equal(approvedPublication.status, 200);
  assert.equal(approvedPublication.data.alert.moderationStatus, "approved");

  const transferAlertResponse = await api("/api/alerts", {
    method: "POST",
    token: memberToken,
    body: {
      title: "Integration misrouted alert",
      description: "This alert was sent to the wrong service area.",
      area: "Mantenimiento",
      urgency: "medium",
      location: "Laboratory 2",
      building: "Building B",
    },
  });
  assert.equal(transferAlertResponse.status, 201);
  const transferAlertId = transferAlertResponse.data.alert.id;
  createdAlertIds.push(transferAlertId);

  const forbiddenTransfer = await api(
    `/api/alerts/${transferAlertId}/reassign`,
    {
      method: "POST",
      token: memberToken,
      body: { area: "Aseo" },
    },
  );
  assert.equal(forbiddenTransfer.status, 403);

  const forbiddenAdminReassign = await api(
    `/api/alerts/${transferAlertId}/reassign-pending`,
    {
      method: "POST",
      token: memberToken,
      body: { area: "Aseo" },
    },
  );
  assert.equal(forbiddenAdminReassign.status, 403);

  const missingDestinationManager = await api(
    `/api/alerts/${transferAlertId}/reassign-pending`,
    {
      method: "POST",
      token: adminToken,
      body: { area: "Construcción" },
    },
  );
  assert.equal(missingDestinationManager.status, 409);

  const sameAreaTransfer = await api(
    `/api/alerts/${transferAlertId}/reassign`,
    {
      method: "POST",
      token: managerToken,
      body: { area: "Mantenimiento" },
    },
  );
  assert.equal(sameAreaTransfer.status, 400);

  const transferred = await api(
    `/api/alerts/${transferAlertId}/reassign-pending`,
    {
      method: "POST",
      token: adminToken,
      body: { area: "Aseo" },
    },
  );
  assert.equal(transferred.status, 200);
  assert.equal(transferred.data.alert.area, "Aseo");
  assert.equal(transferred.data.alert.status, "new");
  assert.equal(transferred.data.alert.managerId, undefined);

  const transferApproved = await api(
    `/api/alerts/${transferAlertId}/moderation`,
    {
      method: "POST",
      token: adminToken,
      body: { valid: true },
    },
  );
  assert.equal(transferApproved.status, 200);

  const maintenanceInbox = await api("/api/alerts", { token: managerToken });
  assert.equal(
    maintenanceInbox.data.alerts.some((alert) => alert.id === transferAlertId),
    false,
  );
  const aseoInbox = await api("/api/alerts", { token: otherAreaToken });
  assert.ok(
    aseoInbox.data.alerts.some((alert) => alert.id === transferAlertId),
  );

  const formerAreaAccess = await api(`/api/alerts/${transferAlertId}`, {
    token: managerToken,
  });
  assert.equal(formerAreaAccess.status, 403);

  const transferredAccept = await api(
    `/api/alerts/${transferAlertId}/accept`,
    { method: "POST", token: otherAreaToken },
  );
  assert.equal(transferredAccept.status, 200);
  assert.equal(transferredAccept.data.alert.managerId, otherAreaManager.id);
  const inProgressTransfer = await api(
    `/api/alerts/${transferAlertId}/reassign`,
    {
      method: "POST",
      token: otherAreaToken,
      body: { area: "Mantenimiento" },
    },
  );
  assert.equal(inProgressTransfer.status, 409);

  const forbiddenImage = await api(uploadedPhoto.data.url, { token: otherAreaToken });
  assert.equal(forbiddenImage.status, 403);
  const visibleImage = await api(uploadedPhoto.data.url, { token: managerToken });
  assert.equal(visibleImage.status, 200);
  assert.equal(visibleImage.contentType, "image/png");
  assert.equal(visibleImage.data[0], 0x89);

  const accepted = await api(`/api/alerts/${alertId}/accept`, {
    method: "POST",
    token: managerToken,
  });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.data.alert.managerId, manager.id);

  const evidenceFile = new FormData();
  evidenceFile.append(
    "file",
    new Blob([
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=",
        "base64",
      ),
    ], { type: "image/png" }),
    "evidence.png",
  );
  const uploadedEvidence = await api("/api/uploads?kind=evidence", {
    method: "POST",
    token: managerToken,
    body: evidenceFile,
  });
  assert.equal(uploadedEvidence.status, 201);
  createdUploadIds.push(uploadedEvidence.data.id);

  const resolved = await api(`/api/alerts/${alertId}/resolve`, {
    method: "POST",
    token: managerToken,
    body: { evidenceId: uploadedEvidence.data.id },
  });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.data.alert.status, "awaiting_review");

  const closures = await api("/api/alerts/closures/pending", { token: adminToken });
  assert.equal(closures.status, 200);
  assert.ok(closures.data.alerts.some((alert) => alert.id === alertId));

  const reviewed = await api(`/api/alerts/${alertId}/review`, {
    method: "POST",
    token: adminToken,
    body: { approved: true },
  });
  assert.equal(reviewed.status, 200);
  assert.equal(reviewed.data.alert.status, "approved");

  const points = await api(`/api/alerts/points/${memberId}`, { token: memberToken });
  assert.equal(points.status, 200);
  assert.equal(points.data.points, 10);

  const adminLeaderboard = await api("/api/users/members/leaderboard", {
    token: adminToken,
  });
  assert.equal(adminLeaderboard.status, 200);
  const rankedMember = adminLeaderboard.data.members.find(
    (member) => member.id === memberId,
  );
  assert.equal(rankedMember.points, 10);
  assert.equal(rankedMember.approvedClosures, 1);
  assert.equal(typeof rankedMember.rank, "number");
  assert.equal("email" in rankedMember, false);
  const managerLeaderboard = await api("/api/users/members/leaderboard", {
    token: managerToken,
  });
  assert.equal(managerLeaderboard.status, 200);
  assert.ok(managerLeaderboard.data.members.some((member) => member.id === memberId));
  const memberLeaderboard = await api("/api/users/members/leaderboard", {
    token: memberToken,
  });
  assert.equal(memberLeaderboard.status, 200);
  assert.ok(memberLeaderboard.data.members.some((member) => member.id === memberId));

  // Historial embebido: cada paso del flujo quedó registrado en orden.
  assert.deepEqual(
    reviewed.data.alert.history.map((entry) => entry.type),
    [
      "created",
      "moderation_approved",
      "accepted",
      "resolved",
      "closure_approved",
    ],
  );
  assert.ok(reviewed.data.alert.history.every((entry) => typeof entry.at === "number"));

  // E3 Bitácora: estadísticas calculadas con agregación.
  const managerStats = await api("/api/alerts/stats/manager", { token: managerToken });
  assert.equal(managerStats.status, 200);
  assert.equal(managerStats.data.resolved, 1);
  assert.equal(managerStats.data.approved, 1);
  assert.equal(typeof managerStats.data.averageDays, "number");
  assert.equal(managerStats.data.awaitingReview, 0);
  assert.equal(managerStats.data.active, 0);
  assert.equal(managerStats.data.urgency.high, 1);
  assert.ok(managerStats.data.timeline.length > 0);
  const filteredManagerStats = await api(
    `/api/alerts/stats/manager?from=0&to=${Date.now() + 1}&bucket=day`,
    { token: managerToken },
  );
  assert.equal(filteredManagerStats.status, 200);
  assert.equal(filteredManagerStats.data.resolved, 1);
  const invalidStatsRange = await api(
    "/api/alerts/stats/manager?from=200&to=100&bucket=day",
    { token: managerToken },
  );
  assert.equal(invalidStatsRange.status, 400);

  // M3 Retirar alerta: solo el dueño y solo mientras está pendiente.
  const toWithdraw = await api("/api/alerts", {
    method: "POST",
    token: memberToken,
    body: {
      title: "Integration broken blind",
      description: "The roller blind in room 208 cannot be lowered.",
      area: "Mantenimiento",
      urgency: "low",
      location: "Room 208",
      building: "Building A",
    },
  });
  assert.equal(toWithdraw.status, 201);
  createdAlertIds.push(toWithdraw.data.alert.id);
  const withdrawByManager = await api(`/api/alerts/${toWithdraw.data.alert.id}`, {
    method: "DELETE",
    token: managerToken,
  });
  assert.equal(withdrawByManager.status, 403);
  const withdrawApproved = await api(`/api/alerts/${alertId}`, {
    method: "DELETE",
    token: memberToken,
  });
  assert.equal(withdrawApproved.status, 409);
  const withdrawn = await api(`/api/alerts/${toWithdraw.data.alert.id}`, {
    method: "DELETE",
    token: memberToken,
  });
  assert.equal(withdrawn.status, 204);
  const afterWithdraw = await api(`/api/alerts/${toWithdraw.data.alert.id}`, {
    token: memberToken,
  });
  assert.equal(afterWithdraw.status, 404);

  const rejectedProfilePhoto = await api(
    `/api/users/${memberId}/profile-photo-review`,
    {
      method: "POST",
      token: adminToken,
      body: { approved: false },
    },
  );
  assert.equal(rejectedProfilePhoto.status, 200);
  assert.equal(rejectedProfilePhoto.data.user.profilePhotoStatus, "rejected");
  assert.ok(rejectedProfilePhoto.data.user.profilePhotoReviewDeadline > Date.now());
  const rejectedAlerts = await api("/api/alerts", { token: memberToken });
  assert.equal(rejectedAlerts.status, 403);
  const blockedReportImage = await api(uploadedPhoto.data.url, { token: memberToken });
  assert.equal(blockedReportImage.status, 403);

  const replacementPhoto = await api("/api/users/me/profile-photo", {
    method: "POST",
    token: memberToken,
    body: imageFormData("replacement.png"),
  });
  assert.equal(replacementPhoto.status, 200);
  assert.equal(replacementPhoto.data.user.profilePhotoStatus, "pending");
  assert.equal(await Upload.findById(profilePhotoId), null);
  const replacementPhotoId = replacementPhoto.data.user.profilePhotoUrl
    .split("/")
    .pop();
  createdUploadIds.push(replacementPhotoId);
  const approvedReplacement = await api(
    `/api/users/${memberId}/profile-photo-review`,
    {
      method: "POST",
      token: adminToken,
      body: { approved: true },
    },
  );
  assert.equal(approvedReplacement.status, 200);
  assert.equal(approvedReplacement.data.user.profilePhotoStatus, "approved");
});

test("expired rejected profile photos delete accounts and anonymize retained alerts", async () => {
  const member = await User.create({
    name: "Expired Integration Member",
    email: `expired-${emailSuffix}@fixly.test`,
    passwordHash: "Integration-password-123!",
    role: "member",
    profilePhotoStatus: "rejected",
    profilePhotoReviewDeadline: new Date(Date.now() - 1000),
  });
  createdUserIds.push(member.id);

  const profileUpload = await Upload.create({
    uploadedBy: member.id,
    kind: "profile",
    filename: `${randomUUID()}.png`,
    contentType: "image/png",
    size: 1,
    data: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  });
  const reportUpload = await Upload.create({
    uploadedBy: member.id,
    kind: "report",
    filename: `${randomUUID()}.png`,
    contentType: "image/png",
    size: 1,
    data: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  });
  createdUploadIds.push(profileUpload.id, reportUpload.id);
  member.profilePhotoMediaId = profileUpload.id;
  await member.save();

  const alert = await Alert.create({
    title: "Expired profile test",
    description: "An alert retained after profile removal.",
    reporterId: member.id,
    area: "TI",
    urgency: "low",
    status: "new",
    moderationStatus: "pending",
    location: "Room 1",
    building: "Building A",
    photoMediaId: reportUpload.id,
    history: [
      {
        type: "created",
        at: new Date(),
        actorId: member.id,
        actorName: member.name,
      },
    ],
  });
  createdAlertIds.push(alert.id);

  assert.equal(await processExpiredProfilePhotoReviews(), 1);
  assert.equal(await User.findById(member.id), null);
  assert.equal(await Upload.findById(profileUpload.id), null);
  const retainedReport = await Upload.findById(reportUpload.id);
  assert.ok(retainedReport);
  assert.notEqual(retainedReport.uploadedBy.toString(), member.id);

  const anonymizedAlert = await Alert.findById(alert.id);
  assert.equal(anonymizedAlert.reporterAnonymized, true);
  assert.notEqual(anonymizedAlert.reporterId.toString(), member.id);
  assert.equal(anonymizedAlert.history[0].actorName, "Usuario eliminado");
  assert.notEqual(anonymizedAlert.history[0].actorId.toString(), member.id);
});
