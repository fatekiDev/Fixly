import mongoose from "mongoose";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { getConfig } from "./config/env.js";
import { processExpiredProfilePhotoReviews } from "./services/profilePhotoReview.js";

const config = getConfig();
const app = createApp(config);

mongoose.connection.on("disconnected", () => {
  console.error("Se perdió la conexión con MongoDB.");
});

try {
  await connectDatabase(config.mongodbUri);
  const processExpiredReviews = async () => {
    try {
      const deletedCount = await processExpiredProfilePhotoReviews();
      if (deletedCount > 0) {
        console.log(`Se eliminaron y anonimizaron ${deletedCount} cuenta(s) vencida(s).`);
      }
    } catch (error) {
      console.error("No se pudieron procesar las cuentas con foto vencida.", error);
    }
  };
  await processExpiredReviews();
  const reviewTimer = setInterval(() => void processExpiredReviews(), 60_000);
  reviewTimer.unref();

  const server = app.listen(config.port, () => {
    console.log(`Fixly API escuchando en http://localhost:${config.port}`);
  });

  async function shutdown() {
    clearInterval(reviewTimer);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
} catch (error) {
  console.error("No se pudo iniciar Fixly API:", error.message);
  process.exitCode = 1;
}
