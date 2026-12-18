
import express, { Request, Response } from "express";
import dotenv from "dotenv";
import chatRoutes from "./routes/chat.routes.js";
import userRoutes from "./routes/user.routes.js";

dotenv.config();

const app = express();

app.use(express.json());
app.use("/chat", chatRoutes);
app.use("/user", userRoutes);

app.use(express.json());

app.get("/", (req: Request, res: Response) => {
    res.status(200).json({
        success: true,
        message: "Chat Backend API is running!"
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
