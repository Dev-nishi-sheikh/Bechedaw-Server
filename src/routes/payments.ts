import { Router } from 'express';
import { z } from 'zod';
import { confirmGatewayPayment, failGatewayPayment, initiateRefund, refreshRefundStatus } from '../services/payments.js';

export const payments=Router();
function resultUrl(status:string,orderId?:string){const base=process.env.CLIENT_ORIGIN??'http://localhost:3000';const url=new URL('/checkout/result',base);url.searchParams.set('status',status);if(orderId)url.searchParams.set('orderId',orderId);return url.toString();}
async function successCallback(tranId:unknown,valId:unknown){const data=z.object({transactionId:z.string().min(1).max(80),valId:z.string().min(1).max(80)}).parse({transactionId:tranId,valId});return await confirmGatewayPayment(data.transactionId,data.valId);}
payments.post('/payments/sslcommerz/success',async(req,res)=>{try{const outcome=await successCallback(req.body?.tran_id,req.body?.val_id);const status=outcome.confirmed?'success':outcome.riskHold?'review':'failed';res.redirect(303,resultUrl(status,String(req.body?.value_a??'')));}catch(error){console.error('SSLCommerz success callback validation failed',error);res.redirect(303,resultUrl('verification-failed'));}});
payments.post('/payments/sslcommerz/fail',async(req,res)=>{const tranId=typeof req.body?.tran_id==='string'?req.body.tran_id:'';if(tranId)await failGatewayPayment(tranId,'failed').catch(error=>console.error('Payment failure callback processing failed',error));res.redirect(303,resultUrl('failed',typeof req.body?.value_a==='string'?req.body.value_a:undefined));});
payments.post('/payments/sslcommerz/cancel',async(req,res)=>{const tranId=typeof req.body?.tran_id==='string'?req.body.tran_id:'';if(tranId)await failGatewayPayment(tranId,'cancelled').catch(error=>console.error('Payment cancellation callback processing failed',error));res.redirect(303,resultUrl('cancelled',typeof req.body?.value_a==='string'?req.body.value_a:undefined));});
payments.post('/payments/sslcommerz/ipn',async(req,res)=>{try{if(req.body?.status!=='VALID'||!req.body?.tran_id||!req.body?.val_id)return res.sendStatus(202);const result=await successCallback(req.body.tran_id,req.body.val_id);res.status(result.confirmed||result.riskHold?200:202).json({received:true});}catch(error){console.error('SSLCommerz IPN validation failed',error);res.status(400).json({received:false});}});
export const refundHandlers={initiateRefund,refreshRefundStatus};
