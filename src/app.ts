import express from 'express';
import cors from 'cors';
import { errorHandler } from './middleware/errorHandler';
import authRouter from './modules/auth/auth.router';
import userRouter from './modules/user/user.router';
import restaurantRouter from './modules/restaurant/restaurant.router';
import mealRouter, { restaurantMealsRouter } from './modules/meal/meal.router';
import orderRouter from './modules/order/order.router';
import couponRouter from './modules/coupon/coupon.router';

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRouter);
app.use('/api/users', userRouter);
app.use('/api/restaurants', restaurantRouter);
app.use('/api/restaurants/:restaurantId/meals', restaurantMealsRouter);
app.use('/api/meals', mealRouter);
app.use('/api/orders', orderRouter);
app.use('/api/coupons', couponRouter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Error handler (must be last)
app.use(errorHandler);

export default app;
