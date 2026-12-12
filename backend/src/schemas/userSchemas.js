import { z } from "zod";

export const profilePhotoReviewSchema = z.object({
  approved: z.boolean(),
});
