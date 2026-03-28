import { Decimal } from '@prisma/client/runtime/library';
import { OrderStatus, Role } from '@prisma/client';
import prisma from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { CreateOrderInput, UpdateStatusInput } from './order.schema';

// Status transition rules: current status -> allowed next statuses and who can do it
const TRANSITIONS: Record<OrderStatus, { next: OrderStatus; roles: Role[] }[]> = {
  PLACED: [
    { next: 'CANCELED', roles: ['CUSTOMER', 'OWNER', 'ADMIN'] },
    { next: 'PROCESSING', roles: ['OWNER', 'ADMIN'] },
  ],
  CANCELED: [],
  PROCESSING: [
    { next: 'IN_ROUTE', roles: ['OWNER', 'ADMIN'] },
  ],
  IN_ROUTE: [
    { next: 'DELIVERED', roles: ['OWNER', 'ADMIN'] },
  ],
  DELIVERED: [
    { next: 'RECEIVED', roles: ['CUSTOMER', 'ADMIN'] },
  ],
  RECEIVED: [],
};

export class OrderService {
  async create(data: CreateOrderInput, customerId: string) {
    // Verify restaurant exists
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: data.restaurantId },
    });
    if (!restaurant) {
      throw new AppError(404, 'Restaurant not found');
    }

    // Fetch all meals and verify they belong to the same restaurant
    const mealIds = data.items.map((item) => item.mealId);
    const meals = await prisma.meal.findMany({
      where: { id: { in: mealIds } },
    });

    if (meals.length !== mealIds.length) {
      throw new AppError(400, 'One or more meals not found');
    }

    const wrongRestaurant = meals.find((m) => m.restaurantId !== data.restaurantId);
    if (wrongRestaurant) {
      throw new AppError(400, 'All meals must belong to the same restaurant');
    }

    // Build a price lookup
    const priceMap = new Map(meals.map((m) => [m.id, m.price]));

    // Calculate subtotal
    let subtotal = new Decimal(0);
    const orderItems = data.items.map((item) => {
      const price = priceMap.get(item.mealId)!;
      subtotal = subtotal.add(new Decimal(price).mul(item.quantity));
      return {
        mealId: item.mealId,
        quantity: item.quantity,
        price: price,
      };
    });

    // Apply coupon discount if provided
    let discount: Decimal | null = null;
    let couponCode: string | null = null;

    if (data.couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: data.couponCode },
      });

      if (!coupon || !coupon.active) {
        throw new AppError(400, 'Invalid or inactive coupon');
      }

      discount = new Decimal(coupon.discount);
      couponCode = coupon.code;
      const discountAmount = subtotal.mul(discount).div(100);
      subtotal = subtotal.sub(discountAmount);
    }

    // Add tip
    const tip = data.tip ? new Decimal(data.tip) : null;
    const totalAmount = tip ? subtotal.add(tip) : subtotal;

    // Create order in a transaction
    const order = await prisma.$transaction(async (tx) => {
      const newOrder = await tx.order.create({
        data: {
          customerId,
          restaurantId: data.restaurantId,
          status: 'PLACED',
          totalAmount,
          tip,
          couponCode,
          discount,
          items: {
            create: orderItems,
          },
          statusHistory: {
            create: {
              status: 'PLACED',
            },
          },
        },
        include: {
          items: { include: { meal: { select: { id: true, name: true } } } },
          statusHistory: true,
          restaurant: { select: { id: true, name: true } },
        },
      });

      return newOrder;
    });

    return order;
  }

  async list(userId: string, userRole: Role, query: { page?: number; limit?: number; status?: string; from?: string; to?: string }) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    let where: any = {};

    if (userRole === 'CUSTOMER') {
      where.customerId = userId;
    } else if (userRole === 'OWNER') {
      where.restaurant = { ownerId: userId };
    }
    // ADMIN sees all

    if (query.status) {
      where.status = query.status;
    }

    // Date range filters
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) {
        where.createdAt.gte = new Date(query.from);
      }
      if (query.to) {
        where.createdAt.lte = new Date(query.to);
      }
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take: limit,
        include: {
          items: { include: { meal: { select: { id: true, name: true } } } },
          restaurant: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.count({ where }),
    ]);

    return {
      data: orders,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getById(id: string, userId: string, userRole: Role) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { meal: { select: { id: true, name: true } } } },
        statusHistory: { orderBy: { timestamp: 'asc' } },
        restaurant: { select: { id: true, name: true, ownerId: true } },
        customer: { select: { id: true, name: true, email: true } },
      },
    });

    if (!order) {
      throw new AppError(404, 'Order not found');
    }

    // Check access
    if (userRole === 'CUSTOMER' && order.customerId !== userId) {
      throw new AppError(403, 'Access denied');
    }
    if (userRole === 'OWNER' && order.restaurant.ownerId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    return order;
  }

  async getHistory(id: string, userId: string, userRole: Role) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        restaurant: { select: { ownerId: true } },
        statusHistory: { orderBy: { timestamp: 'asc' } },
      },
    });

    if (!order) {
      throw new AppError(404, 'Order not found');
    }

    if (userRole === 'CUSTOMER' && order.customerId !== userId) {
      throw new AppError(403, 'Access denied');
    }
    if (userRole === 'OWNER' && order.restaurant.ownerId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    return order.statusHistory;
  }

  async updateStatus(id: string, data: UpdateStatusInput, userId: string, userRole: Role) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        restaurant: { select: { ownerId: true } },
      },
    });

    if (!order) {
      throw new AppError(404, 'Order not found');
    }

    // Check access: customer can only change their own, owner can only change their restaurant's
    if (userRole === 'CUSTOMER' && order.customerId !== userId) {
      throw new AppError(403, 'Access denied');
    }
    if (userRole === 'OWNER' && order.restaurant.ownerId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    // Validate transition
    const allowedTransitions = TRANSITIONS[order.status];
    const transition = allowedTransitions.find((t) => t.next === data.status);

    if (!transition) {
      throw new AppError(400, `Cannot transition from ${order.status} to ${data.status}`);
    }

    if (!transition.roles.includes(userRole)) {
      throw new AppError(403, `Role ${userRole} cannot transition order to ${data.status}`);
    }

    // Update in transaction
    const updated = await prisma.$transaction(async (tx) => {
      const updatedOrder = await tx.order.update({
        where: { id },
        data: { status: data.status },
        include: {
          items: { include: { meal: { select: { id: true, name: true } } } },
          statusHistory: { orderBy: { timestamp: 'asc' } },
          restaurant: { select: { id: true, name: true } },
        },
      });

      await tx.statusHistory.create({
        data: {
          orderId: id,
          status: data.status,
        },
      });

      return updatedOrder;
    });

    return updated;
  }
}

export const orderService = new OrderService();
