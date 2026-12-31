import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Express } from 'express';
import type { SuperAgentTest } from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

let repl:MongoMemoryReplSet;
let app:Express;
let request:typeof import('supertest').default;
let User:typeof import('../src/models/index.js').User;
let Category:typeof import('../src/models/index.js').Category;
let Listing:typeof import('../src/models/index.js').Listing;
let buyer:SuperAgentTest;
let seller:SuperAgentTest;
let admin:SuperAgentTest;
let categoryId='';
let listingId='';
let completedOrderId='';

before(async()=>{
  repl=await MongoMemoryReplSet.create({replSet:{count:1,storageEngine:'wiredTiger'}});
  process.env.MONGODB_URI=repl.getUri('bechedaw_test');
  process.env.BETTER_AUTH_URL='http://localhost:4000';
  process.env.BETTER_AUTH_SECRET='test-only-secret-value-that-is-longer-than-32-characters';
  process.env.CLIENT_ORIGIN='http://localhost:3000';
  process.env.NODE_ENV='test';
  const models=await import('../src/models/index.js');
  User=models.User;Category=models.Category;Listing=models.Listing;
  await models.connectDatabase();
  const server=await import('../src/app.js');
  request=(await import('supertest')).default;
  app=server.createApp();
  buyer=request.agent(app);seller=request.agent(app);admin=request.agent(app);
  await Promise.all([User.init(),Category.init(),Listing.init()]);
});

after(async()=>{
  const {closeAuthClient}=await import('../src/services/auth.js');
  const mongoose=(await import('mongoose')).default;
  await mongoose.disconnect();await closeAuthClient();await repl.stop();
});

async function signup(agent:SuperAgentTest,email:string,name:string){
  const response=await agent.post('/api/auth/sign-up/email').set('Origin','http://localhost:4000').send({name,email,password:'GoodPassword8'});
  assert.equal(response.status,200,JSON.stringify(response.body));
  return response;
}

test('health endpoint responds and anonymous private access is rejected',async()=>{
  const health=await request(app).get('/api/health');assert.equal(health.status,200);assert.equal(health.body.status,'ok');
  const profile=await request(app).get('/api/profile');assert.equal(profile.status,401);
});

test('marketplace collections and database uniqueness indexes are initialized',async()=>{
  const models=await import('../src/models/index.js');
  const core=[models.User,models.Category,models.Listing,models.Order,models.Payment,models.Review,models.SellerApplication,models.Notification,models.Wishlist];
  await Promise.all(core.map(model=>model.init()));
  assert.deepEqual(core.map(model=>model.collection.name),['user','categories','listings','orders','payments','reviews','sellerapplications','notifications','wishlists']);
  const [users,orders,payments,reviews,wishlists]=await Promise.all([models.User.collection.indexes(),models.Order.collection.indexes(),models.Payment.collection.indexes(),models.Review.collection.indexes(),models.Wishlist.collection.indexes()]);
  assert.equal(users.find(index=>index.name==='email_1')?.unique,true);assert.equal(orders.find(index=>index.name==='transactionId_1')?.unique,true);assert.equal(payments.find(index=>index.name==='transactionId_1')?.unique,true);assert.equal(reviews.find(index=>index.name==='order_1')?.unique,true);assert.equal(wishlists.find(index=>index.name==='user_1_listing_1')?.unique,true);
});

