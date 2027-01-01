import mongoose from "mongoose";

const db = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log("Database connect.");
    } catch (error) {
        console.error("Database connection failed:", error);
        process.exit(1);
    }
};

export default db;
