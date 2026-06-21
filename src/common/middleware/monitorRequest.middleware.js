import logger from '../logger/index.js';

const monitorRequest = (req, res, next) => {
  const startAt = process.hrtime();
  const startTime = new Date().toISOString();

  // Log 1: The Request Entry (Crucial for debugging stuck requests)
//   logger.info(`Started ${req.method} ${req.originalUrl} at ${startTime}`);

  res.on('finish', () => {
    const diff = process.hrtime(startAt);
    const timeInMs = (diff[0] * 1e3 + diff[1] * 1e-6).toFixed(2);

    const message = res.message || "";
    
    
    // Log 2: The Request Lifecycle Completion
    const logData = {
      method: req.method,
      path: req.originalUrl,
      duration: `${timeInMs}ms`,
      status: res.statusCode,
      success: res.success || false,
      responseMsg: message,
      startTime: startTime,
      endTime: new Date().toISOString()
    };

    if (parseFloat(timeInMs) > 200) {
      logger.warn('Request finished (slow)', logData);
    } else {
      logger.info('Request finished', logData);
    }
  });

  next();
};

export default monitorRequest;