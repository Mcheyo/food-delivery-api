import prisma from '../src/lib/prisma';
import bcrypt from 'bcryptjs';

beforeAll(async () => {
  // Clean all tables
  await prisma.statusHistory.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.meal.deleteMany();
  await prisma.restaurant.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.user.deleteMany();

  // Seed built-in admin
  const hashedPassword = await bcrypt.hash('Admin123!', 10);
  await prisma.user.create({
    data: {
      email: 'admin@fooddelivery.com',
      password: hashedPassword,
      name: 'System Admin',
      role: 'ADMIN',
      builtIn: true,
    },
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
