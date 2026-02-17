import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // Очистка всех таблиц (порядок из-за внешних ключей)
  await prisma.payment.deleteMany();
  await prisma.studentLesson.deleteMany();
  await prisma.student.deleteMany();
  await prisma.scheduleEvent.deleteMany();
  await prisma.deadline.deleteMany();
  await prisma.sportSession.deleteMany();
  await prisma.kBJUEntry.deleteMany();
  await prisma.salaryEntry.deleteMany();
  await prisma.expense.deleteMany();

  console.log('База очищена. Сайт готов для нового пользователя.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());




