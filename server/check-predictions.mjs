import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

try {
  const predictions = await prisma.prediction.findMany({
    orderBy: { createdAt: "desc" },
    take: 15,
    select: {
      id: true,
      innings: true,
      over: true,
      bucket: true,
      points: true,
      createdAt: true,
      user: { select: { name: true } }
    }
  });

  console.table(predictions);
} catch (error) {
  console.error(error);
} finally {
  await prisma.$disconnect();
}