test('registration enforces mixed-case passwords and retains an authenticated session',async()=>{
  const weak=await request(app).post('/api/auth/sign-up/email').set('Origin','http://localhost:4000').send({name:'Weak Password',email:'weak@example.test',password:'lowercase8'});assert.equal(weak.status,400);
  await signup(buyer,'buyer@example.test','Buyer User');
  const profile=await buyer.get('/api/profile');assert.equal(profile.status,200);assert.equal(profile.body.email,'buyer@example.test');assert.equal(profile.body.role,'user');
  const token=await buyer.get('/api/auth/token');assert.equal(token.status,200);assert.equal(typeof token.body.token,'string');
  const bearer=await request(app).get('/api/profile').set('Authorization',`Bearer ${token.body.token}`);assert.equal(bearer.status,200);assert.equal(bearer.body.email,'buyer@example.test');
  const frontendOrigin=request.agent(app);const frontendLogin=await frontendOrigin.post('/api/auth/sign-in/email').set('Origin','http://localhost:3000').send({email:'buyer@example.test',password:'GoodPassword8'});assert.equal(frontendLogin.status,200,JSON.stringify(frontendLogin.body));assert.equal((await frontendOrigin.get('/api/profile')).status,200);assert.equal((await frontendOrigin.post('/api/auth/sign-out').set('Origin','http://localhost:3000')).status,200);assert.equal((await frontendOrigin.get('/api/profile')).status,401);
});

test('buyer cannot enter admin or seller routes and can submit one seller application',async()=>{
  assert.equal((await buyer.get('/api/admin/overview')).status,403);
  assert.equal((await buyer.get('/api/seller/listings')).status,403);
  const buyerUser=await User.findOne({email:'buyer@example.test'});assert.ok(buyerUser);
  const applicationData={businessName:'Neighbour Finds',businessDescription:'A small local store for carefully checked second-hand items.',contactPhone:'01700000000',documentPublicId:`bechedaw/private/seller-documents/${buyerUser.id}/test.pdf`,documentFormat:'pdf'};
  const application=await buyer.post('/api/seller/applications').send(applicationData);
  assert.equal(application.status,201);assert.equal(application.body.status,'pending');
  const duplicate=await buyer.post('/api/seller/applications').send(applicationData);assert.equal(duplicate.status,409);
  await signup(seller,'seller@example.test','Seller User');
  await signup(admin,'admin@example.test','Admin User');
  await User.updateOne({email:'admin@example.test'},{$set:{role:'admin'}});
  const promoted=await admin.patch(`/api/admin/users/${(await User.findOne({email:'seller@example.test'}))?._id}/role`).send({role:'seller'});
  assert.equal(promoted.status,200);assert.equal(promoted.body.sellerStatus,'approved');
  assert.equal((await admin.patch(`/api/admin/users/${(await User.findOne({email:'admin@example.test'}))?._id}/role`).send({role:'user'})).status,400);
  const applications=await admin.get('/api/admin/applications');assert.equal(applications.status,200);assert.equal(applications.body.length,1);
  const review=await admin.patch(`/api/admin/applications/${application.body._id}`).send({status:'approved'});assert.equal(review.status,200);
  const sellerProfile=await seller.get('/api/profile');assert.equal(sellerProfile.body.role,'seller');assert.equal(sellerProfile.body.sellerStatus,'approved');
  const buyerApplication=await admin.get('/api/admin/applications?status=all');assert.equal(buyerApplication.body[0].status,'approved');
  const applicant=await User.findOne({email:'buyer@example.test'});assert.equal(applicant?.role,'seller');assert.equal(applicant?.sellerStatus,'approved');
});

