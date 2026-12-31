import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

test('a paid order can be shipped, delivered and reviewed', async () => {
  const replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  process.env.MONGODB_URI = replica.getUri('order_lifecycle_test');
  process.env.BETTER_AUTH_URL = 'http://localhost:4000';
  process.env.BETTER_AUTH_SECRET = 'local-order-lifecycle-test-secret-123456789';
  process.env.CLIENT_ORIGIN = 'http://localhost:3000';
  process.env.NODE_ENV = 'test';
  const mongoose = (await import('mongoose')).default;
  const { closeAuthClient } = await import('../src/services/auth.js');
  try {
    const models = await import('../src/models/index.js');
    await models.connectDatabase();
    await Promise.all([models.User.init(), models.Review.init()]);
    const { createApp } = await import('../src/app.js');
    const { default: request } = await import('supertest');
    const app = createApp();
    const buyer = request.agent(app);
    const seller = request.agent(app);
    for (const [agent, email, name] of [
      [buyer, 'lifecycle-buyer@example.test', 'Lifecycle Buyer'],
      [seller, 'lifecycle-seller@example.test', 'Lifecycle Seller'],
    ] as const) {
      const signup = await agent.post('/api/auth/sign-up/email')
        .set('Origin', 'http://localhost:4000')
        .send({ email, name, password: 'LocalFixturePassword8' });
      assert.equal(signup.status, 200);
    }
    const buyerUser = await models.User.findOne({ email: 'lifecycle-buyer@example.test' });
    const sellerUser = await models.User.findOne({ email: 'lifecycle-seller@example.test' });
    assert.ok(buyerUser && sellerUser);
    sellerUser.role = 'seller';
    sellerUser.sellerStatus = 'approved';
    await sellerUser.save();
    const category = await models.Category.create({ name: 'Lifecycle', slug: 'lifecycle' });
    const listing = await models.Listing.create({
      title: 'Lifecycle sample', description: 'A sample listing for the order lifecycle.',
      price: 900, category: category._id, condition: 'Used', location: 'Dhaka',
      seller: sellerUser._id, status: 'sold',
    });
    const order = await models.Order.create({
      listing: listing._id, buyer: buyerUser._id, seller: sellerUser._id,
      amount: 900, shippingAddress: 'Test address, Dhaka', paymentStatus: 'paid', status: 'processing',
    });
    const shipped = await seller.patch(`/api/seller/orders/${order.id}/shipped`).send({ trackingNumber: 'TEST-001' });
    assert.equal(shipped.status, 200, JSON.stringify(shipped.body));
    assert.equal(shipped.body.status, 'shipped');
    const delivered = await buyer.patch(`/api/orders/${order.id}/delivered`);
    assert.equal(delivered.status, 200, JSON.stringify(delivered.body));
    assert.equal(delivered.body.status, 'delivered');
    const review = await buyer.post(`/api/orders/${order.id}/reviews`).send({ rating: 5, comment: 'Lifecycle test review.' });
    assert.equal(review.status, 201, JSON.stringify(review.body));
    assert.equal(await models.Review.countDocuments({ order: order._id }), 1);
    assert.equal(await models.Notification.countDocuments({ user: buyerUser._id, title: 'Your order is on its way' }), 1);
    assert.equal(await models.Notification.countDocuments({ user: sellerUser._id, title: 'Order delivered' }), 1);
    assert.equal(await models.Notification.countDocuments({ user: sellerUser._id, title: 'You received a review' }), 1);
  } finally {
    await mongoose.disconnect();
    await closeAuthClient();
    await replica.stop();
  }
});
