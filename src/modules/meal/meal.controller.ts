import { Request, Response } from 'express';
import { mealService } from './meal.service';

export class MealController {
  async listByRestaurant(req: Request, res: Response) {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await mealService.listByRestaurant(req.params.restaurantId as string, page, limit);
    res.json(result);
  }

  async getById(req: Request, res: Response) {
    const meal = await mealService.getById(req.params.id as string);
    res.json(meal);
  }

  async create(req: Request, res: Response) {
    const meal = await mealService.create(
      req.params.restaurantId as string,
      req.body,
      req.user!.id,
      req.user!.role,
    );
    res.status(201).json(meal);
  }

  async update(req: Request, res: Response) {
    const meal = await mealService.update(
      req.params.id as string,
      req.body,
      req.user!.id,
      req.user!.role,
    );
    res.json(meal);
  }

  async delete(req: Request, res: Response) {
    await mealService.delete(req.params.id as string, req.user!.id, req.user!.role);
    res.status(204).send();
  }
}

export const mealController = new MealController();
