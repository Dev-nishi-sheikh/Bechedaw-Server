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
  { title: 'Sample · Compact tablet', category: 'Electronics', price: 12500, condition: 'Like New', location: 'Banani, Dhaka', description: 'A compact tablet for reading, notes, and video calls. Clearly marked marketplace sample.', image: 'photo-1544244015-0df4b3ffc6b0', views: 17 },
  { title: 'Sample · Mechanical keyboard', category: 'Electronics', price: 3800, condition: 'Used', location: 'Mirpur, Dhaka', description: 'A wired keyboard for a tidy home desk setup. Clearly marked marketplace sample.', image: 'photo-1587829741301-dc798b83add3', views: 22 },
  { title: 'Sample · Bluetooth speaker', category: 'Electronics', price: 2600, condition: 'Used', location: 'Nasirabad, Chattogram', description: 'A portable speaker for music and podcasts around the home. Clearly marked marketplace sample.', image: 'photo-1608043152269-423dbba4e7e1', views: 14 },
  { title: 'Sample · Fitness band', category: 'Electronics', price: 1900, condition: 'Like New', location: 'Uttara, Dhaka', description: 'A lightweight fitness band for everyday activity tracking. Clearly marked marketplace sample.', image: 'photo-1575311373937-040b8e1fd5b6', views: 19 },
  { title: 'Sample · Desk monitor', category: 'Electronics', price: 11200, condition: 'Used', location: 'Rajshahi Sadar, Rajshahi', description: 'A practical monitor for study and office work. Clearly marked marketplace sample.', image: 'photo-1527443224154-c4a3942d3acf', views: 27 },
  { title: 'Sample · Floor reading lamp', category: 'Furniture', price: 2900, condition: 'Used', location: 'Dhanmondi, Dhaka', description: 'A floor lamp suited to a reading nook or quiet corner. Clearly marked marketplace sample.', image: 'photo-1507473885765-e6ed057f782c', views: 13 },
  { title: 'Sample · Two-seat sofa', category: 'Furniture', price: 14500, condition: 'Used', location: 'Khulshi, Chattogram', description: 'A compact sofa for a small living room. Clearly marked marketplace sample.', image: 'photo-1555041469-a586c61ea9bc', views: 31 },
  { title: 'Sample · Study desk', category: 'Furniture', price: 5200, condition: 'Like New', location: 'Bashundhara, Dhaka', description: 'A simple desk with room for books and a laptop. Clearly marked marketplace sample.', image: 'photo-1497366754035-f200968a6e72', views: 20 },
  { title: 'Sample · Bookshelf', category: 'Furniture', price: 7400, condition: 'Used', location: 'Sylhet Sadar, Sylhet', description: 'A sturdy shelf for books and small keepsakes. Clearly marked marketplace sample.', image: 'photo-1594620302200-9a762244a156', views: 16 },
  { title: 'Sample · Dining chair pair', category: 'Furniture', price: 4800, condition: 'Like New', location: 'Panchlaish, Chattogram', description: 'Two dining chairs ready for a second home. Clearly marked marketplace sample.', image: 'photo-1503602642458-232111445657', views: 23 },
  { title: 'Sample · Art of Bengali cooking', category: 'Books', price: 650, condition: 'Used', location: 'Gulshan, Dhaka', description: 'A well-kept cookbook for trying familiar local recipes. Clearly marked marketplace sample.', image: 'photo-1544947950-fa07a98d237f', views: 12 },
  { title: 'Sample · Science reader set', category: 'Books', price: 1100, condition: 'Like New', location: 'Uttara, Dhaka', description: 'A small set of science readers for curious learners. Clearly marked marketplace sample.', image: 'photo-1512820790803-83ca734da794', views: 15 },
  { title: 'Sample · Travel essays', category: 'Books', price: 500, condition: 'Used', location: 'Agrabad, Chattogram', description: 'A collection of travel writing for a relaxed afternoon. Clearly marked marketplace sample.', image: 'photo-1543002588-bfa74002ed7e', views: 11 },
  { title: 'Sample · Watercolour sketchbook', category: 'Books', price: 800, condition: 'New', location: 'Rajshahi Sadar, Rajshahi', description: 'An unused sketchbook for notes and simple watercolour studies. Clearly marked marketplace sample.', image: 'photo-1455390582262-044cdead277a', views: 18 },
  { title: 'Sample · Bengali poetry selection', category: 'Books', price: 700, condition: 'Like New', location: 'Dhanmondi, Dhaka', description: 'A small selection of poetry books with clean pages. Clearly marked marketplace sample.', image: 'photo-1519682337058-a94d519337bc', views: 21 },
  { title: 'Sample · Canvas tote bag', category: 'Fashion', price: 550, condition: 'New', location: 'Mohammadpur, Dhaka', description: 'A reusable canvas tote for books and everyday errands. Clearly marked marketplace sample.', image: 'photo-1590874103328-eac38a683ce7', views: 10 },
  { title: 'Sample · Denim jacket', category: 'Fashion', price: 2100, condition: 'Used', location: 'Banani, Dhaka', description: 'A classic denim layer in gently used condition. Clearly marked marketplace sample.', image: 'photo-1543076447-215ad9ba6923', views: 25 },
  { title: 'Sample · Leather crossbody bag', category: 'Fashion', price: 2900, condition: 'Like New', location: 'Sylhet Sadar, Sylhet', description: 'A small crossbody bag for daily essentials. Clearly marked marketplace sample.', image: 'photo-1584917865442-de89df76afd3', views: 18 },
  { title: 'Sample · Everyday sunglasses', category: 'Fashion', price: 950, condition: 'New', location: 'Khulshi, Chattogram', description: 'A simple pair of sunglasses for sunny days. Clearly marked marketplace sample.', image: 'photo-1511499767150-a48a237f0083', views: 14 },
  { title: 'Sample · Cotton kurta', category: 'Fashion', price: 1750, condition: 'Like New', location: 'Mirpur, Dhaka', description: 'A breathable cotton kurta in gently used condition. Clearly marked marketplace sample.', image: 'photo-1598033129183-c4f50c736f10', views: 16 },
  { title: 'Sample · Rice cooker', category: 'Home Appliances', price: 3200, condition: 'Used', location: 'Uttara, Dhaka', description: 'A compact rice cooker for a small kitchen. Clearly marked marketplace sample.', image: 'photo-1585515320310-259814833e62', views: 22 },
  { title: 'Sample · Electric kettle', category: 'Home Appliances', price: 1100, condition: 'Like New', location: 'Panchlaish, Chattogram', description: 'A clean electric kettle for tea and quick meals. Clearly marked marketplace sample.', image: 'photo-1585515320310-259814833e62', views: 12 },
  { title: 'Sample · Table fan', category: 'Home Appliances', price: 1800, condition: 'Used', location: 'Rajshahi Sadar, Rajshahi', description: 'A compact table fan in working condition. Clearly marked marketplace sample.', image: 'photo-1631679706909-1844bbd07221', views: 17 },
  { title: 'Sample · Hand blender', category: 'Home Appliances', price: 1400, condition: 'Like New', location: 'Gulshan, Dhaka', description: 'A useful hand blender for everyday kitchen prep. Clearly marked marketplace sample.', image: 'photo-1570222094114-d054a817e56b', views: 15 },
  { title: 'Sample · Toaster oven', category: 'Home Appliances', price: 4600, condition: 'Used', location: 'Agrabad, Chattogram', description: 'A small countertop oven suited to a compact kitchen. Clearly marked marketplace sample.', image: 'photo-1585238342024-78d387f4a707', views: 19 },
  { title: 'Sample · Commuter bicycle', category: 'Vehicles', price: 8200, condition: 'Used', location: 'Banani, Dhaka', description: 'A city bicycle for daily short trips. Clearly marked marketplace sample.', image: 'photo-1485965120184-e220f721d03e', views: 28 },
  { title: 'Sample · Folding bicycle', category: 'Vehicles', price: 13500, condition: 'Like New', location: 'Dhanmondi, Dhaka', description: 'A folding bicycle for easy storage and short commutes. Clearly marked marketplace sample.', image: 'photo-1571068316344-75bc76f77890', views: 20 },
  { title: 'Sample · Scooter helmet', category: 'Vehicles', price: 1800, condition: 'New', location: 'Khulshi, Chattogram', description: 'An unused helmet sample for the vehicle accessories category. Clearly marked marketplace sample.', image: 'photo-1558981806-ec527fa84c39', views: 12 },
  { title: 'Sample · Cycle repair kit', category: 'Vehicles', price: 900, condition: 'New', location: 'Mirpur, Dhaka', description: 'A small repair kit for everyday bicycle maintenance. Clearly marked marketplace sample.', image: 'photo-1485965120184-e220f721d03e', views: 14 },
  { title: 'Sample · City commuter bicycle', category: 'Vehicles', price: 9400, condition: 'Used', location: 'Sylhet Sadar, Sylhet', description: 'A comfortable city bicycle with a practical frame. Clearly marked marketplace sample.', image: 'photo-1507035895480-2b3156c31fc8', views: 25 },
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
        seller: seller._id,
        status: 'approved',
        featured: sample.views > 40,
        views: sample.views,
      }, $set: { images: [photo(sample.image)] } },
      { upsert: true, setDefaultsOnInsert: true },
    );
    inserted += result.upsertedCount;
  }

  return { inserted, enabled: true };
}
