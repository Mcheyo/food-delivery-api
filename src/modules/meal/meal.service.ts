import prisma from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { CreateMealInput, UpdateMealInput } from './meal.schema';

export class MealService {
  async listByRestaurant(restaurantId: string, page: number = 1, limit: number = 20) {
    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
    if (!restaurant) {
      throw new AppError(404, 'Restaurant not found');
    }

    const skip = (page - 1) * limit;

    const [meals, total] = await Promise.all([
      prisma.meal.findMany({
        where: { restaurantId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.meal.count({ where: { restaurantId } }),
    ]);

    return {
      data: meals,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getById(id: string) {
    const meal = await prisma.meal.findUnique({
      where: { id },
      include: { restaurant: { select: { id: true, name: true, ownerId: true } } },
    });

    if (!meal) {
      throw new AppError(404, 'Meal not found');
    }

    return meal;
  }

  async create(restaurantId: string, data: CreateMealInput, userId: string, userRole: string) {
    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId } });

    if (!restaurant) {
      throw new AppError(404, 'Restaurant not found');
    }

    if (userRole !== 'ADMIN' && restaurant.ownerId !== userId) {
      throw new AppError(403, 'You can only add meals to your own restaurants');
    }

    return prisma.meal.create({
      data: {
        name: data.name,
        description: data.description,
        price: data.price,
        restaurantId,
      },
    });
  }

  async update(id: string, data: UpdateMealInput, userId: string, userRole: string) {
    const meal = await prisma.meal.findUnique({
      where: { id },
      include: { restaurant: true },
    });

    if (!meal) {
      throw new AppError(404, 'Meal not found');
    }

    if (userRole !== 'ADMIN' && meal.restaurant.ownerId !== userId) {
      throw new AppError(403, 'You can only update meals in your own restaurants');
    }

    return prisma.meal.update({
      where: { id },
      data,
    });
  }

  async delete(id: string, userId: string, userRole: string) {
    const meal = await prisma.meal.findUnique({
      where: { id },
      include: { restaurant: true },
    });

    if (!meal) {
      throw new AppError(404, 'Meal not found');
    }

    if (userRole !== 'ADMIN' && meal.restaurant.ownerId !== userId) {
      throw new AppError(403, 'You can only delete meals in your own restaurants');
    }

    await prisma.meal.delete({ where: { id } });
  }
}

export const mealService = new MealService();
