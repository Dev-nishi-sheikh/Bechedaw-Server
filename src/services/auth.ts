import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { MongoClient } from 'mongodb';
import { jwt } from 'better-auth/plugins';
import { APIError, createAuthMiddleware } from 'better-auth/api';

const uri=process.env.MONGODB_URI??'mongodb://127.0.0.1:27017/bechedaw';
const client=new MongoClient(uri);
export const auth=betterAuth({database:mongodbAdapter(client.db()),baseURL:process.env.BETTER_AUTH_URL,secret:process.env.BETTER_AUTH_SECRET,trustedOrigins:process.env.CLIENT_ORIGIN?[process.env.CLIENT_ORIGIN]:[],advanced:{defaultCookieAttributes:{sameSite:process.env.NODE_ENV==='production'?'none':'lax',secure:process.env.NODE_ENV==='production',httpOnly:true}},emailAndPassword:{enabled:true,minPasswordLength:8,autoSignIn:true},hooks:{before:createAuthMiddleware(async ctx=>{if(ctx.path==='/sign-up/email'){const password=String(ctx.body?.password??'');if(!/[a-z]/.test(password)||!/[A-Z]/.test(password))throw new APIError('BAD_REQUEST',{message:'Password must include uppercase and lowercase letters.'});}})},plugins:[jwt()],user:{additionalFields:{role:{type:'string',required:false,defaultValue:'user',input:false},sellerStatus:{type:'string',required:false,defaultValue:'none',input:false}}}});
export async function closeAuthClient(){await client.close();}
