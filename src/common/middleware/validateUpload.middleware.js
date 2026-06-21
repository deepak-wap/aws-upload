import path from 'path';

export const validateUploadMetadata = (req, res, next) => {
  const { originalFileName, fileSize, mimeType } = req.body;

  // 1. Check required fields
  if (!originalFileName || !fileSize || !mimeType) {
    return res.status(400).json({
      success: false,
      error: "Missing required metadata: originalFileName, fileSize, and mimeType are mandatory."
    });
  }

  // 2. Maximum File Size Validation
  const maxLimit = parseInt(process.env.MAX_FILE_SIZE_BYTES, 10) || 5368709120; // Default 5GB
  if (fileSize > maxLimit) {
    return res.status(400).json({
      success: false,
      error: `File size exceeds the allowable limit of ${(maxLimit / (1024 * 1024 * 1024)).toFixed(2)} GB.`
    });
  }

  // 3. MIME Type Validation
  const allowedMimeTypes = process.env.ALLOWED_MIME_TYPES ? process.env.ALLOWED_MIME_TYPES.split(',') : [];
  if (!allowedMimeTypes.includes(mimeType)) {
    return res.status(400).json({
      success: false,
      error: `MIME type '${mimeType}' is not explicitly permitted.`
    });
  }

  // 4. File Extension Validation (Defense against extension spoofing)
  const allowedExtensions = ['.mp4', '.mov', '.jpeg', '.jpg', '.png', '.pdf'];
  const ext = path.extname(originalFileName).toLowerCase();
  if (!allowedExtensions.includes(ext)) {
    return res.status(400).json({
      success: false,
      error: `File extension '${ext}' is not explicitly permitted.`
    });
  }

  next();
};