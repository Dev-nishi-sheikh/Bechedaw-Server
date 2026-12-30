import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { authenticateUser, requireApprovedSeller } from '../middleware/auth.js';
import { User } from '../models/index.js';
import { privateDocumentUrl, uploadAsset } from '../services/uploads.js';

export const uploads=Router();
const receive=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1}}).single('file');
function accept(kind:'image'|'document'){return async(req:Request,res:Response,next:NextFunction)=>{if(!req.file)return res.status(400).json({error:'Choose a file to upload'});const actual=await fileTypeFromBuffer(req.file.buffer);const allowed=kind==='image'?['image/jpeg','image/png','image/webp']:['application/pdf','image/jpeg','image/png'];if(!actual||!allowed.includes(actual.mime)||req.file.mimetype!==actual.mime)return res.status(415).json({error:'File content must be a supported JPG, PNG, WebP image or PDF document'});next();};}
uploads.post('/uploads/listing-image',authenticateUser,requireApprovedSeller,receive,accept('image'),async(req,res,next)=>{try{res.status(201).json(await uploadAsset(req.file!.buffer,'listing',req.user!.id,req.file!.mimetype));}catch(e){next(e);}});
uploads.post('/uploads/profile-image',authenticateUser,receive,accept('image'),async(req,res,next)=>{try{const uploaded=await uploadAsset(req.file!.buffer,'profile',req.user!.id,req.file!.mimetype);await User.updateOne({_id:req.user!.id},{$set:{image:uploaded.url}});res.status(201).json(uploaded);}catch(e){next(e);}});
uploads.post('/uploads/seller-document',authenticateUser,receive,accept('document'),async(req,res,next)=>{try{res.status(201).json(await uploadAsset(req.file!.buffer,'seller-document',req.user!.id,req.file!.mimetype));}catch(e){next(e);}});
uploads.get('/admin/applications/:id/document',authenticateUser,async(req,res,next)=>{try{if(req.user!.role!=='admin')return res.status(403).json({error:'Admin access required'});const {SellerApplication}=await import('../models/index.js');const application=await SellerApplication.findById(req.params.id).select('user documentPublicId documentFormat').lean();if(!application?.documentPublicId||!application.documentFormat)return res.status(404).json({error:'No private document is attached'});res.redirect(302,privateDocumentUrl(application.documentPublicId,application.documentFormat));}catch(e){next(e);}});
