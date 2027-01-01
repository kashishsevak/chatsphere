import { Router } from "express";
import { forgotPassword, login, logout, me, register, resetPassword } from "../controllers/auth.controller.js";
import { verifytoken } from "../middlewares/auth.middleware.js";
import { authLimiter } from "../middlewares/rateLimit.middleware.js";
import { emailValidation, loginValidation, passwordValidation, registerValidation } from "../middlewares/validation.js";

const authRouter = Router();

// register user route
// api/auth/register
authRouter.post("/register", authLimiter, registerValidation, register);

// login user route
// api/auth/login
authRouter.post("/login", authLimiter, loginValidation, login);

// logout user route
// api/auth/logout
authRouter.post("/logout", logout);

// logged in user route
// api/auth/me
authRouter.get("/me", verifytoken, me);

// forgot password route
// api/auth/forgot-password
authRouter.post("/forgot-password", authLimiter, emailValidation, forgotPassword);

// reset password route
// api/auth/reset-password/:token
authRouter.post("/reset-password/:token", authLimiter, passwordValidation, resetPassword);

export default authRouter;
