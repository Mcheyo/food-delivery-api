import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('Admin123!', 10);

  await prisma.user.upsert({
    where: { email: 'admin@fooddelivery.com' },
    update: {},
    create: {
      email: 'admin@fooddelivery.com',
      password: hashedPassword,
      name: 'System Admin',
      role: 'ADMIN',
      builtIn: true,
    },
  });

  console.log('Seed completed: built-in admin created');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
