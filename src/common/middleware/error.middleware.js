// src/common/middleware/error.middleware.js
import logger from '../../common/logger/index.js';
import chalk from 'chalk';
import { getErrorLocation } from '../utils/error.util.js';
import response from './response.middleware.js';

const errorMiddleware = (err, req, res, next) => {
    const status = err.status || 500;
    const message = err.message || 'Internal Server Error';
    const errorLocation = getErrorLocation(err.stack);

    // Mongo-specific error parsing
    if (err.name === 'ValidationError') {
        res.data = undefined;
        res.success = false;
        res.statusCode = 400;
        res.message = 'Validation failed';

        return response(req, res);
    }

    if (err.code === 11000) {
        res.data = undefined;
        res.success = false;
        res.statusCode = 400;
        res.message = 'Duplicate key error';

        return response(req, res);
    }

    if (err.name === 'JsonWebTokenError') {
        res.data = undefined;
        res.success = false;
        res.statusCode = 401;
        res.message = 'Invalid token';

        return response(req, res);
    }

    if (err.name === 'TokenExpiredError') {
        res.data = undefined;
        res.success = false;
        res.statusCode = 401;
        res.message = 'Token has expired';

        return response(req, res);
    }

    let errMsg = `[${req.method}] ${req.originalUrl}`

    if (errorLocation) {
        const { file, line } = errorLocation;
        errMsg = errMsg + ` - Error occurred in ${file} file in line number ${line}`
    }

    // Console (colored)
    console.error(chalk.red(errMsg));

    // Logger
    // logger.error({
    //     level: 'error',
    //     message,
    //     status,
    //     method: req.method,
    //     path: req.originalUrl,
    //     stack: err.stack,
    //     location: errorLocation,
    // });

    res.data = undefined;
    res.success = false;
    res.statusCode = status;
    res.message = message;

    // API response
    return response(req, res);
};

export default errorMiddleware;