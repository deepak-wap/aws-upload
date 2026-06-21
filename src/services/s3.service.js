import {
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3Client } from "../config/s3.config.js";

export class S3Service {
  /**
   * Generates a unique, deterministic object path inside the S3 Bucket
   * Structuring layout: uploads/{userId}/{timestamp}-{randomString}/{filename}
   */
  generateS3Key(userId, originalFileName) {
    const timestamp = Date.now();
    const uniqueString = Math.random().toString(36).substring(2, 8);
    // Sanitize spaces or special characters out of filename to keep S3 happy
    const cleanFileName = originalFileName.replace(/[^a-zA-Z0-9.-]/g, "_");
    return `uploads/${userId}/${timestamp}-${uniqueString}/${cleanFileName}`;
  }

  /**
   * Initializes a formal AWS S3 Multipart Session
   * Returns the definitive AWS UploadId string
   */
  async startMultipartUpload(s3Key, mimeType) {
    const command = new CreateMultipartUploadCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: s3Key,
      ContentType: mimeType,
      // Metadata fields allow searching/tracking directly in S3
      Metadata: {
        initializedAt: new Date().toISOString(),
      },
    });

    const response = await s3Client.send(command);
    return response.UploadId;
  }

  /**
   * Generates a single dynamic presigned URL pointing directly to a specific part index
   * These URLs expire rapidly to maximize operational safety
   */
  async generatePresignedUrlForPart(s3Key, uploadId, partNumber) {
    const command = new UploadPartCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: s3Key,
      UploadId: uploadId,
      PartNumber: parseInt(partNumber, 10),
    });

    // Signed upload chunks expire cleanly in 15 minutes (900 seconds)
    return await getSignedUrl(s3Client, command, { expiresIn: 900 });
  }

  /**
   * Instructs AWS S3 to stitch all uploaded chunks together into a single permanent file.
   * Expects parts to be sorted ascendingly by PartNumber.
   */
  async completeMultipartUpload(s3Key, uploadId, parts) {
    // S3 requires parts array to be perfectly sorted sequentially by PartNumber
    const sortedParts = parts
      .sort((a, b) => a.partNumber - b.partNumber)
      .map((p) => ({
        ETag: p.ETag,
        PartNumber: p.partNumber,
      }));

    const command = new CompleteMultipartUploadCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: s3Key,
      UploadId: uploadId,
      MultipartUpload: { Parts: sortedParts },
    });

    return await s3Client.send(command);
  }

  /**
   * Informs AWS S3 to discard all uploaded chunks for an upload token and close the session.
   */
  async abortMultipartUpload(s3Key, uploadId) {
    const command = new AbortMultipartUploadCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: s3Key,
      UploadId: uploadId,
    });
    return await s3Client.send(command);
  }

  /**
   * Permanently deletes a fully compiled object from the S3 Bucket.
   */
  async deleteObject(s3Key) {
    const command = new DeleteObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: s3Key,
    });
    return await s3Client.send(command);
  }
}
