import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.sportSession.updateMany({
    where: {
      attended: {
        not: null,
      },
    },
    data: {
      attended: null,
    },
  });
  console.log(`✅ Сброшено статусов: ${result.count}`);
}

main()
  .catch((e) => {
    console.error('❌ Ошибка:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
