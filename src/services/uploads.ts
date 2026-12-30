import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';

function configured(){const cloudName=process.env.CLOUDINARY_CLOUD_NAME,apiKey=process.env.CLOUDINARY_API_KEY,apiSecret=process.env.CLOUDINARY_API_SECRET;if(!cloudName||!apiKey||!apiSecret)throw new Error('Cloudinary credentials are required');cloudinary.config({cloud_name:cloudName,api_key:apiKey,api_secret:apiSecret,secure:true});}
export async function uploadAsset(buffer:Buffer,kind:'listing'|'profile'|'seller-document',userId:string,mime:string){
  configured();const privateDocument=kind==='seller-document',folder=`bechedaw/${privateDocument?'private/seller-documents':`${kind}s`}/${userId}`;
  const result=await new Promise<UploadApiResponse>((resolve,reject)=>{const stream=cloudinary.uploader.upload_stream({folder,resource_type:privateDocument?'raw':'image',...(privateDocument?{type:'authenticated'}:{}),public_id:`${Date.now()}-${randomUUID()}`,overwrite:false},(error,response)=>{if(error||!response)reject(error??new Error('Cloudinary returned no upload result'));else resolve(response);});Readable.from(buffer).pipe(stream);});
  if(privateDocument){return{publicId:result.public_id,format:result.format,resourceType:result.resource_type};}
  return{url:result.secure_url,publicId:result.public_id,width:result.width,height:result.height,bytes:result.bytes};
}
export function privateDocumentUrl(publicId:string,format:string){configured();return cloudinary.utils.private_download_url(publicId,format,{resource_type:'raw',type:'authenticated',expires_at:Math.floor(Date.now()/1000)+300});}
