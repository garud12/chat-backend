
import "dotenv/config";
import { firestore } from "./config/firebase.js";

async function testFirebaseConnection(): Promise<void> {
  try {
    const testRef = firestore.collection("_connection_test").doc("test");

    await testRef.set({
      message: "Firebase connection successful",
      createdAt: new Date(),
    });

    const snapshot = await testRef.get();

    console.log("Firebase connection successful!");
    console.log("Document data:", snapshot.data());

    await testRef.delete();

    console.log("Test document deleted successfully.");
  } catch (error) {
    console.error("Firebase connection failed:", error);
    process.exitCode = 1;
  }
}

testFirebaseConnection();
