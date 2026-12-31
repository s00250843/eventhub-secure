import express, { Application, Request, Response } from "express";
import { initDb } from "./database";
import eventRouter from "./routes/event";
import userRouter from "./routes/user";
import authRouter from "./routes/auth";
import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";
import path from "path";
import cors from "cors";

export const app: Application = express();

app.use(cors());
app.use(express.json());

// Swagger API Documentation
const swaggerDocument = YAML.load(path.join(__dirname, "../openapi.yaml"));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Taken from worksheets
app.get("/ping", async (_req: Request, res: Response) => {
  res.json({
    message: "hello from Tadhg",
  });
});

app.use("/events", eventRouter);
app.use("/users", userRouter);
app.use("/auth", authRouter);

const PORT = process.env.PORT || 3000;

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log("Server is running on port", PORT);
    });
  })
  .catch((error) => {
    console.error("Failed to initialize database. Server will not start.");
    console.error(error);
    process.exit(1);
  });
