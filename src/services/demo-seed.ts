import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { Category, Listing, User } from '../models/index.js';

const demoSellerEmail = 'bechedaw.demo.seller@example.test';
const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

const sampleListings = [
  { title: 'Sample · Mirrorless camera kit', category: 'Electronics', price: 18500, condition: 'Like New', location: 'Dhanmondi, Dhaka', description: 'A tidy starter camera kit for everyday photography and weekend trips. Sample listing for marketplace browsing.', image: 'photo-1516035069371-29a1b244cc32', views: 38 },
  { title: 'Sample · Wireless headphones', category: 'Electronics', price: 2200, condition: 'Used', location: 'Gulshan, Dhaka', description: 'Comfortable over-ear headphones with a clean finish. Sample listing for search and filter testing.', image: 'photo-1505740420928-5e560c06d30e', views: 24 },
  { title: 'Sample · Everyday smartphone', category: 'Electronics', price: 9500, condition: 'Used', location: 'Uttara, Dhaka', description: 'A practical smartphone for calls, messaging, and daily apps. Sample listing for assignment review.', image: 'photo-1511707171634-5f897ff02aa9', views: 51 },
  { title: 'Sample · Solid wood side table', category: 'Furniture', price: 4300, condition: 'Like New', location: 'Bashundhara, Dhaka', description: 'A compact side table with a warm wood tone for a bedroom or reading corner. Sample listing.', image: 'photo-1533090481720-856c6e3c1fdc', views: 29 },
  { title: 'Sample · Reading chair', category: 'Furniture', price: 6800, condition: 'Used', location: 'Panchlaish, Chattogram', description: 'A comfortable chair suited to a quiet reading spot or small living room. Sample listing.', image: 'photo-1503602642458-232111445657', views: 18 },
  { title: 'Sample · Bengali story collection', category: 'Books', price: 900, condition: 'Like New', location: 'Dhanmondi, Dhaka', description: 'A small collection of Bengali fiction for a relaxed weekend read. Sample listing for browsing.', image: 'photo-1512820790803-83ca734da794', views: 43 },
  { title: 'Sample · Study guide bundle', category: 'Books', price: 1400, condition: 'Used', location: 'Rajshahi Sadar, Rajshahi', description: 'A useful bundle of study guides ready for another student. Sample listing for search testing.', image: 'photo-1544947950-fa07a98d237f', views: 15 },
  { title: 'Sample · City bicycle', category: 'Vehicles', price: 7000, condition: 'Used', location: 'Agrabad, Chattogram', description: 'A simple city bicycle for short commutes and evening rides. Sample listing for assignment review.', image: 'photo-1485965120184-e220f721d03e', views: 47 },
  { title: 'Sample · Classic wristwatch', category: 'Fashion', price: 3200, condition: 'Like New', location: 'Sylhet Sadar, Sylhet', description: 'A minimal everyday wristwatch with a classic look. Sample listing for marketplace browsing.', image: 'photo-1523275335684-37898b6baf30', views: 19 },
  { title: 'Sample · Running trainers', category: 'Fashion', price: 1800, condition: 'Used', location: 'Mirpur, Dhaka', description: 'Lightweight trainers for a daily walk or a beginner running routine. Sample listing.', image: 'photo-1542291026-7eec264c27ff', views: 32 },
  { title: 'Sample · Bedside lamp', category: 'Home Appliances', price: 1600, condition: 'Like New', location: 'Khulshi, Chattogram', description: 'A soft bedside lamp for a warmer evening reading setup. Sample listing.', image: 'photo-1507473885765-e6ed057f782c', views: 21 },
  { title: 'Sample · Weekend travel backpack', category: 'Home Appliances', price: 2500, condition: 'Used', location: 'Mohammadpur, Dhaka', description: 'A roomy backpack for short trips, classes, or daily carry. Sample listing for filter testing.', image: 'photo-1553062407-98eeb64c6a62', views: 26 },
] as const;

export async function seedDemoListings() {
  if (process.env.DEMO_DATA_ENABLED !== 'true') return { inserted: 0, enabled: false };

  const seller = await User.findOneAndUpdate(
    { email: demoSellerEmail },
    { $setOnInsert: {
      name: 'Bechedaw Demo Seller',
      email: demoSellerEmail,
      role: 'seller',
      sellerStatus: 'approved',
      businessName: 'Community Demo Finds',
      businessDescription: 'Clearly marked sample inventory for marketplace browsing and assignment review.',
    } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );

  const categories = await Category.find({ isActive: { $ne: false } }).select('_id name').lean();
  const byName = new Map(categories.map(category => [category.name, category._id]));
  let inserted = 0;

  for (const sample of sampleListings) {
    const category = byName.get(sample.category);
    if (!category) throw new Error(`Cannot seed demo listing: category ${sample.category} is missing`);
    const id = new mongoose.Types.ObjectId(createHash('sha256').update(`bechedaw-demo:${sample.title}`).digest('hex').slice(0, 24));
    const result = await Listing.updateOne(
      { _id: id },
      { $setOnInsert: {
        title: sample.title,
        description: sample.description,
        price: sample.price,
        category,
        condition: sample.condition,
        location: sample.location,
        images: [photo(sample.image)],
        seller: seller._id,
        status: 'approved',
        featured: sample.views > 40,
        views: sample.views,
      } },
      { upsert: true, setDefaultsOnInsert: true },
    );
    inserted += result.upsertedCount;
  }

  return { inserted, enabled: true };
}
