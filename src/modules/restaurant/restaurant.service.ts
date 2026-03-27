import prisma from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { CreateRestaurantInput, UpdateRestaurantInput } from './restaurant.schema';

export class RestaurantService {
  async list(page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;

    const [restaurants, total] = await Promise.all([
      prisma.restaurant.findMany({
        skip,
        take: limit,
        include: { owner: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.restaurant.count(),
    ]);

    return {
      data: restaurants,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getById(id: string) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        meals: true,
      },
    });

    if (!restaurant) {
      throw new AppError(404, 'Restaurant not found');
    }

    return restaurant;
  }

  async create(data: CreateRestaurantInput, ownerId: string) {
    return prisma.restaurant.create({
      data: {
        name: data.name,
        description: data.description,
        ownerId,
      },
      include: { owner: { select: { id: true, name: true, email: true } } },
    });
  }

  async update(id: string, data: UpdateRestaurantInput, userId: string, userRole: string) {
    const restaurant = await prisma.restaurant.findUnique({ where: { id } });

    if (!restaurant) {
      throw new AppError(404, 'Restaurant not found');
    }

    if (userRole !== 'ADMIN' && restaurant.ownerId !== userId) {
      throw new AppError(403, 'You can only update your own restaurants');
    }

    return prisma.restaurant.update({
      where: { id },
      data,
      include: { owner: { select: { id: true, name: true, email: true } } },
    });
  }

  async delete(id: string, userId: string, userRole: string) {
    const restaurant = await prisma.restaurant.findUnique({ where: { id } });

    if (!restaurant) {
      throw new AppError(404, 'Restaurant not found');
    }

    if (userRole !== 'ADMIN' && restaurant.ownerId !== userId) {
      throw new AppError(403, 'You can only delete your own restaurants');
    }

    await prisma.restaurant.delete({ where: { id } });
  }
}

export const restaurantService = new RestaurantService();
