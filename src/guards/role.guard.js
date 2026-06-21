import Guard from '../common/guards/guard.interface.js';

// const RoleGuard = (allowedRoles = []) => {
//     return new (class extends Guard {
//         async canActivate(req) {
//             if (!req.user || !req.user.role) return false;
//             return allowedRoles.includes(req.user.role);
//         }
//     })();
// };

const RoleGuard = (allowedRoles = []) => {
    return new (class extends Guard {
        async canActivate(req) {

            if (!req.user || !req.user.role) {
                return {
                    success: false,
                    message: 'Unauthorized Access'
                };
            }

            const hasRole = allowedRoles.includes(req.user.role);

            if (!hasRole) {
                return {
                    success: false,
                    message: 'Access denied. You do not have permission to access this resource.'
                };
            }

            return {
                success: true,
                message: 'Access denied. You do not have permission to access this resource.'
            };
        }
    })();
};

export default RoleGuard;