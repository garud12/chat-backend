
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { db } from "../prisma/db.js";
import { FieldValue } from "firebase-admin/firestore";
import { firestore } from "../config/firebase.js";



const router = Router();

const createChatSchema = z.object({
  userAId: z.number().int().positive(),
  userBId: z.number().int().positive(),
});



const sendMessageSchema = z.object({
  senderId: z.number().int().positive(),
  text: z.string().trim().min(1).max(5000),
});

// POST /chat/:chatId/message/send
router.post(
  "/:chatId/message/send",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const chatId = Number(req.params.chatId);

      if (!Number.isSafeInteger(chatId) || chatId <= 0) {
        res.status(400).json({
          success: false,
          message: "Invalid chat ID",
        });
        return;
      }

      const validation = sendMessageSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid request body",
          errors: validation.error.issues,
        });
        return;
      }

      const { senderId, text } = validation.data;

      // Check whether the chat exists
      const chat = await db.orm.public.Chat
        .where({ id: chatId })
        .first();

      if (!chat) {
        res.status(404).json({
          success: false,
          message: "Chat not found",
        });
        return;
      }

      // Check whether sender belongs to this chat
      const membership = await db.orm.public.ChatMember
        .where({ chatId, userId: senderId })
        .first();

      if (!membership) {
        res.status(403).json({
          success: false,
          message: "You are not a member of this chat",
        });
        return;
      }

      // Save message in Firestore
      const messageRef = await firestore
        .collection("chats")
        .doc(String(chatId))
        .collection("messages")
        .add({
          senderId,
          text,
          createdAt: FieldValue.serverTimestamp(),
          readBy: [senderId],
        });

      res.status(201).json({
        success: true,
        message: "Message sent successfully",
        messageId: messageRef.id,
      });
    } catch (error) {
      console.error("Send message error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to send message",
      });
    }
  }
);


router.post(
  "/create",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const validation = createChatSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid request body",
          errors: validation.error.issues,
        });
        return;
      }

      const { userAId, userBId } = validation.data;

      if (userAId === userBId) {
        res.status(400).json({
          success: false,
          message: "Users must be different",
        });
        return;
      }

      const pairKey = [userAId, userBId]
        .sort((a, b) => a - b)
        .join(":");

      const result = await db.transaction(async (tx) => {
        const userA = await tx.orm.public.User
          .where({ id: userAId })
          .first();

        const userB = await tx.orm.public.User
          .where({ id: userBId })
          .first();

        if (!userA || !userB) {
          return { type: "users_not_found" as const };
        }

        const existingChat = await tx.orm.public.Chat
          .where({ pairKey })
          .first();

        if (existingChat) {
          return {
            type: "existing" as const,
            chatId: existingChat.id,
          };
        }

        const chat = await tx.orm.public.Chat.create({
          pairKey,
        });

        await tx.orm.public.ChatMember.createAll([
          { chatId: chat.id, userId: userAId },
          { chatId: chat.id, userId: userBId },
        ]);

        return {
          type: "created" as const,
          chatId: chat.id,
        };
      });

      if (result.type === "users_not_found") {
        res.status(404).json({
          success: false,
          message: "One or both users were not found",
        });
        return;
      }

      res.status(result.type === "created" ? 201 : 200).json({
        success: true,
        message:
          result.type === "created"
            ? "Chat created successfully"
            : "Chat already exists",
        chatId: result.chatId,
      });
    } catch (error) {
      console.error("Create chat error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to create chat",
      });
    }
  }
);



router.get(
  "/:chatId/messages",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const chatId = Number(req.params.chatId);

      if (!Number.isSafeInteger(chatId) || chatId <= 0) {
        res.status(400).json({
          success: false,
          message: "Invalid chat ID",
        });
        return;
      }

      const chat = await db.orm.public.Chat
        .where({ id: chatId })
        .first();

      if (!chat) {
        res.status(404).json({
          success: false,
          message: "Chat not found",
        });
        return;
      }

      const limitValue = req.query.limit ?? "50";
      const limit = Number(limitValue);

      if (
        typeof limitValue !== "string" ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
      ) {
        res.status(400).json({
          success: false,
          message: "Limit must be between 1 and 100",
        });
        return;
      }

      const snapshot = await firestore
        .collection("chats")
        .doc(String(chatId))
        .collection("messages")
        .orderBy("createdAt", "asc")
        .limit(limit)
        .get();

      const messages = snapshot.docs.map((doc) => ({
        messageId: doc.id,
        ...doc.data(),
      }));

      res.status(200).json({
        success: true,
        chatId,
        count: messages.length,
        messages,
      });
    } catch (error) {
      console.error("Get messages error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to retrieve messages",
      });
    }
  }
);



