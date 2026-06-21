import response from "../common/middleware/response.middleware.js";
import * as UserService from "../services/user.service.js";

export const createUser = async (req, res, next) => {
  try {
    const user = await UserService.createUser(req.body);

    res.data = user;
    res.statusCode = 201;
    res.success = true;
    res.message = "User created";

    return response(req, res);
  } catch (error) {
    next(error);
  }
};
