
import "dotenv/config";
import { PrismaClient, UserRole } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  if (!email) {
    throw new Error(
      "ADMIN_EMAIL is missing. Set it before running this script."
    );
  }

  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user) {
    throw new Error(
      `No account found for ${email}. Register this account first.`
    );
  }

  if (user.role === UserRole.ADMIN) {
    console.log(`${email} is already an ADMIN.`);
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { role: UserRole.ADMIN }
  });

  console.log(`Successfully promoted ${email} to ADMIN.`);
}

main()
  .catch((error) => {
    console.error("Admin promotion failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
