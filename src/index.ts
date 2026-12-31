import 'dotenv/config';
import { createApp } from './app.js';
import { connectDatabase } from './models/index.js';
import { seedDemoListings } from './services/demo-seed.js';

const port=Number(process.env.PORT??4000);
connectDatabase().then(async()=>{
  const seeded=await seedDemoListings();
  if(seeded.enabled)console.log(`Demo listings ready (${seeded.inserted} inserted).`);
  createApp().listen(port,()=>console.log(`Bechedaw API listening on ${port}`));
}).catch(error=>{console.error('Database connection failed',error);process.exit(1);});
