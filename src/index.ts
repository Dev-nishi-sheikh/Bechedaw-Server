import 'dotenv/config';
import { createApp } from './app.js';
import { connectDatabase } from './models/index.js';

const port=Number(process.env.PORT??4000);
connectDatabase().then(()=>createApp().listen(port,()=>console.log(`Bechedaw API listening on ${port}`))).catch(error=>{console.error('Database connection failed',error);process.exit(1);});
