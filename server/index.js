import "dotenv/config";
import db from "./configs/database.js";
import createApp from "./app.js";
import User from "./models/user.model.js";

const port = process.env.PORT || 3000;

const startServer = async () => {
    if (!process.env.JWT_SECRET) {
        console.error("JWT_SECRET is missing. Please configure the environment variables.");
        process.exit(1);
    }

    await db();

    // no socket is connected yet, so nobody is online
    await User.updateMany({ isOnline: true }, { isOnline: false, lastSeen: new Date() });

    const { server } = createApp();

    server.listen(port, () => {
        console.log("server started");
        console.log(`http://localhost:${port}`);
    });

    server.on("error", (error) => {
        console.log(error.message);
        process.exit(1);
    });
};

startServer();
