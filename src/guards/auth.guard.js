import Guard from '../common/guards/guard.interface.js';
import jwt from 'jsonwebtoken';
import config from '../config/index.js';

const JWT_SECRET = config.JWT_SECRET || 'your_secret_key_here';

export class AuthGuard extends Guard {
    async canActivate(req, res, next) {
        try {
            let token;
            if (
                req.headers.authorization &&
                req.headers.authorization.startsWith('Bearer ')
            ) {
                token = req.headers.authorization.split(' ')[1];
            }

            if (!token) {
                return {
                    success: false,
                    message: "Unautharized Access"
                };
            }

            // 2) Verify token
            let decoded;

            try {
                decoded = await jwt.verify(token, JWT_SECRET);
            } catch (error) {
                return {
                    success: false,
                    message: "Token is expired"
                };
            }

            // 3) Check decoded payload
            if (!decoded || !decoded.id) {
                return {
                    success: false,
                    message: "Invalid token"
                };
            }

            // 4) Find user by ID
            const objId = new mongoose.Types.ObjectId(decoded.id);
            const user = await UserModel.findById(objId).lean();

            if (!user) {
                return {
                    success: false,
                    message: "Unauthorized access"
                };
            }

            if (user.isDeleted) {
                return {
                    success: false,
                    message: "Your account has been deleted"
                };
            }

            // 5) Attach user to request
            req.user = { ...user };

            return {
                success: true,
                message: "Authenticated"
            };
        } catch (err) {
            return {
                success: false,
                message: "Unauthorized access"
            };
        }
    }
}