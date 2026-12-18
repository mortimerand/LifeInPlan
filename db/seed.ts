import { eq } from "drizzle-orm";
import { DEFAULT_SCHEDULE_SLOTS } from "../contracts/constants";
import { closeDb, getDb } from "../api/queries/connection";
import { hashPassword } from "../api/lib/password";
import { scheduleSlots, scheduleTemplates, userSettings, users } from "./schema";

async function seed() {
  const email = process.env.SEED_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_PASSWORD;
  if (!email || !password || password.length < 10) {
    throw new Error("Set SEED_EMAIL and SEED_PASSWORD (at least 10 characters)");
  }

  const db = getDb();
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    console.log("Seed user already exists; nothing changed.");
    return;
  }

  await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ email, passwordHash: await hashPassword(password) })
      .returning({ id: users.id });
    await tx.insert(userSettings).values({ userId: user.id });
    const [template] = await tx
      .insert(scheduleTemplates)
      .values({ userId: user.id, name: "默认日计划" })
      .returning({ id: scheduleTemplates.id });
    await tx.insert(scheduleSlots).values(
      DEFAULT_SCHEDULE_SLOTS.map((slot) => ({ ...slot, templateId: template.id })),
    );
  });
  console.log(`Seed user created: ${email}`);
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
