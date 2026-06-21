import response from '../middleware/response.middleware.js';

export const useGuards = (guards = []) => async (req, res, next) => {
  try {
    for (const guardOrInstance of guards) {
      let guardInstance;

      // If guardOrInstance is a class (constructor), instantiate it
      if (typeof guardOrInstance === 'function' && guardOrInstance.prototype.canActivate) {
        guardInstance = new guardOrInstance();
      } else {
        // Else assume it's an instance already (e.g., from factory)
        guardInstance = guardOrInstance;
      }

      const canProceed = await guardInstance.canActivate(req);

      // If guard fails
      if (!canProceed || !canProceed.success) {
        res.data = undefined;
        res.success = false;
        res.statusCode = 403;
        res.message = canProceed?.message || 'Unauthorized Access';

        return response(req, res);
      }
    }

    return next();

  } catch (err) {
    next(err);
  }
};