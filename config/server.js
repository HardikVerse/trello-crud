const connectDB = require("./config/db");

const startServer = async () => {
    try {
        await connectDB();

        app.listen(3000, () => {
            console.log("Server runnning on port 3000");
        });
    } catch (error) {
        console.error("Database connection failed,", error.message);
        process.exit(1) // 1 represents failure and 0 is for success
    };
};