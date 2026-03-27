import { Request, Response } from 'express';
import { restaurantService } from './restaurant.service';

export class RestaurantController {
  async list(req: Request, res: Response) {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await restaurantService.list(page, limit);
    res.json(result);
  }

  async getById(req: Request, res: Response) {
    const restaurant = await restaurantService.getById(req.params.id as string);
    res.json(restaurant);
  }

  async create(req: Request, res: Response) {
    const restaurant = await restaurantService.create(req.body, req.user!.id);
    res.status(201).json(restaurant);
  }

  async update(req: Request, res: Response) {
    const restaurant = await restaurantService.update(
      req.params.id as string,
      req.body,
      req.user!.id,
      req.user!.role,
    );
    res.json(restaurant);
  }

  async delete(req: Request, res: Response) {
    await restaurantService.delete(req.params.id as string, req.user!.id, req.user!.role);
    res.status(204).send();
  }
}

export const restaurantController = new RestaurantController();
