import prisma from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { CreateCouponInput, UpdateCouponInput } from './coupon.schema';

export class CouponService {
  async list(page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;

    const [coupons, total] = await Promise.all([
      prisma.coupon.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.coupon.count(),
    ]);

    return {
      data: coupons,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getById(id: string) {
    const coupon = await prisma.coupon.findUnique({ where: { id } });

    if (!coupon) {
      throw new AppError(404, 'Coupon not found');
    }

    return coupon;
  }

  async create(data: CreateCouponInput) {
    const existing = await prisma.coupon.findUnique({
      where: { code: data.code },
    });

    if (existing) {
      throw new AppError(409, 'Coupon code already exists');
    }

    return prisma.coupon.create({ data });
  }

  async update(id: string, data: UpdateCouponInput) {
    const coupon = await prisma.coupon.findUnique({ where: { id } });

    if (!coupon) {
      throw new AppError(404, 'Coupon not found');
    }

    if (data.code) {
      const existing = await prisma.coupon.findUnique({
        where: { code: data.code },
      });
      if (existing && existing.id !== id) {
        throw new AppError(409, 'Coupon code already exists');
      }
    }

    return prisma.coupon.update({ where: { id }, data });
  }

  async validateCode(code: string) {
    const coupon = await prisma.coupon.findUnique({ where: { code } });

    if (!coupon || !coupon.active) {
      throw new AppError(400, 'Invalid or inactive coupon');
    }

    return { code: coupon.code, discount: coupon.discount };
  }

  async delete(id: string) {
    const coupon = await prisma.coupon.findUnique({ where: { id } });

    if (!coupon) {
      throw new AppError(404, 'Coupon not found');
    }

    await prisma.coupon.delete({ where: { id } });
  }
}

export const couponService = new CouponService();