const markReadSchema = z.object({
  userId: z.number().int().positive(),
});

// POST /chat/:chatId/message/:messageId/read
router.post(
  "/:chatId/message/:messageId/read",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const chatId = Number(req.params.chatId);
      const messageId = req.params.messageId;

      if (!Number.isSafeInteger(chatId) || chatId <= 0) {
        res.status(400).json({
          success: false,
          message: "Invalid chat ID",
        });
        return;
      }

      if (!messageId) {
        res.status(400).json({
          success: false,
          message: "Message ID is required",
        });
        return;
      }

      const validation = markReadSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid request body",
          errors: validation.error.issues,
        });
        return;
      }

      const { userId } = validation.data;

      // Check chat existence
      const chat = await db.orm.public.Chat
        .where({ id: chatId })
        .first();

      if (!chat) {
        res.status(404).json({
          success: false,
          message: "Chat not found",
        });
        return;
      }

      // Check whether user belongs to this chat
      const membership = await db.orm.public.ChatMember
        .where({ chatId, userId })
        .first();

      if (!membership) {
        res.status(403).json({
          success: false,
          message: "User is not a member of this chat",
        });
        return;
      }
     // const messageId = req.params.messageId;

if (typeof messageId !== "string" || messageId.trim() === "") {
  res.status(400).json({
    success: false,
    message: "Invalid message ID",
  });
  return;
}

      const messageRef = firestore
        .collection("chats")
        .doc(String(chatId))
        .collection("messages")
        .doc(messageId);

      // Atomically update read receipt
      const updated = await firestore.runTransaction(async (transaction) => {
        const messageSnapshot = await transaction.get(messageRef);

        if (!messageSnapshot.exists) {
          return false;
        }

        transaction.update(messageRef, {
          readBy: FieldValue.arrayUnion(userId),
        });

        return true;
      });

      if (!updated) {
        res.status(404).json({
          success: false,
          message: "Message not found",
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: "Message marked as read",
      });
    } catch (error) {
      console.error("Mark message as read error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to mark message as read",
      });
    }
  }
);



const lastSeenSchema = z.object({
  userId: z.number().int().positive(),
  messageId: z.string().min(1),
});

// POST /chat/:chatId/lastseen
router.post(
  "/:chatId/lastseen",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const chatId = Number(req.params.chatId);

      if (!Number.isSafeInteger(chatId) || chatId <= 0) {
        res.status(400).json({
          success: false,
          message: "Invalid chat ID",
        });
        return;
      }

      const validation = lastSeenSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          message: "Invalid request body",
          errors: validation.error.issues,
        });
        return;
      }

      const { userId, messageId } = validation.data;

      // Check chat existence
      const chat = await db.orm.public.Chat
        .where({ id: chatId })
        .first();

      if (!chat) {
        res.status(404).json({
          success: false,
          message: "Chat not found",
        });
        return;
      }

      // Check chat membership
      const membership = await db.orm.public.ChatMember
        .where({ chatId, userId })
        .first();

      if (!membership) {
        res.status(403).json({
          success: false,
          message: "User is not a member of this chat",
        });
        return;
      }

      const messageRef = firestore
        .collection("chats")
        .doc(String(chatId))
        .collection("messages")
        .doc(messageId);

      // Verify that the message exists
      const messageSnapshot = await messageRef.get();

      if (!messageSnapshot.exists) {
        res.status(404).json({
          success: false,
          message: "Message not found",
        });
        return;
      }

      // Store last-seen information per user
      await firestore
        .collection("chats")
        .doc(String(chatId))
        .collection("lastSeen")
        .doc(String(userId))
        .set(
          {
            userId,
            lastSeenMessageId: messageId,
            lastSeenAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

      res.status(200).json({
        success: true,
        message: "Last seen updated successfully",
      });
    } catch (error) {
      console.error("Update last seen error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to update last seen",
      });
    }
  }
);


const userChatsSchema = z.object({
  userId: z.coerce.number().int().positive(),
});




export default router;
