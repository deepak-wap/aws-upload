import { Router } from "express";
import { createUser } from "../controllers/user.controller.js";
import { validate } from "../common/pipes/validate.pipe.js";
import { CreateUserDto } from "../dtos/user.dto.js";
import { useGuards } from "../common/guards/useGuards.js";
import {AuthGuard} from "../guards/auth.guard.js";
import RoleGuard from "../guards/role.guard.js";
import ApiKeyGuard from "../guards/api-key.guard.js";
import { validateUploadMetadata } from "../common/middleware/validateUpload.middleware.js";
import { abortUpload, completeUpload, deleteUpload, generatePresignedUrls, getUploadStatus, initiateUpload, listUploads } from "../controllers/upload.controller.js";

const router = Router();

router.post(
  "/",
  useGuards([ApiKeyGuard, AuthGuard, RoleGuard(["admin", "manager"])]),
  validate(CreateUserDto),
  createUser
);

router.post('/upload/initiate', validateUploadMetadata, initiateUpload);
router.post('/upload/presign-parts', generatePresignedUrls);
router.post('/upload/complete', completeUpload);
router.post('/upload/abort', abortUpload);
router.get('/upload/:id/status', getUploadStatus);
router.get('/upload', listUploads);
router.delete('/upload/:id', deleteUpload);

export default router;