test('approved sellers publish pending listings; admins moderate them; buyers can save and search',async()=>{
  const cat=await Category.create({name:'Electronics',slug:'electronics'});categoryId=String(cat._id);
  const hidden=await Category.create({name:'Hidden category',slug:'hidden-category',isActive:false});
  const visibleCategories=await request(app).get('/api/categories');assert.equal(visibleCategories.body.some((item:{slug:string})=>item.slug==='hidden-category'),false);assert.equal(visibleCategories.body.some((item:{slug:string})=>item.slug==='electronics'),true);
  const applicant=await User.findOne({email:'buyer@example.test'});assert.ok(applicant);
  seller= seller; // The buyer account owns the approved seller application; its existing agent is tested below after a fresh sign-in.
  const sellerAgent=request.agent(app);await sellerAgent.post('/api/auth/sign-in/email').set('Origin','http://localhost:4000').send({email:'buyer@example.test',password:'GoodPassword8'});
  const created=await sellerAgent.post('/api/listings').send({title:'Used Camera',description:'A carefully checked camera in excellent working condition.',price:12000,category:categoryId,condition:'Used',location:'Dhaka',images:[]});
  assert.equal(created.status,201,JSON.stringify(created.body));assert.equal(created.body.status,'pending');listingId=String(created.body._id);
  assert.equal((await request(app).get('/api/listings?q=Camera')).body.total,0);
  const moderated=await admin.patch(`/api/admin/listings/${listingId}`).send({status:'approved'});assert.equal(moderated.status,200);
  const results=await request(app).get('/api/listings?q=Camera&condition=Used&location=Dhaka&page=1&limit=12');assert.equal(results.status,200);assert.equal(results.body.total,1);assert.equal(results.body.items[0]._id,listingId);
  assert.equal((await request(app).get('/api/listings?minPrice=20000&maxPrice=10000')).status,400);
  assert.equal((await request(app).get('/api/listings?category=hidden-category')).body.total,0);
  const analytics=await admin.get('/api/admin/analytics');assert.equal(analytics.status,200);assert.equal(analytics.body.totals.listings,1);assert.equal(analytics.body.popularCategories[0].name,'Electronics');assert.equal((await buyer.get('/api/admin/analytics')).status,403);
  const dashboard=await buyer.get('/api/dashboard/user');assert.equal(dashboard.status,200);assert.equal(dashboard.body.orders,0);assert.equal(dashboard.body.wishlist,0);assert.equal(dashboard.body.spent,0);
  const saved=await buyer.post(`/api/wishlist/${listingId}`);assert.equal(saved.status,200);assert.equal((await buyer.get('/api/wishlist')).body.length,1);
  assert.equal((await buyer.delete(`/api/wishlist/${listingId}`)).status,204);assert.equal((await buyer.get('/api/wishlist')).body.length,0);
  const category=await admin.post('/api/admin/categories').send({name:'Books'});assert.equal(category.status,201,JSON.stringify(category.body));
  for(const title of ['Used desk lamp','Used wall clock']){const item=await sellerAgent.post('/api/listings').send({title,description:`A carefully checked ${title.toLowerCase()} in good working condition.`,price:1500,category:category.body._id,condition:'Used',location:'Dhaka',images:[]});assert.equal(item.status,201,JSON.stringify(item.body));assert.equal((await admin.patch(`/api/admin/listings/${item.body._id}`).send({status:'approved'})).status,200);}
  const firstPage=await request(app).get('/api/listings?q=Used&page=1&limit=2');const secondPage=await request(app).get('/api/listings?q=Used&page=2&limit=2');assert.equal(firstPage.body.total,3);assert.equal(firstPage.body.items.length,2);assert.equal(firstPage.body.pages,2);assert.equal(secondPage.body.items.length,1);
});

test('checkout refuses to fabricate a charge when SSLCommerz is not configured',async()=>{
  const response=await seller.post('/api/orders').send({listingId,shippingAddress:'House 5, Road 3, Dhaka'});assert.equal(response.status,503,JSON.stringify(response.body));assert.match(response.body.error,/Payment service/);
  assert.equal(await (await import('../src/models/index.js')).Order.countDocuments(),0);
});

test('notifications are scoped to the current user and can be marked read',async()=>{
  const models=await import('../src/models/index.js');const user=await User.findOne({email:'buyer@example.test'});assert.ok(user);
  const notification=await models.Notification.create({user:user._id,title:'A test notice',message:'This is private to this account.'});
  const list=await buyer.get('/api/notifications');assert.equal(list.status,200);assert.ok(list.body.unread>=1);
  const marked=await buyer.patch(`/api/notifications/${notification.id}/read`);assert.equal(marked.status,200);assert.ok(marked.body.readAt);
  assert.equal((await seller.patch(`/api/notifications/${notification.id}/read`)).status,404);
});

