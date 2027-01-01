import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";
import router from "./routes/index.js";
import registerSockets from "./sockets/index.js";
import { errorHandler, notFound } from "./middlewares/error.middleware.js";

const clientBuild = fileURLToPath(new URL("../client/dist", import.meta.url));

const createApp = () => {
    const origin = process.env.CLIENT_URL || "http://localhost:5173";

    const app = express();
    const server = createServer(app);
    const io = new Server(server, { cors: { origin, credentials: true } });

    app.set("io", io);

    // behind a reverse proxy, rate limits need the visitor's real address
    if (process.env.TRUST_PROXY) {
        app.set("trust proxy", Number(process.env.TRUST_PROXY));
    }

    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                imgSrc: ["'self'", "data:", "https://res.cloudinary.com"],
                // allow plain http when the built app is served locally
                upgradeInsecureRequests: null
            }
        }
    }));
    app.use(cors({ origin, credentials: true }));
    app.use(express.json({ limit: "100kb" }));
    app.use(cookieParser());

    if (process.env.NODE_ENV === "development") {
        app.use(morgan("dev"));
    }

    app.use("/api", router);
    app.use("/api", notFound);

    // serve the built React app (after "npm run build" in client)
    if (existsSync(clientBuild)) {
        app.use(express.static(clientBuild));
        app.get("/{*path}", (req, res) => res.sendFile("index.html", { root: clientBuild }));
    }

    app.use(errorHandler);

    registerSockets(io);

    return { app, server, io };
};

export default createApp;
