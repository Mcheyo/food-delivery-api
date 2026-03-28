import { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { orderService } from './order.service';

export class OrderController {
  async create(req: Request, res: Response) {
    const order = await orderService.create(req.body, req.user!.id);
    res.status(201).json(order);
  }

  async list(req: Request, res: Response) {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const status = req.query.status as string | undefined;

    const from = req.query.from as string | undefined;
    const to = req.query.to as string | undefined;

    const result = await orderService.list(
      req.user!.id,
      req.user!.role as Role,
      { page, limit, status, from, to },
    );
    res.json(result);
  }

  async getById(req: Request, res: Response) {
    const order = await orderService.getById(
      req.params.id as string,
      req.user!.id,
      req.user!.role as Role,
    );
    res.json(order);
  }

  async getHistory(req: Request, res: Response) {
    const history = await orderService.getHistory(
      req.params.id as string,
      req.user!.id,
      req.user!.role as Role,
    );
    res.json(history);
  }

  async updateStatus(req: Request, res: Response) {
    const order = await orderService.updateStatus(
      req.params.id as string,
      req.body,
      req.user!.id,
      req.user!.role as Role,
    );
    res.json(order);
  }
}

export const orderController = new OrderController();
