import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './services/auth.js';
import { api } from './routes/api.js';
import { payments } from './routes/payments.js';
import { uploads } from './routes/uploads.js';

export function createApp(){
  const app=express();
  app.set('trust proxy',1);
  app.use(helmet());
  app.use(cors({origin:process.env.CLIENT_ORIGIN??'http://localhost:3000',credentials:true}));
  app.use('/api',rateLimit({windowMs:60_000,limit:120,standardHeaders:'draft-8',legacyHeaders:false}));
  app.use(express.urlencoded({extended:false,limit:'32kb'}));
  app.use('/api/auth',toNodeHandler(auth));
  app.use(express.json({limit:'32kb'}));
  app.use('/api',payments);
  app.use('/api',uploads);
  app.use('/api',api);
  app.use((err:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
    if(err&&typeof err==='object'&&'issues'in err)return res.status(400).json({error:'Invalid request',details:(err as {issues:unknown}).issues});
    if(err instanceof Error&&/(credentials are required|MONGODB_URI is required)/i.test(err.message))return res.status(503).json({error:'Storage service is not configured'});
    if(err&&typeof err==='object'&&'code'in err&&(err as {code:unknown}).code==='LIMIT_FILE_SIZE')return res.status(413).json({error:'Files must be 5 MB or smaller'});
    if(err&&typeof err==='object'&&'name'in err&&(err as {name:unknown}).name==='MulterError')return res.status(400).json({error:'Upload must contain one file'});
    if(err&&typeof err==='object'&&'code'in err&&(err as {code:unknown}).code===11000)return res.status(409).json({error:'A record with these details already exists'});
    console.error(err);res.status(500).json({error:'Internal server error'});
  });
  return app;
}