test('database-backed assistant recommends only matching public inventory',async()=>{
  const response=await request(app).post('/api/assistant').send({message:'Find a used camera under 30000 in Dhaka'});
  assert.equal(response.status,200);assert.equal(response.body.listings.length,1);assert.equal(response.body.listings[0]._id,listingId);assert.match(response.body.reply,/found 1 matching marketplace listing/i);
});

test('buyer can review a paid delivered order exactly once',async()=>{
  const {Order}=await import('../src/models/index.js');const buyerUser=await User.findOne({email:'seller@example.test'});const sellerUser=await User.findOne({email:'buyer@example.test'});assert.ok(buyerUser&&sellerUser);
  const order=await Order.create({listing:listingId,buyer:buyerUser._id,seller:sellerUser._id,amount:12000,shippingAddress:'House 5, Road 3, Dhaka',paymentStatus:'paid',status:'delivered'});
  completedOrderId=String(order._id);
  const session=request.agent(app);await session.post('/api/auth/sign-in/email').set('Origin','http://localhost:4000').send({email:'seller@example.test',password:'GoodPassword8'});
  const review=await session.post(`/api/orders/${order.id}/reviews`).send({rating:5,comment:'Exactly as described.'});assert.equal(review.status,201,JSON.stringify(review.body));
  const listing=await request(app).get(`/api/listings/${listingId}`);assert.equal(listing.status,200);assert.equal(listing.body.sellerRating.average,5);assert.equal(listing.body.sellerRating.count,1);
  const duplicate=await session.post(`/api/orders/${order.id}/reviews`).send({rating:4,comment:'Duplicate attempt.'});assert.equal(duplicate.status,409);
  assert.equal((await session.get('/api/reviews/me')).body.length,1);
});

