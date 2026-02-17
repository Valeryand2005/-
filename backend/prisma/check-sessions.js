import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const sessions = await prisma.sportSession.findMany({
    orderBy: { date: 'desc' },
  });
  console.log(`Всего тренировок в БД: ${sessions.length}`);
  console.log('\nСтатусы:');
  const byStatus = {
    null: sessions.filter((s) => s.attended === null).length,
    true: sessions.filter((s) => s.attended === true).length,
    false: sessions.filter((s) => s.attended === false).length,
  };
  console.log(`  Нейтральных (null): ${byStatus.null}`);
  console.log(`  Посетил (true): ${byStatus.true}`);
  console.log(`  Не посетил (false): ${byStatus.false}`);
  
  if (sessions.length > 0) {
    console.log('\nПервые 5 тренировок:');
    sessions.slice(0, 5).forEach((s) => {
      console.log(`  - ${s.title} (${s.date.toISOString().split('T')[0]}) - attended: ${s.attended}`);
    });
  }
}

main()
  .catch((e) => {
    console.error('❌ Ошибка:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
