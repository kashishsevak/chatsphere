import { body, validationResult } from "express-validator";

// answers 400 with the first problem found
const validate = (req, res, next) => {
    const error = validationResult(req);

    if (!error.isEmpty()) {
        return res.status(400).json({ success: false, message: error.array()[0].msg, errors: error.array() });
    }

    return next();
};

const text = (field, label) =>
    body(field)
        .isString().withMessage(`${label} is required.`)
        .bail()
        .trim()
        .notEmpty().withMessage(`${label} is required.`)
        .bail();

const strongPassword = text("password", "Password")
    .isStrongPassword()
    .withMessage("Password must be 8 characters with uppercase, lowercase, number, and special character.");

const email = text("email", "E-mail")
    .isEmail().withMessage("Enter valid E-mail");

export const registerValidation = [
    text("name", "Name").isLength({ max: 50 }).withMessage("Name can have 50 characters at most."),
    email,
    strongPassword,
    validate
];

export const loginValidation = [email, text("password", "Password"), validate];

export const emailValidation = [email, validate];

export const passwordValidation = [strongPassword, validate];

export const profileValidation = [
    text("name", "Name").isLength({ max: 50 }).withMessage("Name can have 50 characters at most."),
    body("bio").optional().isString().isLength({ max: 160 }).withMessage("Bio can have 160 characters at most."),
    validate
];

export const groupValidation = [
    text("groupName", "Group name").isLength({ max: 50 }).withMessage("Group name can have 50 characters at most."),
    body("members").isArray({ min: 1, max: 100 }).withMessage("Choose group members."),
    body("members.*").isMongoId().withMessage("Invalid member."),
    validate
];

export const membersValidation = [
    body("userIds").isArray({ min: 1, max: 100 }).withMessage("Choose people to add."),
    body("userIds.*").isMongoId().withMessage("Invalid member."),
    validate
];