test('SSLCommerz callback verifies amounts, ships and delivers orders, and tracks refund state',async()=>{
  const models=await import('../src/models/index.js');const {confirmGatewayPayment}=await import('../src/services/payments.js');const buyerUser=await User.findOne({email:'seller@example.test'});const sellerUser=await User.findOne({email:'buyer@example.test'});assert.ok(buyerUser&&sellerUser);
  const order=await models.Order.create({listing:listingId,buyer:buyerUser._id,seller:sellerUser._id,amount:12000,shippingAddress:'House 5, Road 3, Dhaka'});
  const preserve=await buyer.delete(`/api/seller/listings/${listingId}`);assert.equal(preserve.status,409);assert.ok(await Listing.exists({_id:listingId}));
  await Listing.updateOne({_id:listingId},{$set:{reservedBy:buyerUser._id,reservedUntil:new Date(Date.now()+600_000)}});
  const payment=await models.Payment.create({order:order._id,transactionId:'BC-verified-test',amount:12000});
  process.env.SSLCOMMERZ_STORE_ID='test-store';process.env.SSLCOMMERZ_STORE_PASSWORD='test-password';process.env.SERVER_PUBLIC_URL='https://api.example.test';
  const originalFetch=globalThis.fetch;let remoteAmount='12000.00',refundMode=false;globalThis.fetch=async()=>new Response(JSON.stringify(refundMode?{APIConnect:'DONE',status:'success',refund_ref_id:'REFUND-123'}:{status:'VALID',tran_id:payment.transactionId,currency:'BDT',amount:remoteAmount,risk_level:0,bank_tran_id:'BANK-123',card_type:'VISA',tran_date:'2026-01-01 00:00:00'}),{status:200,headers:{'content-type':'application/json'}});
  try{remoteAmount='11999.00';await assert.rejects(()=>confirmGatewayPayment(payment.transactionId,'VAL-TEST'));assert.equal((await models.Payment.findById(payment.id))?.status,'pending');remoteAmount='12000.00';const result=await confirmGatewayPayment(payment.transactionId,'VAL-TEST');assert.equal(result.confirmed,true);const duplicate=await confirmGatewayPayment(payment.transactionId,'VAL-TEST');assert.equal(duplicate.confirmed,true);assert.equal((await models.Order.findById(order.id))?.paymentStatus,'paid');assert.equal((await models.Listing.findById(listingId))?.status,'sold');assert.equal(await models.Payment.countDocuments({transactionId:payment.transactionId}),1);
    const callback=await request(app).post('/api/payments/sslcommerz/success').type('form').send({tran_id:payment.transactionId,val_id:'VAL-TEST',value_a:String(order._id)});assert.equal(callback.status,303);assert.match(callback.headers.location,/status=success/);
    const buyerPayments=await seller.get('/api/payments/me');assert.equal(buyerPayments.status,200);assert.equal(buyerPayments.body.length,1);assert.equal(buyerPayments.body[0].transactionId,payment.transactionId);assert.equal((await buyer.get('/api/payments/me')).body.length,0);
    const shipped=await buyer.patch(`/api/seller/orders/${order.id}/shipped`).send({trackingNumber:'BD-TRACK-123'});assert.equal(shipped.status,200,JSON.stringify(shipped.body));assert.equal(shipped.body.status,'shipped');const delivered=await seller.patch(`/api/orders/${order.id}/delivered`);assert.equal(delivered.status,200,JSON.stringify(delivered.body));assert.equal(delivered.body.status,'delivered');
    refundMode=true;const {initiateRefund,refreshRefundStatus}=await import('../src/services/payments.js');const refund=await initiateRefund(order.id,'Buyer return');assert.equal(refund.status,'refunding');assert.equal((await models.Order.findById(order.id))?.paymentStatus,'refunding');globalThis.fetch=async()=>new Response(JSON.stringify({status:'refunded'}),{status:200,headers:{'content-type':'application/json'}});const refundStatus=await refreshRefundStatus(order.id);assert.equal(refundStatus.status,'refunded');assert.equal((await models.Order.findById(order.id))?.paymentStatus,'refunded');
    const cancelledOrder=await models.Order.create({listing:listingId,buyer:buyerUser._id,seller:sellerUser._id,amount:12000,shippingAddress:'House 5, Road 3, Dhaka'});const cancelledPayment=await models.Payment.create({order:cancelledOrder._id,transactionId:'BC-cancelled-test',amount:12000});const cancelled=await request(app).post('/api/payments/sslcommerz/cancel').type('form').send({tran_id:cancelledPayment.transactionId,value_a:String(cancelledOrder._id)});assert.equal(cancelled.status,303);assert.match(cancelled.headers.location,/status=cancelled/);assert.equal((await models.Payment.findById(cancelledPayment._id))?.status,'failed');assert.equal((await models.Order.findById(cancelledOrder._id))?.status,'cancelled');assert.equal(await models.Notification.countDocuments({user:buyerUser._id,title:'Payment cancelled'}),1);
  }finally{globalThis.fetch=originalFetch;delete process.env.SSLCOMMERZ_STORE_ID;delete process.env.SSLCOMMERZ_STORE_PASSWORD;delete process.env.SERVER_PUBLIC_URL;}
});

test('uploads reject spoofed file types and do not claim storage is available without Cloudinary credentials',async()=>{
  const spoof=await buyer.post('/api/uploads/profile-image').attach('file',Buffer.from('not a PNG'),'avatar.png');assert.equal(spoof.status,415);
  const pdf=Buffer.from('%PDF-1.4\n% test document\n');const unavailable=await seller.post('/api/uploads/seller-document').attach('file',pdf,{filename:'verification.pdf',contentType:'application/pdf'});assert.equal(unavailable.status,503);assert.match(unavailable.body.error,/not configured/);
});

