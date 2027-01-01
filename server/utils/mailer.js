import nodemailer from "nodemailer";

export const sendResetMail = async (email, link) => {
    if (!process.env.SMTP_HOST) {
        // without SMTP the link is only shown to whoever runs the server, never in production
        if (process.env.NODE_ENV !== "production") {
            // console.log(`Password reset link for ${email}: ${link}`);
        } else {
            console.warn("SMTP is not configured. Password reset email was not sent.");
        }
        return;
    }

    const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

    await transport.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: email,
        subject: "Reset your ChatSphere password",
        text: `Open this link within 30 minutes to set a new password:\n\n${link}\n\nIf you did not ask for this, ignore this mail.`,
    });
};
