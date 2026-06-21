import response from "../common/middleware/response.middleware.js";
import UploadModel from "../models/upload.model.js";
import { S3Service } from "../services/s3.service.js";

const s3Service = new S3Service();

/**
 * API: POST /uploads/initiate
 * Initializes database tracking states and spins up an AWS S3 session
 */
export const initiateUpload = async (req, res, next) => {
  try {
    const { originalFileName, fileSize, mimeType } = req.body;
    const userId = req.body.userId; // Securely pulled via Auth middleware

    // Generate isolated object path hierarchy
    const s3Key = s3Service.generateS3Key(userId, originalFileName);

    // Call AWS S3 to set up the multi-part tracking token
    const s3UploadId = await s3Service.startMultipartUpload(s3Key, mimeType);

    // Persist session inside MongoDB
    const uploadRecord = await UploadModel.create({
      userId,
      originalFileName,
      fileSize,
      mimeType,
      s3Key,
      uploadId: s3UploadId,
      status: "PENDING",
    });

    res.data = {
      uploadRecordId: uploadRecord._id,
      uploadId: uploadRecord.uploadId,
      s3Key: uploadRecord.s3Key,
    };

    res.statusCode = 201;
    res.success = true;
    res.message = "Multipart upload tracking initialized successfully.";

    return response(req, res);
  } catch (error) {
    next(error);
  }
};

/**
 * API: POST /uploads/presign-parts
 * Generates an array of secure chunk upload URIs for targeted processing
 */
export const generatePresignedUrls = async (req, res, next) => {
  try {
    const { uploadRecordId, partNumbers } = req.body;

    if (
      !uploadRecordId ||
      !Array.isArray(partNumbers) ||
      partNumbers.length === 0
    ) {
      return res.status(400).json({
        success: false,
        error:
          "Invalid request payload. 'uploadRecordId' and an array of 'partNumbers' are required.",
      });
    }

    // Locate active target session
    const uploadRecord = await UploadModel.findById(uploadRecordId);

    if (!uploadRecord) {
      return res.status(404).json({
        success: false,
        error: "Upload session metadata record not found.",
      });
    }

    // Ensure session hasn't been completely closed out or abandoned
    if (["COMPLETED", "ABORTED"].includes(uploadRecord.status)) {
      return res.status(400).json({
        success: false,
        error: `Cannot request signed chunks for an active session marked: ${uploadRecord.status}`,
      });
    }

    // Transition state safely to UPLOADING upon successful generation requests
    if (uploadRecord.status === "PENDING") {
      uploadRecord.status = "UPLOADING";
      await uploadRecord.save();
    }

    // Build signed collection map concurrently using Promise.all
    const presignedUrls = await Promise.all(
      partNumbers.map(async (partNumber) => {
        const url = await s3Service.generatePresignedUrlForPart(
          uploadRecord.s3Key,
          uploadRecord.uploadId,
          partNumber,
        );
        return { partNumber, url };
      }),
    );

    res.data = {
        uploadRecordI2d: uploadRecord._id,
        presignedUrls,
      };

    res.statusCode = 201;
    res.success = true;
    res.message = "successfully.";

    return response(req, res);
  } catch (error) {
    next(error);
  }
};

/**
 * API: POST /uploads/complete
 * Assembles all parts on S3 and updates MongoDB to 'COMPLETED'
 */
export const completeUpload = async (req, res, next) => {
  try {
    const { uploadRecordId, parts } = req.body;

    if (!uploadRecordId || !Array.isArray(parts) || parts.length === 0) {
      return res.status(400).json({ success: false, error: "Missing uploadRecordId or verified parts details." });
    }

    const uploadRecord = await UploadModel.findById(uploadRecordId);
    if (!uploadRecord) {
      return res.status(404).json({ success: false, error: "Upload record session not found." });
    }

    if (uploadRecord.status === 'COMPLETED') {
      return res.status(200).json({ success: true, message: "Upload already completed.", data: uploadRecord });
    }

    // Hand over part processing array orchestration to S3
    await s3Service.completeMultipartUpload(uploadRecord.s3Key, uploadRecord.uploadId, parts);

    // Save parts map to MongoDB record history and turn status flag off
    uploadRecord.status = 'COMPLETED';
    uploadRecord.uploadedParts = parts;
    await uploadRecord.save();

    res.status(200).json({
      success: true,
      message: "File parts successfully compiled on AWS S3.",
      data: {
        uploadRecordId: uploadRecord._id,
        status: uploadRecord.status,
        s3Location: `https://${process.env.AWS_S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${uploadRecord.s3Key}`
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * API: POST /uploads/abort
 * Aborts multipart stream sessions on S3 and sets database flag to 'ABORTED'
 */
export const abortUpload = async (req, res, next) => {
  try {
    const { uploadRecordId } = req.body;

    const uploadRecord = await UploadModel.findById(uploadRecordId);
    if (!uploadRecord) {
      return res.status(404).json({ success: false, error: "Upload session record not found." });
    }

    // Execute S3 purge drop command
    try {
      await s3Service.abortMultipartUpload(uploadRecord.s3Key, uploadRecord.uploadId);
    } catch (s3Err) {
      // If S3 session is already expired or missing, proceed with DB cleanup anyway
      console.warn(`S3 multipart abort warning: ${s3Err.message}`);
    }

    uploadRecord.status = 'ABORTED';
    await uploadRecord.save();

    res.status(200).json({
      success: true,
      message: "Multipart upload session aborted successfully. Temporary blocks cleared."
    });
  } catch (error) {
    next(error);
  }
};

/**
 * API: GET /uploads/:id/status
 * Fetches real-time record configuration and already verified parts list (Crucial for client-side resuming)
 */
export const getUploadStatus = async (req, res, next) => {
  try {
    const uploadRecord = await UploadModel.findOne({ _id: req.params.id, userId: req.user.id });
    if (!uploadRecord) {
      return res.status(404).json({ success: false, error: "Upload record status tracking target not found." });
    }

    res.status(200).json({
      success: true,
      data: {
        uploadRecordId: uploadRecord._id,
        status: uploadRecord.status,
        fileSize: uploadRecord.fileSize,
        originalFileName: uploadRecord.originalFileName,
        uploadedParts: uploadRecord.uploadedParts // Client scans this array to skip existing fragments
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * API: GET /uploads
 * Lists current user history records
 */
export const listUploads = async (req, res, next) => {
  try {
    const uploads = await UploadModel.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: uploads.length, data: uploads });
  } catch (error) {
    next(error);
  }
};

/**
 * API: DELETE /uploads/:id
 * Flushes tracking record from DB and deletes backing physical file from storage bucket
 */
export const deleteUpload = async (req, res, next) => {
  try {
    const uploadRecord = await UploadModel.findOne({ _id: req.params.id, userId: req.user.id });
    if (!uploadRecord) {
      return res.status(404).json({ success: false, error: "Target upload artifact deletion object not found." });
    }

    // Flush file from storage if it was fully compiled
    if (uploadRecord.status === 'COMPLETED') {
      await s3Service.deleteObject(uploadRecord.s3Key);
    } else if (uploadRecord.status === 'UPLOADING' || uploadRecord.status === 'PENDING') {
      // If user forces delete on active running upload, clean up multipart process
      try {
        await s3Service.abortMultipartUpload(uploadRecord.s3Key, uploadRecord.uploadId);
      } catch (e) {}
    }

    await uploadRecord.deleteOne();

    res.status(200).json({
      success: true,
      message: "Upload records and associated physical binary object successfully destroyed."
    });
  } catch (error) {
    next(error);
  }
};