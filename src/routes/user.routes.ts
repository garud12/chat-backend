
import { Router, Request, Response } from "express";
import { z } from "zod";
import { db } from "../prisma/db.js";

const router = Router();

const userChatsSchema = z.object({
  userId: z.coerce.number().int().positive(),
});

// GET /user/:userId/chats
router.get(
  "/:userId/chats",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const validation = userChatsSchema.safeParse({
        userId: req.params.userId,
      });

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid user ID",
        });
        return;
      }

      const { userId } = validation.data;

      // Check whether user exists
      const user = await db.orm.public.User
        .where({ id: userId })
        .first();

      if (!user) {
        res.status(404).json({
          success: false,
          message: "User not found",
        });
        return;
      }

      // Get all chat memberships for this user
      const memberships = await db.orm.public.ChatMember
        .where({ userId })
        .all();

      const chats = await Promise.all(
        memberships.map(async (membership) => {
          const chatMembers = await db.orm.public.ChatMember
            .where({ chatId: membership.chatId })
            .all();

          return {
            chatId: membership.chatId,
            memberIds: chatMembers.map((member) => member.userId),
          };
        })
      );

      res.status(200).json({
        success: true,
        userId,
        count: chats.length,
        chats,
      });
    } catch (error) {
      console.error("Get user chats error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to retrieve user chats",
      });
    }
  }
);

export default router;