test('admins can manage category images and visibility without exposing hidden categories',async()=>{
  const created=await admin.post('/api/admin/categories').send({name:'Garden tools',description:'Tools for a small garden.',image:'https://images.example.test/garden.jpg',isActive:false});
  assert.equal(created.status,201,JSON.stringify(created.body));assert.equal(created.body.isActive,false);
  const all=await admin.get('/api/admin/categories');assert.ok(all.body.some((category:{slug:string})=>category.slug==='garden-tools'));
  const visible=await request(app).get('/api/categories');assert.equal(visible.body.some((category:{slug:string})=>category.slug==='garden-tools'),false);
  const changed=await admin.patch(`/api/admin/categories/${created.body._id}`).send({isActive:true,description:'Garden and outdoor tools.'});
  assert.equal(changed.status,200);assert.equal(changed.body.isActive,true);
  assert.equal((await request(app).get('/api/categories')).body.some((category:{slug:string})=>category.slug==='garden-tools'),true);
  assert.equal((await admin.delete(`/api/admin/categories/${created.body._id}`)).status,204);
});

test('admin user search and ban immediately revoke a user session',async()=>{
  const target=request.agent(app);await signup(target,'limited@example.test','Limited Account');
  assert.equal((await target.get('/api/profile')).status,200);
  const found=await admin.get('/api/admin/users?q=limited@example.test');assert.equal(found.status,200);assert.equal(found.body.length,1);
  const banned=await admin.patch(`/api/admin/users/${found.body[0]._id}/ban`).send({banned:true});assert.equal(banned.status,200);assert.equal(banned.body.banned,true);
  assert.equal((await target.get('/api/profile')).status,401);
});

test('buyers cannot inspect or review another account’s order',async()=>{
  const outsider=request.agent(app);await signup(outsider,'outsider@example.test','Outside Buyer');
  assert.equal((await outsider.get(`/api/orders/${completedOrderId}`)).status,404);
  assert.equal((await outsider.post(`/api/orders/${completedOrderId}/reviews`).send({rating:1,comment:'Not my order'})).status,403);
});

test('admins can search and sort listings and filter orders by payment and date',async()=>{
  const listings=await admin.get('/api/admin/listings?status=all&q=Used&location=Dhaka&sort=price_desc');
  assert.equal(listings.status,200);assert.equal(listings.body.length,3);assert.ok(listings.body[0].price>=listings.body[1].price);
  const orders=await admin.get(`/api/admin/orders?status=delivered&paymentStatus=paid&q=${completedOrderId}`);
  assert.equal(orders.status,200);assert.equal(orders.body.length,1);assert.equal(String(orders.body[0]._id),completedOrderId);
  assert.equal((await admin.get('/api/admin/orders?from=2026-12-31&to=2026-01-01')).status,400);
});

test('admins can find payment transactions by status and transaction reference',async()=>{
  const matches=await admin.get('/api/admin/transactions?status=refunded&q=BC-verified-test');
  assert.equal(matches.status,200);assert.equal(matches.body.length,1);assert.equal(matches.body[0].transactionId,'BC-verified-test');
  assert.equal((await admin.get('/api/admin/transactions?from=bad-date')).status,400);
});

test('demo listings are opt-in and seeding is repeat-safe',async()=>{
  const prior=process.env.DEMO_DATA_ENABLED;
  try{
    delete process.env.DEMO_DATA_ENABLED;
    const {seedDemoListings}=await import('../src/services/demo-seed.js');
    assert.deepEqual(await seedDemoListings(),{inserted:0,enabled:false});
const categories=[['Electronics','electronics'],['Furniture','furniture'],['Vehicles','vehicles'],['Books','books'],['Fashion','fashion'],['Home Appliances','home-appliances']] as const;
    for(const [name,slug] of categories)await Category.updateOne({name},{$setOnInsert:{name,slug,isActive:true}},{upsert:true});
    process.env.DEMO_DATA_ENABLED='true';
    assert.deepEqual(await seedDemoListings(),{inserted:42,enabled:true});
    assert.deepEqual(await seedDemoListings(),{inserted:0,enabled:true});
    assert.equal(await Listing.countDocuments({title:/^Sample ·/}),42);
    assert.equal(await Listing.distinct('category',{title:/^Sample ·/}).then(ids=>ids.length),6);
  }finally{
    if(prior===undefined)delete process.env.DEMO_DATA_ENABLED;else process.env.DEMO_DATA_ENABLED=prior;
  }
});
