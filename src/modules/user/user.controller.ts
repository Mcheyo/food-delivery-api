import { Request, Response } from 'express';
import { userService } from './user.service';

export class UserController {
  async list(req: Request, res: Response) {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await userService.list(page, limit);
    res.json(result);
  }

  async getById(req: Request, res: Response) {
    const user = await userService.getById(req.params.id as string);
    res.json(user);
  }

  async create(req: Request, res: Response) {
    const user = await userService.create(req.body);
    res.status(201).json(user);
  }

  async update(req: Request, res: Response) {
    const user = await userService.update(req.params.id as string, req.body);
    res.json(user);
  }

  async delete(req: Request, res: Response) {
    await userService.delete(req.params.id as string);
    res.status(204).send();
  }

  async block(req: Request, res: Response) {
    const user = await userService.block(req.params.id as string);
    res.json(user);
  }

  async unblock(req: Request, res: Response) {
    const user = await userService.unblock(req.params.id as string);
    res.json(user);
  }
}

export const userController = new UserController();
