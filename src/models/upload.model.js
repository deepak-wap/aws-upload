import { model, Schema } from "mongoose";

const UploadedPartSchema = new Schema(
  {
    partNumber: {
      type: Number,
      required: true,
    },
    ETag: {
      type: String,
      required: true,
    },
  },
  { _id: false },
);

const UploadSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true, // Indexed for rapid querying of a user's individual uploads/history
    },
    originalFileName: {
      type: String,
      required: true,
      trim: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    s3Key: {
      type: String,
      required: true,
      unique: true,
    },
    uploadId: {
      type: String,
      required: true,
      unique: true, // S3 Multipart upload token
    },
    status: {
      type: String,
      enum: ["PENDING", "UPLOADING", "COMPLETED", "ABORTED"],
      default: "PENDING",
      index: true,
    },
    uploadedParts: {
      type: [UploadedPartSchema],
      default: [],
    },
  },
  { timestamps: true },
);

const UploadModel = model("Upload", UploadSchema);

export default UploadModel;
