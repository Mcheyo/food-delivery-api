import { Request, Response } from 'express';
import { couponService } from './coupon.service';

export class CouponController {
  async list(req: Request, res: Response) {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await couponService.list(page, limit);
    res.json(result);
  }

  async getById(req: Request, res: Response) {
    const coupon = await couponService.getById(req.params.id as string);
    res.json(coupon);
  }

  async validateCode(req: Request, res: Response) {
    const result = await couponService.validateCode(req.params.code as string);
    res.json(result);
  }

  async create(req: Request, res: Response) {
    const coupon = await couponService.create(req.body);
    res.status(201).json(coupon);
  }

  async update(req: Request, res: Response) {
    const coupon = await couponService.update(req.params.id as string, req.body);
    res.json(coupon);
  }

  async delete(req: Request, res: Response) {
    await couponService.delete(req.params.id as string);
    res.status(204).send();
  }
}

export const couponController = new CouponController();
