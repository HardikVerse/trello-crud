const app = require("./app");
const connectDB = require("./config/db");

const startServer = async () => {
    try {
        await connectDB();

        app.listen(3000, () => {
            console.log("Server running on port 3000");
        });
    } catch (error) {
        console.error("Startup failed:", error.message);
        process.exit(1);
    }
};

startServer();